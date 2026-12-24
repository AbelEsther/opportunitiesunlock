-- Mentors ask for students. A mentor can ask for one student by full name or student number, or offer to take a number of
-- students for a period, with the days and times they are free. An administrator of their group decides: one of the school's or
-- organisation's admins, or for everyone else an Opportunities Unlock administrator. A student shows on the mentor's page only
-- after that. Apply this once, exactly as it is, as a new migration, after live-duels.sql.

create table public.mentor_asks (
  id uuid primary key default gen_random_uuid(),
  mentor_id uuid not null references public.mentors(user_id) on delete cascade,
  kind text not null check (kind in ('student', 'places')),
  student_id uuid references public.students(user_id) on delete cascade,
  places integer check (places between 1 and 100),
  from_day date, until_day date, days text[] not null default '{}', times text[] not null default '{}', hours integer check (hours between 1 and 40),
  note text check (char_length(note) <= 500),
  status text not null default 'pending' check (status in ('pending', 'approved', 'declined', 'cancelled', 'done')),
  created_at timestamptz not null default now(), decided_at timestamptz,
  decided_by uuid references auth.users(id) on delete set null, reason text check (char_length(reason) <= 1000),
  check ((kind = 'student') = (student_id is not null)), check (kind = 'student' or (places is not null and from_day is not null and until_day >= from_day and hours is not null))
);
create index mentor_asks_mentor_idx on public.mentor_asks (mentor_id, created_at desc);
create index mentor_asks_student_idx on public.mentor_asks (student_id);
-- The students given to a mentor for an offer of places.
create table public.mentor_ask_given (
  ask_id uuid not null references public.mentor_asks(id) on delete cascade, student_id uuid not null references public.students(user_id) on delete cascade,
  at timestamptz not null default now(), primary key (ask_id, student_id)
);
create index mentor_ask_given_student_idx on public.mentor_ask_given (student_id);
revoke all on public.mentor_asks, public.mentor_ask_given from public, anon, authenticated;
grant all on public.mentor_asks, public.mentor_ask_given to service_role;
alter table public.mentor_asks enable row level security; alter table public.mentor_ask_given enable row level security;

create function public.ask_tell_admins(p_mentor uuid, p_text text) returns void language sql security definer set search_path = public as $$
  -- Our own administrators see a number beside Mentor requests. A school's admins are told here.
  select public.live_notify(public.school_admin_ids(public.mentor_school(p_mentor)), (select full_name from public.mentors where user_id = p_mentor) || p_text, '/dashboard?section=requests')
$$;
create function public.mentor_ask_student(p_who text, p_note text default null) returns void language plpgsql security definer set search_path = public as $$
declare v_who text := lower(regexp_replace(btrim(coalesce(p_who, '')), '\s+', ' ', 'g')); v uuid[]; v_school uuid := public.mentor_school(auth.uid());
begin
  if not public.is_active_mentor(auth.uid()) then raise exception 'NOT_ALLOWED' using errcode = '42501'; end if;
  if length(coalesce(p_note, '')) > 500 then raise exception 'INVALID_NOTE'; end if;
  perform pg_advisory_xact_lock(hashtext('mentor_ask:' || auth.uid()));
  if (select count(*) from public.mentor_asks where mentor_id = auth.uid() and kind = 'student' and created_at > now() - interval '1 day') >= 20 then raise exception 'ASK_LIMIT'; end if;
  if length(v_who) not between 1 and 100 then raise exception 'ASK_NOT_FOUND'; end if;
  v := array(select s.user_id from public.students s where s.school_id is not distinct from v_school and s.review_status = 'approved' and public.account_is_active(s.user_id)
    and case when v_who ~ '^\d{1,8}$' then s.member_number = v_who::integer else lower(regexp_replace(btrim(s.full_name), '\s+', ' ', 'g')) = v_who end limit 2);
  if cardinality(v) = 0 then raise exception 'ASK_NOT_FOUND'; end if;
  if cardinality(v) > 1 then raise exception 'ASK_USE_NUMBER'; end if;
  if exists (select 1 from public.students where user_id = v[1] and mentor_id = auth.uid()) then raise exception 'ASK_YOURS_ALREADY'; end if;
  if exists (select 1 from public.mentor_asks where mentor_id = auth.uid() and student_id = v[1] and status = 'pending') then raise exception 'ASK_WAITING'; end if;
  insert into public.mentor_asks (mentor_id, kind, student_id, note) values (auth.uid(), 'student', v[1], nullif(btrim(p_note), ''));
  perform public.ask_tell_admins(auth.uid(), ' has asked to mentor a student. Check the request.');
end $$;
create function public.mentor_ask_places(p jsonb) returns void language plpgsql security definer set search_path = public as $$
declare v_from date; v_until date; v_days text[] := array(select jsonb_array_elements_text(coalesce(p -> 'days', '[]'::jsonb))); v_times text[] := array(select jsonb_array_elements_text(coalesce(p -> 'times', '[]'::jsonb)));
begin
  if not public.is_active_mentor(auth.uid()) then raise exception 'NOT_ALLOWED' using errcode = '42501'; end if;
  if coalesce(p ->> 'places', '') !~ '^\d{1,3}$' or (p ->> 'places')::integer not between 1 and 100 then raise exception 'ASK_PLACES'; end if;
  if coalesce(p ->> 'hours', '') !~ '^\d{1,2}$' or (p ->> 'hours')::integer not between 1 and 40 then raise exception 'ASK_HOURS'; end if;
  if coalesce(p ->> 'from', '') !~ '^\d{4}-\d\d-\d\d$' or coalesce(p ->> 'until', '') !~ '^\d{4}-\d\d-\d\d$' then raise exception 'ASK_PERIOD'; end if;
  v_from := (p ->> 'from')::date; v_until := (p ->> 'until')::date;
  if v_until < v_from or v_until < (now() at time zone 'Africa/Lagos')::date or v_until > (now() at time zone 'Africa/Lagos')::date + 731 then raise exception 'ASK_PERIOD'; end if;
  if cardinality(v_days) not between 1 and 7 or not v_days <@ array['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday']
    or cardinality(v_times) not between 1 and 5 or exists (select 1 from unnest(v_times) x where length(x) not between 2 and 60) then raise exception 'ASK_WHEN'; end if;
  if length(coalesce(p ->> 'note', '')) > 500 then raise exception 'INVALID_NOTE'; end if;
  perform pg_advisory_xact_lock(hashtext('mentor_ask:' || auth.uid()));
  if exists (select 1 from public.mentor_asks where mentor_id = auth.uid() and kind = 'places' and status in ('pending', 'approved') and until_day >= (now() at time zone 'Africa/Lagos')::date) then raise exception 'ASK_OPEN_ALREADY'; end if;
  insert into public.mentor_asks (mentor_id, kind, places, from_day, until_day, days, times, hours, note)
  values (auth.uid(), 'places', (p ->> 'places')::integer, v_from, v_until, v_days, v_times, (p ->> 'hours')::integer, nullif(btrim(p ->> 'note'), ''));
  perform public.ask_tell_admins(auth.uid(), ' is ready to mentor more students. Choose who to give them.');
end $$;
create function public.mentor_ask_cancel(p_id uuid) returns void language plpgsql security definer set search_path = public as $$
begin
  update public.mentor_asks set status = 'cancelled', decided_at = now() where id = p_id and mentor_id = auth.uid() and (status = 'pending' or (status = 'approved' and kind = 'places'));
  if not found then raise exception 'ASK_DECIDED'; end if;
end $$;

-- What both sides see. The mentor sees a student's preferred name only, as on the rest of their page.
create function public.ask_shown(a public.mentor_asks, p_admin boolean) returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('id', a.id, 'kind', a.kind, 'status', case when a.kind = 'places' and a.status in ('pending', 'approved') and a.until_day < (now() at time zone 'Africa/Lagos')::date then 'over' else a.status end,
    'created_at', a.created_at, 'decided_at', a.decided_at, 'reason', a.reason, 'note', a.note, 'places', a.places, 'from_day', a.from_day, 'until_day', a.until_day, 'days', a.days, 'times', a.times, 'hours', a.hours,
    'given', (select coalesce(jsonb_agg(case when p_admin then s.full_name else s.preferred_name end || coalesce(' (' || lpad(s.member_number::text, 3, '0') || ')', '') order by g.at), '[]'::jsonb) from public.mentor_ask_given g join public.students s on s.user_id = g.student_id where g.ask_id = a.id),
    'student', (select jsonb_build_object('name', case when p_admin then s.full_name else s.preferred_name end || coalesce(' (' || lpad(s.member_number::text, 3, '0') || ')', '')) || case when p_admin then jsonb_build_object('subjects', s.subjects, 'exam_year', s.exam_year,
        'consent', s.consent_status <> 'pending', 'mentor', (select full_name from public.mentors where user_id = s.mentor_id)) else '{}'::jsonb end from public.students s where s.user_id = a.student_id))
$$;
create function public.my_mentor_asks() returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(public.ask_shown(a, false) order by a.created_at desc), '[]'::jsonb) from (select * from public.mentor_asks where mentor_id = auth.uid() and public.account_is_active(auth.uid()) order by created_at desc limit 50) a
$$;
create function public.group_mentor_asks() returns jsonb language plpgsql stable security definer set search_path = public as $$
declare w record;
begin
  select * into w from public.request_checker();
  return (select coalesce(jsonb_agg(public.ask_shown(a, true) || jsonb_build_object('mentor', m.full_name || coalesce(' (' || lpad(m.member_number::text, 3, '0') || ')', ''), 'mentor_subjects', m.subjects,
      'mentor_students', (select count(*) from public.students o where o.mentor_id = m.user_id), 'mentor_limit', (select max_students from public.mentor_applications p where p.user_id = m.user_id)) order by a.created_at desc), '[]'::jsonb)
    from (select x.* from public.mentor_asks x where x.created_at > now() - interval '400 days' and public.mentor_school(x.mentor_id) is not distinct from w.v_school and public.is_active_mentor(x.mentor_id) order by x.created_at desc limit 500) a
    join public.mentors m on m.user_id = a.mentor_id);
end $$;
-- Students in this administrator's group who can have a mentor and have none.
create function public.group_free_students() returns jsonb language plpgsql stable security definer set search_path = public as $$
declare w record;
begin
  select * into w from public.request_checker();
  return (select coalesce(jsonb_agg(jsonb_build_object('id', s.user_id, 'name', s.full_name || coalesce(' (' || lpad(s.member_number::text, 3, '0') || ')', ''), 'subjects', s.subjects, 'exam_year', s.exam_year) order by s.full_name), '[]'::jsonb)
    from public.students s where s.school_id is not distinct from w.v_school and s.review_status = 'approved' and s.consent_status <> 'pending' and public.account_is_active(s.user_id)
      and (s.mentor_id is null or not public.is_active_mentor(s.mentor_id)));
end $$;

create function public.link_for_ask(p_student uuid, p_mentor uuid, p_school uuid) returns void language plpgsql security definer set search_path = public as $$
declare st public.students;
begin
  select * into st from public.students where user_id = p_student for update;
  if st.user_id is null or st.school_id is distinct from p_school then raise exception 'NOT_SAME_GROUP'; end if;
  if st.review_status <> 'approved' then raise exception 'STUDENT_NOT_REVIEWED'; end if;
  if st.consent_status = 'pending' then raise exception 'CONSENT_PENDING'; end if;
  if not public.account_is_active(p_student) then raise exception 'STUDENT_SUSPENDED'; end if;
  if not public.is_active_mentor(p_mentor) then raise exception 'MENTOR_NOT_APPROVED'; end if;
  if public.mentor_school(p_mentor) is distinct from p_school then raise exception 'NOT_SAME_GROUP'; end if;
  if st.mentor_id is not distinct from p_mentor then return; end if;
  update public.students set mentor_id = p_mentor, linked_at = now() where user_id = p_student;
  -- Anything the student was still waiting for is settled now.
  update public.link_requests set status = 'cancelled', decided_at = now() where student_id = p_student and mentor_id is not null and status = 'pending';
  perform public.tell_new_link(p_student, p_mentor);
end $$;
create function public.ask_for_group(p_id uuid, out a public.mentor_asks, out v_school uuid) language plpgsql security definer set search_path = public as $$
declare w record;
begin
  select * into w from public.request_checker(); v_school := w.v_school;
  select * into a from public.mentor_asks where id = p_id for update;
  if a.id is null or public.mentor_school(a.mentor_id) is distinct from w.v_school then raise exception 'NOT_ALLOWED' using errcode = '42501'; end if;
end $$;
-- approve links the student who was asked for, or agrees to an offer of places. decline can be taken back with pending.
create function public.decide_mentor_ask(p_id uuid, p_decision text, p_note text default null) returns void language plpgsql security definer set search_path = public as $$
declare x record; a public.mentor_asks; v_old text;
begin
  select * into x from public.ask_for_group(p_id); a := x.a; v_old := a.status;
  if p_decision is null or p_decision not in ('approve', 'decline', 'pending') then raise exception 'INVALID_DECISION'; end if;
  if length(coalesce(p_note, '')) > 1000 then raise exception 'INVALID_NOTE'; end if;
  if a.status = 'cancelled' then raise exception 'ASK_TAKEN_BACK'; end if;
  if a.status = 'done' or (a.kind = 'student' and a.status = 'approved') or (p_decision = 'pending' and a.status <> 'declined') then raise exception 'ASK_DECIDED'; end if;
  if p_decision = 'approve' and a.kind = 'student' then perform public.link_for_ask(a.student_id, a.mentor_id, x.v_school); end if;
  update public.mentor_asks set status = case p_decision when 'approve' then 'approved' when 'decline' then 'declined' else 'pending' end,
    decided_at = case when p_decision <> 'pending' then now() end, decided_by = case when p_decision <> 'pending' then auth.uid() end,
    reason = case when p_decision = 'decline' then nullif(btrim(p_note), '') end where id = a.id returning * into a;
  if a.status = v_old then return; end if;
  if p_decision = 'decline' then perform public.live_notify(array[a.mentor_id], 'An administrator did not approve your request for ' || case a.kind when 'student' then 'a student.' else 'more students.' end, '/dashboard?section=ask');
  elsif p_decision = 'approve' and a.kind = 'places' then perform public.live_notify(array[a.mentor_id], 'An administrator has approved your request for more students. They will show under My students as they are given to you.', '/dashboard?section=ask');
  end if;
  perform public.write_log('mentor_ask', a.mentor_id, jsonb_build_object('decision', jsonb_build_array(v_old, a.status)), public.log_label(a.mentor_id) || case when a.kind = 'student' then ' asking for ' || public.log_label(a.student_id) else ' offering ' || a.places || ' places' end);
end $$;
create function public.give_for_ask(p_id uuid, p_students uuid[]) returns void language plpgsql security definer set search_path = public as $$
declare x record; a public.mentor_asks; v uuid; v_given integer;
begin
  select * into x from public.ask_for_group(p_id); a := x.a;
  if a.kind <> 'places' or a.status not in ('pending', 'approved') then raise exception 'ASK_DECIDED'; end if;
  if a.until_day < (now() at time zone 'Africa/Lagos')::date then raise exception 'ASK_OVER'; end if;
  select count(*) into v_given from public.mentor_ask_given where ask_id = a.id;
  if coalesce(cardinality(p_students), 0) < 1 then raise exception 'ASK_NOBODY'; end if;
  if (select count(distinct s) from unnest(p_students) s) + v_given > a.places then raise exception 'ASK_TOO_MANY'; end if;
  for v in select distinct s from unnest(p_students) s order by s loop
    if exists (select 1 from public.students where user_id = v and mentor_id is not null and mentor_id <> a.mentor_id and public.is_active_mentor(mentor_id)) then raise exception 'STUDENT_HAS_MENTOR'; end if;
    perform public.link_for_ask(v, a.mentor_id, x.v_school);
    insert into public.mentor_ask_given (ask_id, student_id) values (a.id, v) on conflict do nothing;
  end loop;
  select count(*) into v_given from public.mentor_ask_given where ask_id = a.id;
  update public.mentor_asks set status = case when v_given >= places then 'done' else 'approved' end, decided_at = now(), decided_by = auth.uid() where id = a.id;
end $$;

revoke execute on function public.ask_tell_admins(uuid, text), public.ask_shown(public.mentor_asks, boolean), public.link_for_ask(uuid, uuid, uuid), public.ask_for_group(uuid) from public, anon, authenticated;
revoke execute on function public.mentor_ask_student(text, text), public.mentor_ask_places(jsonb), public.mentor_ask_cancel(uuid), public.my_mentor_asks(), public.group_mentor_asks(), public.group_free_students(),
  public.decide_mentor_ask(uuid, text, text), public.give_for_ask(uuid, uuid[]) from public, anon;
grant execute on function public.mentor_ask_student(text, text), public.mentor_ask_places(jsonb), public.mentor_ask_cancel(uuid), public.my_mentor_asks(), public.group_mentor_asks(), public.group_free_students(),
  public.decide_mentor_ask(uuid, text, text), public.give_for_ask(uuid, uuid[]) to authenticated, service_role;
notify pgrst, 'reload schema';
