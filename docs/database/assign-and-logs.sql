-- Who belongs where, and the activity log.
-- 1. Opportunities Unlock administrators can set up a school or organisation, and move students and mentors between groups.
-- 2. Every administrator sees the whole activity log. Nobody can change or delete it. A school or organisation can ask for its part.
-- 3. A JAMB Duel has 10 questions. A student cannot delete the scores in their account.
-- Apply this once, exactly as it is, as a new migration, after game-room.sql.

-- A group may wait for its first admin ---------------------------------------
alter table public.schools alter column owner_id drop not null;
create function public.school_is_open(p_owner uuid) returns boolean language sql stable security definer set search_path = public as $$
  select p_owner is null or public.account_is_active(p_owner)
$$;
-- These asked whether the main admin's account is active. A group with no main admin yet is open too. Nothing else in them changes.
do $do$
declare r record; v text;
begin
  for r in select p.oid, p.proname from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname in
    ('accept_school_invite', 'find_schools', 'join_school_as_student', 'join_school_as_teacher', 'my_school_invites', 'request_school') loop
    v := replace(replace(pg_get_functiondef(r.oid), 'public.account_is_active(v_school.owner_id)', 'public.school_is_open(v_school.owner_id)'),
      'public.account_is_active(s.owner_id)', 'public.school_is_open(s.owner_id)');
    if v not like '%public.school_is_open(%' then raise exception 'Not changed: %', r.proname; end if;
    execute v;
  end loop;
end $do$;
create or replace function public.is_active_mentor(_user_id uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.mentors m join public.profiles p on p.user_id = m.user_id
    where m.user_id = _user_id and m.status = 'approved' and not p.suspended
      and (not exists (select 1 from public.school_teachers t where t.mentor_id = m.user_id)
        or exists (select 1 from public.school_teachers t join public.schools s on s.id = t.school_id left join public.profiles sp on sp.user_id = s.owner_id
          where t.mentor_id = m.user_id and t.status = 'approved' and s.status = 'active' and not coalesce(sp.suspended, false))))
$$;
create or replace function public.live_notify(p_users uuid[], p_body text, p_link text) returns void
language sql security definer set search_path = public as $$
  insert into public.live_notices (user_id, body, link) select distinct u, p_body, p_link from unnest(p_users) u where u is not null
$$;

-- The activity log now has everyone ------------------------------------------
alter table public.admin_log
  add column actor text, add column actor_type text,
  -- The schools and organisations a line is about, as they were on that day.
  add column groups uuid[] not null default '{}';
create index admin_log_groups_idx on public.admin_log using gin (groups);

create function public.group_of(p_id uuid) returns uuid language sql stable security definer set search_path = public as $$
  select coalesce(
    (select school_id from public.students where user_id = p_id), (select school_id from public.school_teachers where mentor_id = p_id),
    (select id from public.schools where owner_id = p_id or id = p_id limit 1), (select school_id from public.school_admins where user_id = p_id))
$$;
create function public.school_admin_ids(p_school uuid) returns uuid[] language sql stable security definer set search_path = public as $$
  select array(select owner_id from public.schools where id = p_school and owner_id is not null union select user_id from public.school_admins where school_id = p_school)
$$;
drop function public.write_log(text, uuid, jsonb, text);
-- Students and mentors are written by number. Only an administrator's email is kept.
create function public.write_log(p_action text, p_target uuid default null, p_details jsonb default '{}'::jsonb, p_label text default null, p_groups uuid[] default '{}') returns void
language plpgsql security definer set search_path = public as $$
declare v_type text := (select role::text from public.user_roles where user_id = auth.uid() limit 1);
begin
  insert into public.admin_log (actor_id, actor_email, actor, actor_type, action, target_id, target, details, groups)
  values (auth.uid(), case when v_type is null or v_type in ('admin', 'school') then public.email_of(auth.uid()) end,
    case v_type when 'school' then (select 'Admin of ' || name from public.schools where id = public.group_of(auth.uid())) else public.log_label(auth.uid()) end,
    v_type, p_action, p_target, coalesce(p_label, public.log_label(p_target)), p_details,
    array(select distinct g from unnest(array[public.group_of(auth.uid()), public.group_of(p_target)] || p_groups) g where g is not null));
end $$;
-- As before, but for everyone and not only administrators. A code is never written down.
create or replace function public.log_admin_change() returns trigger language plpgsql security definer set search_path = public as $$
declare v_old jsonb := case when tg_op <> 'INSERT' then to_jsonb(old) end; v_new jsonb := case when tg_op <> 'DELETE' then to_jsonb(new) else to_jsonb(old) end;
  v_changes jsonb := '{}'::jsonb; v_key text; v_id uuid := (v_new ->> tg_argv[1])::uuid; v_groups uuid[] := array[(v_old ->> 'school_id')::uuid, (v_new ->> 'school_id')::uuid];
begin
  if auth.uid() is null then return null; end if;
  if tg_op <> 'UPDATE' then
    perform public.write_log(tg_argv[0], v_id, jsonb_build_object(case tg_op when 'INSERT' then 'added' else 'deleted' end, true),
      coalesce(v_new ->> 'title', public.log_label(v_id)), v_groups);
    return null;
  end if;
  foreach v_key in array tg_argv[2:] loop
    if v_old -> v_key is distinct from v_new -> v_key then
      v_changes := v_changes || jsonb_build_object(v_key, case when v_key in ('mentor_id', 'school_id')
        then jsonb_build_array(public.log_label((v_old ->> v_key)::uuid), public.log_label((v_new ->> v_key)::uuid))
        when v_key like '%\_code' then to_jsonb('replaced'::text)
        else jsonb_build_array(v_old -> v_key, v_new -> v_key) end);
    end if;
  end loop;
  if v_changes <> '{}'::jsonb then
    perform public.write_log(tg_argv[0], v_id, v_changes, coalesce(v_new ->> 'title', public.log_label(v_id)), v_groups);
  end if;
  return null;
end $$;
create trigger students_new_log after insert on public.students for each row execute function public.log_admin_change('student', 'user_id');
create trigger mentors_new_log after insert on public.mentors for each row execute function public.log_admin_change('mentor', 'user_id');
create trigger schools_new_log after insert on public.schools for each row execute function public.log_admin_change('school', 'id');
create trigger teachers_log after insert or update or delete on public.school_teachers for each row execute function public.log_admin_change('teacher', 'mentor_id', 'status', 'school_id');
create trigger competitions_log after insert on public.play_competitions for each row execute function public.log_admin_change('competition', 'id');
drop trigger schools_admin_log on public.schools;
create trigger schools_admin_log after update on public.schools for each row
  execute function public.log_admin_change('school', 'id', 'status', 'student_limit', 'teacher_limit', 'rejected_at', 'student_code', 'teacher_code');

create function public.log_school_admin() returns trigger language plpgsql security definer set search_path = public as $$
declare v jsonb := to_jsonb(coalesce(new, old));
begin
  if auth.uid() is null then return null; end if;
  perform public.write_log(case when tg_table_name = 'school_admin_invites' then 'school_admin_invited' when tg_op = 'INSERT' then 'school_admin_added' else 'school_admin_removed' end,
    (v ->> 'user_id')::uuid, '{}'::jsonb, coalesce(v ->> 'email', public.email_of((v ->> 'user_id')::uuid)), array[(v ->> 'school_id')::uuid]);
  return null;
end $$;
create trigger school_admins_log after insert or delete on public.school_admins for each row execute function public.log_school_admin();
create trigger school_admin_invites_log after insert or update on public.school_admin_invites for each row execute function public.log_school_admin();

-- Every administrator sees every line.
drop function public.admin_activity(bigint);
create function public.admin_activity(p_before bigint default null, p_by text default null) returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  perform public.need_admin(false);
  return (select coalesce(jsonb_agg(to_jsonb(l) - 'actor_id' - 'target_id' - 'groups' order by l.id desc), '[]'::jsonb)
    from (select * from public.admin_log where (p_before is null or id < p_before) and (p_by is null or coalesce(actor_type, 'admin') = p_by) order by id desc limit 100) l);
end $$;

-- A school or organisation asks for its part of the log ------------------------
create table public.log_requests (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id) on delete cascade,
  asked_by uuid references auth.users(id) on delete set null, asked_email text not null,
  reason text not null check (char_length(btrim(reason)) between 5 and 500),
  from_day date not null, to_day date not null check (to_day >= from_day),
  created_at timestamptz not null default now(),
  approved boolean, decided_at timestamptz, decided_email text, note text check (char_length(note) <= 500),
  -- They can read it for 30 days.
  expires_at timestamptz
);
create index log_requests_school_idx on public.log_requests (school_id, created_at desc);
revoke all on public.log_requests from public, anon, authenticated;
grant all on public.log_requests to service_role;
alter table public.log_requests enable row level security;

create function public.my_open_school() returns uuid language sql stable security definer set search_path = public as $$
  select id from public.schools where owner_id = public.my_school_owner() and status = 'active' and public.has_role(auth.uid(), 'school')
$$;
create function public.ask_for_log(p_from date, p_to date, p_reason text) returns void language plpgsql security definer set search_path = public as $$
declare v_school uuid := public.my_open_school();
begin
  if v_school is null then raise exception 'NOT_ALLOWED' using errcode = '42501'; end if;
  if char_length(btrim(coalesce(p_reason, ''))) not between 5 and 500 then raise exception 'LOG_REASON'; end if;
  if p_from is null or p_to is null or p_from > p_to or p_to > (now() at time zone 'Africa/Lagos')::date or p_to - p_from > 366 then raise exception 'LOG_DAYS'; end if;
  perform 1 from public.schools where id = v_school for update;
  if exists (select 1 from public.log_requests where school_id = v_school and decided_at is null) then raise exception 'LOG_ASKED_ALREADY'; end if;
  insert into public.log_requests (school_id, asked_by, asked_email, reason, from_day, to_day)
  values (v_school, auth.uid(), public.email_of(auth.uid()), btrim(p_reason), p_from, p_to);
  perform public.write_log('log_asked', v_school);
end $$;
create function public.log_requests_list() returns jsonb language plpgsql stable security definer set search_path = public as $$
declare v_admin boolean := public.has_role(auth.uid(), 'admin'); v_school uuid := public.my_open_school();
begin
  if not v_admin and v_school is null then raise exception 'NOT_ALLOWED' using errcode = '42501'; end if;
  return (select coalesce(jsonb_agg(to_jsonb(q) - 'asked_by' - 'school_id' - case when v_admin then '' else 'decided_email' end
      || jsonb_build_object('school', s.name, 'open', coalesce(q.approved and q.expires_at > now(), false)) order by q.created_at desc), '[]'::jsonb)
    from (select * from public.log_requests where v_admin or school_id = v_school order by created_at desc limit 200) q join public.schools s on s.id = q.school_id);
end $$;
-- The decision can be changed later. Taking it back closes the log at once.
create function public.decide_log_request(p_id uuid, p_approve boolean, p_note text default null) returns void language plpgsql security definer set search_path = public as $$
declare v public.log_requests;
begin
  perform public.need_admin(false);
  if p_approve is null then raise exception 'INVALID_DECISION'; end if;
  update public.log_requests set approved = p_approve, decided_at = now(), decided_email = public.email_of(auth.uid()), note = nullif(btrim(left(p_note, 500)), ''),
    expires_at = case when p_approve then now() + interval '30 days' end where id = p_id returning * into v;
  if v.id is null then raise exception 'NOT_FOUND'; end if;
  perform public.write_log(case when p_approve then 'log_shared' else 'log_refused' end, v.school_id);
  perform public.live_notify(public.school_admin_ids(v.school_id),
    case when p_approve then 'You can now read the activity log you asked for.' else 'Your request for the activity log was not approved.' end, '/dashboard?section=activity');
end $$;
-- What the school sees, and what our administrator checks first. It leaves out messages, concerns and pauses, which can be about
-- someone's safety, and never names another group or one of our administrators.
create function public.log_request_lines(p_id uuid, p_before bigint default null) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare v public.log_requests; v_name text;
begin
  select * into v from public.log_requests where id = p_id;
  if v.id is null or not (public.has_role(auth.uid(), 'admin') or (v.school_id is not distinct from public.my_open_school() and coalesce(v.approved and v.expires_at > now(), false))) then
    raise exception 'NOT_ALLOWED' using errcode = '42501';
  end if;
  select name into v_name from public.schools where id = v.school_id;
  return (select coalesce(jsonb_agg(jsonb_build_object('id', l.id, 'at', l.at, 'action', l.action, 'target', l.target, 'actor_type', l.actor_type,
      'actor', case when l.actor_type = 'admin' then 'Opportunities Unlock' when l.actor_type = 'school' and not l.actor_group then 'Another group' else l.actor end,
      'actor_email', case when l.actor_type = 'school' and l.actor_group then l.actor_email end,
      'details', case when l.details ? 'school_id' then l.details || jsonb_build_object('school_id',
        (select jsonb_agg(case when x is null or x = v_name then x else 'another group' end) from jsonb_array_elements_text(l.details -> 'school_id') x)) else l.details end)
      order by l.id desc), '[]'::jsonb)
    from (select g.*, g.actor = 'Admin of ' || v_name as actor_group from public.admin_log g where v.school_id = any (g.groups) and (p_before is null or g.id < p_before)
      and (g.at at time zone 'Africa/Lagos')::date between v.from_day and v.to_day
      and (g.action in ('student', 'mentor', 'teacher', 'school', 'class', 'quiz', 'competition', 'mentor_request', 'school_admin_invited', 'school_admin_added',
        'school_admin_removed', 'teachers_invited', 'log_asked', 'log_shared', 'log_refused') or (g.action = 'chat_read' and g.actor_type = 'school'))
      order by g.id desc limit 100) l);
end $$;

-- Who belongs where ----------------------------------------------------------
-- Null is Opportunities Unlock. A mentor from the old group is taken away, because a mentor helps only their own group.
create function public.admin_move_student(p_student uuid, p_school uuid default null) returns void language plpgsql security definer set search_path = public as $$
declare st public.students; s public.schools;
begin
  perform public.need_admin(false);
  if p_school is not null then
    select * into s from public.schools where id = p_school for update;
    if s.id is null or s.status <> 'active' then raise exception 'GROUP_NOT_ACTIVE'; end if;
  end if;
  select * into st from public.students where user_id = p_student for update;
  if st.user_id is null then raise exception 'NOT_FOUND'; end if;
  if st.review_status <> 'approved' then raise exception 'STUDENT_NOT_REVIEWED'; end if;
  if st.school_id is not distinct from p_school then return; end if;
  if p_school is not null and (select count(*) from public.students where school_id = p_school) >= s.student_limit then raise exception 'GROUP_FULL'; end if;
  update public.students set school_id = p_school,
    mentor_id = case when public.mentor_school(st.mentor_id) is not distinct from p_school then mentor_id end,
    linked_at = case when public.mentor_school(st.mentor_id) is not distinct from p_school then linked_at end where user_id = p_student;
  update public.link_requests set status = 'cancelled', decided_at = now() where student_id = p_student and status = 'pending';
  perform public.live_notify(array[p_student], 'Your group is now ' || coalesce(s.name, 'Opportunities Unlock') || '.', '/dashboard?section=school');
  perform public.live_notify(public.school_admin_ids(p_school), 'Opportunities Unlock has added a student to your group.', '/dashboard');
end $$;
create function public.admin_move_mentor(p_mentor uuid, p_school uuid default null) returns void language plpgsql security definer set search_path = public as $$
declare s public.schools; v_status public.mentor_status;
begin
  perform public.need_admin(false);
  if p_school is not null then
    select * into s from public.schools where id = p_school for update;
    if s.id is null or s.status <> 'active' then raise exception 'GROUP_NOT_ACTIVE'; end if;
  end if;
  select status into v_status from public.mentors where user_id = p_mentor for update;
  if v_status is null then raise exception 'NOT_FOUND'; end if;
  if v_status <> 'approved' then raise exception 'MENTOR_NOT_APPROVED'; end if;
  if exists (select 1 from public.school_teachers where mentor_id = p_mentor and school_id = p_school and status = 'approved') then return; end if;
  if p_school is not null and (select count(*) from public.school_teachers where school_id = p_school and status <> 'removed') >= s.teacher_limit then raise exception 'GROUP_FULL'; end if;
  update public.students set mentor_id = null, linked_at = null where mentor_id = p_mentor and school_id is distinct from p_school;
  update public.link_requests set status = 'cancelled', decided_at = now() where mentor_id = p_mentor and status = 'pending';
  if p_school is null then delete from public.school_teachers where mentor_id = p_mentor;
  else
    insert into public.school_teachers (mentor_id, school_id, status) values (p_mentor, p_school, 'approved')
    on conflict (mentor_id) do update set school_id = excluded.school_id, status = 'approved';
  end if;
  perform public.live_notify(array[p_mentor], 'Your group is now ' || coalesce(s.name, 'Opportunities Unlock') || '.', '/dashboard');
  perform public.live_notify(public.school_admin_ids(p_school), 'Opportunities Unlock has added a mentor to your group.', '/dashboard');
end $$;

create function public.tell_new_link(p_student uuid, p_mentor uuid) returns void language sql security definer set search_path = public as $$
  select public.live_notify(array[p_student], (select full_name from public.mentors where user_id = p_mentor) || ' is now your mentor.', '/dashboard?section=mentor');
  select public.live_notify(array[p_mentor], (select preferred_name from public.students where user_id = p_student) || ' is now your student.', '/dashboard?section=students')
$$;
create or replace function public.admin_link_student(p_student_id uuid, p_mentor_id uuid default null) returns void
language plpgsql security definer set search_path = public as $$
declare st public.students;
begin
  if not public.has_role(auth.uid(), 'admin') then raise exception 'NOT_ALLOWED' using errcode = '42501'; end if;
  select * into st from public.students where user_id = p_student_id for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  if p_mentor_id is null then
    update public.students set mentor_id = null, linked_at = null where user_id = p_student_id;
    return;
  end if;
  if st.review_status <> 'approved' then raise exception 'STUDENT_NOT_REVIEWED'; end if;
  if st.consent_status = 'pending' then raise exception 'CONSENT_PENDING'; end if;
  if exists (select 1 from public.profiles where user_id = p_student_id and suspended) then raise exception 'STUDENT_SUSPENDED'; end if;
  if not public.is_active_mentor(p_mentor_id) then raise exception 'MENTOR_NOT_APPROVED'; end if;
  if public.mentor_school(p_mentor_id) is distinct from st.school_id then raise exception 'NOT_SAME_GROUP'; end if;
  if st.mentor_id is not distinct from p_mentor_id then return; end if;
  update public.students set mentor_id = p_mentor_id, linked_at = now() where user_id = p_student_id;
  perform public.tell_new_link(p_student_id, p_mentor_id);
end $$;
-- As before, but a school can also replace or remove a mentor its student had before joining.
create or replace function public.school_assign_student(p_student_id uuid, p_mentor_id uuid default null) returns void
language plpgsql security definer set search_path = public as $$
declare v_school public.schools; st public.students;
begin
  if auth.uid() is null or not public.has_role(auth.uid(), 'school') then raise exception 'NOT_ALLOWED' using errcode = '42501'; end if;
  select * into v_school from public.schools where owner_id = public.my_school_owner() for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  if v_school.status <> 'active' then raise exception 'SCHOOL_NOT_ACTIVE'; end if;
  select * into st from public.students where user_id = p_student_id and school_id = v_school.id for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  if p_mentor_id is null then
    update public.students set mentor_id = null, linked_at = null where user_id = p_student_id;
    return;
  end if;
  if st.review_status <> 'approved' then raise exception 'STUDENT_NOT_REVIEWED'; end if;
  if st.consent_status = 'pending' then raise exception 'CONSENT_PENDING'; end if;
  if not public.account_is_active(p_student_id) then raise exception 'STUDENT_SUSPENDED'; end if;
  if public.mentor_school(p_mentor_id) is distinct from v_school.id or not public.is_active_mentor(p_mentor_id) then raise exception 'TEACHER_NOT_APPROVED'; end if;
  if st.mentor_id is not distinct from p_mentor_id then return; end if;
  update public.students set mentor_id = p_mentor_id, linked_at = now() where user_id = p_student_id;
  perform public.tell_new_link(p_student_id, p_mentor_id);
end $$;

-- Setting up a school or organisation ------------------------------------------
create function public.admin_create_school(p jsonb) returns uuid language plpgsql security definer set search_path = public as $$
declare v_id uuid; v_kind text := coalesce(p ->> 'kind', ''); v_state text := btrim(coalesce(p ->> 'state', '')); v_phone text := btrim(coalesce(p ->> 'phone', ''));
  v_students integer; v_teachers integer;
begin
  perform public.need_admin(false);
  if v_kind not in ('school', 'organisation') then raise exception 'INVALID_SCHOOL_DETAILS'; end if;
  if (p ->> 'checked') is distinct from 'true' then raise exception 'SCHOOL_NOT_CHECKED'; end if;
  if length(btrim(coalesce(p ->> 'name', ''))) not between 2 and 120 then raise exception 'INVALID_NAME'; end if;
  if length(btrim(coalesce(p ->> 'town', ''))) not between 2 and 80 then raise exception 'INVALID_TOWN'; end if;
  if not (v_state = any (array['Abia','Adamawa','Akwa Ibom','Anambra','Bauchi','Bayelsa','Benue','Borno','Cross River','Delta','Ebonyi','Edo','Ekiti','Enugu','Federal Capital Territory','Gombe','Imo','Jigawa','Kaduna','Kano','Katsina','Kebbi','Kogi','Kwara','Lagos','Nasarawa','Niger','Ogun','Ondo','Osun','Oyo','Plateau','Rivers','Sokoto','Taraba','Yobe','Zamfara','Outside Nigeria'])) then raise exception 'INVALID_STATE'; end if;
  if length(btrim(coalesce(p ->> 'contact_name', ''))) not between 2 and 100 then raise exception 'INVALID_CONTACT_NAME'; end if;
  if length(btrim(coalesce(p ->> 'contact_role', ''))) not between 2 and 80 then raise exception 'INVALID_CONTACT_ROLE'; end if;
  if v_phone !~ '^\+?[0-9][0-9 \-]{6,18}$' then raise exception 'INVALID_PHONE'; end if;
  if coalesce(p ->> 'student_limit', '') !~ '^\d{1,6}$' or coalesce(p ->> 'teacher_limit', '') !~ '^\d{1,5}$' then raise exception 'INVALID_LIMIT'; end if;
  v_students := (p ->> 'student_limit')::integer; v_teachers := (p ->> 'teacher_limit')::integer;
  if v_students not between 1 and 100000 or v_teachers not between 1 and 10000 then raise exception 'INVALID_LIMIT'; end if;
  if exists (select 1 from public.schools where lower(name) = lower(btrim(p ->> 'name')) and lower(town) = lower(btrim(p ->> 'town'))) then raise exception 'SCHOOL_EXISTS'; end if;
  insert into public.schools (name, town, state, contact_name, contact_role, phone, status, student_limit, teacher_limit, student_code, teacher_code, kind)
  values (btrim(p ->> 'name'), btrim(p ->> 'town'), v_state, btrim(p ->> 'contact_name'), btrim(p ->> 'contact_role'), v_phone, 'active', v_students, v_teachers,
    public.new_school_code('S'), public.new_school_code('T'), v_kind) returning id into v_id;
  perform public.admin_check_school(v_id);
  if btrim(coalesce(p ->> 'admin_email', '')) <> '' then perform public.admin_invite_school_admin(v_id, p ->> 'admin_email'); end if;
  return v_id;
end $$;
-- The first person to accept becomes the main admin, and the next one the second. Never more than two.
create function public.admin_invite_school_admin(p_school uuid, p_email text) returns void language plpgsql security definer set search_path = public as $$
declare v_email text := lower(btrim(coalesce(p_email, '')));
begin
  perform public.need_admin(false);
  perform 1 from public.schools where id = p_school and status = 'active' for update;
  if not found then raise exception 'GROUP_NOT_ACTIVE'; end if;
  if v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' or length(v_email) > 255 then raise exception 'INVALID_EMAIL'; end if;
  if exists (select 1 from public.school_admins where school_id = p_school) then raise exception 'GROUP_HAS_TWO_ADMINS'; end if;
  if exists (select 1 from auth.users u join public.user_roles r on r.user_id = u.id where lower(u.email) = v_email) then raise exception 'INVITE_OTHER_TYPE'; end if;
  insert into public.school_admin_invites (school_id, email) values (p_school, v_email)
  on conflict (school_id) do update set email = excluded.email, created_at = now();
end $$;
-- Cancels the invitation and removes the second admin, if there is one. The main admin stays.
create function public.admin_remove_school_admin(p_school uuid) returns void language plpgsql security definer set search_path = public as $$
begin
  perform public.need_admin(false);
  delete from public.school_admin_invites where school_id = p_school;
  delete from public.school_admins where school_id = p_school;
end $$;
create or replace function public.accept_school_admin_invite(p_full_name text) returns void language plpgsql security definer set search_path = public as $$
declare s public.schools;
begin
  if auth.uid() is null then raise exception 'NOT_SIGNED_IN' using errcode = '28000'; end if;
  if exists (select 1 from public.profiles where user_id = auth.uid() and suspended) then raise exception 'ACCOUNT_SUSPENDED'; end if;
  if exists (select 1 from public.user_roles where user_id = auth.uid()) then raise exception 'ACCOUNT_HAS_OTHER_TYPE'; end if;
  if char_length(btrim(coalesce(p_full_name, ''))) not between 2 and 100 then raise exception 'INVALID_FULL_NAME'; end if;
  select h.* into s from public.school_admin_invites i join public.schools h on h.id = i.school_id
  where i.email = public.verified_email() and h.status = 'active' order by i.created_at desc limit 1 for update;
  if s.id is null then raise exception 'INVITE_GONE'; end if;
  insert into public.profiles (user_id, email) values (auth.uid(), public.verified_email()) on conflict (user_id) do nothing;
  insert into public.user_roles (user_id, role) values (auth.uid(), 'school');
  if s.owner_id is null then
    update public.schools set owner_id = auth.uid(), contact_name = btrim(p_full_name) where id = s.id;
    perform public.write_log('school_admin_added', auth.uid(), '{}'::jsonb, public.verified_email(), array[s.id]);
  else insert into public.school_admins (user_id, school_id, full_name) values (auth.uid(), s.id, btrim(p_full_name)); end if;
  delete from public.school_admin_invites where school_id = s.id;
end $$;

-- The list of teachers, for the school itself and for our administrators.
create function public.add_teachers_to(p_school uuid, p_teachers jsonb) returns integer language plpgsql security definer set search_path = public as $$
declare v_school public.schools; v_used integer; t jsonb;
begin
  select * into v_school from public.schools where id = p_school for update;
  if not found or v_school.status <> 'active' then raise exception 'SCHOOL_NOT_ACTIVE'; end if;
  if jsonb_typeof(p_teachers) is distinct from 'array' or jsonb_array_length(p_teachers) not between 1 and 500 then raise exception 'INVALID_LIST'; end if;
  for t in select * from jsonb_array_elements(p_teachers) loop
    if jsonb_typeof(t -> 'subjects') is distinct from 'array' then raise exception 'INVALID_LIST'; end if;
    insert into public.school_teacher_invites (school_id, email, full_name, subjects)
    values (v_school.id, lower(btrim(t ->> 'email')), btrim(t ->> 'name'), (select array_agg(distinct btrim(x)) from jsonb_array_elements_text(t -> 'subjects') x))
    on conflict (school_id, email) do update set full_name = excluded.full_name, subjects = excluded.subjects;
  end loop;
  -- Someone who already teaches at this school does not need an invitation as well.
  delete from public.school_teacher_invites i using public.school_teachers st, public.profiles p
  where i.school_id = v_school.id and st.school_id = v_school.id and st.status = 'approved' and p.user_id = st.mentor_id and lower(p.email) = i.email;
  select (select count(*) from public.school_teachers where school_id = v_school.id and status <> 'removed')
    + (select count(*) from public.school_teacher_invites where school_id = v_school.id) into v_used;
  if v_used > v_school.teacher_limit then raise exception 'GROUP_FULL'; end if;
  perform public.write_log('teachers_invited', v_school.id, jsonb_build_object('teachers', jsonb_array_length(p_teachers)));
  return jsonb_array_length(p_teachers);
end $$;
create or replace function public.school_add_teachers(p_teachers jsonb) returns integer language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or not public.has_role(auth.uid(), 'school') then raise exception 'NOT_ALLOWED' using errcode = '42501'; end if;
  return public.add_teachers_to((select id from public.schools where owner_id = public.my_school_owner()), p_teachers);
end $$;
create function public.admin_add_teachers(p_school uuid, p_teachers jsonb) returns integer language plpgsql security definer set search_path = public as $$
begin
  perform public.need_admin(false);
  return public.add_teachers_to(p_school, p_teachers);
end $$;
create function public.admin_remove_teacher_invite(p_school uuid, p_email text) returns void language plpgsql security definer set search_path = public as $$
begin
  perform public.need_admin(false);
  delete from public.school_teacher_invites where school_id = p_school and email = lower(btrim(p_email));
end $$;
-- Who runs each group, and who has been invited but has not joined.
create function public.admin_school_staff() returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  perform public.need_admin(false);
  return (select coalesce(jsonb_agg(jsonb_build_object('id', s.id, 'second', a.full_name, 'second_email', public.email_of(a.user_id), 'invited', i.email,
    'teachers', (select coalesce(jsonb_agg(jsonb_build_object('email', t.email, 'full_name', t.full_name, 'subjects', t.subjects) order by t.full_name), '[]'::jsonb)
      from public.school_teacher_invites t where t.school_id = s.id))), '[]'::jsonb)
    from public.schools s left join public.school_admins a on a.school_id = s.id left join public.school_admin_invites i on i.school_id = s.id);
end $$;
-- Only for a group whose main admin never joined. Any other is deleted with its main admin's account.
create function public.admin_delete_empty_school(p_school uuid) returns void language plpgsql security definer set search_path = public as $$
declare v_name text;
begin
  perform public.need_admin(false);
  select name into v_name from public.schools where id = p_school and owner_id is null for update;
  if v_name is null then raise exception 'NOT_FOUND'; end if;
  perform public.write_log('account_deleted', null, '{}'::jsonb, v_name);
  delete from public.schools where id = p_school;
end $$;

-- Scores ---------------------------------------------------------------------
-- A student's scores stay in their account. Only our administrators can delete them, with the account.
create or replace function public.delete_progress() returns integer language plpgsql security definer set search_path = public as $$
begin
  raise exception 'SCORES_STAY';
end $$;
-- A duel has 10 questions and 8 minutes.
create or replace function public.play_start_duel(p_student uuid, p_subject text, p_ranked boolean, p_open boolean, p_questions text[], p_orders jsonb) returns uuid
language plpgsql security definer set search_path = public as $$
declare v uuid;
begin
  perform public.play_check(p_student, 'duel');
  insert into public.play_duels (subject, ranked, open, questions, creator) values (p_subject, p_ranked, p_open, p_questions, p_student) returning id into v;
  perform public.play_begin(p_student, 'duel', p_ranked, p_subject, v, null, p_questions, p_orders, 480);
  return v;
end $$;
create or replace function public.play_join_duel(p_student uuid, p_duel uuid, p_orders jsonb) returns uuid
language plpgsql security definer set search_path = public as $$
declare d public.play_duels; v_seconds integer;
begin
  perform public.play_check(p_student, 'duel');
  select * into d from public.play_duels where id = p_duel for update;
  if not found or d.expires_at is null then raise exception 'DUEL_NOT_FOUND'; end if;
  if d.creator = p_student or d.opponent is not null then raise exception 'DUEL_TAKEN'; end if;
  if d.expires_at <= now() then raise exception 'DUEL_OVER'; end if;
  -- The same time as the first player had, so that a duel started before this change stays fair.
  select extract(epoch from ends_at - started_at)::integer into v_seconds from public.play_rounds where duel_id = d.id and student_id = d.creator;
  update public.play_duels set opponent = p_student where id = d.id;
  -- If the second player never sends their answers, the first does not wait for three days.
  update public.play_rounds set counts_at = least(counts_at, now() + make_interval(secs => v_seconds + 20)) where duel_id = d.id and student_id = d.creator;
  return public.play_begin(p_student, 'duel', d.ranked, d.subject, d.id, null, d.questions, p_orders, v_seconds);
end $$;

revoke execute on function public.school_is_open(uuid), public.group_of(uuid), public.school_admin_ids(uuid), public.write_log(text, uuid, jsonb, text, uuid[]),
  public.log_school_admin(), public.my_open_school(), public.tell_new_link(uuid, uuid), public.add_teachers_to(uuid, jsonb) from public, anon, authenticated;
revoke execute on function public.admin_activity(bigint, text), public.ask_for_log(date, date, text), public.log_requests_list(), public.decide_log_request(uuid, boolean, text),
  public.log_request_lines(uuid, bigint), public.admin_move_student(uuid, uuid), public.admin_move_mentor(uuid, uuid), public.admin_create_school(jsonb),
  public.admin_invite_school_admin(uuid, text), public.admin_remove_school_admin(uuid), public.admin_add_teachers(uuid, jsonb),
  public.admin_remove_teacher_invite(uuid, text), public.admin_school_staff(), public.admin_delete_empty_school(uuid) from public, anon;
grant execute on function public.admin_activity(bigint, text), public.ask_for_log(date, date, text), public.log_requests_list(), public.decide_log_request(uuid, boolean, text),
  public.log_request_lines(uuid, bigint), public.admin_move_student(uuid, uuid), public.admin_move_mentor(uuid, uuid), public.admin_create_school(jsonb),
  public.admin_invite_school_admin(uuid, text), public.admin_remove_school_admin(uuid), public.admin_add_teachers(uuid, jsonb),
  public.admin_remove_teacher_invite(uuid, text), public.admin_school_staff(), public.admin_delete_empty_school(uuid) to authenticated, service_role;
notify pgrst, 'reload schema';
