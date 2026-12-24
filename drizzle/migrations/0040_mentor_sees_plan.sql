-- A mentor can look at the study plan and calendar of a student who is linked with them. Looking only.

create function public.mentor_student_plan(p_student uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare v_data jsonb;
begin
  -- The same rule as mentor_plans(): linked now, consent settled, and both accounts active.
  if not exists (
    select 1 from public.students s
    where s.user_id = p_student and s.mentor_id = auth.uid() and s.consent_status <> 'pending'
      and public.is_active_mentor(auth.uid()) and public.account_is_active(s.user_id)
  ) then raise exception 'NOT_ALLOWED' using errcode = '42501'; end if;
  select data into v_data from public.study_progress where student_id = p_student;
  return jsonb_build_object(
    -- Only what the calendar draws. Not their answers, and not how confident they said they are.
    'plan', case when jsonb_typeof(v_data #> '{plan,slots}') = 'array' then jsonb_build_object(
      'startDate', v_data #> '{plan,startDate}', 'weeks', v_data #> '{plan,weeks}',
      'slots', (select coalesce(jsonb_agg(jsonb_strip_nulls(jsonb_build_object(
          'id', slot -> 'id', 'week', slot -> 'week', 'date', slot -> 'date', 'subject', slot -> 'subject',
          'topic', slot -> 'topic', 'done', slot -> 'done', 'from', slot -> 'from')) order by n), '[]'::jsonb)
        from jsonb_array_elements(v_data #> '{plan,slots}') with ordinality as x(slot, n))) end,
    'setup', case when jsonb_typeof(v_data -> 'setup') = 'object' then jsonb_build_object(
      'subjects', v_data #> '{setup,subjects}', 'days', v_data #> '{setup,days}', 'startTime', v_data #> '{setup,startTime}') end,
    'classes', coalesce((
      select jsonb_agg(jsonb_build_object('id', c.id, 'title', c.title, 'starts_at', c.starts_at, 'teacher', c.teacher_name,
        'over', e.ends <= now(), 'attended', coalesce(a.attended, false)) order by c.starts_at)
      from public.live_classes c
      cross join lateral (select c.starts_at + make_interval(mins => c.minutes) as ends) e
      left join public.live_attendance a on a.class_id = c.id and a.student_id = p_student
      where not c.cancelled and c.starts_at > now() - interval '365 days' and exists (
        select 1 from public.live_invited(c.id, c.audience, c.subject, c.host_id, c.by_ou, e.ends) i where i.student_id = p_student)
    ), '[]'::jsonb),
    'quizzes', coalesce((
      select jsonb_agg(jsonb_build_object('id', q.id, 'title', q.title, 'opens_at', q.opens_at) order by q.opens_at)
      from public.live_quizzes q
      where q.status = 'published' and q.opens_at > now() - interval '365 days' and exists (
        select 1 from public.live_invited(q.id, q.audience, q.subject, q.host_id, q.by_ou, q.closes_at) i where i.student_id = p_student)
    ), '[]'::jsonb));
end $$;

revoke execute on function public.mentor_student_plan(uuid) from public, anon;
grant execute on function public.mentor_student_plan(uuid) to authenticated, service_role;
notify pgrst, 'reload schema';
