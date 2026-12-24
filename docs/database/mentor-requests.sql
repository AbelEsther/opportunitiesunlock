-- When a student asks for a mentor, by name or with the mentor's code, an administrator of their group checks it first:
-- one of the school's or organisation's admins, or for everyone else an Opportunities Unlock administrator.
-- Only then does the mentor see it, and the mentor decides. Requests that are waiting now go to the administrator too.
-- Apply this once, exactly as it is, as a new migration, after change-decisions.sql.

alter table public.link_requests
  add column passed_at timestamptz,
  add column refused_at timestamptz,
  add column checked_by uuid references auth.users(id) on delete set null,
  add column check_note text;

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
  -- Our own administrators see a number beside Mentor requests. A school's admins are told here.
  if v.school_id is not null then
    perform public.live_notify(array(select owner_id from public.schools where id = v.school_id union select user_id from public.school_admins where school_id = v.school_id),
      v.preferred_name || ' has asked for a mentor. Check the request.', '/dashboard?section=requests');
  end if;
end $$;

CREATE OR REPLACE FUNCTION public.incoming_link_requests()
 RETURNS TABLE(id uuid, name text, subjects text[], exam_year integer, created_at timestamp with time zone)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select r.id, case when r.mentor_id is null then st.full_name else st.preferred_name end, st.subjects, st.exam_year, r.created_at
  from public.link_requests r join public.students st on st.user_id = r.student_id
  where r.status = 'pending' and public.account_is_active(st.user_id) and (
    (r.mentor_id = auth.uid() and r.passed_at is not null and public.is_active_mentor(auth.uid()) and st.consent_status <> 'pending')
    or (st.school_id is null and exists (select 1 from public.schools s where s.id = r.school_id and s.owner_id = public.my_school_owner()
        and s.status = 'active' and public.account_is_active(auth.uid())))
  )
  order by r.created_at
$function$;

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
    if r.passed_at is null then raise exception 'REQUEST_NOT_CHECKED'; end if;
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
      if public.mentor_school(r.mentor_id) is distinct from st.school_id then raise exception 'NOT_SAME_GROUP'; end if;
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

-- The student's latest request of each kind, now with where it has got to.
drop function public.my_link_requests();
create function public.my_link_requests() returns table (id uuid, kind text, name text, status text, created_at timestamptz, stage text, note text)
language sql stable security definer set search_path = public as $$
  select distinct on (r.mentor_id is null) r.id, case when r.mentor_id is null then 'school' else 'mentor' end,
    coalesce(m.full_name, s.name), r.status, r.created_at,
    case when r.refused_at is not null then 'refused' when r.mentor_id is not null and r.passed_at is null then 'check' else 'answer' end, r.check_note
  from public.link_requests r
  left join public.mentors m on m.user_id = r.mentor_id left join public.schools s on s.id = r.school_id
  where r.student_id = auth.uid() and public.account_is_active(auth.uid())
  order by r.mentor_id is null, r.created_at desc
$$;

-- Whose students this person checks requests for: true and no school for our administrators, or their school.
create function public.request_checker(out v_team boolean, out v_school uuid) language plpgsql stable security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'NOT_SIGNED_IN' using errcode = '28000'; end if;
  v_team := public.has_role(auth.uid(), 'admin');
  if v_team then return; end if;
  select s.id into v_school from public.schools s
  where s.owner_id = public.my_school_owner() and s.status = 'active' and public.account_is_active(auth.uid()) and public.account_is_active(s.owner_id);
  if v_school is null then raise exception 'NOT_ALLOWED' using errcode = '42501'; end if;
end $$;

-- Requests from the last 180 days in this administrator's group.
create function public.mentor_requests() returns jsonb language plpgsql stable security definer set search_path = public as $$
declare w record;
begin
  select * into w from public.request_checker();
  return (select coalesce(jsonb_agg(to_jsonb(x) order by x.created_at desc), '[]'::jsonb) from (
    select r.id, r.created_at, st.full_name as student, st.member_number as student_number, st.subjects, st.exam_year, st.state, st.is_adult as adult,
      st.consent_status <> 'pending' as consent, m.full_name as mentor, m.subjects as mentor_subjects,
      (select count(*) from public.students o where o.mentor_id = r.mentor_id) as mentor_students,
      (select max_students from public.mentor_applications a where a.user_id = r.mentor_id) as mentor_limit,
      case when r.refused_at is not null then 'refused' when r.status = 'pending' and r.passed_at is null then 'check'
        when r.status = 'pending' then 'mentor' else r.status end as stage,
      r.passed_at, r.refused_at, r.decided_at, r.check_note as note,
      (select email from public.profiles where user_id = r.checked_by) as checked_by
    from public.link_requests r join public.students st on st.user_id = r.student_id join public.mentors m on m.user_id = r.mentor_id
    where st.school_id is not distinct from w.v_school and public.mentor_school(m.user_id) is not distinct from st.school_id
      and r.created_at > now() - interval '180 days' and public.account_is_active(st.user_id)
    order by r.created_at desc limit 1000) x);
end $$;

-- approve sends it to the mentor, refuse ends it, and pending takes either decision back until the mentor has answered.
create function public.check_mentor_request(p_id uuid, p_decision text, p_note text default null) returns void
language plpgsql security definer set search_path = public as $$
declare w record; r public.link_requests; st public.students; v_mentor text; v_old text;
begin
  select * into w from public.request_checker();
  if p_decision is null or p_decision not in ('approve', 'refuse', 'pending') then raise exception 'INVALID_DECISION'; end if;
  if length(coalesce(p_note, '')) > 1000 then raise exception 'INVALID_NOTE'; end if;
  select * into r from public.link_requests where id = p_id and mentor_id is not null for update;
  if not found then raise exception 'REQUEST_GONE'; end if;
  select * into st from public.students where user_id = r.student_id for update;
  if st.school_id is distinct from w.v_school then raise exception 'NOT_ALLOWED' using errcode = '42501'; end if;
  if r.status <> 'pending' and r.refused_at is null then raise exception 'REQUEST_ANSWERED'; end if;
  v_old := case when r.refused_at is not null then 'refuse' when r.passed_at is not null then 'approve' else 'pending' end;
  if v_old = p_decision then return; end if;
  select full_name into v_mentor from public.mentors where user_id = r.mentor_id;
  if p_decision <> 'refuse' then
    if st.mentor_id is not null and public.is_active_mentor(st.mentor_id) then raise exception 'STUDENT_HAS_MENTOR'; end if;
    if exists (select 1 from public.link_requests o where o.student_id = r.student_id and o.id <> r.id and o.mentor_id is not null and o.status = 'pending') then
      raise exception 'STUDENT_ASKED_AGAIN';
    end if;
  end if;
  if p_decision = 'approve' then
    if st.review_status <> 'approved' then raise exception 'STUDENT_NOT_REVIEWED'; end if;
    if st.consent_status = 'pending' then raise exception 'CONSENT_PENDING'; end if;
    if not public.is_active_mentor(r.mentor_id) then raise exception 'MENTOR_NOT_FREE'; end if;
    if public.mentor_school(r.mentor_id) is distinct from st.school_id then raise exception 'NOT_SAME_GROUP'; end if;
  end if;
  update public.link_requests set
    status = case when p_decision = 'refuse' then 'declined' else 'pending' end,
    passed_at = case when p_decision = 'approve' then now() end,
    refused_at = case when p_decision = 'refuse' then now() end,
    decided_at = case when p_decision = 'refuse' then now() end,
    checked_by = case when p_decision <> 'pending' then auth.uid() end,
    check_note = case when p_decision = 'refuse' then nullif(btrim(coalesce(p_note, '')), '') end
  where id = p_id;
  if p_decision = 'approve' then
    perform public.live_notify(array[r.mentor_id], st.preferred_name || ' has asked you to be their mentor. An administrator has approved the request. Accept or decline it.', '/dashboard');
    perform public.live_notify(array[r.student_id], 'Your request was approved, and sent to ' || v_mentor || '. They will decide.', '/dashboard?section=mentor');
  elsif p_decision = 'refuse' then
    perform public.live_notify(array[r.student_id], 'An administrator did not approve your request for ' || v_mentor || '. You can ask for someone else.', '/dashboard?section=mentor');
  end if;
  perform public.write_log('mentor_request', p_id, jsonb_build_object('decision', jsonb_build_array(v_old, p_decision)),
    public.log_label(r.student_id) || ' asking for ' || public.log_label(r.mentor_id));
end $$;

revoke execute on function public.request_checker() from public, anon, authenticated;
revoke execute on function public.my_link_requests(), public.mentor_requests(), public.check_mentor_request(uuid, text, text) from public, anon;
grant execute on function public.my_link_requests(), public.mentor_requests(), public.check_mentor_request(uuid, text, text) to authenticated, service_role;
notify pgrst, 'reload schema';
