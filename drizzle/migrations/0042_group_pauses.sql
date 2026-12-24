-- The main admin of a school or organisation can pause and remove its mentors and students.
-- A pause stops the whole account, as ours does. This table says which pauses are the group's, so that a group can
-- never undo one of ours. Deleting a row ends that pause, whatever the reason: restored, removed, moved, or the group closed.
create table public.group_pauses (
  user_id uuid primary key references public.profiles(user_id) on delete cascade,
  school_id uuid not null references public.schools(id) on delete cascade,
  paused_by uuid references public.profiles(user_id) on delete set null,
  paused_at timestamptz not null default now()
);
alter table public.group_pauses enable row level security;
revoke all on public.group_pauses from public, anon, authenticated;
grant all on public.group_pauses to service_role;

create function public.end_group_pause() returns trigger language plpgsql security definer set search_path = public as $$
begin
  update public.profiles set suspended = false, suspended_at = null where user_id = old.user_id and suspended;
  return null;
end $$;
revoke execute on function public.end_group_pause() from public, anon, authenticated;
create trigger group_pauses_end after delete on public.group_pauses for each row execute function public.end_group_pause();

-- Someone who is no longer in the group is no longer paused by it.
create function public.left_the_group() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_table_name = 'students' then delete from public.group_pauses where user_id = old.user_id and school_id is distinct from new.school_id;
  elsif tg_op = 'DELETE' then delete from public.group_pauses where user_id = old.mentor_id;
  elsif new.status = 'removed' or new.school_id is distinct from old.school_id then delete from public.group_pauses where user_id = old.mentor_id;
  end if;
  return null;
end $$;
revoke execute on function public.left_the_group() from public, anon, authenticated;
create trigger students_left_group after update of school_id on public.students for each row execute function public.left_the_group();
create trigger teachers_left_group after update or delete on public.school_teachers for each row execute function public.left_the_group();

-- The group this person is the main admin of, while it is open.
create function public.my_main_school() returns uuid language sql stable security definer set search_path = public as $$
  select id from public.schools where owner_id = auth.uid() and status = 'active' and public.has_role(auth.uid(), 'school')
$$;
revoke execute on function public.my_main_school() from public, anon, authenticated;

create function public.group_set_paused(p_user uuid, p_paused boolean) returns void
language plpgsql security definer set search_path = public as $$
declare v_school uuid := public.my_main_school(); v_role public.app_role;
begin
  if v_school is null then raise exception 'MAIN_ADMIN_ONLY' using errcode = '42501'; end if;
  if p_paused is null then raise exception 'INVALID_DECISION'; end if;
  if not exists (select 1 from public.students where user_id = p_user and school_id = v_school)
    and not exists (select 1 from public.school_teachers where mentor_id = p_user and school_id = v_school and status = 'approved') then
    raise exception 'NOT_ALLOWED' using errcode = '42501';
  end if;
  if p_paused then
    -- Pausing an admin would stop their admin account too.
    select role into v_role from public.user_roles where user_id = p_user;
    if v_role not in ('student', 'mentor') then raise exception 'PAUSE_ADMIN'; end if;
    perform 1 from public.profiles where user_id = p_user and not suspended for update;
    if not found then raise exception 'PAUSED_ALREADY'; end if;
    insert into public.group_pauses (user_id, school_id, paused_by) values (p_user, v_school, auth.uid());
    update public.profiles set suspended = true, suspended_at = now() where user_id = p_user;
  else
    delete from public.group_pauses where user_id = p_user and school_id = v_school;
    if not found then raise exception 'PAUSED_BY_US'; end if;
  end if;
end $$;

-- They keep their account, plan and scores, in the Opportunities Unlock group.
create function public.group_remove_student(p_student uuid) returns void
language plpgsql security definer set search_path = public as $$
declare v_school uuid := public.my_main_school();
begin
  if v_school is null then raise exception 'MAIN_ADMIN_ONLY' using errcode = '42501'; end if;
  update public.students set school_id = null, mentor_id = null, linked_at = null where user_id = p_student and school_id = v_school;
  if not found then raise exception 'NOT_FOUND'; end if;
  update public.link_requests set status = 'cancelled', decided_at = now() where student_id = p_student and status = 'pending';
  perform public.live_notify(array[p_student], (select name from public.schools where id = v_school) || ' has removed you from its group. Your group is now Opportunities Unlock.', '/dashboard?section=school');
end $$;

-- Who is paused in this group, and whether the group did it. Both admins can see it.
create function public.group_paused() returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_object_agg(p.user_id, exists (select 1 from public.group_pauses g where g.user_id = p.user_id)), '{}'::jsonb)
  from public.profiles p where p.suspended and public.my_open_school() is not null and (
    exists (select 1 from public.students s where s.user_id = p.user_id and s.school_id = public.my_open_school())
    or exists (select 1 from public.school_teachers t where t.mentor_id = p.user_id and t.school_id = public.my_open_school() and t.status <> 'removed'))
$$;

revoke execute on function public.group_set_paused(uuid, boolean), public.group_remove_student(uuid), public.group_paused() from public, anon;
grant execute on function public.group_set_paused(uuid, boolean), public.group_remove_student(uuid), public.group_paused() to authenticated, service_role;

-- When our administrators pause or restore someone, the group's pause ends, so only we can undo ours.
create or replace function public.admin_set_suspended(p_user_id uuid, p_suspended boolean)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $$
begin
  if not public.has_role(auth.uid(), 'admin') then
    raise exception 'NOT_ALLOWED' using errcode = '42501';
  end if;
  if p_suspended is null then
    raise exception 'INVALID_DECISION';
  end if;
  if p_user_id = auth.uid() then
    raise exception 'CANNOT_SUSPEND_SELF';
  end if;
  delete from public.group_pauses where user_id = p_user_id;
  update public.profiles
  set suspended = p_suspended, suspended_at = case when p_suspended then now() else null end
  where user_id = p_user_id;
  if not found then
    raise exception 'NOT_FOUND';
  end if;
end;
$$;

-- Only the main admin can remove a mentor who has been approved. Either admin can approve or turn down a new one.
create or replace function public.school_review_teacher(p_mentor_id uuid, p_decision school_teacher_status)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $$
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
    if v_current = 'approved' and v_school.owner_id is distinct from v_uid then raise exception 'MAIN_ADMIN_ONLY' using errcode = '42501'; end if;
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
end; $$;

-- A paused student cannot end the pause by leaving.
create or replace function public.leave_school()
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $$
declare
  v_uid uuid := auth.uid();
  v_school uuid;
  v_found boolean;
begin
  if v_uid is null then
    raise exception 'NOT_SIGNED_IN' using errcode = '28000';
  end if;
  if not public.account_is_active(v_uid) then
    raise exception 'ACCOUNT_SUSPENDED';
  end if;
  select school_id into v_school from public.students where user_id = v_uid for update;
  v_found := found;
  if not v_found then
    raise exception 'NOT_A_STUDENT';
  end if;
  if v_school is null then
    raise exception 'NOT_IN_SCHOOL';
  end if;
  update public.students s
  set school_id = null,
      mentor_id = case when t.mentor_id is null then s.mentor_id end,
      linked_at = case when t.mentor_id is null then s.linked_at end
  from (select 1) one
  left join public.school_teachers t
    on t.school_id = v_school
   and t.mentor_id = (select mentor_id from public.students where user_id = v_uid)
  where s.user_id = v_uid;
end; $$;

notify pgrst, 'reload schema';
