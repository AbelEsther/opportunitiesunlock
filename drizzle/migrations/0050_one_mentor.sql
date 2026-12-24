-- A student has one mentor. While one mentor is deciding, the student cannot be offered to another.
-- Who each student is waiting for: every group for our administrators, and only their own students for a school's admins.
create function public.waiting_for_mentor() returns jsonb language plpgsql stable security definer set search_path = public as $$
declare v_team boolean := coalesce(public.has_role(auth.uid(), 'admin'), false); v_school uuid;
begin
  if not v_team then
    select id into v_school from public.schools where owner_id = public.my_school_owner() and status = 'active' and public.has_role(auth.uid(), 'school');
    if v_school is null or not public.account_is_active(auth.uid()) then raise exception 'NOT_ALLOWED' using errcode = '42501'; end if;
  end if;
  return (select coalesce(jsonb_object_agg(r.student_id, m.full_name), '{}'::jsonb) from public.link_requests r join public.students s on s.user_id = r.student_id
    join public.mentors m on m.user_id = r.mentor_id where r.status = 'pending' and r.passed_at is not null and (v_team or s.school_id = v_school));
end $$;

-- Takes back an offer that has not been answered. A mentor the student already has stays.
create function public.cancel_assignment(p_student uuid) returns void language plpgsql security definer set search_path = public as $$
declare st public.students; r public.link_requests;
begin
  select * into st from public.students where user_id = p_student for update;
  if st.user_id is null or not public.account_is_active(auth.uid()) or not (coalesce(public.has_role(auth.uid(), 'admin'), false) or exists (select 1 from public.schools
    where id = st.school_id and owner_id = public.my_school_owner() and status = 'active' and coalesce(public.has_role(auth.uid(), 'school'), false))) then
    raise exception 'NOT_ALLOWED' using errcode = '42501';
  end if;
  select * into r from public.link_requests where student_id = p_student and mentor_id is not null and status = 'pending' and passed_at is not null for update;
  if r.id is null then raise exception 'REQUEST_GONE'; end if;
  update public.link_requests set status = 'cancelled', decided_at = now() where id = r.id;
  perform public.live_notify(array[r.mentor_id], st.preferred_name || ' is no longer waiting for your answer. An administrator took the request back.', '/dashboard?section=students');
  perform public.live_notify(array[p_student], 'An administrator took back the request for ' || (select full_name from public.mentors where user_id = r.mentor_id) || ' to be your mentor.', '/dashboard?section=mentor');
  perform public.write_log('mentor_assignment', p_student, jsonb_build_object('status', 'cancelled'), public.log_label(p_student) || ' assigned to ' || public.log_label(r.mentor_id));
end $$;
revoke execute on function public.waiting_for_mentor(), public.cancel_assignment(uuid) from public, anon;
grant execute on function public.waiting_for_mentor(), public.cancel_assignment(uuid) to authenticated, service_role;

-- A mentor who turns a student down gets that place back on their offer.
create function public.free_offered_place() returns trigger language plpgsql security definer set search_path = public as $$
declare v uuid;
begin
  for v in delete from public.mentor_ask_given g using public.mentor_asks a where a.id = g.ask_id and a.mentor_id = new.mentor_id and g.student_id = new.student_id returning g.ask_id loop
    update public.mentor_asks set status = 'approved' where id = v and status = 'done';
  end loop;
  return null;
end $$;
revoke execute on function public.free_offered_place() from public, anon, authenticated;
create trigger free_offered_place after update of status on public.link_requests for each row
  when (old.status = 'pending' and new.status in ('declined', 'cancelled') and new.is_assignment) execute function public.free_offered_place();

-- As before, but refused while another mentor is deciding.
CREATE OR REPLACE FUNCTION public.queue_mentor_assignment(p_student uuid, p_mentor uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE st public.students; r public.link_requests; v_name text;
BEGIN
  SELECT * INTO st FROM public.students WHERE user_id = p_student FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'NOT_FOUND'; END IF;
  IF st.review_status <> 'approved' THEN RAISE EXCEPTION 'STUDENT_NOT_REVIEWED'; END IF;
  IF st.consent_status = 'pending' THEN RAISE EXCEPTION 'CONSENT_PENDING'; END IF;
  IF NOT public.account_is_active(p_student) THEN RAISE EXCEPTION 'STUDENT_SUSPENDED'; END IF;
  IF NOT public.is_active_mentor(p_mentor) THEN RAISE EXCEPTION 'MENTOR_NOT_APPROVED'; END IF;
  IF public.mentor_school(p_mentor) IS DISTINCT FROM st.school_id THEN RAISE EXCEPTION 'NOT_SAME_GROUP'; END IF;
  IF st.mentor_id IS NOT DISTINCT FROM p_mentor THEN RETURN; END IF;
  SELECT * INTO r FROM public.link_requests WHERE student_id = p_student AND mentor_id IS NOT NULL AND status = 'pending' FOR UPDATE;
  IF FOUND AND r.mentor_id = p_mentor AND r.is_assignment AND r.replaces_mentor_id IS NOT DISTINCT FROM st.mentor_id THEN RETURN; END IF;
  IF r.id IS NOT NULL AND r.mentor_id <> p_mentor AND r.passed_at IS NOT NULL THEN RAISE EXCEPTION 'STUDENT_IS_WAITING'; END IF;
  UPDATE public.link_requests SET status = 'cancelled', decided_at = now()
    WHERE student_id = p_student AND mentor_id IS NOT NULL AND status = 'pending';
  INSERT INTO public.link_requests(student_id, mentor_id, passed_at, checked_by, is_assignment, replaces_mentor_id)
    VALUES(p_student, p_mentor, now(), auth.uid(), true, st.mentor_id);
  SELECT full_name INTO v_name FROM public.mentors WHERE user_id = p_mentor;
  PERFORM public.live_notify(array[p_mentor], st.preferred_name || ' has been assigned to you. Accept or reject the assignment.', '/dashboard?section=students');
  PERFORM public.live_notify(array[p_student], 'Your assignment to ' || v_name || ' is waiting for their decision.', '/dashboard?section=mentor');
  PERFORM public.write_log('mentor_assignment', p_student, jsonb_build_object('mentor', p_mentor, 'status', 'pending'), public.log_label(p_student) || ' assigned to ' || public.log_label(p_mentor));
END $function$;
-- As before, without students who are waiting for a mentor's answer.
CREATE OR REPLACE FUNCTION public.group_free_students()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare w record;
begin
  select * into w from public.request_checker();
  return (select coalesce(jsonb_agg(jsonb_build_object('id', s.user_id, 'name', s.full_name || coalesce(' (' || lpad(s.member_number::text, 3, '0') || ')', ''), 'subjects', s.subjects, 'exam_year', s.exam_year) order by s.full_name), '[]'::jsonb)
    from public.students s where s.school_id is not distinct from w.v_school and s.review_status = 'approved' and s.consent_status <> 'pending' and public.account_is_active(s.user_id)
      and (s.mentor_id is null or not public.is_active_mentor(s.mentor_id))
      and not exists (select 1 from public.link_requests r where r.student_id = s.user_id and r.mentor_id is not null and r.status = 'pending' and r.passed_at is not null));
end $function$;
notify pgrst, 'reload schema';
