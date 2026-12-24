-- A class can be scheduled before it has a Google Meet or Zoom link, and a live quiz can be made for it afterwards.
create function public.set_class_link(p_id uuid, p_url text) returns void language plpgsql security definer set search_path = public as $$
declare c public.live_classes; v_url text := btrim(coalesce(p_url, ''));
begin
  perform public.live_need_host();
  select * into c from public.live_classes where id = p_id for update;
  if not found or not public.live_can_run_class(c) then raise exception 'NOT_FOUND'; end if;
  if c.cancelled then raise exception 'ALREADY_CANCELLED'; end if;
  if v_url !~* '^https://(meet\.google\.com/[a-z0-9/?=&_-]+|([a-z0-9-]+\.)?zoom\.us/\S+)$' or length(v_url) > 500 then raise exception 'INVALID_MEETING_LINK'; end if;
  update public.live_classes set meeting_url = v_url where id = p_id;
  -- Students were told that the link was still to come.
  if c.meeting_url = '' then
    perform public.live_notify(array(select student_id from public.live_invited(c.id, c.audience, c.subject, c.host_id, c.by_ou, c.starts_at + make_interval(mins => c.minutes))),
      'The link for ' || c.title || ' is ready. Join from 10 minutes before it starts.', '/live-classes/' || p_id);
  end if;
end $$;

create function public.set_class_quiz(p_id uuid, p_quiz uuid) returns void language plpgsql security definer set search_path = public as $$
declare c public.live_classes;
begin
  perform public.live_need_host();
  select * into c from public.live_classes where id = p_id for update;
  if not found or not public.live_can_run_class(c) or not exists (select 1 from public.live_quizzes q where q.id = p_quiz and q.status <> 'cancelled' and public.live_can_run_quiz(q)) then
    raise exception 'NOT_FOUND';
  end if;
  if c.cancelled then raise exception 'ALREADY_CANCELLED'; end if;
  update public.live_classes set quiz_id = p_quiz where id = p_id;
end $$;
revoke execute on function public.set_class_link(uuid, text), public.set_class_quiz(uuid, uuid) from public, anon;
grant execute on function public.set_class_link(uuid, text), public.set_class_quiz(uuid, uuid) to authenticated, service_role;

-- As before, but the meeting link can be left out.
CREATE OR REPLACE FUNCTION public.live_save_class(p_id uuid, p jsonb, p_weeks integer DEFAULT 1)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_id uuid := p_id; v_first uuid; v_old public.live_classes; v_ou boolean := public.live_is_admin(); v_host uuid := auth.uid();
  v_starts timestamptz := (p ->> 'starts_at')::timestamptz; v_minutes integer := (p ->> 'minutes')::integer;
  v_url text := btrim(coalesce(p ->> 'meeting_url', '')); v_teacher uuid := nullif(p ->> 'teacher_id', '')::uuid;
  v_teacher_name text; v_quiz uuid := nullif(p ->> 'quiz_id', '')::uuid; v_week integer; v_request uuid := nullif(p ->> 'request_id', '')::uuid;
  v_school uuid := case when p_id is null then public.my_open_school() end;
begin
  perform public.live_need_host();
  if p_id is not null then
    select * into v_old from public.live_classes where id = p_id for update;
    if not found or not public.live_can_run_class(v_old) then raise exception 'NOT_FOUND'; end if;
    if v_old.cancelled then raise exception 'ALREADY_CANCELLED'; end if;
    v_ou := v_old.by_ou; v_host := v_old.host_id; v_school := v_old.school_id;
    -- Only an administrator, ours or the group's, decides who teaches or who is invited to their class.
    if (v_ou or v_school is not null) and not public.live_is_admin() and v_school is distinct from public.my_open_school() then
      v_teacher := v_old.teacher_id;
      p := p || jsonb_build_object('audience', v_old.audience, 'students',
        coalesce((select jsonb_agg(student_id) from public.live_invites where item_id = p_id), '[]'::jsonb));
    end if;
  end if;
  if v_url <> '' and (v_url !~* '^https://(meet\.google\.com/[a-z0-9/?=&_-]+|([a-z0-9-]+\.)?zoom\.us/\S+)$' or length(v_url) > 500) then
    raise exception 'INVALID_MEETING_LINK';
  end if;
  if v_minutes is null or v_minutes not between 10 and 240 then raise exception 'INVALID_MINUTES'; end if;
  if v_starts is null or (v_starts < now() and v_starts is distinct from v_old.starts_at) or v_starts > now() + interval '1 year' then
    raise exception 'INVALID_TIMES';
  end if;
  if p_weeks is null or p_weeks not between 1 and 12 then raise exception 'INVALID_WEEKS'; end if;
  if not v_ou and v_school is null then v_teacher := v_host; end if;
  if v_teacher is not null and (not public.is_active_mentor(v_teacher) or (v_school is not null and public.mentor_school(v_teacher) is distinct from v_school)) then raise exception 'MENTOR_NOT_APPROVED'; end if;
  v_teacher_name := coalesce((select full_name from public.mentors where user_id = v_teacher),
    (select name from public.schools where id = v_school), 'Opportunities Unlock');
  if v_quiz is not null and v_quiz is distinct from v_old.quiz_id
     and not exists (select 1 from public.live_quizzes q where q.id = v_quiz and public.live_can_run_quiz(q)) then
    raise exception 'NOT_FOUND';
  end if;
  for v_week in 0 .. (case when p_id is null then p_weeks else 1 end) - 1 loop
    if p_id is null then
      insert into public.live_classes (host_id, by_ou, host_name, teacher_name, title, subject, topic, description, starts_at, minutes, audience, meeting_url, school_id)
      values (v_host, v_ou, case when v_ou then 'Opportunities Unlock' when v_school is not null then (select name from public.schools where id = v_school) else v_teacher_name end, v_teacher_name,
        public.live_text(p, 'title', 3, 120), public.live_text(p, 'subject', 2, 60), public.live_text(p, 'topic', 2, 120),
        public.live_text(p, 'description', 10, 600), v_starts, v_minutes, case when v_ou or v_school is not null then 'all' else 'mentees' end, v_url, v_school)
      returning id into v_id;
      v_first := coalesce(v_first, v_id);
    end if;
    perform public.live_set_invites(v_id, p, v_ou, v_host);
    update public.live_classes
    set title = public.live_text(p, 'title', 3, 120), subject = public.live_text(p, 'subject', 2, 60),
        topic = public.live_text(p, 'topic', 2, 120), description = public.live_text(p, 'description', 10, 600),
        starts_at = v_starts + make_interval(days => 7 * v_week), minutes = v_minutes, audience = p ->> 'audience',
        meeting_url = v_url, teacher_id = v_teacher, teacher_name = v_teacher_name,
        recorded = coalesce((p ->> 'recorded')::boolean, false), notes_url = public.live_web_link(p, 'notes_url'),
        practice_after = coalesce((p ->> 'practice_after')::boolean, false), quiz_id = v_quiz
    where id = v_id;
  end loop;
  v_id := coalesce(v_first, v_id);
  perform public.live_notify(
    array(select i.student_id from public.live_classes c, public.live_invited(c.id, c.audience, c.subject, c.host_id, c.by_ou, c.starts_at + make_interval(mins => c.minutes)) i where c.id = v_id),
    case when p_id is null then 'New class: ' else 'Class changed: ' end || btrim(p ->> 'title') || ', ' || public.live_wat(v_starts)
      || case when p_id is null and p_weeks > 1 then ', and every week after for ' || p_weeks || ' weeks in all' else '' end || '.',
    '/live-classes/' || v_id);
  if (v_ou or v_school is not null) and v_teacher is not null and v_teacher is distinct from v_old.teacher_id and v_teacher <> auth.uid() then
    perform public.live_notify(array[v_teacher], 'You have been asked to teach: ' || btrim(p ->> 'title') || ', ' || public.live_wat(v_starts) || '.', '/live-classes/' || v_id);
  end if;
  if v_request is not null and v_school is not null then
    if public.group_askers(v_request, v_school) <> '[]'::jsonb then perform public.group_answer_request(v_request, v_school, v_id); end if;
  elsif v_request is not null then
    update public.live_requests set closed = true, class_id = v_id where id = v_request and not closed;
  end if;
  return v_id;
end $function$;
-- As before. A student is not marked as attending a class that has no link yet.
CREATE OR REPLACE FUNCTION public.live_join_class(p_id uuid)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare c public.live_classes; v_ends timestamptz;
begin
  if auth.uid() is null then raise exception 'NOT_SIGNED_IN' using errcode = '28000'; end if;
  select * into c from public.live_classes where id = p_id;
  if not found then raise exception 'NOT_FOUND'; end if;
  v_ends := c.starts_at + make_interval(mins => c.minutes);
  if c.cancelled then raise exception 'ALREADY_CANCELLED'; end if;
  if public.live_can_run_class(c) then return c.meeting_url; end if;
  if not public.live_is_student() or not exists (
    select 1 from public.live_invited(c.id, c.audience, c.subject, c.host_id, c.by_ou, v_ends) i where i.student_id = auth.uid()
  ) then raise exception 'NOT_FOUND'; end if;
  if now() < c.starts_at - interval '10 minutes' then raise exception 'CLASS_NOT_OPEN'; end if;
  if now() >= v_ends then raise exception 'CLASS_OVER'; end if;
  if c.meeting_url = '' then raise exception 'NO_LINK_YET'; end if;
  insert into public.live_attendance (class_id, student_id, joined_at, attended) values (p_id, auth.uid(), now(), true)
  on conflict (class_id, student_id) do update set joined_at = coalesce(live_attendance.joined_at, now()), attended = true;
  return c.meeting_url;
end $function$;
-- As before, and says whether the link has been added. The link itself is never in the list.
CREATE OR REPLACE FUNCTION public.live_list_classes()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', c.id, 'title', c.title, 'subject', c.subject, 'topic', c.topic, 'description', c.description,
    'starts_at', c.starts_at, 'minutes', c.minutes, 'audience', c.audience, 'by_ou', c.by_ou, 'host_name', c.host_name,
    'teacher_name', c.teacher_name, 'recorded', c.recorded, 'cancelled', c.cancelled, 'mine', m.can_run,
    'notes_url', c.notes_url, 'practice_after', c.practice_after, 'quiz_id', c.quiz_id, 'has_link', c.meeting_url <> '',
    'replay_url', case when e.ends <= now() then c.replay_url end, 'summary', case when e.ends <= now() then c.summary end,
    'attended', coalesce(a.attended, false), 'stars', a.stars, 'understood', a.understood
  ) order by c.starts_at), '[]'::jsonb)
  from public.live_classes c
  cross join lateral (select c.starts_at + make_interval(mins => c.minutes) as ends) e
  cross join lateral (select public.live_can_run_class(c) as can_run) m
  left join public.live_attendance a on a.class_id = c.id and a.student_id = auth.uid()
  where auth.uid() is not null and c.starts_at > now() - interval '365 days' and (
    m.can_run
    or (public.live_is_student() and exists (
      select 1 from public.live_invited(c.id, c.audience, c.subject, c.host_id, c.by_ou, e.ends) i where i.student_id = auth.uid()))
  )
$function$;
notify pgrst, 'reload schema';
