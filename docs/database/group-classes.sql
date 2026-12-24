-- The admins of a school or organisation can schedule classes and create live quizzes for their own students.
-- `school_id` is set only on those. Our own and a mentor's stay exactly as they are.
alter table public.live_classes add column school_id uuid references public.schools(id) on delete cascade;
alter table public.live_quizzes add column school_id uuid references public.schools(id) on delete cascade;

create function public.live_group_of(p_item uuid) returns uuid language sql stable security definer set search_path = public as $$
  select coalesce((select school_id from public.live_classes where id = p_item), (select school_id from public.live_quizzes where id = p_item))
$$;
revoke execute on function public.live_group_of(uuid) from public, anon, authenticated;

-- A request can come from students of many groups. When one group answers it, it stays open for the others.
create table public.group_requests_done (
  request_id uuid not null references public.live_requests(id) on delete cascade,
  school_id uuid not null references public.schools(id) on delete cascade,
  class_id uuid references public.live_classes(id) on delete set null,
  at timestamptz not null default now(),
  primary key (request_id, school_id)
);
alter table public.group_requests_done enable row level security;
revoke all on public.group_requests_done from public, anon, authenticated;
grant all on public.group_requests_done to service_role;

-- Who it is for. Everything else asks this function, so a group's class or quiz never reaches anyone outside the group.
create or replace function public.live_invited(p_item uuid, p_audience text, p_subject text, p_host uuid, p_by_ou boolean, p_ends timestamp with time zone)
 RETURNS TABLE(student_id uuid, preferred_name text)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $$
  select s.user_id, s.preferred_name
  from public.students s join public.profiles p on p.user_id = s.user_id
    cross join (select public.live_group_of(p_item) as school) g
  where s.consent_status <> 'pending' and s.review_status = 'approved' and not p.suspended
    and greatest(s.created_at, coalesce(s.consent_recorded_at, s.created_at), coalesce(s.reviewed_at, s.created_at)) < p_ends
    and case when g.school is not null then s.school_id = g.school and exists (select 1 from public.schools h where h.id = g.school and h.status = 'active')
      else p_by_ou or (s.mentor_id = p_host and s.linked_at < p_ends and public.is_active_mentor(p_host)) end
    and case p_audience
      when 'all' then p_by_ou or g.school is not null
      when 'subject' then (p_by_ou or g.school is not null) and p_subject = any (s.subjects)
      when 'mentees' then not p_by_ou and g.school is null
      else exists (select 1 from public.live_invites i where i.item_id = p_item and i.student_id = s.user_id)
    end
$$;

-- Who runs it: either admin of the group, and the teacher they chose while that teacher is in the group.
-- Always yes or no. A class with no teacher used to give neither, and "not neither" let any approved mentor open or cancel it.
create or replace function public.live_can_run_class(c live_classes)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $$
  select coalesce(public.live_is_admin()
    or (public.is_active_mentor(auth.uid())
        and ((not c.by_ou and c.school_id is null and c.host_id = auth.uid())
          or (c.teacher_id = auth.uid() and (c.school_id is null or c.school_id is not distinct from public.mentor_school(auth.uid())))))
    or coalesce(c.school_id = public.my_open_school(), false), false)
$$;

create or replace function public.live_can_run_quiz(q live_quizzes)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $$
  select coalesce(public.live_is_admin()
    or (not q.by_ou and q.school_id is null and q.host_id = auth.uid() and public.is_active_mentor(auth.uid()))
    or coalesce(q.school_id = public.my_open_school(), false), false)
$$;

create or replace function public.live_need_host()
 RETURNS void
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $$
begin
  if auth.uid() is null then raise exception 'NOT_SIGNED_IN' using errcode = '28000'; end if;
  if not (public.live_is_admin() or public.is_active_mentor(auth.uid()) or public.my_open_school() is not null) then
    raise exception 'NOT_ALLOWED' using errcode = '42501';
  end if;
end $$;

-- For the forms. A group's admin sees all of the group's students and teachers, even when they are a mentor too.
create or replace function public.live_people()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $$
declare v_admin boolean := public.live_is_admin(); v_school uuid := public.my_open_school();
begin
  perform public.live_need_host();
  return jsonb_build_object(
    'students', coalesce((
      select jsonb_agg(jsonb_build_object('id', s.user_id, 'name', case when v_school is null then s.preferred_name else s.full_name end, 'subjects', s.subjects) order by case when v_school is null then s.preferred_name else s.full_name end)
      from public.students s join public.profiles p on p.user_id = s.user_id
      where s.consent_status <> 'pending' and s.review_status = 'approved' and not p.suspended and (v_admin or case when v_school is null then s.mentor_id = auth.uid() else s.school_id = v_school end)
    ), '[]'::jsonb),
    'mentors', case when v_admin or v_school is not null then coalesce((
      select jsonb_agg(jsonb_build_object('id', m.user_id, 'name', m.full_name, 'subjects', m.subjects) order by m.full_name)
      from public.mentors m where public.is_active_mentor(m.user_id) and (v_school is null or public.mentor_school(m.user_id) = v_school)
    ), '[]'::jsonb) else '[]'::jsonb end
  );
end $$;

-- Invitations inside a group.
create or replace function public.live_set_invites(p_item uuid, p jsonb, p_by_ou boolean, p_host uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $$
declare v_audience text := p ->> 'audience'; v_school uuid := public.live_group_of(p_item);
begin
  if v_audience is null or v_audience not in ('all', 'subject', 'mentees', 'chosen')
     or ((p_by_ou or v_school is not null) and v_audience = 'mentees') or (not p_by_ou and v_school is null and v_audience in ('all', 'subject')) then
    raise exception 'INVALID_AUDIENCE';
  end if;
  delete from public.live_invites where item_id = p_item;
  if v_audience = 'chosen' then
    insert into public.live_invites (item_id, student_id)
    select p_item, s.user_id from public.students s
    where s.user_id::text in (select jsonb_array_elements_text(coalesce(p -> 'students', '[]'::jsonb)))
      and case when v_school is not null then s.school_id = v_school else p_by_ou or s.mentor_id = p_host end;
    if not found then raise exception 'NOBODY_INVITED'; end if;
  end if;
end $$;

-- Marks a request as answered for this group only, and closes it when nobody outside the group has asked.
create function public.group_answer_request(p_request uuid, p_school uuid, p_class uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  insert into public.group_requests_done (request_id, school_id, class_id) values (p_request, p_school, p_class)
  on conflict (request_id, school_id) do update set class_id = excluded.class_id, at = now();
  if not exists (select 1 from public.live_request_votes v join public.students s on s.user_id = v.student_id where v.request_id = p_request and s.school_id is distinct from p_school)
    and not exists (select 1 from public.class_request_askers a where a.request_id = p_request and public.mentor_school(a.user_id) is distinct from p_school) then
    update public.live_requests set closed = true, class_id = p_class where id = p_request and not closed;
  end if;
end $$;
revoke execute on function public.group_answer_request(uuid, uuid, uuid) from public, anon, authenticated;

-- What this group's own students and teachers asked for. Names, never emails.
create function public.group_askers(p_request uuid, p_school uuid) returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('kind', kind, 'name', name, 'email', null, 'school', null, 'at', at) order by at nulls first, name), '[]'::jsonb) from (
    select 'student' as kind, s.full_name || coalesce(' (' || lpad(s.member_number::text, 3, '0') || ')', '') as name, v.created_at as at
    from public.live_request_votes v join public.students s on s.user_id = v.student_id where v.request_id = p_request and s.school_id = p_school
    union all
    select 'mentor', m.full_name, a.created_at from public.class_request_askers a join public.mentors m on m.user_id = a.user_id
    where a.request_id = p_request and public.mentor_school(a.user_id) = p_school) x
$$;
revoke execute on function public.group_askers(uuid, uuid) from public, anon, authenticated;

create function public.group_remove_request(p_id uuid) returns void language plpgsql security definer set search_path = public as $$
declare v_school uuid := public.my_open_school();
begin
  if v_school is null or public.group_askers(p_id, v_school) = '[]'::jsonb then raise exception 'NOT_ALLOWED' using errcode = '42501'; end if;
  perform public.group_answer_request(p_id, v_school, null);
end $$;

-- Scheduling a class.
create or replace function public.live_save_class(p_id uuid, p jsonb, p_weeks integer DEFAULT 1)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $$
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
  if v_url !~* '^https://(meet\.google\.com/[a-z0-9/?=&_-]+|([a-z0-9-]+\.)?zoom\.us/\S+)$' or length(v_url) > 500 then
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
end $$;

-- Creating a quiz.
create or replace function public.live_save_quiz(p_id uuid, p jsonb)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $$
declare
  v_id uuid := p_id; v_old public.live_quizzes; v_ou boolean := public.live_is_admin(); v_host uuid := auth.uid();
  v_opens timestamptz := (p ->> 'opens_at')::timestamptz; v_closes timestamptz := (p ->> 'closes_at')::timestamptz;
  v_minutes integer := (p ->> 'minutes')::integer; v_questions jsonb; v_started boolean := false;
  v_school uuid := case when p_id is null then public.my_open_school() end;
begin
  perform public.live_need_host();
  if p_id is not null then
    select * into v_old from public.live_quizzes where id = p_id for update;
    if not found or not public.live_can_run_quiz(v_old) then raise exception 'NOT_FOUND'; end if;
    if v_old.status = 'cancelled' then raise exception 'ALREADY_CANCELLED'; end if;
    v_ou := v_old.by_ou; v_host := v_old.host_id;
    v_started := exists (select 1 from public.live_quiz_attempts where quiz_id = p_id);
  end if;
  v_questions := public.live_check_questions(p -> 'questions');
  if v_minutes is null or v_minutes not between 1 and 180 then raise exception 'INVALID_MINUTES'; end if;
  if v_opens is null or v_closes is null or v_closes < v_opens + make_interval(mins => v_minutes)
     or v_closes > v_opens + interval '31 days' then
    raise exception 'INVALID_TIMES';
  end if;
  if v_started then
    -- Everyone must be marked on the same quiz, so only these can change once someone has begun.
    update public.live_quizzes
    set title = public.live_text(p, 'title', 3, 120), closes_at = greatest(v_closes, v_old.closes_at),
        leaderboard = coalesce((p ->> 'leaderboard')::boolean, false)
    where id = p_id;
    return p_id;
  end if;
  if p_id is null then
    insert into public.live_quizzes (host_id, by_ou, host_name, title, subject, minutes, opens_at, closes_at, audience, questions, school_id)
    values (v_host, v_ou,
      case when v_ou then 'Opportunities Unlock' when v_school is not null then (select name from public.schools where id = v_school) else (select full_name from public.mentors where user_id = v_host) end,
      public.live_text(p, 'title', 3, 120), public.live_text(p, 'subject', 2, 60), v_minutes, v_opens, v_closes,
      case when v_ou or v_school is not null then 'all' else 'mentees' end, v_questions, v_school)
    returning id into v_id;
  end if;
  perform public.live_set_invites(v_id, p, v_ou, v_host);
  update public.live_quizzes
  set title = public.live_text(p, 'title', 3, 120), subject = public.live_text(p, 'subject', 2, 60),
      minutes = v_minutes, opens_at = v_opens, closes_at = v_closes, audience = p ->> 'audience',
      leaderboard = coalesce((p ->> 'leaderboard')::boolean, false), questions = v_questions
  where id = v_id;
  if v_old.status = 'published' then
    perform public.live_notify(
      array(select i.student_id from public.live_quizzes q, public.live_invited(q.id, q.audience, q.subject, q.host_id, q.by_ou, q.closes_at) i where q.id = v_id),
      'Quiz changed: ' || (p ->> 'title') || '. It opens ' || public.live_wat(v_opens) || '.', '/live-quizzes/' || v_id);
  end if;
  return v_id;
end $$;

-- Our own lists say when a school set something up.
create or replace function public.admin_class_board()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $$
begin
  if not public.live_is_admin() then raise exception 'NOT_ALLOWED' using errcode = '42501'; end if;
  return jsonb_build_object(
    'requests', (select coalesce(jsonb_agg(jsonb_build_object('id', r.id, 'subject', r.subject, 'topic', r.topic, 'created_at', r.created_at,
        'closed', r.closed, 'class_id', r.class_id, 'askers', public.class_askers(r.id)) order by r.closed, r.created_at desc), '[]'::jsonb)
      from (select * from public.live_requests order by closed, created_at desc limit 300) r),
    'classes', (select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'title', c.title, 'subject', c.subject, 'topic', c.topic,
        'starts_at', c.starts_at, 'minutes', c.minutes, 'cancelled', c.cancelled, 'teacher', c.teacher_name, 'host', c.host_name,
        'host_kind', case when c.by_ou then 'admin' when c.school_id is not null then 'school' else 'mentor' end,
        'host_email', (select email from public.profiles where user_id = c.host_id),
        'school', coalesce((select name from public.schools where id = c.school_id), (select h.name from public.school_teachers t join public.schools h on h.id = t.school_id where t.status = 'approved' and t.mentor_id = coalesce(c.teacher_id, c.host_id))),
        'invited', (select count(*) from public.live_invited(c.id, c.audience, c.subject, c.host_id, c.by_ou, c.starts_at + make_interval(mins => c.minutes))),
        'attended', (select count(*) from public.live_attendance a where a.class_id = c.id and a.attended),
        'askers', (select coalesce(jsonb_agg(x.item), '[]'::jsonb) from public.live_requests r, jsonb_array_elements(public.class_askers(r.id)) as x(item) where r.class_id = c.id),
        'events', (select coalesce(jsonb_agg(jsonb_build_object('id', e.id, 'kind', e.kind, 'from', e.from_at, 'to', e.to_at, 'at', e.created_at,
            'by', (select email from public.profiles where user_id = e.by_id)) order by e.id), '[]'::jsonb) from public.class_events e where e.class_id = c.id)
      ) order by c.starts_at desc), '[]'::jsonb)
      from (select * from public.live_classes order by starts_at desc limit 500) c));
end $$;

create or replace function public.admin_quiz_board()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $$
begin
  if not public.live_is_admin() then raise exception 'NOT_ALLOWED' using errcode = '42501'; end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('id', q.id, 'title', q.title, 'subject', q.subject, 'opens_at', q.opens_at,
      'closes_at', q.closes_at, 'minutes', q.minutes, 'questions', jsonb_array_length(q.questions), 'host', q.host_name,
      'host_kind', case when q.by_ou then 'admin' when q.school_id is not null then 'school' else 'mentor' end,
      'host_email', (select email from public.profiles where user_id = q.host_id),
      'school', coalesce((select name from public.schools where id = q.school_id), (select h.name from public.school_teachers t join public.schools h on h.id = t.school_id where t.status = 'approved' and t.mentor_id = q.host_id and not q.by_ou)),
      'invited', (select count(*) from public.live_invited(q.id, q.audience, q.subject, q.host_id, q.by_ou, q.closes_at)),
      'took_part', a.took_part, 'submitted', a.submitted, 'average', a.average) order by q.closes_at desc), '[]'::jsonb)
    from (select * from public.live_quizzes where status in ('published', 'paused') and closes_at <= now() order by closes_at desc limit 500) q
    cross join lateral (select count(*) as took_part, count(x.submitted_at) as submitted,
      round(avg(public.live_quiz_score(q.questions, x.paper, x.answers) * 100.0 / nullif(jsonb_array_length(q.questions), 0))) as average
      from public.live_quiz_attempts x where x.quiz_id = q.id) a);
end $$;

-- The same lists for a group's admins: its own classes and quizzes, and its teachers'. `open` says which ones they can open.
create function public.group_class_board() returns jsonb language plpgsql stable security definer set search_path = public as $$
declare v_school uuid := public.my_open_school();
begin
  if v_school is null then raise exception 'NOT_ALLOWED' using errcode = '42501'; end if;
  return jsonb_build_object(
    'requests', (select coalesce(jsonb_agg(jsonb_build_object('id', r.id, 'subject', r.subject, 'topic', r.topic, 'created_at', r.created_at,
        'closed', r.closed or r.done, 'class_id', case when r.done then r.group_class else r.class_id end, 'askers', r.askers) order by r.closed or r.done, r.created_at desc), '[]'::jsonb)
      from (select x.*, a.askers, d.class_id as group_class,
          -- Someone in the group who asks again later opens it again.
          d.request_id is not null and not exists (select 1 from jsonb_array_elements(a.askers) i where (i ->> 'at')::timestamptz > d.at) as done
        from public.live_requests x cross join lateral (select public.group_askers(x.id, v_school) as askers) a
        left join public.group_requests_done d on d.request_id = x.id and d.school_id = v_school
        where a.askers <> '[]'::jsonb order by x.created_at desc limit 300) r),
    'classes', (select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'title', c.title, 'subject', c.subject, 'topic', c.topic,
        'starts_at', c.starts_at, 'minutes', c.minutes, 'cancelled', c.cancelled, 'teacher', c.teacher_name, 'host', c.host_name,
        'host_kind', case when c.school_id is null then 'mentor' else 'school' end, 'host_email', null, 'school', null, 'open', public.live_can_run_class(c),
        'invited', (select count(*) from public.live_invited(c.id, c.audience, c.subject, c.host_id, c.by_ou, c.starts_at + make_interval(mins => c.minutes))),
        'attended', (select count(*) from public.live_attendance a where a.class_id = c.id and a.attended),
        'askers', (select coalesce(jsonb_agg(i), '[]'::jsonb) from public.live_requests r left join public.group_requests_done d on d.request_id = r.id and d.school_id = v_school,
          jsonb_array_elements(public.group_askers(r.id, v_school)) as i where c.id in (r.class_id, d.class_id)),
        'events', (select coalesce(jsonb_agg(jsonb_build_object('id', e.id, 'kind', e.kind, 'from', e.from_at, 'to', e.to_at, 'at', e.created_at,
            'by', coalesce((select x.name from public.chat_people(e.by_id) x where e.by_id is not null and x.kind <> 'admin' limit 1), case when e.by_id is not null then 'Opportunities Unlock' end)) order by e.id), '[]'::jsonb)
          from public.class_events e where e.class_id = c.id)) order by c.starts_at desc), '[]'::jsonb)
      from (select * from public.live_classes x where x.school_id = v_school or (x.school_id is null and not x.by_ou and public.mentor_school(x.host_id) = v_school)
        order by x.starts_at desc limit 500) c));
end $$;

create function public.group_quiz_board() returns jsonb language plpgsql stable security definer set search_path = public as $$
declare v_school uuid := public.my_open_school();
begin
  if v_school is null then raise exception 'NOT_ALLOWED' using errcode = '42501'; end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('id', q.id, 'title', q.title, 'subject', q.subject, 'opens_at', q.opens_at,
      'closes_at', q.closes_at, 'minutes', q.minutes, 'questions', jsonb_array_length(q.questions), 'host', q.host_name,
      'host_kind', case when q.school_id is null then 'mentor' else 'school' end, 'host_email', null, 'school', null, 'open', public.live_can_run_quiz(q),
      'invited', (select count(*) from public.live_invited(q.id, q.audience, q.subject, q.host_id, q.by_ou, q.closes_at)),
      'took_part', a.took_part, 'submitted', a.submitted, 'average', a.average) order by q.closes_at desc), '[]'::jsonb)
    from (select * from public.live_quizzes x where x.status in ('published', 'paused') and x.closes_at <= now()
      and (x.school_id = v_school or (x.school_id is null and not x.by_ou and public.mentor_school(x.host_id) = v_school)) order by x.closes_at desc limit 500) q
    cross join lateral (select count(*) as took_part, count(x.submitted_at) as submitted,
      round(avg(public.live_quiz_score(q.questions, x.paper, x.answers) * 100.0 / nullif(jsonb_array_length(q.questions), 0))) as average
      from public.live_quiz_attempts x where x.quiz_id = q.id) a);
end $$;

revoke execute on function public.group_class_board(), public.group_quiz_board(), public.group_remove_request(uuid) from public, anon;
grant execute on function public.group_class_board(), public.group_quiz_board(), public.group_remove_request(uuid) to authenticated, service_role;
notify pgrst, 'reload schema';
