-- Groups and chats. Everyone belongs to one group: their school, their organisation, or Opportunities Unlock. People can message
-- others in their own group only, and never see a name from another group. Administrators can read every chat, and each time
-- one opens a chat it is recorded. A school or organisation has one or two admins, and as many mentors as it wants.
-- Apply this once, exactly as it is, as a new migration, after super-admin.sql.

-- Schools and organisations --------------------------------------------------
alter table public.schools add column kind text not null default 'school' check (kind in ('school', 'organisation'));

-- The second admin. The first one is schools.owner_id, so there are never more than two, and never none.
create table public.school_admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  school_id uuid not null unique references public.schools(id) on delete cascade,
  full_name text not null check (char_length(btrim(full_name)) between 2 and 100),
  created_at timestamptz not null default now()
);
create table public.school_admin_invites (
  school_id uuid primary key references public.schools(id) on delete cascade,
  email text not null check (email = lower(email) and char_length(email) between 5 and 255),
  created_at timestamptz not null default now()
);
create index school_admin_invites_email_idx on public.school_admin_invites (email);
-- Closed on purpose: only the functions below read or write these.
revoke all on public.school_admins, public.school_admin_invites from public, anon, authenticated;
grant all on public.school_admins, public.school_admin_invites to service_role;
alter table public.school_admins enable row level security;
alter table public.school_admin_invites enable row level security;

-- When a second admin is removed, or their school is deleted, their account goes back to having no type.
create function public.forget_school_admin() returns trigger language plpgsql security definer set search_path = public as $$
begin
  delete from public.user_roles where user_id = old.user_id and role = 'school';
  return null;
end $$;
create trigger school_admins_forget after delete on public.school_admins for each row execute function public.forget_school_admin();

-- The main admin of the school this person runs. For everyone else it is their own ID, which owns nothing.
create function public.my_school_owner() returns uuid language sql stable security definer set search_path = public as $$
  select coalesce((select s.owner_id from public.school_admins a join public.schools s on s.id = a.school_id where a.user_id = auth.uid()), auth.uid())
$$;
alter policy "School reads own record, admins read all" on public.schools using (
  (owner_id = (select public.my_school_owner()) and (select public.account_is_active((select auth.uid()))))
  or (select public.has_role((select auth.uid()), 'admin')));
alter policy "Teacher reads own row, school its own, admins all" on public.school_teachers using (
  (mentor_id = (select auth.uid()) and (select public.account_is_active((select auth.uid()))))
  or (select public.has_role((select auth.uid()), 'admin'))
  or school_id in (select s.id from public.schools s where s.owner_id = (select public.my_school_owner())));

-- The same as before, except that either admin of a school can use them.
CREATE OR REPLACE FUNCTION public.answer_link_request(p_id uuid, p_accept boolean)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare r public.link_requests%rowtype; st public.students%rowtype; v_school public.schools%rowtype; v_name text;
begin
  if auth.uid() is null then raise exception 'NOT_SIGNED_IN' using errcode = '28000'; end if;
  select * into r from public.link_requests where id = p_id and status = 'pending' for update;
  if not found then raise exception 'REQUEST_GONE'; end if;
  if r.mentor_id is not null then
    if r.mentor_id <> auth.uid() or not public.is_active_mentor(auth.uid()) then raise exception 'NOT_ALLOWED' using errcode = '42501'; end if;
    select full_name into v_name from public.mentors where user_id = r.mentor_id;
  else
    select * into v_school from public.schools where id = r.school_id and owner_id = public.my_school_owner() for update;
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
end $function$;
CREATE OR REPLACE FUNCTION public.incoming_link_requests()
 RETURNS TABLE(id uuid, name text, subjects text[], exam_year integer, created_at timestamp with time zone)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select r.id, case when r.mentor_id is null then st.full_name else st.preferred_name end, st.subjects, st.exam_year, r.created_at
  from public.link_requests r join public.students st on st.user_id = r.student_id
  where r.status = 'pending' and public.account_is_active(st.user_id) and (
    (r.mentor_id = auth.uid() and public.is_active_mentor(auth.uid()) and st.consent_status <> 'pending')
    or (st.school_id is null and exists (select 1 from public.schools s where s.id = r.school_id and s.owner_id = public.my_school_owner()
        and s.status = 'active' and public.account_is_active(auth.uid())))
  )
  order by r.created_at
$function$;
CREATE OR REPLACE FUNCTION public.request_class_for_group(p_subject text, p_topic text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare v_id uuid; v_subject text := btrim(coalesce(p_subject, '')); v_topic text := regexp_replace(btrim(coalesce(p_topic, '')), '\s+', ' ', 'g');
begin
  if auth.uid() is null then raise exception 'NOT_SIGNED_IN' using errcode = '28000'; end if;
  if not (public.is_active_mentor(auth.uid()) or (public.account_is_active(auth.uid())
    and exists (select 1 from public.schools where owner_id = public.my_school_owner() and status = 'active'))) then
    raise exception 'NOT_ALLOWED' using errcode = '42501';
  end if;
  if length(v_subject) not between 2 and 60 or length(v_topic) not between 2 and 120 then raise exception 'INVALID_TOPIC'; end if;
  if (select count(*) from public.class_request_askers a join public.live_requests r on r.id = a.request_id
      where a.user_id = auth.uid() and not r.closed) >= 20 then raise exception 'TOO_MANY_REQUESTS'; end if;
  insert into public.live_requests (subject, topic) values (v_subject, v_topic) on conflict do nothing;
  select id into v_id from public.live_requests where subject = v_subject and lower(topic) = lower(v_topic) and not closed;
  insert into public.class_request_askers (request_id, user_id) values (v_id, auth.uid()) on conflict do nothing;
end $function$;
CREATE OR REPLACE FUNCTION public.school_add_teachers(p_teachers jsonb)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare v_school public.schools%rowtype; v_used integer; t jsonb;
begin
  if auth.uid() is null or not public.has_role(auth.uid(), 'school') then
    raise exception 'NOT_ALLOWED' using errcode = '42501';
  end if;
  select * into v_school from public.schools where owner_id = public.my_school_owner() for update;
  if not found or v_school.status <> 'active' then raise exception 'SCHOOL_NOT_ACTIVE'; end if;
  if jsonb_typeof(p_teachers) is distinct from 'array' or jsonb_array_length(p_teachers) not between 1 and 500 then
    raise exception 'INVALID_LIST';
  end if;
  for t in select * from jsonb_array_elements(p_teachers) loop
    if jsonb_typeof(t -> 'subjects') is distinct from 'array' then raise exception 'INVALID_LIST'; end if;
    insert into public.school_teacher_invites (school_id, email, full_name, subjects)
    values (v_school.id, lower(btrim(t ->> 'email')), btrim(t ->> 'name'),
      (select array_agg(distinct btrim(x)) from jsonb_array_elements_text(t -> 'subjects') x))
    on conflict (school_id, email) do update set full_name = excluded.full_name, subjects = excluded.subjects;
  end loop;
  -- Someone who already teaches at this school does not need an invitation as well.
  delete from public.school_teacher_invites i using public.school_teachers st, public.profiles p
  where i.school_id = v_school.id and st.school_id = v_school.id and st.status = 'approved'
    and p.user_id = st.mentor_id and lower(p.email) = i.email;
  select (select count(*) from public.school_teachers where school_id = v_school.id and status <> 'removed')
       + (select count(*) from public.school_teacher_invites where school_id = v_school.id) into v_used;
  if v_used > v_school.teacher_limit then raise exception 'SCHOOL_FULL'; end if;
  return jsonb_array_length(p_teachers);
end $function$;
CREATE OR REPLACE FUNCTION public.school_assign_student(p_student_id uuid, p_mentor_id uuid DEFAULT NULL::uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_uid uuid := auth.uid();
  v_school public.schools%rowtype;
  v_consent public.consent_status;
  v_mentor uuid;
begin
  if v_uid is null or not public.has_role(v_uid, 'school') then
    raise exception 'NOT_ALLOWED' using errcode = '42501';
  end if;
  select * into v_school from public.schools where owner_id = public.my_school_owner() for update;
  if not found then
    raise exception 'NOT_FOUND';
  end if;
  select consent_status, mentor_id into v_consent, v_mentor from public.students
  where user_id = p_student_id and school_id = v_school.id for update;
  if not found then
    raise exception 'NOT_FOUND';
  end if;
  if v_mentor is not null and not exists (
    select 1 from public.school_teachers where mentor_id = v_mentor and school_id = v_school.id
  ) then
    raise exception 'HAS_OTHER_MENTOR';
  end if;
  if p_mentor_id is null then
    update public.students set mentor_id = null, linked_at = null where user_id = p_student_id;
    return;
  end if;
  if v_school.status <> 'active' then
    raise exception 'SCHOOL_NOT_ACTIVE';
  end if;
  if v_consent = 'pending' then
    raise exception 'CONSENT_PENDING';
  end if;
  if not public.account_is_active(p_student_id) then
    raise exception 'STUDENT_SUSPENDED';
  end if;
  if not exists (
    select 1 from public.school_teachers
    where mentor_id = p_mentor_id and school_id = v_school.id and status = 'approved'
  ) or not public.is_active_mentor(p_mentor_id) then
    raise exception 'TEACHER_NOT_APPROVED';
  end if;
  update public.students set mentor_id = p_mentor_id, linked_at = now() where user_id = p_student_id;
end; $function$;
CREATE OR REPLACE FUNCTION public.school_list_invites()
 RETURNS TABLE(email text, full_name text, subjects text[])
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select i.email, i.full_name, i.subjects
  from public.school_teacher_invites i join public.schools s on s.id = i.school_id
  where s.owner_id = public.my_school_owner() and s.status = 'active' and public.has_role(auth.uid(), 'school')
  order by i.full_name
$function$;
CREATE OR REPLACE FUNCTION public.school_list_students()
 RETURNS TABLE(student_id uuid, full_name text, preferred_name text, subjects text[], exam_year integer, consent_status consent_status, teacher_id uuid, teacher_name text)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select st.user_id, st.full_name, st.preferred_name, st.subjects, st.exam_year, st.consent_status, st.mentor_id, m.full_name
  from public.schools s
  join public.students st on st.school_id = s.id
  left join public.mentors m on m.user_id = st.mentor_id
  where s.owner_id = public.my_school_owner()
    and s.status = 'active'
    and public.has_role(auth.uid(), 'school')
  order by st.full_name
$function$;
CREATE OR REPLACE FUNCTION public.school_list_teachers()
 RETURNS TABLE(mentor_id uuid, full_name text, subjects text[], status school_teacher_status, joined_at timestamp with time zone)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select t.mentor_id, m.full_name, m.subjects, t.status, t.created_at
  from public.schools s
  join public.school_teachers t on t.school_id = s.id
  join public.mentors m on m.user_id = t.mentor_id
  where s.owner_id = public.my_school_owner()
    and s.status = 'active'
    and public.has_role(auth.uid(), 'school')
  order by m.full_name
$function$;
CREATE OR REPLACE FUNCTION public.school_new_code(p_kind text)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_uid uuid := auth.uid();
  v_code text;
begin
  if v_uid is null or not public.has_role(v_uid, 'school') then
    raise exception 'NOT_ALLOWED' using errcode = '42501';
  end if;
  if p_kind = 'student' then
    v_code := public.new_school_code('S');
    update public.schools set student_code = v_code where owner_id = public.my_school_owner();
  elsif p_kind = 'teacher' then
    v_code := public.new_school_code('T');
    update public.schools set teacher_code = v_code where owner_id = public.my_school_owner();
  else
    raise exception 'INVALID_KIND';
  end if;
  if not found then
    raise exception 'NOT_FOUND';
  end if;
  return v_code;
end; $function$;
CREATE OR REPLACE FUNCTION public.school_numbers()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select coalesce(jsonb_object_agg(x.id, x.n), '{}'::jsonb) from (
    select st.user_id as id, st.member_number as n from public.schools s join public.students st on st.school_id = s.id
    where s.owner_id = public.my_school_owner() and s.status = 'active' and public.account_is_active(auth.uid())
    union all
    select m.user_id, m.member_number from public.schools s join public.school_teachers t on t.school_id = s.id and t.status <> 'removed'
    join public.mentors m on m.user_id = t.mentor_id
    where s.owner_id = public.my_school_owner() and s.status = 'active' and public.account_is_active(auth.uid())) x
  where x.n is not null
$function$;
CREATE OR REPLACE FUNCTION public.school_remove_invite(p_email text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if auth.uid() is null or not public.has_role(auth.uid(), 'school') then
    raise exception 'NOT_ALLOWED' using errcode = '42501';
  end if;
  delete from public.school_teacher_invites
  where email = lower(btrim(p_email)) and school_id = (select id from public.schools where owner_id = public.my_school_owner());
end $function$;
CREATE OR REPLACE FUNCTION public.school_review_teacher(p_mentor_id uuid, p_decision school_teacher_status)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_uid uuid := auth.uid();
  v_school public.schools%rowtype;
  v_current public.school_teacher_status;
begin
  if v_uid is null or not public.has_role(v_uid, 'school') then
    raise exception 'NOT_ALLOWED' using errcode = '42501';
  end if;
  if p_decision is null or p_decision = 'pending' then
    raise exception 'INVALID_DECISION';
  end if;
  select * into v_school from public.schools where owner_id = public.my_school_owner() for update;
  if not found then
    raise exception 'NOT_FOUND';
  end if;
  select status into v_current from public.school_teachers
  where mentor_id = p_mentor_id and school_id = v_school.id for update;
  if not found then
    raise exception 'NOT_FOUND';
  end if;

  if p_decision = 'removed' then
    update public.school_teachers set status = 'removed' where mentor_id = p_mentor_id;
    update public.students set mentor_id = null, linked_at = null where mentor_id = p_mentor_id;
    return;
  end if;

  if v_school.status <> 'active' then
    raise exception 'SCHOOL_NOT_ACTIVE';
  end if;
  if not public.account_is_active(p_mentor_id) then
    raise exception 'TEACHER_SUSPENDED';
  end if;
  if exists (select 1 from public.mentors where user_id = p_mentor_id and status = 'declined') then
    raise exception 'TEACHER_DECLINED';
  end if;
  if v_current <> 'approved'
     and (select count(*) from public.school_teachers where school_id = v_school.id and status = 'approved') >= v_school.teacher_limit then
    raise exception 'SCHOOL_FULL';
  end if;
  update public.school_teachers set status = 'approved' where mentor_id = p_mentor_id;
  update public.mentors set status = 'approved', reviewed_at = now(), reviewed_by = v_uid
  where user_id = p_mentor_id and status = 'pending';
end; $function$;

create function public.school_admin_team() returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('main', s.contact_name, 'i_am_main', s.owner_id = auth.uid(), 'second', a.full_name,
    'second_email', (select email from public.profiles where user_id = a.user_id), 'invited', i.email)
  from public.schools s left join public.school_admins a on a.school_id = s.id left join public.school_admin_invites i on i.school_id = s.id
  where s.owner_id = public.my_school_owner() and public.account_is_active(auth.uid())
$$;
-- Only the main admin can add or remove the second one.
create function public.school_invite_admin(p_email text) returns void language plpgsql security definer set search_path = public as $$
declare v_email text := lower(btrim(coalesce(p_email, ''))); v_school uuid;
begin
  select id into v_school from public.schools where owner_id = auth.uid() and status = 'active' and public.account_is_active(auth.uid()) for update;
  if v_school is null then raise exception 'NOT_ALLOWED' using errcode = '42501'; end if;
  if v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' or length(v_email) > 255 then raise exception 'INVALID_EMAIL'; end if;
  if exists (select 1 from public.school_admins where school_id = v_school) then raise exception 'TWO_ADMINS_ALREADY'; end if;
  if exists (select 1 from auth.users u join public.user_roles r on r.user_id = u.id where lower(u.email) = v_email) then raise exception 'INVITE_OTHER_TYPE'; end if;
  insert into public.school_admin_invites (school_id, email) values (v_school, v_email)
  on conflict (school_id) do update set email = excluded.email, created_at = now();
end $$;
create function public.school_remove_admin() returns void language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.schools where owner_id = auth.uid()) then raise exception 'NOT_ALLOWED' using errcode = '42501'; end if;
  delete from public.school_admin_invites where school_id in (select id from public.schools where owner_id = auth.uid());
  delete from public.school_admins where school_id in (select id from public.schools where owner_id = auth.uid());
end $$;
create function public.my_school_admin_invite() returns text language sql stable security definer set search_path = public as $$
  select s.name from public.school_admin_invites i join public.schools s on s.id = i.school_id
  where i.email = public.verified_email() and s.status = 'active' and not exists (select 1 from public.user_roles where user_id = auth.uid())
  order by i.created_at desc limit 1
$$;
create function public.accept_school_admin_invite(p_full_name text) returns void language plpgsql security definer set search_path = public as $$
declare v_school uuid;
begin
  if auth.uid() is null then raise exception 'NOT_SIGNED_IN' using errcode = '28000'; end if;
  if exists (select 1 from public.profiles where user_id = auth.uid() and suspended) then raise exception 'ACCOUNT_SUSPENDED'; end if;
  if exists (select 1 from public.user_roles where user_id = auth.uid()) then raise exception 'ACCOUNT_HAS_OTHER_TYPE'; end if;
  if char_length(btrim(coalesce(p_full_name, ''))) not between 2 and 100 then raise exception 'INVALID_FULL_NAME'; end if;
  select s.id into v_school from public.school_admin_invites i join public.schools s on s.id = i.school_id
  where i.email = public.verified_email() and s.status = 'active' order by i.created_at desc limit 1 for update of i;
  if v_school is null then raise exception 'INVITE_GONE'; end if;
  insert into public.profiles (user_id, email) values (auth.uid(), public.verified_email()) on conflict (user_id) do nothing;
  insert into public.user_roles (user_id, role) values (auth.uid(), 'school');
  insert into public.school_admins (user_id, school_id, full_name) values (auth.uid(), v_school, btrim(p_full_name));
  delete from public.school_admin_invites where school_id = v_school;
end $$;

-- As before, for an organisation too.
create or replace function public.register_checked_school(p jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_kind text := coalesce(p ->> 'kind', 'school');
  v_address text := btrim(coalesce(p ->> 'address', '')); v_phone text := btrim(coalesce(p ->> 'school_phone', ''));
  v_website text := nullif(btrim(coalesce(p ->> 'website', '')), ''); v_number text := nullif(btrim(coalesce(p ->> 'approval_number', '')), '');
begin
  if v_kind not in ('school', 'organisation') then raise exception 'INVALID_SCHOOL_DETAILS'; end if;
  if (v_kind = 'school' and coalesce(p ->> 'contact_role', '') not in ('Owner or proprietor', 'Principal or head teacher', 'Vice principal', 'School administrator'))
    or (v_kind = 'organisation' and coalesce(p ->> 'contact_role', '') not in ('Founder or director', 'Programme manager or coordinator', 'Administrator')) then
    raise exception 'SCHOOL_LEADERS_ONLY';
  end if;
  if (p ->> 'declared') is distinct from 'true' then raise exception 'SCHOOL_NOT_DECLARED'; end if;
  if length(v_address) not between 5 and 200 then raise exception 'INVALID_ADDRESS'; end if;
  if v_phone !~ '^\+?[0-9][0-9 \-]{6,18}$' then raise exception 'INVALID_PHONE'; end if;
  if regexp_replace(v_phone, '\D', '', 'g') = regexp_replace(coalesce(p ->> 'phone', ''), '\D', '', 'g') then raise exception 'SAME_PHONE'; end if;
  if length(v_website) > 200 or length(v_number) > 60 then raise exception 'INVALID_SCHOOL_DETAILS'; end if;
  perform public.register_school(p ->> 'name', p ->> 'town', p ->> 'state', p ->> 'contact_name', p ->> 'contact_role', p ->> 'phone');
  update public.schools set address = v_address, school_phone = v_phone, website = v_website, approval_number = v_number, declared_at = now(), kind = v_kind
  where owner_id = auth.uid();
end $$;

-- Names stay inside a group --------------------------------------------------
-- The group of a mentor: their school, or null for Opportunities Unlock.
create function public.mentor_school(p_mentor uuid) returns uuid language sql stable security definer set search_path = public as $$
  select school_id from public.school_teachers where mentor_id = p_mentor and status = 'approved'
$$;
-- As before, but a student finds only mentors in their own group.
create or replace function public.find_mentors(p_search text default null, p_school uuid default null)
returns table (id uuid, name text, subjects text[], school_id uuid, school text)
language plpgsql stable security definer set search_path = public as $$
declare v_code text := upper(regexp_replace(coalesce(p_search, ''), '[^A-Za-z0-9]', '', 'g')); v_mine uuid;
begin
  perform public.live_need_student();
  select st.school_id into v_mine from public.students st where st.user_id = auth.uid();
  if p_school is null and length(btrim(coalesce(p_search, ''))) < 3 then return; end if;
  if p_school is not null and p_school is distinct from v_mine then return; end if;
  return query select m.user_id, m.full_name, m.subjects, s.id, s.name
    from public.mentors m left join public.schools s on s.id = public.mentor_school(m.user_id)
    where public.is_active_mentor(m.user_id) and s.id is not distinct from v_mine
      and (p_school is not null or m.mentor_code = v_code or m.full_name ilike public.link_pattern(p_search))
    order by m.full_name limit 100;
end $$;
create or replace function public.mentor_cards(p_ids uuid[]) returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', m.user_id, 'name', m.full_name, 'subjects', m.subjects, 'bio', m.bio, 'photo', a.photo)), '[]'::jsonb)
  from public.mentors m join public.mentor_applications a on a.user_id = m.user_id
  where m.user_id = any (p_ids[1:100]) and (m.user_id = auth.uid() or (public.is_active_mentor(m.user_id) and public.live_is_student()
    and exists (select 1 from public.students st where st.user_id = auth.uid()
      and (st.mentor_id = m.user_id or st.school_id is not distinct from public.mentor_school(m.user_id)))))
$$;
create or replace function public.request_mentor(p_mentor uuid) returns void
language plpgsql security definer set search_path = public as $$
declare v public.students%rowtype;
begin
  perform public.live_need_student();
  select * into v from public.students where user_id = auth.uid() for update;
  if v.mentor_id is not null and public.is_active_mentor(v.mentor_id) then raise exception 'HAS_MENTOR'; end if;
  perform public.link_check_limit();
  if not public.is_active_mentor(p_mentor) then raise exception 'MENTOR_NOT_FREE'; end if;
  if public.mentor_school(p_mentor) is distinct from v.school_id then raise exception 'JOIN_SCHOOL_FIRST'; end if;
  update public.link_requests set status = 'cancelled', decided_at = now()
  where student_id = auth.uid() and mentor_id is not null and status = 'pending';
  insert into public.link_requests (student_id, mentor_id) values (auth.uid(), p_mentor);
  perform public.live_notify(array[p_mentor], v.preferred_name || ' has asked you to be their mentor.', '/dashboard?section=students');
end $$;

-- Chats ---------------------------------------------------------------------
create table public.chats (
  id uuid primary key default gen_random_uuid(),
  number bigint generated always as identity unique,
  a uuid not null references auth.users(id) on delete cascade,
  -- Null when the other side is Opportunities Unlock, which any administrator can answer.
  b uuid references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  last_at timestamptz not null default now(),
  -- Who stopped the chat, if anyone did.
  stopped_by uuid references auth.users(id) on delete set null,
  check (b is null or a < b)
);
create unique index chats_pair on public.chats (a, b) where b is not null;
create unique index chats_team on public.chats (a) where b is null;
create index chats_b_idx on public.chats (b);
create table public.chat_messages (
  id bigint generated always as identity primary key,
  chat_id uuid not null references public.chats(id) on delete cascade,
  sender uuid references auth.users(id) on delete set null,
  from_team boolean not null default false,
  body text not null check (char_length(btrim(body)) between 1 and 2000),
  created_at timestamptz not null default now()
);
create index chat_messages_chat_idx on public.chat_messages (chat_id, id);
create index chat_messages_sender_idx on public.chat_messages (sender, created_at);
-- The last message each person has seen. Administrators share one place for the chats with Opportunities Unlock.
create table public.chat_reads (
  chat_id uuid not null references public.chats(id) on delete cascade,
  user_id uuid references auth.users(id) on delete cascade,
  last_id bigint not null
);
create unique index chat_reads_one on public.chat_reads (chat_id, user_id) nulls not distinct;
revoke all on public.chats, public.chat_messages, public.chat_reads from public, anon, authenticated;
grant all on public.chats, public.chat_messages, public.chat_reads to service_role;
alter table public.chats enable row level security;
alter table public.chat_messages enable row level security;
alter table public.chat_reads enable row level security;

-- Everyone who can take part in chats, or one of them. A null group is Opportunities Unlock. Students show the name they like to
-- be called and their number. Nobody's email is here except an administrator's, which only administrators are shown.
create function public.chat_people(p_id uuid default null) returns table (id uuid, kind text, school_id uuid, name text, full_name text)
language sql stable security definer set search_path = public as $$
  select s.user_id, 'student', s.school_id, s.preferred_name || coalesce(' (' || lpad(s.member_number::text, 3, '0') || ')', ''), s.full_name || coalesce(' (' || lpad(s.member_number::text, 3, '0') || ')', '')
  from public.students s join public.profiles p on p.user_id = s.user_id
  where (p_id is null or s.user_id = p_id) and s.review_status = 'approved' and s.consent_status <> 'pending' and not p.suspended
  union all
  select m.user_id, 'mentor', public.mentor_school(m.user_id), m.full_name, m.full_name
  from public.mentors m where (p_id is null or m.user_id = p_id) and public.is_active_mentor(m.user_id)
  union all
  select s.owner_id, 'school', s.id, s.contact_name, s.contact_name || ', ' || s.name
  from public.schools s join public.profiles p on p.user_id = s.owner_id where (p_id is null or s.owner_id = p_id) and s.status = 'active' and not p.suspended
  union all
  select a.user_id, 'school', s.id, a.full_name, a.full_name || ', ' || s.name
  from public.school_admins a join public.schools s on s.id = a.school_id join public.profiles p on p.user_id = a.user_id
  where (p_id is null or a.user_id = p_id) and s.status = 'active' and not p.suspended
  union all
  select r.user_id, 'admin', null, p.email, p.email from public.user_roles r join public.profiles p on p.user_id = r.user_id
  where (p_id is null or r.user_id = p_id) and r.role = 'admin' and not p.suspended
$$;
create function public.may_chat(p_a uuid, p_b uuid) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.chat_people(p_a) x cross join public.chat_people(p_b) y
    where x.id <> y.id and ((x.kind = 'admin' and y.kind = 'admin')
      or (x.kind <> 'admin' and y.kind <> 'admin' and x.school_id is not distinct from y.school_id)))
$$;
-- The person asking, or an error if they cannot take part. An administrator must have passed two-factor.
create function public.chat_me() returns table (id uuid, kind text, school_id uuid, name text) language plpgsql stable security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'NOT_SIGNED_IN' using errcode = '28000'; end if;
  return query select x.id, x.kind, x.school_id, x.name from public.chat_people(auth.uid()) x where x.kind <> 'admin' or public.has_role(auth.uid(), 'admin');
  if not found then raise exception 'CHATS_NOT_OPEN' using errcode = '42501'; end if;
end $$;

-- Who this person can write to. Administrators choose a group first. Everyone else gets only their own group.
create function public.chat_contacts(p_kind text, p_group uuid default null) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare me record;
begin
  select * into me from public.chat_me();
  if p_kind not in ('admin', 'mentor', 'student') then raise exception 'INVALID_CONTACT'; end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('id', x.id, 'name', case when me.kind in ('admin', 'school') then x.full_name else x.name end)
      order by lower(x.name), x.id), '[]'::jsonb)
    from public.chat_people() x where x.id <> me.id and case
      when me.kind = 'admin' then case when p_kind = 'admin' then (p_group is null and x.kind = 'admin') or (x.kind = 'school' and x.school_id = p_group)
        else x.kind = p_kind and x.school_id is not distinct from p_group end
      else x.school_id is not distinct from me.school_id and x.kind = case when p_kind = 'admin' then 'school' else p_kind end end);
end $$;
create function public.chat_groups() returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  perform public.need_admin(false);
  return (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'name', name) order by lower(name)), '[]'::jsonb) from public.schools where status = 'active');
end $$;

-- True if this person takes part in the chat. Every administrator takes part in the chats with Opportunities Unlock.
create function public.in_chat(c public.chats) returns boolean language sql stable security definer set search_path = public as $$
  select c.a = auth.uid() or c.b is not distinct from auth.uid() or (c.b is null and public.has_role(auth.uid(), 'admin'))
$$;
create function public.chat_send(p_chat uuid, p_to uuid, p_body text) returns uuid
language plpgsql security definer set search_path = public as $$
declare me record; c public.chats; v_admin boolean; v_body text := btrim(coalesce(p_body, '')); v_id bigint; v_to uuid; v_unread boolean;
begin
  select * into me from public.chat_me();
  v_admin := me.kind = 'admin';
  if char_length(v_body) not between 1 and 2000 then raise exception 'INVALID_REPLY'; end if;
  -- People who run a group may give out a phone number or a link. Mentors and students may not.
  if me.kind in ('student', 'mentor') and v_body ~* '([^\s@]+@[^\s@]+\.[a-z]{2,}|https?://|www\.|(\+?234|0)[ .-]?[789]([ .-]?\d){8,}|\+\d([ .-]?\d){8,})' then
    raise exception 'CHAT_HAS_CONTACT';
  end if;
  if (select count(*) from public.chat_messages where sender = auth.uid() and created_at > now() - interval '1 day') >= (case when me.kind = 'student' then 200 else 1000 end) then
    raise exception 'TOO_MANY_REPLIES';
  end if;
  if p_chat is not null then
    select * into c from public.chats where id = p_chat for update;
    if c.id is null or not public.in_chat(c) then raise exception 'NOT_ALLOWED' using errcode = '42501'; end if;
  else
    -- With no name, or from an administrator to anyone else, the other side is Opportunities Unlock.
    if p_to is null then
      if v_admin or (me.kind <> 'school' and me.school_id is not null) then raise exception 'INVALID_CONTACT'; end if;
      select * into c from public.chats where a = auth.uid() and b is null for update;
      if c.id is null then insert into public.chats (a) values (auth.uid()) returning * into c; end if;
    elsif v_admin and exists (select 1 from public.chat_people(p_to) x where x.kind <> 'admin') then
      select * into c from public.chats where a = p_to and b is null for update;
      if c.id is null then insert into public.chats (a) values (p_to) returning * into c; end if;
    else
      if not public.may_chat(auth.uid(), p_to) then raise exception 'INVALID_CONTACT'; end if;
      select * into c from public.chats where a = least(auth.uid(), p_to) and b = greatest(auth.uid(), p_to) for update;
      if c.id is null then
        if me.kind = 'student' and (select count(*) from public.chats x where (x.a = auth.uid() or x.b = auth.uid()) and x.created_at > now() - interval '1 day') >= 15 then
          raise exception 'TOO_MANY_CHATS';
        end if;
        insert into public.chats (a, b) values (least(auth.uid(), p_to), greatest(auth.uid(), p_to)) returning * into c;
      end if;
    end if;
  end if;
  if c.stopped_by is not null then raise exception 'CHAT_STOPPED'; end if;
  -- Checked every time, because someone may have left the group since.
  if c.b is not null and not public.may_chat(c.a, c.b) then raise exception 'INVALID_CONTACT'; end if;
  v_to := case when c.b is null then case when v_admin then c.a end when c.a = auth.uid() then c.b else c.a end;
  v_unread := exists (select 1 from public.chat_messages m where m.chat_id = c.id and m.sender is distinct from v_to
    and m.id > coalesce((select last_id from public.chat_reads r where r.chat_id = c.id and r.user_id is not distinct from v_to), 0));
  insert into public.chat_messages (chat_id, sender, from_team, body) values (c.id, auth.uid(), c.b is null and v_admin, v_body) returning id into v_id;
  update public.chats set last_at = now() where id = c.id;
  insert into public.chat_reads (chat_id, user_id, last_id) values (c.id, case when c.b is null and v_admin then null else auth.uid() end, v_id)
  on conflict (chat_id, user_id) do update set last_id = excluded.last_id;
  -- One notice until they look, not one for each message.
  if v_to is not null and not v_unread then
    perform public.live_notify(array[v_to], 'You have a new message from ' || case when c.b is null then 'Opportunities Unlock' else me.name end || '.',
      case when v_admin and c.b is not null then '/admin?section=inbox' else '/dashboard?section=messages' end);
  end if;
  return c.id;
end $$;

create function public.chat_name(p_id uuid) returns text language sql stable security definer set search_path = public as $$
  select coalesce((select name from public.chat_people(p_id) limit 1),
    (select preferred_name || coalesce(' (' || lpad(member_number::text, 3, '0') || ')', '') from public.students where user_id = p_id),
    (select full_name from public.mentors where user_id = p_id), (select contact_name from public.schools where owner_id = p_id), 'Someone')
$$;
create function public.chat_list() returns jsonb language plpgsql stable security definer set search_path = public as $$
declare me record; v_admin boolean;
begin
  select * into me from public.chat_me();
  v_admin := me.kind = 'admin';
  return (select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'team', c.b is null, 'last_at', c.last_at,
      'name', case when c.b is null and not v_admin then 'Opportunities Unlock' else public.chat_name(o.other) end,
      'kind', case when c.b is null and not v_admin then 'team' else (select x.kind from public.chat_people(o.other) x limit 1) end,
      'group', case when v_admin and c.b is null then coalesce((select h.name from public.chat_people(o.other) x join public.schools h on h.id = x.school_id limit 1), 'Opportunities Unlock') end,
      'last', left(l.body, 80), 'unread', (select count(*) from public.chat_messages m where m.chat_id = c.id
        and m.id > coalesce(r.last_id, 0) and case when c.b is null and v_admin then not m.from_team else m.sender is distinct from auth.uid() end),
      'stopped', case when c.stopped_by is null then null when c.stopped_by = auth.uid() then 'me' else 'them' end,
      'can_send', c.stopped_by is null and (c.b is null or public.may_chat(c.a, c.b))) order by c.last_at desc), '[]'::jsonb)
    from (select * from public.chats t where t.a = auth.uid() or t.b = auth.uid() or (v_admin and t.b is null) order by t.last_at desc limit 300) c
    cross join lateral (select case when c.b is null then c.a when c.a = auth.uid() then c.b else c.a end as other) o
    left join public.chat_reads r on r.chat_id = c.id and r.user_id is not distinct from case when c.b is null and v_admin then null else auth.uid() end
    left join lateral (select body from public.chat_messages m where m.chat_id = c.id order by m.id desc limit 1) l on true);
end $$;
-- The messages in a chat this person takes part in. Opening it marks them as read.
create function public.chat_open(p_chat uuid) returns jsonb language plpgsql security definer set search_path = public as $$
declare me record; c public.chats; v_admin boolean; v_last bigint;
begin
  select * into me from public.chat_me();
  v_admin := me.kind = 'admin';
  select * into c from public.chats where id = p_chat;
  if c.id is null or not public.in_chat(c) then raise exception 'NOT_ALLOWED' using errcode = '42501'; end if;
  select max(id) into v_last from public.chat_messages where chat_id = c.id;
  if v_last is not null then
    insert into public.chat_reads (chat_id, user_id, last_id) values (c.id, case when c.b is null and v_admin then null else auth.uid() end, v_last)
    on conflict (chat_id, user_id) do update set last_id = greatest(public.chat_reads.last_id, excluded.last_id);
  end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('id', m.id, 'body', m.body, 'at', m.created_at,
      'mine', case when c.b is null and v_admin then m.from_team else m.sender is not distinct from auth.uid() end,
      'by', case when m.from_team and v_admin then public.email_of(m.sender) end) order by m.id), '[]'::jsonb)
    from (select * from public.chat_messages where chat_id = c.id order by id desc limit 300) m);
end $$;
-- Either person can stop a chat between two people, and only that person can start it again.
create function public.chat_stop(p_chat uuid, p_stop boolean) returns void language plpgsql security definer set search_path = public as $$
begin
  perform public.chat_me();
  update public.chats set stopped_by = case when p_stop then auth.uid() end
  where id = p_chat and b is not null and (a = auth.uid() or b = auth.uid()) and (stopped_by is null or stopped_by = auth.uid());
  if not found then raise exception 'NOT_ALLOWED' using errcode = '42501'; end if;
end $$;
-- Goes to administrators as a safeguarding concern, with the number of the chat so that they can read it.
create function public.chat_report(p_chat uuid, p_text text) returns void language plpgsql security definer set search_path = public as $$
declare c public.chats; v_text text := btrim(coalesce(p_text, ''));
begin
  perform public.chat_me();
  select * into c from public.chats where id = p_chat;
  if c.id is null or c.b is null or not (c.a = auth.uid() or c.b = auth.uid()) then raise exception 'NOT_ALLOWED' using errcode = '42501'; end if;
  if char_length(v_text) not between 5 and 1800 then raise exception 'INVALID_REPLY'; end if;
  if (select count(*) from public.live_concerns where reporter_id = auth.uid() and created_at > now() - interval '1 day') >= 20 then raise exception 'TOO_MANY_REPORTS'; end if;
  insert into public.live_concerns (reporter_id, kind, body) values (auth.uid(), 'concern',
    'About chat ' || c.number || ', with ' || public.chat_name(case when c.a = auth.uid() then c.b else c.a end) || E'.\n\n' || v_text);
  perform public.live_notify(array(select user_id from public.user_roles where role = 'admin'), 'Someone has reported a chat.', '/admin?section=messages');
end $$;

-- For administrators: every chat between two people, except the chats administrators have with each other.
create function public.admin_chats() returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  perform public.need_admin(false);
  return (select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'number', c.number, 'a', public.chat_name(c.a), 'b', public.chat_name(c.b),
      'a_kind', ra.role, 'b_kind', rb.role, 'group', coalesce((select h.name from public.chat_people(c.a) x join public.schools h on h.id = x.school_id limit 1), 'Opportunities Unlock'),
      'last_at', c.last_at, 'messages', (select count(*) from public.chat_messages m where m.chat_id = c.id), 'stopped', c.stopped_by is not null) order by c.last_at desc), '[]'::jsonb)
    from (select x.* from public.chats x where x.b is not null and not exists (select 1 from public.user_roles r where r.role = 'admin' and r.user_id in (x.a, x.b))
      order by x.last_at desc limit 500) c
    left join public.user_roles ra on ra.user_id = c.a left join public.user_roles rb on rb.user_id = c.b);
end $$;
create function public.admin_read_chat(p_chat uuid) returns jsonb language plpgsql security definer set search_path = public as $$
declare c public.chats;
begin
  perform public.need_admin(false);
  select * into c from public.chats where id = p_chat and b is not null;
  if c.id is null or exists (select 1 from public.user_roles r where r.role = 'admin' and r.user_id in (c.a, c.b)) then raise exception 'NOT_ALLOWED' using errcode = '42501'; end if;
  if not exists (select 1 from public.admin_log where actor_id = auth.uid() and action = 'chat_read' and target_id = p_chat and at > now() - interval '30 minutes') then
    perform public.write_log('chat_read', p_chat, '{}'::jsonb, 'chat ' || c.number || ', between ' || coalesce(public.log_label(c.a), 'someone') || ' and ' || coalesce(public.log_label(c.b), 'someone'));
  end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('id', m.id, 'body', m.body, 'at', m.created_at, 'who', public.chat_name(m.sender), 'first', m.sender is not distinct from c.a) order by m.id), '[]'::jsonb)
    from (select * from public.chat_messages where chat_id = c.id order by id desc limit 1000) m);
end $$;

revoke execute on function public.forget_school_admin(), public.my_school_owner(), public.school_admin_team(), public.school_invite_admin(text),
  public.school_remove_admin(), public.my_school_admin_invite(), public.accept_school_admin_invite(text), public.mentor_school(uuid),
  public.chat_people(uuid), public.may_chat(uuid, uuid), public.chat_me(), public.chat_contacts(text, uuid), public.chat_groups(),
  public.in_chat(public.chats), public.chat_send(uuid, uuid, text), public.chat_name(uuid), public.chat_list(), public.chat_open(uuid),
  public.chat_stop(uuid, boolean), public.chat_report(uuid, text), public.admin_chats(), public.admin_read_chat(uuid) from public, anon, authenticated;
grant execute on function public.my_school_owner(), public.school_admin_team(), public.school_invite_admin(text), public.school_remove_admin(),
  public.my_school_admin_invite(), public.accept_school_admin_invite(text), public.chat_contacts(text, uuid), public.chat_groups(),
  public.chat_send(uuid, uuid, text), public.chat_list(), public.chat_open(uuid), public.chat_stop(uuid, boolean), public.chat_report(uuid, text),
  public.admin_chats(), public.admin_read_chat(uuid) to authenticated, service_role;
notify pgrst, 'reload schema';
