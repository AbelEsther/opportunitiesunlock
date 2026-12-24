-- Assignments wait for the mentor's decision; existing links remain unchanged.
ALTER TABLE public.link_requests ADD COLUMN is_assignment boolean NOT NULL DEFAULT false;
ALTER TABLE public.link_requests ADD COLUMN replaces_mentor_id uuid;

-- Internal helper: existing checked functions enforce the administrator's group.
CREATE FUNCTION public.queue_mentor_assignment(p_student uuid, p_mentor uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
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
  UPDATE public.link_requests SET status = 'cancelled', decided_at = now()
    WHERE student_id = p_student AND mentor_id IS NOT NULL AND status = 'pending';
  INSERT INTO public.link_requests(student_id, mentor_id, passed_at, checked_by, is_assignment, replaces_mentor_id)
    VALUES(p_student, p_mentor, now(), auth.uid(), true, st.mentor_id);
  SELECT full_name INTO v_name FROM public.mentors WHERE user_id = p_mentor;
  PERFORM public.live_notify(array[p_mentor], st.preferred_name || ' has been assigned to you. Accept or reject the assignment.', '/dashboard?section=students');
  PERFORM public.live_notify(array[p_student], 'Your assignment to ' || v_name || ' is waiting for their decision.', '/dashboard?section=mentor');
  PERFORM public.write_log('mentor_assignment', p_student, jsonb_build_object('mentor', p_mentor, 'status', 'pending'), public.log_label(p_student) || ' assigned to ' || public.log_label(p_mentor));
END $$;
REVOKE EXECUTE ON FUNCTION public.queue_mentor_assignment(uuid, uuid) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.queue_mentor_assignment(uuid, uuid) TO service_role;


CREATE OR REPLACE FUNCTION public.admin_link_student(p_student_id uuid, p_mentor_id uuid DEFAULT NULL::uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare st public.students;
begin
  if not public.has_role(auth.uid(), 'admin') then raise exception 'NOT_ALLOWED' using errcode = '42501'; end if;
  select * into st from public.students where user_id = p_student_id for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  if p_mentor_id is null then
    update public.link_requests set status = 'cancelled', decided_at = now() where student_id = p_student_id and mentor_id is not null and status = 'pending';
    update public.students set mentor_id = null, linked_at = null where user_id = p_student_id;
    return;
  end if;
  if st.review_status <> 'approved' then raise exception 'STUDENT_NOT_REVIEWED'; end if;
  if st.consent_status = 'pending' then raise exception 'CONSENT_PENDING'; end if;
  if exists (select 1 from public.profiles where user_id = p_student_id and suspended) then raise exception 'STUDENT_SUSPENDED'; end if;
  if not public.is_active_mentor(p_mentor_id) then raise exception 'MENTOR_NOT_APPROVED'; end if;
  if public.mentor_school(p_mentor_id) is distinct from st.school_id then raise exception 'NOT_SAME_GROUP'; end if;
  if st.mentor_id is not distinct from p_mentor_id then return; end if;
  perform public.queue_mentor_assignment(p_student_id, p_mentor_id);
end $function$;

CREATE OR REPLACE FUNCTION public.school_assign_student(p_student_id uuid, p_mentor_id uuid DEFAULT NULL::uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare v_school public.schools; st public.students;
begin
  if auth.uid() is null or not public.has_role(auth.uid(), 'school') then raise exception 'NOT_ALLOWED' using errcode = '42501'; end if;
  select * into v_school from public.schools where owner_id = public.my_school_owner() for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  if v_school.status <> 'active' then raise exception 'SCHOOL_NOT_ACTIVE'; end if;
  select * into st from public.students where user_id = p_student_id and school_id = v_school.id for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  if p_mentor_id is null then
    update public.link_requests set status = 'cancelled', decided_at = now() where student_id = p_student_id and mentor_id is not null and status = 'pending';
    update public.students set mentor_id = null, linked_at = null where user_id = p_student_id;
    return;
  end if;
  if st.review_status <> 'approved' then raise exception 'STUDENT_NOT_REVIEWED'; end if;
  if st.consent_status = 'pending' then raise exception 'CONSENT_PENDING'; end if;
  if not public.account_is_active(p_student_id) then raise exception 'STUDENT_SUSPENDED'; end if;
  if public.mentor_school(p_mentor_id) is distinct from v_school.id or not public.is_active_mentor(p_mentor_id) then raise exception 'TEACHER_NOT_APPROVED'; end if;
  if st.mentor_id is not distinct from p_mentor_id then return; end if;
  perform public.queue_mentor_assignment(p_student_id, p_mentor_id);
end $function$;

CREATE OR REPLACE FUNCTION public.link_for_ask(p_student uuid, p_mentor uuid, p_school uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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
  perform public.queue_mentor_assignment(p_student, p_mentor);
end $function$;

CREATE OR REPLACE FUNCTION public.answer_link_request(p_id uuid, p_accept boolean)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare r public.link_requests%rowtype; st public.students%rowtype; v_school public.schools%rowtype; v_name text;
begin
  if auth.uid() is null then raise exception 'NOT_SIGNED_IN' using errcode = '28000'; end if;
  if p_accept is null then raise exception 'INVALID_DECISION'; end if;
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
      if st.review_status <> 'approved' then raise exception 'STUDENT_NOT_REVIEWED'; end if;
      if st.consent_status = 'pending' then raise exception 'CONSENT_PENDING'; end if;
      if public.mentor_school(r.mentor_id) is distinct from st.school_id then raise exception 'NOT_SAME_GROUP'; end if;
      if r.is_assignment then
        if st.mentor_id is distinct from r.replaces_mentor_id then raise exception 'REQUEST_GONE'; end if;
      elsif st.mentor_id is not null and public.is_active_mentor(st.mentor_id) then
        raise exception 'STUDENT_HAS_MENTOR';
      end if;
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
  if r.is_assignment then
    perform public.live_notify(array[r.checked_by], 'The mentor ' || case when p_accept then 'accepted' else 'rejected' end || ' the student assignment.', '/dashboard');
    perform public.write_log('mentor_assignment_decision', r.student_id, jsonb_build_object('mentor', r.mentor_id, 'accepted', p_accept), public.log_label(r.student_id) || ' assigned to ' || public.log_label(r.mentor_id));
  end if;
end $function$;

CREATE OR REPLACE FUNCTION public.incoming_link_requests()
 RETURNS TABLE(id uuid, name text, subjects text[], exam_year integer, created_at timestamp with time zone, for_mentor boolean)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select r.id, case when r.mentor_id is null then st.full_name else st.preferred_name end, st.subjects, st.exam_year, r.created_at, r.mentor_id is not null
  from public.link_requests r join public.students st on st.user_id = r.student_id
  where r.status = 'pending' and public.account_is_active(st.user_id) and (
    (r.mentor_id = auth.uid() and r.passed_at is not null and public.is_active_mentor(auth.uid()) and st.consent_status <> 'pending' and st.review_status = 'approved' and public.mentor_school(r.mentor_id) is not distinct from st.school_id)
    or (st.school_id is null and exists (select 1 from public.schools s where s.id = r.school_id and s.owner_id = public.my_school_owner()
        and s.status = 'active' and public.account_is_active(auth.uid())))
  )
  order by r.created_at
$function$;
