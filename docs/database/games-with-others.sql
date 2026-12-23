-- Games between students in the Game room. A student invites others with a code. A mentor or administrator can set one up.
-- Apply this once, exactly as it is, as a new migration, after live-quizzes-and-classes.sql.
-- A game holds only the IDs of questions from the site's own bank, never words that a student typed, so nobody can send
-- other students a message through it. In the bank, the first option is always the right one, so option 0 is right here too.

create table public.game_rooms (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  host_id uuid references auth.users(id) on delete cascade,
  host_kind text not null check (host_kind in ('student', 'mentor', 'admin')),
  host_name text not null,
  title text not null,
  subject text not null,
  topics text[] not null default '{}',
  questions text[] not null check (cardinality(questions) between 5 and 40),
  minutes integer not null check (minutes between 2 and 60),
  audience text not null default 'code' check (audience in ('code', 'all', 'subject', 'mentees', 'chosen')),
  closes_at timestamptz not null,
  created_at timestamptz not null default now()
);
create index game_rooms_host_idx on public.game_rooms (host_id, created_at desc);

create table public.game_players (
  room_id uuid not null references public.game_rooms(id) on delete cascade,
  student_id uuid not null references public.students(user_id) on delete cascade,
  name text not null,
  joined_at timestamptz not null default now(),
  started_at timestamptz,
  ends_at timestamptz,
  finished_at timestamptz,
  -- For each question, the option chosen as it is numbered in the bank, or null.
  answers integer[] not null default '{}',
  primary key (room_id, student_id)
);
create index game_players_student_idx on public.game_players (student_id);
-- Closed on purpose: only the functions below read or write these.
revoke all on public.game_rooms, public.game_players from public, anon, authenticated;
grant all on public.game_rooms, public.game_players to service_role;
alter table public.game_rooms enable row level security;
alter table public.game_players enable row level security;

create function public.game_find(p_code text) returns public.game_rooms
language plpgsql stable security definer set search_path = public as $$
declare r public.game_rooms;
begin
  if auth.uid() is null then raise exception 'NOT_SIGNED_IN' using errcode = '28000'; end if;
  select * into r from public.game_rooms where code = upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g'));
  if found and (public.live_is_admin() or r.host_id = auth.uid() or public.live_is_student()) then return r; end if;
  if not public.live_is_student() and public.has_role(auth.uid(), 'student') then raise exception 'STUDENTS_ONLY' using errcode = '42501'; end if;
  raise exception 'GAME_NOT_FOUND';
end $$;

create function public.game_right(p_answers integer[]) returns integer language sql immutable set search_path = public as $$
  select count(*)::integer from unnest(p_answers) a where a = 0
$$;

-- A first name or nickname. No digits or signs, so it cannot carry a phone number or an address.
create function public.game_name(p text) returns text language plpgsql immutable set search_path = public as $$
declare v text := btrim(regexp_replace(coalesce(p, ''), '\s+', ' ', 'g'));
begin
  if v !~ '^[[:alpha:]][[:alpha:] ''’-]{1,19}$' then raise exception 'INVALID_GAME_NAME'; end if;
  return v;
end $$;

create function public.game_create(p jsonb) returns text
language plpgsql security definer set search_path = public as $$
declare
  v_staff boolean := public.live_is_admin() or public.is_active_mentor(auth.uid());
  v_admin boolean := public.live_is_admin();
  v_questions text[]; v_topics text[]; v_code text := ''; v_id uuid; v_name text; v_title text; v_closes timestamptz; v_subject text := p ->> 'subject';
  v_minutes integer := (p ->> 'minutes')::integer; v_letters constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; v_bytes bytea;
begin
  if auth.uid() is null then raise exception 'NOT_SIGNED_IN' using errcode = '28000'; end if;
  if not v_staff then perform public.live_need_student(); end if;
  if v_subject is null or not (v_subject = any (array['Use of English','Agricultural Science','Arabic','Biology','Chemistry','Christian Religious Studies','Commerce','Computer Studies','Economics','Fine Arts','French','Geography','Government','Hausa','History','Home Economics','Igbo','Islamic Studies','Literature in English','Mathematics','Music','Physical and Health Education','Physics','Principles of Accounts','Yoruba'])) then
    raise exception 'INVALID_GAME';
  end if;
  v_questions := array(select jsonb_array_elements_text(coalesce(p -> 'questions', '[]'::jsonb)));
  if cardinality(v_questions) not between 5 and (case when v_staff then 40 else 20 end)
    or (select count(distinct q) from unnest(v_questions) q) <> cardinality(v_questions)
    or exists (select 1 from unnest(v_questions) q where q !~ '^[A-Za-z0-9._:-]{1,80}$') then raise exception 'INVALID_GAME'; end if;
  if v_minutes is null or v_minutes not between 2 and 60 then raise exception 'INVALID_MINUTES'; end if;
  if (select count(*) from public.game_rooms where host_id = auth.uid() and created_at > now() - interval '1 day') >= (case when v_staff then 50 else 10 end) then
    raise exception 'TOO_MANY_GAMES';
  end if;
  if v_staff then
    v_title := public.live_text(p, 'title', 3, 80);
    v_topics := array(select left(t, 120) from jsonb_array_elements_text(coalesce(p -> 'topics', '[]'::jsonb)) t limit 20);
    v_closes := (p ->> 'closes_at')::timestamptz;
    if v_closes is null or v_closes < now() + interval '5 minutes' or v_closes > now() + interval '31 days' then raise exception 'INVALID_TIMES'; end if;
    v_name := case when v_admin then 'Opportunities Unlock' else (select full_name from public.mentors where user_id = auth.uid()) end;
  else
    -- A student's game has no words of their own, and stays open for a day.
    v_title := v_subject || ' game'; v_topics := '{}'; v_closes := now() + interval '24 hours';
    v_name := public.game_name(p ->> 'name');
  end if;
  loop
    v_bytes := extensions.gen_random_bytes(6); v_code := '';
    for i in 0..5 loop v_code := v_code || substr(v_letters, get_byte(v_bytes, i) % length(v_letters) + 1, 1); end loop;
    exit when not exists (select 1 from public.game_rooms where code = v_code);
  end loop;
  insert into public.game_rooms (code, host_id, host_kind, host_name, title, subject, topics, questions, minutes, audience, closes_at)
  values (v_code, auth.uid(), case when v_admin then 'admin' when v_staff then 'mentor' else 'student' end, v_name, v_title, v_subject,
    v_topics, v_questions, v_minutes, case when v_staff then p ->> 'audience' else 'code' end, v_closes)
  returning id into v_id;
  if v_staff then
    perform public.live_set_invites(v_id, p, v_admin, auth.uid());
    perform public.live_notify(array(select student_id from public.live_invited(v_id, p ->> 'audience', v_subject, auth.uid(), v_admin, v_closes)),
      v_name || ' has invited you to a game: ' || v_title || '. Play before ' || public.live_wat(v_closes) || '.', '/game-room/with/' || v_code);
  else
    insert into public.game_players (room_id, student_id, name) values (v_id, auth.uid(), v_name);
  end if;
  return v_code;
end $$;

create function public.game_join(p_code text, p_name text) returns void
language plpgsql security definer set search_path = public as $$
declare r public.game_rooms := public.game_find(p_code); v_name text := public.game_name(p_name);
begin
  perform public.live_need_student();
  if exists (select 1 from public.game_players where room_id = r.id and student_id = auth.uid()) then return; end if;
  if now() >= r.closes_at then raise exception 'GAME_OVER'; end if;
  perform 1 from public.game_rooms where id = r.id for update;
  if (select count(*) from public.game_players where room_id = r.id) >= (case when r.host_kind = 'student' then 30 else 1000 end) then raise exception 'GAME_FULL'; end if;
  if exists (select 1 from public.game_players where room_id = r.id and lower(name) = lower(v_name)) then raise exception 'GAME_NAME_TAKEN'; end if;
  insert into public.game_players (room_id, student_id, name) values (r.id, auth.uid(), v_name);
end $$;

create function public.game_start(p_code text, p_extra integer default 0) returns void
language plpgsql security definer set search_path = public as $$
declare r public.game_rooms := public.game_find(p_code);
begin
  if now() >= r.closes_at then raise exception 'GAME_OVER'; end if;
  if p_extra is null or p_extra not in (0, 25, 50, 100) then raise exception 'INVALID_EXTRA_TIME'; end if;
  -- Starting again changes nothing, so a page that loads twice does not lose time or gain it.
  update public.game_players set started_at = now(), ends_at = now() + make_interval(secs => r.minutes * 60 * (1 + p_extra / 100.0)),
    answers = array_fill(null::integer, array[cardinality(r.questions)])
  where room_id = r.id and student_id = auth.uid() and started_at is null;
  if not found and not exists (select 1 from public.game_players where room_id = r.id and student_id = auth.uid()) then raise exception 'GAME_NOT_JOINED'; end if;
end $$;

-- The whole answer sheet each time, so an answer lost on a poor connection arrives with the next one.
create function public.game_save(p_code text, p_answers integer[], p_done boolean default false) returns void
language plpgsql security definer set search_path = public as $$
declare r public.game_rooms := public.game_find(p_code);
begin
  if p_answers is null or cardinality(p_answers) <> cardinality(r.questions) or exists (select 1 from unnest(p_answers) a where a not between 0 and 3) then
    raise exception 'INVALID_ANSWER';
  end if;
  update public.game_players set answers = p_answers, finished_at = case when p_done then least(now(), ends_at) end
  where room_id = r.id and student_id = auth.uid() and finished_at is null and started_at is not null and now() < ends_at + interval '15 seconds';
end $$;

create function public.game_close(p_code text) returns void
language plpgsql security definer set search_path = public as $$
declare r public.game_rooms := public.game_find(p_code);
begin
  if r.host_id is distinct from auth.uid() and not public.live_is_admin() then raise exception 'NOT_ALLOWED' using errcode = '42501'; end if;
  update public.game_rooms set closes_at = now() where id = r.id and closes_at > now();
end $$;

-- For a mentor's or administrator's own game, or an administrator in any game: takes out someone with an unkind name.
create function public.game_remove(p_code text, p_name text) returns void
language plpgsql security definer set search_path = public as $$
declare r public.game_rooms := public.game_find(p_code);
begin
  if not (public.live_is_admin() or (r.host_id = auth.uid() and r.host_kind = 'mentor')) then raise exception 'NOT_ALLOWED' using errcode = '42501'; end if;
  delete from public.game_players where room_id = r.id and name = p_name;
end $$;

create function public.game_room(p_code text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  r public.game_rooms := public.game_find(p_code); me public.game_players; v_staff boolean; v_over boolean; v_done boolean; v_see boolean;
begin
  v_staff := public.live_is_admin() or (r.host_id = auth.uid() and r.host_kind <> 'student');
  select * into me from public.game_players where room_id = r.id and student_id = auth.uid();
  v_done := me.started_at is not null and (me.finished_at is not null or now() >= me.ends_at + interval '15 seconds');
  v_over := now() >= r.closes_at;
  -- Scores stay hidden from someone who has still to play, so that everyone plays on equal terms.
  v_see := v_staff or v_done or (v_over and (me.started_at is null or v_done));
  return jsonb_build_object('code', r.code, 'title', r.title, 'subject', r.subject, 'topics', r.topics, 'count', cardinality(r.questions),
    'minutes', r.minutes, 'closes_at', r.closes_at, 'over', v_over, 'host', r.host_name, 'host_kind', r.host_kind,
    'mine', r.host_id = auth.uid(), 'staff', v_staff, 'see', v_see,
    'questions', case when v_staff or me.started_at is not null then to_jsonb(r.questions) end,
    'me', case when me.student_id is not null then jsonb_build_object('name', me.name, 'started', me.started_at is not null, 'done', v_done,
      'left', greatest(0, extract(epoch from me.ends_at - now()))::integer, 'answers', me.answers) end,
    'players', (select coalesce(jsonb_agg(jsonb_build_object('name', x.name, 'real', x.real, 'me', x.student_id = auth.uid(), 'started', x.started_at is not null,
        'done', x.done, 'answered', x.answered, 'right', case when v_see and x.started_at is not null then x.score end,
        'seconds', case when v_see and x.done then x.seconds end, 'place', case when v_see and x.done then x.place end)
        order by case when v_see then x.place end nulls last, x.joined_at), '[]'::jsonb)
      from (select y.*, case when y.done then rank() over (partition by y.done order by y.score desc, y.seconds) end as place from (
        select g.*, case when v_staff then s.preferred_name end as real, public.game_right(g.answers) as score,
          (select count(a) from unnest(g.answers) a) as answered,
          g.started_at is not null and (g.finished_at is not null or now() >= g.ends_at + interval '15 seconds') as done,
          extract(epoch from coalesce(g.finished_at, g.ends_at) - g.started_at)::integer as seconds
        from public.game_players g join public.students s on s.user_id = g.student_id where g.room_id = r.id) y) x));
end $$;

-- Games this person set up, joined or was invited to, from the last two weeks.
create function public.game_list() returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(to_jsonb(z) order by z.over, z.created_at desc), '[]'::jsonb) from (
    select r.code, r.title, r.subject, r.host_name as host, r.closes_at, r.created_at, now() >= r.closes_at as over,
      r.host_id = auth.uid() as mine, me.student_id is not null as joined, me.started_at is not null as started,
      me.started_at is not null and (me.finished_at is not null or now() >= me.ends_at + interval '15 seconds') as done,
      (select count(*) from public.game_players g where g.room_id = r.id) as players
    from public.game_rooms r left join public.game_players me on me.room_id = r.id and me.student_id = auth.uid()
    where r.created_at > now() - interval '45 days' and r.closes_at > now() - interval '14 days' and (
      (r.host_id = auth.uid() and (r.host_kind = 'student' or public.live_is_admin() or public.is_active_mentor(auth.uid())))
      or (public.live_is_admin() and r.host_kind = 'admin')
      or (public.live_is_student() and (me.student_id is not null or (r.audience <> 'code' and now() < r.closes_at and exists (
        select 1 from public.live_invited(r.id, r.audience, r.subject, r.host_id, r.host_kind = 'admin', r.closes_at) i where i.student_id = auth.uid())))))
    order by now() >= r.closes_at, r.created_at desc limit 50) z
$$;

revoke execute on function public.game_find(text), public.game_right(integer[]), public.game_name(text) from public, anon, authenticated;
revoke execute on function public.game_create(jsonb), public.game_join(text, text), public.game_start(text, integer), public.game_save(text, integer[], boolean),
  public.game_close(text), public.game_remove(text, text), public.game_room(text), public.game_list() from public, anon;
grant execute on function public.game_create(jsonb), public.game_join(text, text), public.game_start(text, integer), public.game_save(text, integer[], boolean),
  public.game_close(text), public.game_remove(text, text), public.game_room(text), public.game_list() to authenticated, service_role;
notify pgrst, 'reload schema';
