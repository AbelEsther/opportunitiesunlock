-- Ranked games in the Game room: nicknames, Beat Your Best, JAMB Duel, mentor competitions and leaderboards.
-- The website's own server picks the questions and marks the answers, and is the only thing that can start or finish a round.
-- A browser can never send a score. Apply this once, exactly as it is, as a new migration, after mentor-requests.sql.
-- Points: 10 for a right answer. In a duel or competition a right answer earns up to 2 more for finishing fast. In Beat
-- Your Best a wrong answer takes away 4, so guessing does not pay. XP is the same, but a question gives none again for 14 days.

create table public.play_profiles (
  student_id uuid primary key references public.students(user_id) on delete cascade,
  nickname text not null unique,
  avatar text not null, colour text not null,
  -- Set by an administrator: kept off every leaderboard.
  hidden boolean not null default false,
  created_at timestamptz not null default now(),
  renamed_at timestamptz not null default now()
);
create table public.play_paused (game text primary key check (game in ('best', 'duel', 'competition')), at timestamptz not null default now());

create table public.play_duels (
  id uuid primary key default gen_random_uuid(),
  subject text not null, ranked boolean not null, open boolean not null,
  questions text[] not null,
  creator uuid not null references public.play_profiles(student_id) on delete cascade,
  opponent uuid references public.play_profiles(student_id) on delete set null,
  created_at timestamptz not null default now(),
  -- Set when the first player finishes. Nobody can join before that, or after three days.
  expires_at timestamptz
);
create index play_duels_open_idx on public.play_duels (subject, ranked, created_at) where open and opponent is null;

create table public.play_competitions (
  id uuid primary key default gen_random_uuid(),
  host_id uuid references auth.users(id) on delete cascade,
  by_ou boolean not null, host_name text not null,
  title text not null, subject text not null, topics text[] not null default '{}',
  count integer not null check (count between 5 and 20), minutes integer not null check (minutes between 2 and 60),
  audience text not null, opens_at timestamptz not null, closes_at timestamptz not null,
  -- Filled in by the server, so the host does not see them first.
  questions text[],
  created_at timestamptz not null default now()
);

create table public.play_rounds (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.play_profiles(student_id) on delete cascade,
  game text not null check (game in ('best', 'duel', 'competition')),
  ranked boolean not null, gives_xp boolean not null,
  subject text not null,
  duel_id uuid references public.play_duels(id) on delete cascade,
  competition_id uuid references public.play_competitions(id) on delete cascade,
  questions text[] not null,
  -- For each question, the option of the bank shown in each place.
  orders jsonb not null,
  started_at timestamptz not null default now(), ends_at timestamptz not null, finished_at timestamptz,
  answers jsonb, correct integer not null default 0, wrong integer not null default 0,
  points integer not null default 0, xp integer not null default 0,
  -- When the result can be seen and starts to count. For a duel, not until both have played.
  counts_at timestamptz,
  removed_at timestamptz,
  check ((game = 'duel') = (duel_id is not null)), check ((game = 'competition') = (competition_id is not null))
);
create unique index play_rounds_once_duel on public.play_rounds (duel_id, student_id) where duel_id is not null;
create unique index play_rounds_once_competition on public.play_rounds (competition_id, student_id) where competition_id is not null;
create index play_rounds_student_idx on public.play_rounds (student_id, started_at desc);
create index play_rounds_counts_idx on public.play_rounds (counts_at) where ranked and removed_at is null;

-- The last time each question gave XP.
create table public.play_earned (
  student_id uuid not null references public.play_profiles(student_id) on delete cascade,
  question text not null, at timestamptz not null default now(), primary key (student_id, question)
);

-- Closed on purpose: only the functions below read or write these.
revoke all on public.play_profiles, public.play_paused, public.play_duels, public.play_competitions, public.play_rounds, public.play_earned from public, anon, authenticated;
grant all on public.play_profiles, public.play_paused, public.play_duels, public.play_competitions, public.play_rounds, public.play_earned to service_role;
alter table public.play_profiles enable row level security; alter table public.play_paused enable row level security;
alter table public.play_duels enable row level security; alter table public.play_competitions enable row level security;
alter table public.play_rounds enable row level security; alter table public.play_earned enable row level security;

-- Weeks start on Monday at midnight in Nigeria. Nothing is deleted when a week ends: it is only counted from there.
create function public.play_week() returns timestamptz language sql stable set search_path = public as $$
  select date_trunc('week', now() at time zone 'Africa/Lagos') at time zone 'Africa/Lagos'
$$;
create function public.play_today() returns timestamptz language sql stable set search_path = public as $$
  select date_trunc('day', now() at time zone 'Africa/Lagos') at time zone 'Africa/Lagos'
$$;
-- Approved, with any consent we need, and not paused.
create function public.play_can(p_student uuid) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.students s join public.profiles p on p.user_id = s.user_id
    where s.user_id = p_student and s.consent_status <> 'pending' and s.review_status = 'approved' and not p.suspended)
$$;

-- Nicknames -----------------------------------------------------------------
-- The same lists are in src/lib/games/words.json, and a test compares them.
create function public.play_words(p_kind text) returns text[] language sql immutable set search_path = public as $$
  select case p_kind when 'first' then array['Swift','Bright','Brave','Clever','Golden','Mighty','Cosmic','Happy','Royal','Silver','Turbo','Lucky','Bold','Calm','Sunny','Electric','Noble','Rapid','Steady','Sharp','Kind','Super','Magic','Star','Wise','Daring','Jolly','Neon','Epic','Quick']
    when 'second' then array['Falcon','Lion','Eagle','Panther','Dolphin','Tiger','Leopard','Parrot','Cheetah','Rhino','Zebra','Gazelle','Turtle','Owl','Hawk','Comet','Rocket','Thunder','River','Mountain','Baobab','Drum','Phoenix','Panda','Koala','Otter','Kingfisher','Antelope','Buffalo','Giraffe']
    when 'avatar' then array['lion','eagle','owl','tiger','dolphin','turtle','panda','koala','giraffe','zebra','rhino','parrot','rocket','star','drum','phoenix']
    when 'colour' then array['orange','pink','teal','violet','yellow','blue'] end
$$;

create function public.play_set_profile(p_first text, p_second text, p_number integer, p_avatar text, p_colour text) returns void
language plpgsql security definer set search_path = public as $$
declare v_name text; v_old public.play_profiles;
begin
  perform public.live_need_student();
  if not coalesce(p_first = any (public.play_words('first')) and p_second = any (public.play_words('second')) and p_number between 1 and 99
    and p_avatar = any (public.play_words('avatar')) and p_colour = any (public.play_words('colour')), false) then raise exception 'INVALID_NICKNAME'; end if;
  v_name := p_first || ' ' || p_second || ' ' || p_number;
  select * into v_old from public.play_profiles where student_id = auth.uid() for update;
  if exists (select 1 from public.play_profiles where nickname = v_name and student_id <> auth.uid()) then raise exception 'NICKNAME_TAKEN'; end if;
  if v_old.student_id is null then
    insert into public.play_profiles (student_id, nickname, avatar, colour) values (auth.uid(), v_name, p_avatar, p_colour);
    return;
  end if;
  -- Once a week, so that nobody can hide behind a new name after every game.
  if v_old.nickname <> v_name and v_old.renamed_at > now() - interval '7 days' then raise exception 'NICKNAME_TOO_SOON'; end if;
  update public.play_profiles set nickname = v_name, avatar = p_avatar, colour = p_colour,
    renamed_at = case when nickname <> v_name then now() else renamed_at end where student_id = auth.uid();
end $$;

create or replace function public.game_create(p jsonb) returns text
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
    select nickname into v_name from public.play_profiles where student_id = auth.uid();
    if v_name is null then raise exception 'NICKNAME_NEEDED'; end if;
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

create or replace function public.game_join(p_code text, p_name text) returns void
language plpgsql security definer set search_path = public as $$
declare r public.game_rooms := public.game_find(p_code); v_name text;
begin
  perform public.live_need_student();
  if exists (select 1 from public.game_players where room_id = r.id and student_id = auth.uid()) then return; end if;
  -- What a page sends as a name is ignored. Everyone plays under the nickname they built from the safe lists.
  select nickname into v_name from public.play_profiles where student_id = auth.uid();
  if v_name is null then raise exception 'NICKNAME_NEEDED'; end if;
  if now() >= r.closes_at then raise exception 'GAME_OVER'; end if;
  perform 1 from public.game_rooms where id = r.id for update;
  if (select count(*) from public.game_players where room_id = r.id) >= (case when r.host_kind = 'student' then 30 else 1000 end) then raise exception 'GAME_FULL'; end if;
  if exists (select 1 from public.game_players where room_id = r.id and lower(name) = lower(v_name)) then raise exception 'GAME_NAME_TAKEN'; end if;
  insert into public.game_players (room_id, student_id, name) values (r.id, auth.uid(), v_name);
end $$;

-- For the server only: starting and finishing ---------------------------------
create function public.play_check(p_student uuid, p_game text) returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.play_can(p_student) then raise exception 'STUDENTS_ONLY'; end if;
  -- Holds this student's row, so that two starts at once are counted one after the other.
  perform 1 from public.play_profiles where student_id = p_student for update;
  if not found then raise exception 'NICKNAME_NEEDED'; end if;
  if exists (select 1 from public.play_paused where game = p_game) then raise exception 'GAME_PAUSED'; end if;
end $$;
create function public.play_attempts(p_student uuid, p_game text) returns integer language sql stable security definer set search_path = public as $$
  select count(*)::integer from public.play_rounds where student_id = p_student and game = p_game and gives_xp and started_at >= public.play_today()
$$;
create function public.play_begin(p_student uuid, p_game text, p_ranked boolean, p_subject text, p_duel uuid, p_competition uuid, p_questions text[], p_orders jsonb, p_seconds integer)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_used integer := public.play_attempts(p_student, p_game); v_id uuid;
begin
  if p_game = 'competition' then null; -- One try each, and only the first three of a day give XP.
  elsif p_ranked and v_used >= 3 then raise exception 'NO_ATTEMPTS_LEFT';
  elsif not p_ranked and (select count(*) from public.play_rounds where student_id = p_student and not ranked and started_at >= public.play_today()) >= 20 then raise exception 'NO_ATTEMPTS_LEFT'; end if;
  if cardinality(p_questions) not between 5 and 20 or jsonb_array_length(p_orders) <> cardinality(p_questions) or p_seconds not between 30 and 3600 then raise exception 'INVALID_ROUND'; end if;
  insert into public.play_rounds (student_id, game, ranked, gives_xp, subject, duel_id, competition_id, questions, orders, ends_at)
  values (p_student, p_game, p_ranked, p_ranked and v_used < 3, p_subject, p_duel, p_competition, p_questions, p_orders, now() + make_interval(secs => p_seconds))
  returning id into v_id;
  return v_id;
end $$;

-- A round this student has started and still has time for, so that a page that loads twice does not use two attempts.
create function public.play_running(p_student uuid, p_game text, p_subject text, p_duel uuid, p_competition uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select to_jsonb(r) || jsonb_build_object('left', floor(extract(epoch from r.ends_at - now()))) from public.play_rounds r
  where r.student_id = p_student and r.game = p_game and r.finished_at is null and r.ends_at > now() + interval '3 seconds'
    and case p_game when 'best' then r.subject = p_subject when 'competition' then r.competition_id = p_competition
      else r.duel_id = p_duel or (p_duel is null and r.subject = p_subject) end
  order by r.started_at desc limit 1
$$;
-- What this student has met lately, so that the server can pick something else.
create function public.play_recent(p_student uuid) returns text[] language sql stable security definer set search_path = public as $$
  select coalesce(array_agg(distinct x), '{}') from (
    select question as x from public.play_earned where student_id = p_student and at > now() - interval '14 days'
    union all select unnest(questions) from public.play_rounds where student_id = p_student and started_at > now() - interval '7 days') z
$$;

create function public.play_start_best(p_student uuid, p_subject text, p_questions text[], p_orders jsonb) returns uuid
language plpgsql security definer set search_path = public as $$
begin
  perform public.play_check(p_student, 'best');
  return public.play_begin(p_student, 'best', true, p_subject, null, null, p_questions, p_orders, 60);
end $$;

-- An open duel to join, or null when this student should start one.
create function public.play_find_duel(p_student uuid, p_subject text, p_ranked boolean) returns jsonb
language sql stable security definer set search_path = public as $$
  select to_jsonb(d) from public.play_duels d
  where d.open and d.opponent is null and d.subject = p_subject and d.ranked = p_ranked and d.creator <> p_student and d.expires_at > now()
    and public.play_can(d.creator) and not d.questions && public.play_recent(p_student)
  order by d.expires_at limit 1
$$;
create function public.play_start_duel(p_student uuid, p_subject text, p_ranked boolean, p_open boolean, p_questions text[], p_orders jsonb) returns uuid
language plpgsql security definer set search_path = public as $$
declare v uuid;
begin
  perform public.play_check(p_student, 'duel');
  insert into public.play_duels (subject, ranked, open, questions, creator) values (p_subject, p_ranked, p_open, p_questions, p_student) returning id into v;
  perform public.play_begin(p_student, 'duel', p_ranked, p_subject, v, null, p_questions, p_orders, 240);
  return v;
end $$;
create function public.play_join_duel(p_student uuid, p_duel uuid, p_orders jsonb) returns uuid
language plpgsql security definer set search_path = public as $$
declare d public.play_duels;
begin
  perform public.play_check(p_student, 'duel');
  select * into d from public.play_duels where id = p_duel for update;
  if not found or d.expires_at is null then raise exception 'DUEL_NOT_FOUND'; end if;
  if d.creator = p_student or d.opponent is not null then raise exception 'DUEL_TAKEN'; end if;
  if d.expires_at <= now() then raise exception 'DUEL_OVER'; end if;
  update public.play_duels set opponent = p_student where id = d.id;
  -- If the second player never sends their answers, the first does not wait for three days.
  update public.play_rounds set counts_at = least(counts_at, now() + interval '260 seconds') where duel_id = d.id and student_id = d.creator;
  return public.play_begin(p_student, 'duel', d.ranked, d.subject, d.id, null, d.questions, p_orders, 240);
end $$;
create function public.play_start_competition(p_student uuid, p_competition uuid, p_orders jsonb) returns uuid
language plpgsql security definer set search_path = public as $$
declare c public.play_competitions;
begin
  perform public.play_check(p_student, 'competition');
  select * into c from public.play_competitions where id = p_competition;
  if not found or c.questions is null or not exists (select 1 from public.live_invited(c.id, c.audience, c.subject, c.host_id, c.by_ou, c.closes_at) i where i.student_id = p_student) then raise exception 'COMPETITION_NOT_FOUND'; end if;
  if now() < c.opens_at or now() >= c.closes_at then raise exception 'COMPETITION_NOT_OPEN'; end if;
  if exists (select 1 from public.play_rounds where competition_id = c.id and student_id = p_student) then raise exception 'ALREADY_PLAYED'; end if;
  return public.play_begin(p_student, 'competition', true, c.subject, null, c.id, c.questions, p_orders, c.minutes * 60);
end $$;

-- p_right has true, false or null (not answered) for each question, worked out by the server. Sending it twice changes nothing.
create function public.play_finish(p_student uuid, p_round uuid, p_answers jsonb, p_right boolean[]) returns void
language plpgsql security definer set search_path = public as $$
declare r public.play_rounds; d public.play_duels; v_fast integer := 0; v_fresh integer; v_correct integer; v_wrong integer; v_time numeric; v_each integer;
begin
  select * into r from public.play_rounds where id = p_round and student_id = p_student for update;
  if not found then raise exception 'ROUND_NOT_FOUND'; end if;
  if r.finished_at is not null then return; end if;
  -- A few seconds more, for answers on their way over a slow connection.
  if now() > r.ends_at + interval '15 seconds' then raise exception 'ROUND_LATE'; end if;
  if p_right is null or cardinality(p_right) <> cardinality(r.questions) or jsonb_array_length(p_answers) <> cardinality(r.questions) then raise exception 'INVALID_ROUND'; end if;
  select count(*) filter (where x), count(*) filter (where not x) into v_correct, v_wrong from unnest(p_right) x;
  if r.game <> 'best' then
    v_time := extract(epoch from now() - r.started_at) / extract(epoch from r.ends_at - r.started_at);
    v_fast := case when v_time <= 1.0 / 3 then 2 when v_time <= 2.0 / 3 then 1 else 0 end;
  end if;
  v_each := 10 + v_fast;
  select count(*) into v_fresh from unnest(r.questions, p_right) as t(q, ok)
  where t.ok and not exists (select 1 from public.play_earned e where e.student_id = p_student and e.question = t.q and e.at > now() - interval '14 days');
  if r.gives_xp then
    insert into public.play_earned (student_id, question) select p_student, t.q from unnest(r.questions, p_right) as t(q, ok) where t.ok
    on conflict (student_id, question) do update set at = case when play_earned.at > now() - interval '14 days' then play_earned.at else now() end;
  end if;
  update public.play_rounds set finished_at = least(now(), ends_at), answers = p_answers, correct = v_correct, wrong = v_wrong,
    points = greatest(0, v_correct * v_each - case when r.game = 'best' then v_wrong * 4 else 0 end),
    xp = case when r.gives_xp then greatest(0, v_fresh * v_each - case when r.game = 'best' then v_wrong * 4 else 0 end) else 0 end,
    counts_at = now()
  where id = r.id;
  if r.duel_id is not null then
    select * into d from public.play_duels where id = r.duel_id for update;
    if d.creator = p_student then
      update public.play_duels set expires_at = now() + interval '3 days' where id = d.id;
      update public.play_rounds set counts_at = now() + interval '3 days' where id = r.id;
    else
      update public.play_rounds set counts_at = now() where duel_id = d.id;
      perform public.live_notify(array[d.creator], 'Your JAMB Duel in ' || d.subject || ' has finished. See who won.', '/game-room/duel/' || d.id);
    end if;
  end if;
end $$;

-- For the server: one round with everything it needs to mark it or to explain it.
create function public.play_round(p_student uuid, p_round uuid) returns jsonb language sql stable security definer set search_path = public as $$
  select to_jsonb(r) || jsonb_build_object('shown', r.finished_at is not null and r.counts_at <= now()) from public.play_rounds r where r.id = p_round and r.student_id = p_student
$$;
create function public.play_duel_for(p_student uuid, p_duel uuid) returns jsonb language sql stable security definer set search_path = public as $$
  select to_jsonb(d) from public.play_duels d where d.id = p_duel
$$;
create function public.play_fill_competition(p_id uuid, p_questions text[]) returns void language plpgsql security definer set search_path = public as $$
declare c public.play_competitions;
begin
  update public.play_competitions set questions = p_questions where id = p_id and questions is null and cardinality(p_questions) = count returning * into c;
  if not found then raise exception 'INVALID_ROUND'; end if;
  perform public.live_notify(array(select student_id from public.live_invited(c.id, c.audience, c.subject, c.host_id, c.by_ou, c.closes_at)),
    c.host_name || ' has invited you to a competition: ' || c.title || '. Play before ' || public.live_wat(c.closes_at) || '.', '/game-room/competition/' || c.id);
end $$;

-- Competitions, for mentors and administrators ----------------------------------
create function public.play_new_competition(p jsonb) returns uuid language plpgsql security definer set search_path = public as $$
declare v_ou boolean := public.live_is_admin(); v_id uuid; v_opens timestamptz := greatest(now(), (p ->> 'opens_at')::timestamptz); v_closes timestamptz := (p ->> 'closes_at')::timestamptz;
begin
  perform public.live_need_host();
  if exists (select 1 from public.play_paused where game = 'competition') then raise exception 'GAME_PAUSED'; end if;
  if v_closes is null or v_closes < v_opens + interval '10 minutes' or v_closes > now() + interval '62 days' then raise exception 'INVALID_TIMES'; end if;
  if (select count(*) from public.play_competitions where host_id = auth.uid() and created_at > now() - interval '1 day') >= 10 then raise exception 'TOO_MANY_GAMES'; end if;
  if coalesce((p ->> 'count')::integer not between 5 and 20, true) or coalesce((p ->> 'minutes')::integer not between 2 and 60, true) then raise exception 'INVALID_MINUTES'; end if;
  insert into public.play_competitions (host_id, by_ou, host_name, title, subject, topics, count, minutes, audience, opens_at, closes_at)
  values (auth.uid(), v_ou, case when v_ou then 'Opportunities Unlock' else (select full_name from public.mentors where user_id = auth.uid()) end,
    public.live_text(p, 'title', 3, 80), public.live_text(p, 'subject', 2, 60), array(select left(t, 120) from jsonb_array_elements_text(coalesce(p -> 'topics', '[]'::jsonb)) t limit 20),
    (p ->> 'count')::integer, (p ->> 'minutes')::integer, p ->> 'audience', v_opens, v_closes) returning id into v_id;
  perform public.live_set_invites(v_id, p, v_ou, auth.uid());
  return v_id;
end $$;
create function public.play_runs(c public.play_competitions) returns boolean language sql stable security definer set search_path = public as $$
  select public.live_is_admin() or (c.host_id = auth.uid() and public.is_active_mentor(auth.uid()))
$$;
-- A later closing date gives everyone longer to play. An earlier one, or now, ends it.
create function public.play_close_competition(p_id uuid, p_closes timestamptz) returns void language plpgsql security definer set search_path = public as $$
declare c public.play_competitions;
begin
  select * into c from public.play_competitions where id = p_id for update;
  if not found or not public.play_runs(c) then raise exception 'NOT_ALLOWED' using errcode = '42501'; end if;
  if c.closes_at <= now() then raise exception 'COMPETITION_NOT_OPEN'; end if;
  if p_closes is null or p_closes > now() + interval '62 days' then raise exception 'INVALID_TIMES'; end if;
  update public.play_competitions set closes_at = greatest(p_closes, now()), opens_at = least(opens_at, greatest(p_closes, now())) where id = p_id;
end $$;

-- Real names --------------------------------------------------------------------
-- Our administrators see everyone's. A mentor or a school's admin sees them only for students in their own group. Others get null.
create function public.play_real(p_student uuid) returns text language sql stable security definer set search_path = public as $$
  select case when public.live_is_admin() then (select full_name || coalesce(' (' || lpad(member_number::text, 3, '0') || ')', '') from public.students where user_id = p_student)
    else (select case when me.kind = 'school' then x.full_name else x.name end from public.chat_people(auth.uid()) me join public.chat_people(p_student) x on x.kind = 'student'
      where me.kind in ('mentor', 'school') and me.school_id is not distinct from x.school_id limit 1) end
$$;

create function public.play_competition(p_id uuid) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare c public.play_competitions; v_staff boolean; v_mine public.play_rounds; v_see boolean;
begin
  if auth.uid() is null then raise exception 'NOT_SIGNED_IN' using errcode = '28000'; end if;
  select * into c from public.play_competitions where id = p_id;
  v_staff := c.id is not null and public.play_runs(c);
  if c.id is null or not (v_staff or exists (select 1 from public.live_invited(c.id, c.audience, c.subject, c.host_id, c.by_ou, c.closes_at) i where i.student_id = auth.uid())) then raise exception 'COMPETITION_NOT_FOUND'; end if;
  select * into v_mine from public.play_rounds where competition_id = c.id and student_id = auth.uid();
  -- Scores stay hidden from someone who has still to play.
  v_see := v_staff or v_mine.finished_at is not null or v_mine.ends_at < now() or c.closes_at <= now();
  return to_jsonb(c) - 'questions' - 'host_id' || jsonb_build_object('staff', v_staff, 'see', v_see, 'over', c.closes_at <= now(), 'round', v_mine.id, 'played', v_mine.id is not null,
    'finished', v_mine.finished_at is not null, 'running', v_mine.finished_at is null and v_mine.ends_at > now(),
    'invited', case when v_staff then (select count(*) from public.live_invited(c.id, c.audience, c.subject, c.host_id, c.by_ou, c.closes_at)) end,
    'players', (select coalesce(jsonb_agg(to_jsonb(x) order by x.place, x.nickname), '[]'::jsonb) from (
      select case when v_see then rank() over (order by r.points desc) end as place, p.nickname, p.avatar, p.colour, r.student_id = auth.uid() as me,
        case when v_see then r.points end as points, case when v_see then r.correct end as correct, case when v_staff then public.play_real(r.student_id) end as real
      from public.play_rounds r join public.play_profiles p on p.student_id = r.student_id
      where r.competition_id = c.id and r.removed_at is null and (r.finished_at is not null or r.ends_at < now()) and (v_staff or r.student_id = auth.uid() or (not p.hidden and public.play_can(p.student_id)))) x));
end $$;
create function public.play_competitions() returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(to_jsonb(z) order by z.over, z.closes_at), '[]'::jsonb) from (
    select c.id, c.title, c.subject, c.host_name, c.opens_at, c.closes_at, c.count, c.minutes, c.closes_at <= now() as over, public.play_runs(c) as mine,
      exists (select 1 from public.play_rounds r where r.competition_id = c.id and r.student_id = auth.uid()) as played,
      (select count(*) from public.play_rounds r where r.competition_id = c.id and r.finished_at is not null) as players
    from public.play_competitions c where auth.uid() is not null and c.questions is not null and c.closes_at > now() - interval '30 days'
      and (public.play_runs(c) or exists (select 1 from public.live_invited(c.id, c.audience, c.subject, c.host_id, c.by_ou, c.closes_at) i where i.student_id = auth.uid()))
    order by c.closes_at desc limit 100) z
$$;

-- What a student sees -------------------------------------------------------------
create function public.play_me() returns jsonb language plpgsql stable security definer set search_path = public as $$
declare p public.play_profiles;
begin
  if auth.uid() is null then raise exception 'NOT_SIGNED_IN' using errcode = '28000'; end if;
  select * into p from public.play_profiles where student_id = auth.uid();
  return jsonb_build_object('can_rank', public.play_can(auth.uid()), 'paused', (select coalesce(jsonb_agg(game), '[]'::jsonb) from public.play_paused),
    'profile', case when p.student_id is not null then jsonb_build_object('nickname', p.nickname, 'avatar', p.avatar, 'colour', p.colour, 'rename_from', p.renamed_at + interval '7 days') end,
    'left', jsonb_build_object('best', greatest(0, 3 - public.play_attempts(auth.uid(), 'best')), 'duel', greatest(0, 3 - public.play_attempts(auth.uid(), 'duel'))),
    'week_xp', (select coalesce(sum(xp), 0) from public.play_rounds where student_id = auth.uid() and removed_at is null and counts_at between public.play_week() and now()),
    'all_xp', (select coalesce(sum(xp), 0) from public.play_rounds where student_id = auth.uid() and removed_at is null and counts_at <= now()),
    'best', (select coalesce(jsonb_object_agg(subject, top), '{}'::jsonb) from (select subject, max(points) as top from public.play_rounds
      where student_id = auth.uid() and game = 'best' and removed_at is null and finished_at is not null group by subject) b));
end $$;

create function public.play_duel(p_id uuid) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare d public.play_duels; me public.play_rounds; it public.play_rounds; v_shown boolean; v_other uuid;
begin
  if auth.uid() is null then raise exception 'NOT_SIGNED_IN' using errcode = '28000'; end if;
  select * into d from public.play_duels where id = p_id;
  if d.id is null then raise exception 'DUEL_NOT_FOUND'; end if;
  select * into me from public.play_rounds where duel_id = d.id and student_id = auth.uid();
  if me.id is null and (d.expires_at is null or d.opponent is not null) then raise exception 'DUEL_TAKEN'; end if;
  v_other := case when d.creator = auth.uid() then d.opponent else d.creator end;
  select * into it from public.play_rounds where duel_id = d.id and student_id = v_other;
  -- Both have played, or the other one ran out of time.
  v_shown := me.id is not null and (me.finished_at is not null or me.ends_at < now()) and coalesce(it.finished_at is not null or it.ends_at + interval '20 seconds' < now(), d.expires_at <= now(), false);
  return jsonb_build_object('id', d.id, 'subject', d.subject, 'ranked', d.ranked, 'open', d.open, 'count', cardinality(d.questions), 'expires_at', d.expires_at,
    'over', d.opponent is null and coalesce(d.expires_at <= now(), false), 'mine', d.creator = auth.uid(), 'round', me.id, 'played', me.id is not null,
    'running', me.id is not null and me.finished_at is null and me.ends_at > now(), 'shown', v_shown,
    'late', me.id is not null and me.finished_at is null and me.ends_at <= now(),
    'me', case when me.id is not null then (select jsonb_build_object('nickname', nickname, 'avatar', avatar, 'colour', colour, 'points', case when v_shown then me.points end, 'correct', case when v_shown then me.correct end, 'xp', case when v_shown then me.xp end) from public.play_profiles where student_id = auth.uid()) end,
    'them', case when v_other is not null then (select jsonb_build_object('nickname', case when hidden then 'Another player' else nickname end, 'avatar', avatar, 'colour', colour, 'points', case when v_shown and it.id is not null then it.points end, 'correct', case when v_shown and it.id is not null then it.correct end) from public.play_profiles where student_id = v_other) end);
end $$;
create function public.play_my_duels() returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(to_jsonb(z) order by z.created_at desc), '[]'::jsonb) from (
    select d.id, d.subject, d.ranked, d.created_at, d.expires_at, r.counts_at <= now() as shown, r.finished_at is null and r.ends_at > now() as running,
      case when p.hidden then 'Another player' else p.nickname end as against,
      case when r.counts_at <= now() and o.id is not null then sign(r.points - o.points)::integer end as won
    from public.play_rounds r join public.play_duels d on d.id = r.duel_id
    left join public.play_rounds o on o.duel_id = d.id and o.student_id <> r.student_id left join public.play_profiles p on p.student_id = o.student_id
    where r.student_id = auth.uid() and d.created_at > now() - interval '30 days' order by d.created_at desc limit 20) z
$$;

-- The top ten, and the person asking with the two above and below them. People with the same score share a place.
-- p_board is overall, a subject's name, or best, duel or competition. For best the score is the highest round, and for the rest it is XP.
create function public.play_board(p_board text, p_week boolean) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare v_staff boolean; v jsonb;
begin
  if auth.uid() is null then raise exception 'NOT_SIGNED_IN' using errcode = '28000'; end if;
  v_staff := public.live_is_admin() or not public.has_role(auth.uid(), 'student');
  with scores as (
    select r.student_id, case when p_board = 'best' then max(r.points) else sum(r.xp) end::bigint as score
    from public.play_rounds r join public.play_profiles p on p.student_id = r.student_id
    where r.ranked and r.removed_at is null and r.finished_at is not null and r.counts_at <= now() and not p.hidden and public.play_can(r.student_id)
      and (not p_week or r.counts_at >= public.play_week())
      and (p_board = 'overall' or r.game = p_board or r.subject = p_board)
    group by r.student_id having case when p_board = 'best' then max(r.points) else sum(r.xp) end > 0
  ), placed as (select s.*, rank() over (order by s.score desc) as place, row_number() over (order by s.score desc, s.student_id) as line from scores s),
  mine as (select line from placed where student_id = auth.uid()), total as (select count(*) as n from placed)
  select jsonb_build_object('players', (select n from total), 'week_from', public.play_week(), 'enough', (select n from total) >= 5 or v_staff,
    'rows', (select coalesce(jsonb_agg(jsonb_build_object('place', x.place, 'score', x.score, 'nickname', p.nickname, 'avatar', p.avatar, 'colour', p.colour,
        'me', x.student_id = auth.uid(), 'near', x.line > 10, 'real', case when v_staff then public.play_real(x.student_id) end) order by x.line), '[]'::jsonb)
      from placed x join public.play_profiles p on p.student_id = x.student_id
      where (((select n from total) >= 5 or v_staff) and (x.line <= 10 or x.line between (select line from mine) - 2 and (select line from mine) + 2)) or x.student_id = auth.uid())) into v;
  return v;
end $$;

-- For our administrators ------------------------------------------------------------
create function public.admin_players() returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  perform public.need_admin(false);
  return jsonb_build_object('paused', (select coalesce(jsonb_agg(game), '[]'::jsonb) from public.play_paused), 'players', (select coalesce(jsonb_agg(to_jsonb(x) order by x.last_at desc nulls last), '[]'::jsonb) from (
    select p.student_id as id, p.nickname, p.avatar, p.colour, p.hidden, p.created_at, s.full_name as real, s.member_number, coalesce(h.name, 'Opportunities Unlock') as "group",
      t.last_at, coalesce(t.rounds, 0) as rounds, coalesce(t.xp, 0) as xp, coalesce(t.odd, 0) as odd
    from public.play_profiles p join public.students s on s.user_id = p.student_id left join public.schools h on h.id = s.school_id
    left join lateral (select max(r.started_at) as last_at, count(*) as rounds, sum(r.xp) filter (where r.removed_at is null) as xp,
      count(*) filter (where r.removed_at is null and public.play_odd(r)) as odd from public.play_rounds r where r.student_id = p.student_id) t on true
    limit 5000) x));
end $$;
-- Almost everything right, faster than anyone can read the questions. Worth a look, not a proof.
create function public.play_odd(r public.play_rounds) returns boolean language sql stable set search_path = public as $$
  select r.finished_at is not null and r.correct >= 5 and r.wrong = 0 and extract(epoch from r.finished_at - r.started_at) / r.correct < 2.5
$$;
create function public.admin_player_rounds(p_student uuid) returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  perform public.need_admin(false);
  return (select coalesce(jsonb_agg(jsonb_build_object('id', r.id, 'game', r.game, 'subject', r.subject, 'ranked', r.ranked, 'at', r.started_at, 'correct', r.correct, 'wrong', r.wrong, 'count', cardinality(r.questions),
      'points', r.points, 'xp', r.xp, 'seconds', extract(epoch from r.finished_at - r.started_at)::integer, 'removed', r.removed_at is not null, 'odd', public.play_odd(r)) order by r.started_at desc), '[]'::jsonb)
    from (select * from public.play_rounds where student_id = p_student order by started_at desc limit 100) r);
end $$;
create function public.admin_hide_player(p_student uuid, p_hidden boolean) returns void language plpgsql security definer set search_path = public as $$
begin
  perform public.need_admin(false);
  update public.play_profiles set hidden = p_hidden where student_id = p_student and hidden is distinct from p_hidden;
  if found then perform public.write_log('game_player', p_student, jsonb_build_object('hidden', jsonb_build_array(not p_hidden, p_hidden))); end if;
end $$;
create function public.admin_remove_round(p_round uuid, p_removed boolean) returns void language plpgsql security definer set search_path = public as $$
declare v uuid;
begin
  perform public.need_admin(false);
  update public.play_rounds set removed_at = case when p_removed then now() end where id = p_round and (removed_at is not null) is distinct from p_removed returning student_id into v;
  if found then perform public.write_log('game_score', v, jsonb_build_object('score', jsonb_build_array(not p_removed, p_removed))); end if;
end $$;
create function public.admin_pause_game(p_game text, p_paused boolean) returns void language plpgsql security definer set search_path = public as $$
begin
  perform public.need_admin(false);
  if p_paused then insert into public.play_paused (game) values (p_game) on conflict do nothing; else delete from public.play_paused where game = p_game; end if;
  perform public.write_log('game_paused', null, jsonb_build_object('paused', jsonb_build_array(not p_paused, p_paused)), p_game);
end $$;

-- Nobody but the server ---------------------------------------------------------------
revoke execute on function public.play_week(), public.play_today(), public.play_can(uuid), public.play_words(text), public.play_check(uuid, text), public.play_attempts(uuid, text),
  public.play_begin(uuid, text, boolean, text, uuid, uuid, text[], jsonb, integer), public.play_running(uuid, text, text, uuid, uuid), public.play_recent(uuid),
  public.play_start_best(uuid, text, text[], jsonb), public.play_find_duel(uuid, text, boolean), public.play_start_duel(uuid, text, boolean, boolean, text[], jsonb),
  public.play_join_duel(uuid, uuid, jsonb), public.play_start_competition(uuid, uuid, jsonb), public.play_finish(uuid, uuid, jsonb, boolean[]), public.play_round(uuid, uuid),
  public.play_duel_for(uuid, uuid), public.play_fill_competition(uuid, text[]), public.play_runs(public.play_competitions), public.play_real(uuid), public.play_odd(public.play_rounds)
  from public, anon, authenticated;
grant execute on function public.play_running(uuid, text, text, uuid, uuid), public.play_recent(uuid), public.play_start_best(uuid, text, text[], jsonb), public.play_find_duel(uuid, text, boolean),
  public.play_start_duel(uuid, text, boolean, boolean, text[], jsonb), public.play_join_duel(uuid, uuid, jsonb), public.play_start_competition(uuid, uuid, jsonb),
  public.play_finish(uuid, uuid, jsonb, boolean[]), public.play_round(uuid, uuid), public.play_duel_for(uuid, uuid), public.play_fill_competition(uuid, text[]) to service_role;
revoke execute on function public.play_set_profile(text, text, integer, text, text), public.play_new_competition(jsonb), public.play_close_competition(uuid, timestamptz), public.play_competition(uuid),
  public.play_competitions(), public.play_me(), public.play_duel(uuid), public.play_my_duels(), public.play_board(text, boolean), public.admin_players(), public.admin_player_rounds(uuid),
  public.admin_hide_player(uuid, boolean), public.admin_remove_round(uuid, boolean), public.admin_pause_game(text, boolean) from public, anon;
grant execute on function public.play_set_profile(text, text, integer, text, text), public.play_new_competition(jsonb), public.play_close_competition(uuid, timestamptz), public.play_competition(uuid),
  public.play_competitions(), public.play_me(), public.play_duel(uuid), public.play_my_duels(), public.play_board(text, boolean), public.admin_players(), public.admin_player_rounds(uuid),
  public.admin_hide_player(uuid, boolean), public.admin_remove_round(uuid, boolean), public.admin_pause_game(text, boolean) to authenticated, service_role;
notify pgrst, 'reload schema';
