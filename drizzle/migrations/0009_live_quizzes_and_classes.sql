-- Live Quizzes and Live Classes for UnlockJAMB.
-- Apply this once, exactly as it is, as a new migration. It adds to the existing tables and changes none of them.
--
-- How it is protected: row level security is on for every table here and there are no policies or grants
-- for visitors or signed-in users. The website can only call the functions below, and each function checks
-- who is asking. This keeps meeting links and quiz answers out of reach.

-- Tables ----------------------------------------------------------------------

create table public.live_quizzes (
  id uuid primary key default gen_random_uuid(),
  host_id uuid references auth.users(id) on delete set null,
  by_ou boolean not null,
  host_name text not null,
  title text not null,
  subject text not null,
  minutes integer not null,
  opens_at timestamptz not null,
  closes_at timestamptz not null,
  audience text not null check (audience in ('all', 'subject', 'mentees', 'chosen')),
  leaderboard boolean not null default false,
  status text not null default 'draft' check (status in ('draft', 'published', 'paused', 'cancelled')),
  -- [{topic, prompt, passage, options: [4], correct: 0 to 3, why}]
  questions jsonb not null,
  feedback text,
  created_at timestamptz not null default now()
);

create table public.live_quiz_attempts (
  quiz_id uuid not null references public.live_quizzes(id) on delete cascade,
  student_id uuid not null references public.students(user_id) on delete cascade,
  started_at timestamptz not null default now(),
  ends_at timestamptz not null,
  submitted_at timestamptz,
  -- [{q: question number, o: [the option shown in each place]}], different for every student
  paper jsonb not null,
  -- The place chosen for each question on this student's paper, or null
  answers jsonb not null,
  nickname text,
  feedback text,
  primary key (quiz_id, student_id)
);
create index live_quiz_attempts_student_idx on public.live_quiz_attempts (student_id);

create table public.live_classes (
  id uuid primary key default gen_random_uuid(),
  host_id uuid references auth.users(id) on delete set null,
  by_ou boolean not null,
  host_name text not null,
  -- Set when an administrator asks an approved mentor to teach.
  teacher_id uuid references public.mentors(user_id) on delete set null,
  teacher_name text not null,
  title text not null,
  subject text not null,
  topic text not null,
  description text not null,
  starts_at timestamptz not null,
  minutes integer not null,
  audience text not null check (audience in ('all', 'subject', 'mentees', 'chosen')),
  meeting_url text not null,
  recorded boolean not null default false,
  notes_url text,
  practice_after boolean not null default false,
  quiz_id uuid references public.live_quizzes(id) on delete set null,
  replay_url text,
  summary text,
  cancelled boolean not null default false,
  created_at timestamptz not null default now()
);
create index live_classes_starts_idx on public.live_classes (starts_at);

-- Students picked by name, for a class or quiz with the audience 'chosen'.
create table public.live_invites (
  item_id uuid not null,
  student_id uuid not null references public.students(user_id) on delete cascade,
  primary key (item_id, student_id)
);

create table public.live_attendance (
  class_id uuid not null references public.live_classes(id) on delete cascade,
  student_id uuid not null references public.students(user_id) on delete cascade,
  joined_at timestamptz,
  attended boolean not null default false,
  stars integer check (stars between 1 and 5),
  understood text check (understood in ('yes', 'partly', 'no')),
  primary key (class_id, student_id)
);
create index live_attendance_student_idx on public.live_attendance (student_id);

create table public.live_class_questions (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references public.live_classes(id) on delete cascade,
  student_id uuid not null references public.students(user_id) on delete cascade,
  body text not null,
  created_at timestamptz not null default now()
);

create table public.live_requests (
  id uuid primary key default gen_random_uuid(),
  subject text not null,
  topic text not null,
  created_at timestamptz not null default now(),
  -- Set when a class for it has been scheduled, which closes the request.
  class_id uuid references public.live_classes(id) on delete set null,
  closed boolean not null default false
);
create unique index live_requests_open_idx on public.live_requests (subject, lower(topic)) where not closed;

create table public.live_request_votes (
  request_id uuid not null references public.live_requests(id) on delete cascade,
  student_id uuid not null references public.students(user_id) on delete cascade,
  primary key (request_id, student_id)
);

create table public.live_concerns (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid references auth.users(id) on delete set null,
  kind text not null check (kind in ('concern', 'question')),
  class_id uuid references public.live_classes(id) on delete set null,
  quiz_id uuid references public.live_quizzes(id) on delete set null,
  question integer,
  body text not null,
  created_at timestamptz not null default now(),
  resolved_at timestamptz
);

-- Messages shown inside the website. Nothing here sends an email, a text or a phone alert.
create table public.live_notices (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  body text not null,
  link text,
  created_at timestamptz not null default now(),
  read_at timestamptz
);
create index live_notices_user_idx on public.live_notices (user_id, created_at desc);

do $$
declare t text;
begin
  foreach t in array array['live_quizzes', 'live_quiz_attempts', 'live_classes', 'live_invites', 'live_attendance',
    'live_class_questions', 'live_requests', 'live_request_votes', 'live_concerns', 'live_notices'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant all on public.%I to service_role', t);
  end loop;
end $$;

-- Who is asking ------------------------------------------------------------------

create or replace function public.live_is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select public.has_role(auth.uid(), 'admin')
    and not exists (select 1 from public.profiles where user_id = auth.uid() and suspended)
$$;

create or replace function public.live_is_student() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.students s join public.profiles p on p.user_id = s.user_id
    where s.user_id = auth.uid() and s.consent_status <> 'pending' and not p.suspended
  )
$$;

create or replace function public.live_need_host() returns void
language plpgsql stable security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'NOT_SIGNED_IN' using errcode = '28000'; end if;
  if not (public.live_is_admin() or public.is_active_mentor(auth.uid())) then
    raise exception 'NOT_ALLOWED' using errcode = '42501';
  end if;
end $$;

create or replace function public.live_need_student() returns void
language plpgsql stable security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'NOT_SIGNED_IN' using errcode = '28000'; end if;
  if not public.live_is_student() then raise exception 'STUDENTS_ONLY' using errcode = '42501'; end if;
end $$;

-- Everyone invited to one class or quiz. A student who joined, or was linked with the mentor, after it
-- finished is not counted, so nobody starts with a list of classes they "missed".
create or replace function public.live_invited(
  p_item uuid, p_audience text, p_subject text, p_host uuid, p_by_ou boolean, p_ends timestamptz
) returns table (student_id uuid, preferred_name text)
language sql stable security definer set search_path = public as $$
  select s.user_id, s.preferred_name
  from public.students s join public.profiles p on p.user_id = s.user_id
  where s.consent_status <> 'pending' and not p.suspended
    and greatest(s.created_at, coalesce(s.consent_recorded_at, s.created_at)) < p_ends
    and (p_by_ou or (s.mentor_id = p_host and s.linked_at < p_ends and public.is_active_mentor(p_host)))
    and case p_audience
      when 'all' then p_by_ou
      when 'subject' then p_by_ou and p_subject = any (s.subjects)
      when 'mentees' then not p_by_ou
      else exists (select 1 from public.live_invites i where i.item_id = p_item and i.student_id = s.user_id)
    end
$$;

create or replace function public.live_can_run_quiz(q public.live_quizzes) returns boolean
language sql stable security definer set search_path = public as $$
  select public.live_is_admin()
    or (not q.by_ou and q.host_id = auth.uid() and public.is_active_mentor(auth.uid()))
$$;

create or replace function public.live_can_run_class(c public.live_classes) returns boolean
language sql stable security definer set search_path = public as $$
  select public.live_is_admin()
    or (public.is_active_mentor(auth.uid())
        and ((not c.by_ou and c.host_id = auth.uid()) or c.teacher_id = auth.uid()))
$$;

create or replace function public.live_notify(p_users uuid[], p_body text, p_link text) returns void
language sql security definer set search_path = public as $$
  insert into public.live_notices (user_id, body, link) select distinct u, p_body, p_link from unnest(p_users) u
$$;

create or replace function public.live_wat(p_at timestamptz) returns text
language sql stable set search_path = public as $$
  select to_char(p_at at time zone 'Africa/Lagos', 'FMDy FMDD FMMon, FMHH12:MI am') || ' (Nigerian time)'
$$;

create or replace function public.live_text(p jsonb, p_key text, p_low integer, p_high integer) returns text
language plpgsql immutable set search_path = public as $$
declare v text := btrim(coalesce(p ->> p_key, ''));
begin
  if length(v) not between p_low and p_high then raise exception 'INVALID_%', upper(p_key); end if;
  return nullif(v, '');
end $$;

create or replace function public.live_web_link(p jsonb, p_key text) returns text
language plpgsql immutable set search_path = public as $$
declare v text := btrim(coalesce(p ->> p_key, ''));
begin
  if v = '' then return null; end if;
  if length(v) > 500 or v !~* '^https://[a-z0-9.-]+\.[a-z]{2,}(/\S*)?$' then
    raise exception 'INVALID_LINK';
  end if;
  return v;
end $$;

-- Checks who a host may invite, then saves the names if they chose them one by one.
create or replace function public.live_set_invites(p_item uuid, p jsonb, p_by_ou boolean, p_host uuid) returns void
language plpgsql security definer set search_path = public as $$
declare v_audience text := p ->> 'audience';
begin
  if v_audience is null or v_audience not in ('all', 'subject', 'mentees', 'chosen')
     or (p_by_ou and v_audience = 'mentees') or (not p_by_ou and v_audience in ('all', 'subject')) then
    raise exception 'INVALID_AUDIENCE';
  end if;
  delete from public.live_invites where item_id = p_item;
  if v_audience = 'chosen' then
    insert into public.live_invites (item_id, student_id)
    select p_item, s.user_id from public.students s
    where s.user_id::text in (select jsonb_array_elements_text(coalesce(p -> 'students', '[]'::jsonb)))
      and (p_by_ou or s.mentor_id = p_host);
    if not found then raise exception 'NOBODY_INVITED'; end if;
  end if;
end $$;

-- What a host needs for the forms: their students, and for administrators the approved mentors.
create or replace function public.live_people() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare v_admin boolean := public.live_is_admin();
begin
  perform public.live_need_host();
  return jsonb_build_object(
    'students', coalesce((
      select jsonb_agg(jsonb_build_object('id', s.user_id, 'name', s.preferred_name, 'subjects', s.subjects) order by s.preferred_name)
      from public.students s join public.profiles p on p.user_id = s.user_id
      where s.consent_status <> 'pending' and not p.suspended and (v_admin or s.mentor_id = auth.uid())
    ), '[]'::jsonb),
    'mentors', case when v_admin then coalesce((
      select jsonb_agg(jsonb_build_object('id', m.user_id, 'name', m.full_name, 'subjects', m.subjects) order by m.full_name)
      from public.mentors m where public.is_active_mentor(m.user_id)
    ), '[]'::jsonb) else '[]'::jsonb end
  );
end $$;

-- Live Quizzes ---------------------------------------------------------------------

create or replace function public.live_quiz_score(p_questions jsonb, p_paper jsonb, p_answers jsonb) returns integer
language sql immutable set search_path = public as $$
  -- Worked out from the questions each time, so a corrected answer changes every score at once.
  select count(*)::integer
  from jsonb_array_elements(p_paper) with ordinality as t(item, n)
  where jsonb_typeof(p_answers -> (n::integer - 1)) = 'number'
    and (item -> 'o' -> (p_answers ->> (n::integer - 1))::integer)
      = (p_questions -> (item ->> 'q')::integer -> 'correct')
$$;

create or replace function public.live_check_questions(p jsonb) returns jsonb
language plpgsql immutable set search_path = public as $$
declare q jsonb; o text; v jsonb := '[]'::jsonb;
begin
  if jsonb_typeof(p) is distinct from 'array' or jsonb_array_length(p) not between 1 and 60 then
    raise exception 'INVALID_QUESTIONS';
  end if;
  for q in select * from jsonb_array_elements(p) loop
    if jsonb_typeof(q -> 'options') is distinct from 'array' or jsonb_array_length(q -> 'options') <> 4
       or coalesce(q ->> 'correct', '') !~ '^[0-3]$'
       or length(btrim(coalesce(q ->> 'prompt', ''))) not between 3 and 2000
       or length(btrim(coalesce(q ->> 'topic', ''))) not between 1 and 120
       or length(coalesce(q ->> 'why', '')) > 1000 or length(coalesce(q ->> 'passage', '')) > 6000
       or (select count(distinct btrim(x)) from jsonb_array_elements_text(q -> 'options') x) <> 4 then
      raise exception 'INVALID_QUESTIONS';
    end if;
    foreach o in array array(select jsonb_array_elements_text(q -> 'options')) loop
      if length(btrim(o)) not between 1 and 500 then raise exception 'INVALID_QUESTIONS'; end if;
    end loop;
    v := v || jsonb_build_array(jsonb_build_object(
      'topic', btrim(q ->> 'topic'), 'prompt', btrim(q ->> 'prompt'), 'options', q -> 'options',
      'correct', (q ->> 'correct')::integer, 'why', coalesce(q ->> 'why', ''), 'passage', nullif(q ->> 'passage', '')
    ));
  end loop;
  return v;
end $$;

create or replace function public.live_save_quiz(p_id uuid, p jsonb) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_id uuid := p_id; v_old public.live_quizzes; v_ou boolean := public.live_is_admin(); v_host uuid := auth.uid();
  v_opens timestamptz := (p ->> 'opens_at')::timestamptz; v_closes timestamptz := (p ->> 'closes_at')::timestamptz;
  v_minutes integer := (p ->> 'minutes')::integer; v_questions jsonb; v_started boolean := false;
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
    insert into public.live_quizzes (host_id, by_ou, host_name, title, subject, minutes, opens_at, closes_at, audience, questions)
    values (v_host, v_ou,
      case when v_ou then 'Opportunities Unlock' else (select full_name from public.mentors where user_id = v_host) end,
      public.live_text(p, 'title', 3, 120), public.live_text(p, 'subject', 2, 60), v_minutes, v_opens, v_closes,
      case when v_ou then 'all' else 'mentees' end, v_questions)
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

create or replace function public.live_set_quiz_status(p_id uuid, p_status text) returns void
language plpgsql security definer set search_path = public as $$
declare q public.live_quizzes; v_users uuid[];
begin
  perform public.live_need_host();
  select * into q from public.live_quizzes where id = p_id for update;
  if not found or not public.live_can_run_quiz(q) then raise exception 'NOT_FOUND'; end if;
  if p_status is null or p_status not in ('published', 'paused', 'cancelled') or q.status = 'cancelled'
     or (p_status = 'paused' and q.status <> 'published') then raise exception 'INVALID_STATUS'; end if;
  if p_status = q.status then return; end if;
  if p_status = 'published' and q.closes_at <= now() then raise exception 'INVALID_TIMES'; end if;
  update public.live_quizzes set status = p_status where id = p_id;
  if q.status = 'draft' and p_status <> 'published' then return; end if;
  v_users := array(select student_id from public.live_invited(q.id, q.audience, q.subject, q.host_id, q.by_ou, q.closes_at));
  perform public.live_notify(v_users, case p_status
    when 'cancelled' then 'Quiz cancelled: ' || q.title || '.'
    when 'paused' then 'Quiz paused: ' || q.title || '. We will tell you when it opens again.'
    else case when q.status = 'paused' then 'Quiz open again: ' else 'New quiz: ' end || q.title || '. It opens '
      || public.live_wat(q.opens_at) || ' and closes ' || public.live_wat(q.closes_at) || '.'
  end, '/live-quizzes/' || p_id);
end $$;

-- The quizzes this person may see, without any questions.
create or replace function public.live_list_quizzes() returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', q.id, 'title', q.title, 'subject', q.subject, 'minutes', q.minutes, 'opens_at', q.opens_at, 'closes_at', q.closes_at,
    'audience', q.audience, 'by_ou', q.by_ou, 'host_name', q.host_name, 'status', q.status,
    'count', jsonb_array_length(q.questions), 'mine', m.can_run,
    'taken', (select count(*) from public.live_quiz_attempts a where a.quiz_id = q.id and m.can_run),
    'started', a.started_at is not null,
    'finished', a.started_at is not null and (a.submitted_at is not null or a.ends_at <= now()),
    -- The score stays hidden until the quiz closes, so that answers cannot be shared.
    'right', case when q.closes_at <= now() and a.started_at is not null then public.live_quiz_score(q.questions, a.paper, a.answers) end
  ) order by q.opens_at desc), '[]'::jsonb)
  from public.live_quizzes q
  cross join lateral (select public.live_can_run_quiz(q) as can_run) m
  left join public.live_quiz_attempts a on a.quiz_id = q.id and a.student_id = auth.uid()
  where auth.uid() is not null and q.opens_at > now() - interval '120 days' and (
    m.can_run
    or (q.status in ('published', 'paused') and public.live_is_student() and exists (
      select 1 from public.live_invited(q.id, q.audience, q.subject, q.host_id, q.by_ou, q.closes_at) i where i.student_id = auth.uid()))
  )
$$;

-- For the host: the questions, who was invited, and how each student did.
create or replace function public.live_quiz_for_host(p_id uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare q public.live_quizzes;
begin
  perform public.live_need_host();
  select * into q from public.live_quizzes where id = p_id;
  if not found or not public.live_can_run_quiz(q) then raise exception 'NOT_FOUND'; end if;
  return to_jsonb(q) - 'host_id' || jsonb_build_object(
    'locked', exists (select 1 from public.live_quiz_attempts where quiz_id = p_id),
    'students', coalesce((select jsonb_agg(student_id) from public.live_invites where item_id = p_id), '[]'::jsonb),
    'results', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', i.student_id, 'name', i.preferred_name, 'started', a.started_at is not null, 'feedback', a.feedback,
        'finished', a.submitted_at is not null or a.ends_at <= now(),
        'right', case when a.started_at is not null then public.live_quiz_score(q.questions, a.paper, a.answers) end
      ) order by i.preferred_name)
      from public.live_invited(q.id, q.audience, q.subject, q.host_id, q.by_ou, q.closes_at) i
      left join public.live_quiz_attempts a on a.quiz_id = q.id and a.student_id = i.student_id
      where q.status <> 'draft'
    ), '[]'::jsonb),
    'missed', coalesce((
      select jsonb_agg(jsonb_build_object('q', w.q, 'wrong', w.wrong, 'of', w.total) order by w.wrong desc, w.q)
      from (
        select (t.item ->> 'q')::integer as q, count(*) as total,
          count(*) filter (where (t.item -> 'o' -> nullif(a.answers ->> (t.n::integer - 1), '')::integer)
            is distinct from (q.questions -> (t.item ->> 'q')::integer -> 'correct')) as wrong
        from public.live_quiz_attempts a, jsonb_array_elements(a.paper) with ordinality as t(item, n)
        where a.quiz_id = p_id and (a.submitted_at is not null or a.ends_at <= now()) group by 1
      ) w where w.wrong > 0
    ), '[]'::jsonb)
  );
end $$;

-- One student's own paper. The correct answers are not in it, and are never sent before the quiz closes.
create or replace function public.live_paper(q public.live_quizzes, a public.live_quiz_attempts) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'title', q.title, 'subject', q.subject,
    'seconds_left', greatest(0, floor(extract(epoch from a.ends_at - now())))::integer,
    'finished', a.submitted_at is not null or a.ends_at <= now(), 'answers', a.answers,
    'questions', (
      select jsonb_agg(jsonb_build_object(
        'prompt', x.question ->> 'prompt', 'passage', x.question ->> 'passage',
        'options', (select jsonb_agg(x.question -> 'options' -> (o.v)::integer order by o.n)
                    from jsonb_array_elements_text(x.item -> 'o') with ordinality as o(v, n))
      ) order by x.n)
      from (select t.item, t.n, q.questions -> (t.item ->> 'q')::integer as question
            from jsonb_array_elements(a.paper) with ordinality as t(item, n)) x
    ))
$$;

create or replace function public.live_find_quiz(p_id uuid) returns public.live_quizzes
language plpgsql stable security definer set search_path = public as $$
declare q public.live_quizzes;
begin
  perform public.live_need_student();
  select * into q from public.live_quizzes where id = p_id;
  if not found or q.status not in ('published', 'paused') or not exists (
    select 1 from public.live_invited(q.id, q.audience, q.subject, q.host_id, q.by_ou, q.closes_at) i where i.student_id = auth.uid()
  ) then raise exception 'NOT_FOUND'; end if;
  return q;
end $$;

-- Starts the quiz, or carries on with it. The database keeps the time, not the phone.
create or replace function public.live_start_quiz(p_id uuid, p_nickname text default null, p_extra integer default 0) returns jsonb
language plpgsql security definer set search_path = public as $$
declare q public.live_quizzes := public.live_find_quiz(p_id); a public.live_quiz_attempts;
begin
  select * into a from public.live_quiz_attempts where quiz_id = p_id and student_id = auth.uid();
  if found then return public.live_paper(q, a); end if;
  if q.status = 'paused' then raise exception 'QUIZ_PAUSED'; end if;
  if now() < q.opens_at or now() >= q.closes_at then raise exception 'QUIZ_NOT_OPEN'; end if;
  if p_extra is null or p_extra not in (0, 25, 50, 100) then raise exception 'INVALID_EXTRA_TIME'; end if;
  insert into public.live_quiz_attempts (quiz_id, student_id, ends_at, paper, answers, nickname)
  select p_id, auth.uid(),
    least(q.closes_at, now() + make_interval(secs => q.minutes * 60 * (1 + p_extra / 100.0))),
    (select jsonb_agg(jsonb_build_object('q', x.n, 'o', x.o) order by x.place) from (
      -- Questions on one passage stay together, so the student reads it once.
      select t.n - 1 as n,
        (select jsonb_agg(v order by random()) from generate_series(0, 3) v where t.n > 0) as o,
        row_number() over (order by
          coalesce(md5(auth.uid()::text || p_id::text || (t.item ->> 'passage')), md5(random()::text)), random()) as place
      from jsonb_array_elements(q.questions) with ordinality as t(item, n)
    ) x),
    (select jsonb_agg(null::integer) from generate_series(1, jsonb_array_length(q.questions))),
    nullif(left(btrim(coalesce(p_nickname, '')), 20), '')
  on conflict do nothing;
  select * into a from public.live_quiz_attempts where quiz_id = p_id and student_id = auth.uid();
  return public.live_paper(q, a);
end $$;

create or replace function public.live_answer_quiz(p_id uuid, p_place integer, p_choice integer) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform public.live_find_quiz(p_id);
  if p_choice is null or p_choice not between 0 and 3 or p_place is null or p_place < 0 then raise exception 'INVALID_ANSWER'; end if;
  update public.live_quiz_attempts
  set answers = jsonb_set(answers, array[p_place::text], to_jsonb(p_choice), false)
  where quiz_id = p_id and student_id = auth.uid() and submitted_at is null
    -- A few seconds' grace for an answer already on its way over a slow connection.
    and now() < ends_at + interval '5 seconds' and p_place < jsonb_array_length(answers);
  if not found then raise exception 'QUIZ_FINISHED'; end if;
end $$;

create or replace function public.live_submit_quiz(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform public.live_find_quiz(p_id);
  update public.live_quiz_attempts set submitted_at = least(now(), ends_at)
  where quiz_id = p_id and student_id = auth.uid() and submitted_at is null;
end $$;

create or replace function public.live_quiz_result(p_id uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare q public.live_quizzes := public.live_find_quiz(p_id); a public.live_quiz_attempts;
begin
  if now() < q.closes_at then raise exception 'RESULTS_NOT_READY'; end if;
  select * into a from public.live_quiz_attempts where quiz_id = p_id and student_id = auth.uid();
  return jsonb_build_object(
    'title', q.title, 'subject', q.subject, 'closes_at', q.closes_at, 'group_feedback', q.feedback, 'feedback', a.feedback,
    'taken', a.quiz_id is not null,
    'right', case when a.quiz_id is not null then public.live_quiz_score(q.questions, a.paper, a.answers) end,
    'questions', (
      select jsonb_agg(jsonb_build_object(
        'n', (t.item ->> 'q')::integer, 'topic', x.question ->> 'topic', 'prompt', x.question ->> 'prompt', 'passage', x.question ->> 'passage', 'why', x.question ->> 'why',
        'correct', x.question -> 'options' ->> (x.question ->> 'correct')::integer,
        'chosen', x.question -> 'options' ->> nullif(t.item -> 'o' ->> nullif(a.answers ->> (t.n::integer - 1), '')::integer, '')::integer
      ) order by t.n)
      from jsonb_array_elements(a.paper) with ordinality as t(item, n)
      cross join lateral (select q.questions -> (t.item ->> 'q')::integer as question) x
    ),
    -- The top ten who agreed to appear. Nobody can see who came last or who missed it.
    'leaderboard', case when q.leaderboard then coalesce((
      select jsonb_agg(jsonb_build_object('name', b.nickname, 'right', b.score, 'me', b.student_id = auth.uid()) order by b.score desc, b.took)
      from (
        select x.student_id, x.nickname, public.live_quiz_score(q.questions, x.paper, x.answers) as score,
          coalesce(x.submitted_at, x.ends_at) - x.started_at as took
        from public.live_quiz_attempts x where x.quiz_id = p_id and x.nickname is not null
        order by 3 desc, 4 limit 10
      ) b
    ), '[]'::jsonb) end
  );
end $$;

create or replace function public.live_quiz_feedback(p_id uuid, p_student uuid, p_text text) returns void
language plpgsql security definer set search_path = public as $$
declare q public.live_quizzes; v text := nullif(btrim(coalesce(p_text, '')), '');
begin
  perform public.live_need_host();
  select * into q from public.live_quizzes where id = p_id;
  if not found or not public.live_can_run_quiz(q) then raise exception 'NOT_FOUND'; end if;
  if length(v) > 1000 then raise exception 'INVALID_FEEDBACK'; end if;
  if p_student is null then
    update public.live_quizzes set feedback = v where id = p_id;
    if v is not null and q.closes_at <= now() then
      perform public.live_notify(array(select student_id from public.live_quiz_attempts where quiz_id = p_id),
        'There is feedback on the quiz ' || q.title || '.', '/live-quizzes/' || p_id);
    end if;
  else
    update public.live_quiz_attempts set feedback = v where quiz_id = p_id and student_id = p_student;
    if not found then raise exception 'NOT_FOUND'; end if;
    if v is not null and q.closes_at <= now() then
      perform public.live_notify(array[p_student], 'You have feedback on the quiz ' || q.title || '.', '/live-quizzes/' || p_id);
    end if;
  end if;
end $$;

-- Corrects a wrong answer. Scores follow by themselves, and the students whose score changed are told.
create or replace function public.live_fix_answer(p_id uuid, p_question integer, p_correct integer) returns integer
language plpgsql security definer set search_path = public as $$
declare q public.live_quizzes; v_new jsonb; v_users uuid[];
begin
  perform public.live_need_host();
  select * into q from public.live_quizzes where id = p_id for update;
  if not found or not public.live_can_run_quiz(q) then raise exception 'NOT_FOUND'; end if;
  if p_correct is null or p_correct not between 0 and 3 or p_question is null
     or p_question not between 0 and jsonb_array_length(q.questions) - 1 then raise exception 'INVALID_ANSWER'; end if;
  v_new := jsonb_set(q.questions, array[p_question::text, 'correct'], to_jsonb(p_correct));
  v_users := array(select student_id from public.live_quiz_attempts a where a.quiz_id = p_id
    and public.live_quiz_score(q.questions, a.paper, a.answers) <> public.live_quiz_score(v_new, a.paper, a.answers));
  update public.live_quizzes set questions = v_new where id = p_id;
  if q.closes_at <= now() then
    perform public.live_notify(v_users, 'We corrected an answer in the quiz ' || q.title || ', so your score has changed.', '/live-quizzes/' || p_id);
  end if;
  return cardinality(v_users);
end $$;

-- Live Classes ---------------------------------------------------------------------

-- The meeting link is never in the list. Students get it only from live_join_class.
create or replace function public.live_list_classes() returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', c.id, 'title', c.title, 'subject', c.subject, 'topic', c.topic, 'description', c.description,
    'starts_at', c.starts_at, 'minutes', c.minutes, 'audience', c.audience, 'by_ou', c.by_ou, 'host_name', c.host_name,
    'teacher_name', c.teacher_name, 'recorded', c.recorded, 'cancelled', c.cancelled, 'mine', m.can_run,
    'notes_url', c.notes_url, 'practice_after', c.practice_after, 'quiz_id', c.quiz_id,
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
$$;

create or replace function public.live_class_for_host(p_id uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare c public.live_classes;
begin
  perform public.live_need_host();
  select * into c from public.live_classes where id = p_id;
  if not found or not public.live_can_run_class(c) then raise exception 'NOT_FOUND'; end if;
  return to_jsonb(c) - 'host_id' || jsonb_build_object(
    'students', coalesce((select jsonb_agg(student_id) from public.live_invites where item_id = p_id), '[]'::jsonb),
    'questions', coalesce((
      select jsonb_agg(jsonb_build_object('name', s.preferred_name, 'body', x.body) order by x.created_at)
      from public.live_class_questions x join public.students s on s.user_id = x.student_id where x.class_id = p_id
    ), '[]'::jsonb),
    'attendance', coalesce((
      select jsonb_agg(jsonb_build_object('id', i.student_id, 'name', i.preferred_name, 'joined_at', a.joined_at,
        'attended', coalesce(a.attended, false), 'stars', a.stars, 'understood', a.understood) order by i.preferred_name)
      from public.live_invited(c.id, c.audience, c.subject, c.host_id, c.by_ou, c.starts_at + make_interval(mins => c.minutes)) i
      left join public.live_attendance a on a.class_id = c.id and a.student_id = i.student_id
    ), '[]'::jsonb)
  );
end $$;

-- p_weeks above 1 makes the same class again in each following week. Returns the first one.
create or replace function public.live_save_class(p_id uuid, p jsonb, p_weeks integer default 1) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_id uuid := p_id; v_first uuid; v_old public.live_classes; v_ou boolean := public.live_is_admin(); v_host uuid := auth.uid();
  v_starts timestamptz := (p ->> 'starts_at')::timestamptz; v_minutes integer := (p ->> 'minutes')::integer;
  v_url text := btrim(coalesce(p ->> 'meeting_url', '')); v_teacher uuid := nullif(p ->> 'teacher_id', '')::uuid;
  v_teacher_name text; v_quiz uuid := nullif(p ->> 'quiz_id', '')::uuid; v_week integer; v_request uuid := nullif(p ->> 'request_id', '')::uuid;
begin
  perform public.live_need_host();
  if p_id is not null then
    select * into v_old from public.live_classes where id = p_id for update;
    if not found or not public.live_can_run_class(v_old) then raise exception 'NOT_FOUND'; end if;
    if v_old.cancelled then raise exception 'ALREADY_CANCELLED'; end if;
    v_ou := v_old.by_ou; v_host := v_old.host_id;
    -- Only an administrator decides who teaches or who is invited to an Opportunities Unlock class.
    if v_ou and not public.live_is_admin() then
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
  if not v_ou then v_teacher := v_host; end if;
  if v_teacher is not null and not public.is_active_mentor(v_teacher) then raise exception 'MENTOR_NOT_APPROVED'; end if;
  v_teacher_name := coalesce((select full_name from public.mentors where user_id = v_teacher), 'Opportunities Unlock');
  if v_quiz is not null and v_quiz is distinct from v_old.quiz_id
     and not exists (select 1 from public.live_quizzes q where q.id = v_quiz and public.live_can_run_quiz(q)) then
    raise exception 'NOT_FOUND';
  end if;
  for v_week in 0 .. (case when p_id is null then p_weeks else 1 end) - 1 loop
    if p_id is null then
      insert into public.live_classes (host_id, by_ou, host_name, teacher_name, title, subject, topic, description, starts_at, minutes, audience, meeting_url)
      values (v_host, v_ou, case when v_ou then 'Opportunities Unlock' else v_teacher_name end, v_teacher_name,
        public.live_text(p, 'title', 3, 120), public.live_text(p, 'subject', 2, 60), public.live_text(p, 'topic', 2, 120),
        public.live_text(p, 'description', 10, 600), v_starts, v_minutes, case when v_ou then 'all' else 'mentees' end, v_url)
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
  if v_ou and v_teacher is not null and v_teacher is distinct from v_old.teacher_id and v_teacher <> auth.uid() then
    perform public.live_notify(array[v_teacher], 'You have been asked to teach: ' || btrim(p ->> 'title') || ', ' || public.live_wat(v_starts) || '.', '/live-classes/' || v_id);
  end if;
  if v_request is not null then
    update public.live_requests set closed = true, class_id = v_id where id = v_request and not closed;
  end if;
  return v_id;
end $$;

create or replace function public.live_cancel_class(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare c public.live_classes; v_people uuid[];
begin
  perform public.live_need_host();
  select * into c from public.live_classes where id = p_id for update;
  if not found or not public.live_can_run_class(c) then raise exception 'NOT_FOUND'; end if;
  if c.cancelled then return; end if;
  if c.starts_at + make_interval(mins => c.minutes) <= now() then raise exception 'CLASS_OVER'; end if;
  update public.live_classes set cancelled = true where id = p_id;
  v_people := array(select student_id from public.live_invited(c.id, c.audience, c.subject, c.host_id, c.by_ou, c.starts_at + make_interval(mins => c.minutes)));
  if c.teacher_id is not null and c.teacher_id <> auth.uid() then v_people := v_people || c.teacher_id; end if;
  perform public.live_notify(v_people, 'Class cancelled: ' || c.title || ', ' || public.live_wat(c.starts_at) || '.', '/live-classes');
end $$;

-- The only way to get the meeting link. Students must be invited, and it opens ten minutes before the start.
create or replace function public.live_join_class(p_id uuid) returns text
language plpgsql security definer set search_path = public as $$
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
  insert into public.live_attendance (class_id, student_id, joined_at, attended) values (p_id, auth.uid(), now(), true)
  on conflict (class_id, student_id) do update set joined_at = coalesce(live_attendance.joined_at, now()), attended = true;
  return c.meeting_url;
end $$;

create or replace function public.live_find_class(p_id uuid) returns public.live_classes
language plpgsql stable security definer set search_path = public as $$
declare c public.live_classes;
begin
  perform public.live_need_student();
  select * into c from public.live_classes where id = p_id;
  if not found or c.cancelled or not exists (
    select 1 from public.live_invited(c.id, c.audience, c.subject, c.host_id, c.by_ou, c.starts_at + make_interval(mins => c.minutes)) i where i.student_id = auth.uid()
  ) then raise exception 'NOT_FOUND'; end if;
  return c;
end $$;

create or replace function public.live_ask_class(p_id uuid, p_text text) returns void
language plpgsql security definer set search_path = public as $$
declare c public.live_classes := public.live_find_class(p_id);
begin
  if length(btrim(coalesce(p_text, ''))) not between 5 and 500 then raise exception 'INVALID_QUESTION'; end if;
  if c.starts_at <= now() then raise exception 'CLASS_STARTED'; end if;
  if (select count(*) from public.live_class_questions where class_id = p_id and student_id = auth.uid()) >= 5 then
    raise exception 'TOO_MANY_QUESTIONS';
  end if;
  insert into public.live_class_questions (class_id, student_id, body) values (p_id, auth.uid(), btrim(p_text));
end $$;

create or replace function public.live_rate_class(p_id uuid, p_stars integer, p_understood text) returns void
language plpgsql security definer set search_path = public as $$
declare c public.live_classes := public.live_find_class(p_id);
begin
  if now() < c.starts_at then raise exception 'CLASS_NOT_OPEN'; end if;
  if p_stars is null or p_stars not between 1 and 5 or p_understood is null or p_understood not in ('yes', 'partly', 'no') then
    raise exception 'INVALID_RATING';
  end if;
  insert into public.live_attendance (class_id, student_id, stars, understood) values (p_id, auth.uid(), p_stars, p_understood)
  on conflict (class_id, student_id) do update set stars = p_stars, understood = p_understood;
end $$;

create or replace function public.live_mark_attendance(p_id uuid, p_student uuid, p_attended boolean) returns void
language plpgsql security definer set search_path = public as $$
declare c public.live_classes;
begin
  perform public.live_need_host();
  select * into c from public.live_classes where id = p_id;
  if not found or not public.live_can_run_class(c) or not exists (
    select 1 from public.live_invited(c.id, c.audience, c.subject, c.host_id, c.by_ou, c.starts_at + make_interval(mins => c.minutes)) i where i.student_id = p_student
  ) then raise exception 'NOT_FOUND'; end if;
  insert into public.live_attendance (class_id, student_id, attended) values (p_id, p_student, coalesce(p_attended, false))
  on conflict (class_id, student_id) do update set attended = coalesce(p_attended, false);
end $$;

create or replace function public.live_finish_class(p_id uuid, p jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare c public.live_classes; v_replay text := public.live_web_link(p, 'replay_url');
begin
  perform public.live_need_host();
  select * into c from public.live_classes where id = p_id for update;
  if not found or not public.live_can_run_class(c) then raise exception 'NOT_FOUND'; end if;
  if c.cancelled then raise exception 'ALREADY_CANCELLED'; end if;
  if c.starts_at + make_interval(mins => c.minutes) > now() then raise exception 'CLASS_NOT_OVER'; end if;
  update public.live_classes set replay_url = v_replay, summary = public.live_text(p, 'summary', 0, 2000),
    notes_url = public.live_web_link(p, 'notes_url') where id = p_id;
  if v_replay is not null and c.replay_url is null then
    perform public.live_notify(
      array(select student_id from public.live_invited(c.id, c.audience, c.subject, c.host_id, c.by_ou, c.starts_at + make_interval(mins => c.minutes))),
      'You can now watch the replay of ' || c.title || '.', '/live-classes/' || p_id);
  end if;
end $$;

-- Asking for a topic. If someone has asked already, this adds a vote instead of a copy.
create or replace function public.live_request_class(p_subject text, p_topic text) returns void
language plpgsql security definer set search_path = public as $$
declare v_id uuid; v_subject text := btrim(coalesce(p_subject, '')); v_topic text := regexp_replace(btrim(coalesce(p_topic, '')), '\s+', ' ', 'g');
begin
  perform public.live_need_student();
  if length(v_subject) not between 2 and 60 or length(v_topic) not between 2 and 120 then raise exception 'INVALID_TOPIC'; end if;
  if (select count(*) from public.live_request_votes v join public.live_requests r on r.id = v.request_id
      where v.student_id = auth.uid() and not r.closed) >= 20 then raise exception 'TOO_MANY_REQUESTS'; end if;
  insert into public.live_requests (subject, topic) values (v_subject, v_topic) on conflict do nothing;
  select id into v_id from public.live_requests where subject = v_subject and lower(topic) = lower(v_topic) and not closed;
  insert into public.live_request_votes (request_id, student_id) values (v_id, auth.uid()) on conflict do nothing;
end $$;

create or replace function public.live_list_requests() returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', r.id, 'subject', r.subject, 'topic', r.topic, 'votes', v.votes, 'voted', v.voted)
    order by v.votes desc, r.created_at), '[]'::jsonb)
  from public.live_requests r
  cross join lateral (select count(*) as votes, coalesce(bool_or(student_id = auth.uid()), false) as voted
    from public.live_request_votes where request_id = r.id) v
  where not r.closed and v.votes > 0
    and (public.live_is_student() or public.live_is_admin() or public.is_active_mentor(auth.uid()))
$$;

-- Administrators only: closes a request that is not suitable.
create or replace function public.live_close_request(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.live_is_admin() then raise exception 'NOT_ALLOWED' using errcode = '42501'; end if;
  update public.live_requests set closed = true where id = p_id;
end $$;

-- Safety, notices and progress ---------------------------------------------------------

create or replace function public.live_report(p jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_kind text := coalesce(p ->> 'kind', 'concern'); v_class uuid := nullif(p ->> 'class_id', '')::uuid;
  v_quiz uuid := nullif(p ->> 'quiz_id', '')::uuid; v_users uuid[]; q public.live_quizzes;
begin
  if auth.uid() is null then raise exception 'NOT_SIGNED_IN' using errcode = '28000'; end if;
  if not (public.live_is_student() or public.live_is_admin() or public.is_active_mentor(auth.uid())) then
    raise exception 'NOT_ALLOWED' using errcode = '42501';
  end if;
  if (select count(*) from public.live_concerns where reporter_id = auth.uid() and created_at > now() - interval '1 day') >= 20 then
    raise exception 'TOO_MANY_REPORTS';
  end if;
  if v_quiz is not null and v_kind = 'question' then q := public.live_find_quiz(v_quiz); end if;
  insert into public.live_concerns (reporter_id, kind, class_id, quiz_id, question, body)
  values (auth.uid(), v_kind, v_class, v_quiz, (p ->> 'question')::integer, public.live_text(p, 'text', 5, 2000));
  v_users := array(select user_id from public.user_roles where role = 'admin');
  -- A wrong question also goes to the host. A concern goes to administrators alone, as it may be about the host.
  if v_kind = 'question' and q.host_id is not null then v_users := v_users || q.host_id; end if;
  perform public.live_notify(v_users,
    case when v_kind = 'question' then 'A student thinks a quiz question is wrong: ' || q.title || '.' else 'Someone has reported a concern.' end,
    case when v_kind = 'question' then '/live-quizzes/' || v_quiz else '/admin' end);
end $$;

create or replace function public.live_list_reports(p_quiz uuid default null) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare q public.live_quizzes;
begin
  perform public.live_need_host();
  if p_quiz is not null then select * into q from public.live_quizzes where id = p_quiz; end if;
  if not public.live_is_admin() and (p_quiz is null or q.id is null or not public.live_can_run_quiz(q)) then
    raise exception 'NOT_ALLOWED' using errcode = '42501';
  end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object('id', r.id, 'kind', r.kind, 'body', r.body, 'created_at', r.created_at, 'question', r.question,
      'class_id', r.class_id, 'quiz_id', r.quiz_id, 'about', coalesce(c.title, z.title),
      'from', case when public.live_is_admin() then coalesce(s.full_name, m.full_name, 'An administrator') end) order by r.created_at)
    from public.live_concerns r
    left join public.live_classes c on c.id = r.class_id left join public.live_quizzes z on z.id = r.quiz_id
    left join public.students s on s.user_id = r.reporter_id left join public.mentors m on m.user_id = r.reporter_id
    where r.resolved_at is null and (p_quiz is null or (r.quiz_id = p_quiz and r.kind = 'question'))
  ), '[]'::jsonb);
end $$;

create or replace function public.live_resolve_report(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare r public.live_concerns; q public.live_quizzes;
begin
  perform public.live_need_host();
  select * into r from public.live_concerns where id = p_id;
  if r.quiz_id is not null then select * into q from public.live_quizzes where id = r.quiz_id; end if;
  if not public.live_is_admin() and (r.kind is distinct from 'question' or q.id is null or not public.live_can_run_quiz(q)) then
    raise exception 'NOT_ALLOWED' using errcode = '42501';
  end if;
  update public.live_concerns set resolved_at = now() where id = p_id;
end $$;

create or replace function public.live_list_notices() returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(to_jsonb(n) order by n.created_at desc), '[]'::jsonb)
  from (select id, body, link, created_at from public.live_notices
        where user_id = auth.uid() and read_at is null order by created_at desc limit 30) n
$$;

create or replace function public.live_read_notices() returns void
language sql security definer set search_path = public as $$
  update public.live_notices set read_at = now() where user_id = auth.uid() and read_at is null
$$;

-- For a mentor's dashboard: each linked student's classes and quizzes, including Opportunities Unlock ones.
create or replace function public.live_mentee_progress() returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_active_mentor(auth.uid()) then raise exception 'NOT_ALLOWED' using errcode = '42501'; end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object('id', s.user_id,
      'classes', (
        select jsonb_build_object('attended', count(*) filter (where a.attended), 'total', count(*))
        from public.live_classes c
        cross join lateral (select c.starts_at + make_interval(mins => c.minutes) as ends) e
        left join public.live_attendance a on a.class_id = c.id and a.student_id = s.user_id
        where not c.cancelled and e.ends <= now() and exists (
          select 1 from public.live_invited(c.id, c.audience, c.subject, c.host_id, c.by_ou, e.ends) i where i.student_id = s.user_id)
      ),
      'quizzes', coalesce((
        select jsonb_agg(jsonb_build_object('title', q.title, 'closed', q.closes_at, 'of', jsonb_array_length(q.questions),
          'right', case when a.started_at is not null then public.live_quiz_score(q.questions, a.paper, a.answers) end) order by q.closes_at desc)
        from public.live_quizzes q
        left join public.live_quiz_attempts a on a.quiz_id = q.id and a.student_id = s.user_id
        where q.status = 'published' and q.closes_at between now() - interval '60 days' and now() and exists (
          select 1 from public.live_invited(q.id, q.audience, q.subject, q.host_id, q.by_ou, q.closes_at) i where i.student_id = s.user_id)
      ), '[]'::jsonb)))
    from public.students s where s.mentor_id = auth.uid() and s.consent_status <> 'pending'
  ), '[]'::jsonb);
end $$;

-- Who may call what ---------------------------------------------------------------------

do $$
declare f record;
begin
  for f in select p.oid::regprocedure as name, p.proname from pg_proc p
           where p.pronamespace = 'public'::regnamespace and p.proname like 'live\_%' loop
    execute format('revoke execute on function %s from public, anon, authenticated', f.name);
    if f.proname in ('live_people', 'live_save_quiz', 'live_set_quiz_status', 'live_list_quizzes', 'live_quiz_for_host',
      'live_start_quiz', 'live_answer_quiz', 'live_submit_quiz', 'live_quiz_result', 'live_quiz_feedback', 'live_fix_answer',
      'live_list_classes', 'live_class_for_host', 'live_save_class', 'live_cancel_class', 'live_join_class', 'live_ask_class',
      'live_rate_class', 'live_mark_attendance', 'live_finish_class', 'live_request_class', 'live_list_requests',
      'live_close_request', 'live_report', 'live_list_reports', 'live_resolve_report', 'live_list_notices',
      'live_read_notices', 'live_mentee_progress') then
      execute format('grant execute on function %s to authenticated', f.name);
    end if;
  end loop;
end $$;

notify pgrst, 'reload schema';
