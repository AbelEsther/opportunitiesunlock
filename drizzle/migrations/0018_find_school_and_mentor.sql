-- Students find their school by name, or a mentor by name, code or school, and ask to be linked.
-- Apply this once, exactly as it is, as a new migration. Nothing is linked until the school or the mentor says yes. A school's
-- student code still links a student straight away, as before.

-- A short code for each mentor to share with their own students. It only lets a student ask.
create function public.new_mentor_code() returns text language plpgsql volatile set search_path = public as $$
declare v text;
begin
  loop
    v := 'M' || upper(encode(extensions.gen_random_bytes(4), 'hex'));
    exit when not exists (select 1 from public.mentors where mentor_code = v);
  end loop;
  return v;
end $$;
alter table public.mentors add column mentor_code text unique;
update public.mentors set mentor_code = public.new_mentor_code() where mentor_code is null;
alter table public.mentors alter column mentor_code set default public.new_mentor_code(), alter column mentor_code set not null;

create table public.link_requests (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students(user_id) on delete cascade,
  school_id uuid references public.schools(id) on delete cascade,
  mentor_id uuid references public.mentors(user_id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'accepted', 'declined', 'cancelled')),
  created_at timestamptz not null default now(),
  decided_at timestamptz,
  check (num_nonnulls(school_id, mentor_id) = 1)
);
create unique index link_requests_one_school on public.link_requests (student_id) where status = 'pending' and school_id is not null;
create unique index link_requests_one_mentor on public.link_requests (student_id) where status = 'pending' and mentor_id is not null;
create index link_requests_school_idx on public.link_requests (school_id) where status = 'pending';
create index link_requests_mentor_idx on public.link_requests (mentor_id) where status = 'pending';
-- Closed on purpose: only the functions below read or write it.
revoke all on public.link_requests from public, anon, authenticated;
grant all on public.link_requests to service_role;
alter table public.link_requests enable row level security;

create function public.link_need_student() returns void language plpgsql stable security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'NOT_SIGNED_IN' using errcode = '28000'; end if;
  if not public.has_role(auth.uid(), 'student') then raise exception 'NOT_A_STUDENT'; end if;
end $$;

-- Lets someone type part of a name. The signs that mean "anything" in a search are taken as ordinary letters.
create function public.link_pattern(p text) returns text language sql immutable set search_path = public as $$
  select '%' || replace(replace(replace(btrim(p), '\', '\\'), '%', '\%'), '_', '\_') || '%'
$$;

create function public.find_schools(p_search text) returns table (id uuid, name text, town text, state text)
language plpgsql stable security definer set search_path = public as $$
begin
  perform public.link_need_student();
  if length(btrim(coalesce(p_search, ''))) < 3 then return; end if;
  return query select s.id, s.name, s.town, s.state from public.schools s
    where s.status = 'active' and public.account_is_active(s.owner_id)
      and (s.name || ' ' || s.town) ilike public.link_pattern(p_search)
    order by s.name limit 20;
end $$;

-- By name or code, or every mentor at one school. Never a phone number or an email address.
create function public.find_mentors(p_search text default null, p_school uuid default null)
returns table (id uuid, name text, subjects text[], school_id uuid, school text)
language plpgsql stable security definer set search_path = public as $$
declare v_code text := upper(regexp_replace(coalesce(p_search, ''), '[^A-Za-z0-9]', '', 'g'));
begin
  perform public.live_need_student();
  if p_school is null and length(btrim(coalesce(p_search, ''))) < 3 then return; end if;
  return query select m.user_id, m.full_name, m.subjects, s.id, s.name
    from public.mentors m
    left join public.school_teachers t on t.mentor_id = m.user_id
    left join public.schools s on s.id = t.school_id
    where public.is_active_mentor(m.user_id)
      and case when p_school is not null then s.id = p_school
          else m.mentor_code = v_code or m.full_name ilike public.link_pattern(p_search) end
    order by m.full_name limit 100;
end $$;

create function public.link_check_limit() returns void language plpgsql stable security definer set search_path = public as $$
begin
  if (select count(*) from public.link_requests where student_id = auth.uid() and created_at > now() - interval '1 day') >= 10 then
    raise exception 'TOO_MANY_LINK_REQUESTS';
  end if;
end $$;

create function public.request_school(p_school uuid) returns void
language plpgsql security definer set search_path = public as $$
declare v public.students%rowtype;
begin
  perform public.link_need_student();
  select * into v from public.students where user_id = auth.uid() for update;
  if v.school_id is not null then raise exception 'ALREADY_IN_SCHOOL'; end if;
  perform public.link_check_limit();
  if not exists (select 1 from public.schools s where s.id = p_school and s.status = 'active' and public.account_is_active(s.owner_id)) then
    raise exception 'SCHOOL_NOT_ACTIVE';
  end if;
  update public.link_requests set status = 'cancelled', decided_at = now()
  where student_id = auth.uid() and school_id is not null and status = 'pending';
  insert into public.link_requests (student_id, school_id) values (auth.uid(), p_school);
end $$;

create function public.request_mentor(p_mentor uuid) returns void
language plpgsql security definer set search_path = public as $$
declare v public.students%rowtype; v_school uuid;
begin
  perform public.live_need_student();
  select * into v from public.students where user_id = auth.uid() for update;
  if v.mentor_id is not null and public.is_active_mentor(v.mentor_id) then raise exception 'HAS_MENTOR'; end if;
  perform public.link_check_limit();
  if not public.is_active_mentor(p_mentor) then raise exception 'MENTOR_NOT_FREE'; end if;
  select school_id into v_school from public.school_teachers where mentor_id = p_mentor;
  if v_school is not null and v_school is distinct from v.school_id then raise exception 'JOIN_SCHOOL_FIRST'; end if;
  update public.link_requests set status = 'cancelled', decided_at = now()
  where student_id = auth.uid() and mentor_id is not null and status = 'pending';
  insert into public.link_requests (student_id, mentor_id) values (auth.uid(), p_mentor);
  perform public.live_notify(array[p_mentor], v.preferred_name || ' has asked you to be their mentor.', '/dashboard?section=students');
end $$;

-- The student's latest request of each kind.
create function public.my_link_requests() returns table (id uuid, kind text, name text, status text, created_at timestamptz)
language sql stable security definer set search_path = public as $$
  select distinct on (r.mentor_id is null) r.id, case when r.mentor_id is null then 'school' else 'mentor' end,
    coalesce(m.full_name, s.name), r.status, r.created_at
  from public.link_requests r
  left join public.mentors m on m.user_id = r.mentor_id left join public.schools s on s.id = r.school_id
  where r.student_id = auth.uid() and public.account_is_active(auth.uid())
  order by r.mentor_id is null, r.created_at desc
$$;

create function public.cancel_link_request(p_id uuid) returns void
language sql security definer set search_path = public as $$
  update public.link_requests set status = 'cancelled', decided_at = now()
  where id = p_id and student_id = auth.uid() and status = 'pending'
$$;

-- For a mentor or a school: who has asked. A mentor sees what they will see once they are linked, and no more.
create function public.incoming_link_requests() returns table (id uuid, name text, subjects text[], exam_year integer, created_at timestamptz)
language sql stable security definer set search_path = public as $$
  select r.id, case when r.mentor_id is null then st.full_name else st.preferred_name end, st.subjects, st.exam_year, r.created_at
  from public.link_requests r join public.students st on st.user_id = r.student_id
  where r.status = 'pending' and public.account_is_active(st.user_id) and (
    (r.mentor_id = auth.uid() and public.is_active_mentor(auth.uid()) and st.consent_status <> 'pending')
    or (st.school_id is null and exists (select 1 from public.schools s where s.id = r.school_id and s.owner_id = auth.uid()
        and s.status = 'active' and public.account_is_active(auth.uid())))
  )
  order by r.created_at
$$;

create function public.answer_link_request(p_id uuid, p_accept boolean) returns void
language plpgsql security definer set search_path = public as $$
declare r public.link_requests%rowtype; st public.students%rowtype; v_school public.schools%rowtype; v_name text;
begin
  if auth.uid() is null then raise exception 'NOT_SIGNED_IN' using errcode = '28000'; end if;
  select * into r from public.link_requests where id = p_id and status = 'pending' for update;
  if not found then raise exception 'REQUEST_GONE'; end if;
  if r.mentor_id is not null then
    if r.mentor_id <> auth.uid() or not public.is_active_mentor(auth.uid()) then raise exception 'NOT_ALLOWED' using errcode = '42501'; end if;
    select full_name into v_name from public.mentors where user_id = r.mentor_id;
  else
    select * into v_school from public.schools where id = r.school_id and owner_id = auth.uid() for update;
    if not found or not public.account_is_active(auth.uid()) then raise exception 'NOT_ALLOWED' using errcode = '42501'; end if;
    v_name := v_school.name;
  end if;
  if p_accept then
    select * into st from public.students where user_id = r.student_id for update;
    if not public.account_is_active(st.user_id) then raise exception 'STUDENT_SUSPENDED'; end if;
    if r.mentor_id is not null then
      if st.consent_status = 'pending' then raise exception 'CONSENT_PENDING'; end if;
      if st.mentor_id is not null and public.is_active_mentor(st.mentor_id) then raise exception 'STUDENT_HAS_MENTOR'; end if;
      -- The rule that a school's teacher only has that school's students is checked by the table itself.
      update public.students set mentor_id = r.mentor_id, linked_at = now() where user_id = r.student_id;
    else
      if v_school.status <> 'active' then raise exception 'SCHOOL_NOT_ACTIVE'; end if;
      if st.school_id is not null then raise exception 'STUDENT_HAS_SCHOOL'; end if;
      if (select count(*) from public.students where school_id = v_school.id) >= v_school.student_limit then raise exception 'YOUR_SCHOOL_FULL'; end if;
      update public.students set school_id = v_school.id where user_id = r.student_id;
    end if;
  end if;
  update public.link_requests set status = case when p_accept then 'accepted' else 'declined' end, decided_at = now() where id = p_id;
  perform public.live_notify(array[r.student_id],
    v_name || case when p_accept and r.mentor_id is not null then ' is now your mentor.' when p_accept then ' has added you as a student.'
      else ' could not accept your request. You can ask someone else.' end,
    '/dashboard?section=' || case when r.mentor_id is null then 'school' else 'mentor' end);
end $$;

revoke execute on function public.new_mentor_code(), public.link_need_student(), public.link_pattern(text), public.link_check_limit()
  from public, anon, authenticated;
revoke execute on function public.find_schools(text), public.find_mentors(text, uuid), public.request_school(uuid), public.request_mentor(uuid),
  public.my_link_requests(), public.cancel_link_request(uuid), public.incoming_link_requests(), public.answer_link_request(uuid, boolean)
  from public, anon;
grant execute on function public.find_schools(text), public.find_mentors(text, uuid), public.request_school(uuid), public.request_mentor(uuid),
  public.my_link_requests(), public.cancel_link_request(uuid), public.incoming_link_requests(), public.answer_link_request(uuid, boolean)
  to authenticated, service_role;
notify pgrst, 'reload schema';
