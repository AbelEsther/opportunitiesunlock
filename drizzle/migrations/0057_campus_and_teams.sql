-- Stage 3 of the Game room: Unlock the Campus, Team Quest and the team leaderboard.
-- The website's own server picks and marks the questions, as in every ranked game. A browser can never send a score, unlock
-- a place or give a team points. Apply this once, exactly as it is, as a new migration, after edit-profiles.sql.
-- Unlock the Campus: in each subject, eight places open one after the other. Four need a challenge in a topic the student
-- has not used yet there, and three need a challenge in the whole subject. The gate is open from the start.
-- Team Quest: up to five students, from any school, under nicknames. Each can play three quest rounds a week. The team has
-- a shared goal of 20 right answers for each member. There is no chat, and only staff can ever see a real name.

alter table public.play_rounds drop constraint play_rounds_game_check, add constraint play_rounds_game_check check (game in ('best', 'duel', 'competition', 'teaser', 'mistake', 'campus', 'quest'));
alter table public.play_paused drop constraint play_paused_game_check, add constraint play_paused_game_check check (game in ('best', 'duel', 'competition', 'teaser', 'mistake', 'campus', 'quest'));

create table public.play_teams (
  id uuid primary key default gen_random_uuid(),
  name text not null unique, avatar text not null, colour text not null,
  code text not null unique,
  -- The student or the member of staff who set it up.
  maker uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
create table public.play_team_members (
  -- One team at a time.
  student_id uuid primary key references public.play_profiles(student_id) on delete cascade,
  team_id uuid not null references public.play_teams(id) on delete cascade,
  joined_at timestamptz not null default now()
);
create index play_team_members_team_idx on public.play_team_members (team_id);
-- Each week that a team reached its goal.
create table public.play_quests (
  team_id uuid not null references public.play_teams(id) on delete cascade, week timestamptz not null, done_at timestamptz not null default now(),
  primary key (team_id, week)
);
create table public.play_campus (
  student_id uuid not null references public.play_profiles(student_id) on delete cascade,
  subject text not null, place text not null, topic text,
  round_id uuid references public.play_rounds(id) on delete set null,
  at timestamptz not null default now(),
  primary key (student_id, subject, place), unique (student_id, subject, topic)
);
alter table public.play_rounds
  add column place text, add column topic text,
  -- Points stay with the team they were won for, even if the student leaves it later.
  add column team_id uuid references public.play_teams(id) on delete set null;
create index play_rounds_team_idx on public.play_rounds (team_id, counts_at) where team_id is not null;

-- Closed on purpose: only the functions below read or write these.
revoke all on public.play_teams, public.play_team_members, public.play_quests, public.play_campus from public, anon, authenticated;
grant all on public.play_teams, public.play_team_members, public.play_quests, public.play_campus to service_role;
alter table public.play_teams enable row level security; alter table public.play_team_members enable row level security;
alter table public.play_quests enable row level security; alter table public.play_campus enable row level security;

-- As before, with words for team names. The same lists are in src/lib/games/words.json, and a test compares them.
create or replace function public.play_words(p_kind text) returns text[] language sql immutable set search_path = public as $$
  select case p_kind when 'first' then array['Swift','Bright','Brave','Clever','Golden','Mighty','Cosmic','Happy','Royal','Silver','Turbo','Lucky','Bold','Calm','Sunny','Electric','Noble','Rapid','Steady','Sharp','Kind','Super','Magic','Star','Wise','Daring','Jolly','Neon','Epic','Quick']
    when 'second' then array['Falcon','Lion','Eagle','Panther','Dolphin','Tiger','Leopard','Parrot','Cheetah','Rhino','Zebra','Gazelle','Turtle','Owl','Hawk','Comet','Rocket','Thunder','River','Mountain','Baobab','Drum','Phoenix','Panda','Koala','Otter','Kingfisher','Antelope','Buffalo','Giraffe']
    when 'team' then array['Falcons','Lions','Eagles','Panthers','Dolphins','Tigers','Leopards','Cheetahs','Rhinos','Hawks','Comets','Rockets','Stars','Champions','Scholars','Explorers','Trailblazers','Pathfinders','Achievers','Legends']
    when 'avatar' then array['lion','eagle','owl','tiger','dolphin','turtle','panda','koala','giraffe','zebra','rhino','parrot','rocket','star','drum','phoenix']
    when 'colour' then array['orange','pink','teal','violet','yellow','blue'] end
$$;

-- Counting ------------------------------------------------------------------------
create function public.play_week_quests(p_student uuid) returns integer language sql stable security definer set search_path = public as $$
  select count(*)::integer from public.play_rounds where student_id = p_student and game = 'quest' and gives_xp and started_at >= public.play_week()
$$;
-- As before, but a quest counts by the week and not by the day.
create or replace function public.play_begin(p_student uuid, p_game text, p_ranked boolean, p_subject text, p_duel uuid, p_competition uuid, p_questions text[], p_orders jsonb, p_seconds integer)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_used integer := case p_game when 'quest' then public.play_week_quests(p_student) else public.play_attempts(p_student, p_game) end; v_id uuid;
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
create or replace function public.play_running(p_student uuid, p_game text, p_subject text, p_duel uuid, p_competition uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select to_jsonb(r) || jsonb_build_object('left', floor(extract(epoch from r.ends_at - now()))) from public.play_rounds r
  where r.student_id = p_student and r.game = p_game and r.finished_at is null and r.ends_at > now() + interval '3 seconds'
    and case p_game when 'best' then r.subject = p_subject when 'campus' then r.subject = p_subject when 'quest' then true when 'competition' then r.competition_id = p_competition
      else r.duel_id = p_duel or (p_duel is null and r.subject = p_subject) end
    -- The questions stay hidden while a duel is paused.
    and not exists (select 1 from public.play_duels d where d.id = r.duel_id and (public.duel_paused(d) or d.ended_at is not null))
  order by r.started_at desc limit 1
$$;
create or replace function public.play_me() returns jsonb language plpgsql stable security definer set search_path = public as $$
declare p public.play_profiles;
begin
  if auth.uid() is null then raise exception 'NOT_SIGNED_IN' using errcode = '28000'; end if;
  select * into p from public.play_profiles where student_id = auth.uid();
  return jsonb_build_object('can_rank', public.play_can(auth.uid()), 'paused', (select coalesce(jsonb_agg(game), '[]'::jsonb) from public.play_paused),
    'profile', case when p.student_id is not null then jsonb_build_object('nickname', p.nickname, 'avatar', p.avatar, 'colour', p.colour, 'rename_from', p.renamed_at + interval '7 days') end,
    'left', jsonb_build_object('best', greatest(0, 3 - public.play_attempts(auth.uid(), 'best')), 'duel', greatest(0, 3 - public.play_attempts(auth.uid(), 'duel')),
      'mistake', greatest(0, 3 - public.play_attempts(auth.uid(), 'mistake')), 'teaser', greatest(0, 1 - public.play_attempts(auth.uid(), 'teaser')),
      'campus', greatest(0, 3 - public.play_attempts(auth.uid(), 'campus')), 'quest', greatest(0, 3 - public.play_week_quests(auth.uid()))),
    'week_xp', (select coalesce(sum(xp), 0) from public.play_rounds where student_id = auth.uid() and removed_at is null and counts_at between public.play_week() and now()),
    'all_xp', (select coalesce(sum(xp), 0) from public.play_rounds where student_id = auth.uid() and removed_at is null and counts_at <= now()),
    'best', (select coalesce(jsonb_object_agg(subject, top), '{}'::jsonb) from (select subject, max(points) as top from public.play_rounds
      where student_id = auth.uid() and game = 'best' and removed_at is null and finished_at is not null group by subject) b));
end $$;

-- Unlock the Campus -----------------------------------------------------------------
-- The same places are in src/lib/games/campus.ts, and a test compares them.
create function public.play_places() returns table (at integer, place text, whole boolean, count integer, pass integer, minutes integer) language sql immutable set search_path = public as $$
  values (1, 'library', false, 10, 6, 8), (2, 'cafeteria', false, 10, 6, 8), (3, 'theatre', true, 10, 7, 8), (4, 'sports', false, 10, 7, 8),
    (5, 'hostel', false, 10, 7, 8), (6, 'senate', true, 15, 11, 12), (7, 'hall', true, 20, 15, 15)
$$;
create function public.play_next_place(p_student uuid, p_subject text) returns text language sql stable security definer set search_path = public as $$
  select p.place from public.play_places() p
  where not exists (select 1 from public.play_campus c where c.student_id = p_student and c.subject = p_subject and c.place = p.place) order by p.at limit 1
$$;
create function public.play_start_campus(p_student uuid, p_subject text, p_place text, p_topic text, p_questions text[], p_orders jsonb) returns uuid
language plpgsql security definer set search_path = public as $$
declare v record; v_id uuid;
begin
  perform public.play_check(p_student, 'campus');
  select * into v from public.play_places() x where x.place = p_place;
  if not found or p_place is distinct from public.play_next_place(p_student, p_subject) then raise exception 'CAMPUS_LOCKED'; end if;
  if v.whole <> (p_topic is null) or cardinality(p_questions) <> v.count then raise exception 'INVALID_ROUND'; end if;
  if exists (select 1 from public.play_campus where student_id = p_student and subject = p_subject and topic = p_topic) then raise exception 'TOPIC_USED'; end if;
  v_id := public.play_begin(p_student, 'campus', true, p_subject, null, null, p_questions, p_orders, v.minutes * 60);
  update public.play_rounds set place = p_place, topic = p_topic where id = v_id;
  return v_id;
end $$;
-- Called when a round is marked. Passing it twice changes nothing.
create function public.play_unlock(p_student uuid, p_subject text, p_place text, p_topic text, p_round uuid, p_correct integer) returns void
language plpgsql security definer set search_path = public as $$
begin
  if p_place is distinct from public.play_next_place(p_student, p_subject) or p_correct < (select pass from public.play_places() x where x.place = p_place) then return; end if;
  insert into public.play_campus (student_id, subject, place, topic, round_id) values (p_student, p_subject, p_place, p_topic, p_round) on conflict do nothing;
end $$;
-- Everything this student has opened, by subject.
create function public.play_my_campus() returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_object_agg(subject, places), '{}'::jsonb) from (
    select c.subject, jsonb_agg(jsonb_build_object('place', c.place, 'topic', c.topic, 'at', c.at) order by c.at) as places
    from public.play_campus c where c.student_id = auth.uid() group by c.subject) z
$$;

-- Teams -----------------------------------------------------------------------------
create function public.play_goal(p_team uuid) returns integer language sql stable security definer set search_path = public as $$
  select 20 * greatest(2, count(*))::integer from public.play_team_members where team_id = p_team
$$;
create function public.play_team_right(p_team uuid) returns integer language sql stable security definer set search_path = public as $$
  select coalesce(sum(correct), 0)::integer from public.play_rounds where team_id = p_team and removed_at is null and counts_at between public.play_week() and now()
$$;
-- The first time a team reaches its goal in a week, everyone in it is told.
create function public.play_quest_done(p_team uuid) returns void language plpgsql security definer set search_path = public as $$
begin
  if public.play_team_right(p_team) < public.play_goal(p_team) then return; end if;
  insert into public.play_quests (team_id, week) values (p_team, public.play_week()) on conflict do nothing;
  if found then
    perform public.live_notify(array(select student_id from public.play_team_members where team_id = p_team),
      'Your team, ' || (select name from public.play_teams where id = p_team) || ', has reached this week’s Team Quest goal!', '/game-room/team');
  end if;
end $$;
create function public.play_start_quest(p_student uuid, p_subject text, p_questions text[], p_orders jsonb) returns uuid
language plpgsql security definer set search_path = public as $$
declare v_team uuid; v_id uuid;
begin
  perform public.play_check(p_student, 'quest');
  select team_id into v_team from public.play_team_members where student_id = p_student;
  if v_team is null then raise exception 'TEAM_NEEDED'; end if;
  if (select count(*) from public.play_team_members where team_id = v_team) < 2 then raise exception 'TEAM_TOO_SMALL'; end if;
  if cardinality(p_questions) <> 10 then raise exception 'INVALID_ROUND'; end if;
  v_id := public.play_begin(p_student, 'quest', true, p_subject, null, null, p_questions, p_orders, 480);
  update public.play_rounds set team_id = v_team where id = v_id;
  return v_id;
end $$;

-- For the functions below only: a team as its members, or staff, see it.
create function public.play_team_shown(p_team uuid, p_staff boolean) returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('id', t.id, 'name', t.name, 'avatar', t.avatar, 'colour', t.colour, 'code', t.code, 'created_at', t.created_at, 'mine', t.maker = auth.uid(),
    'goal', public.play_goal(t.id), 'right', public.play_team_right(t.id), 'week_ends', public.play_week() + interval '7 days',
    'weeks_done', (select count(*) from public.play_quests q where q.team_id = t.id), 'done', exists (select 1 from public.play_quests q where q.team_id = t.id and q.week = public.play_week()),
    'subjects', (select coalesce(jsonb_agg(distinct r.subject), '[]'::jsonb) from public.play_rounds r where r.team_id = t.id and r.removed_at is null and r.finished_at is not null and r.counts_at >= public.play_week()),
    'xp', (select coalesce(sum(r.xp), 0) from public.play_rounds r where r.team_id = t.id and r.removed_at is null and r.counts_at <= now()),
    'members', (select coalesce(jsonb_agg(jsonb_build_object('nickname', case when p.hidden and not p_staff and m.student_id <> auth.uid() then 'Another player' else p.nickname end, 'avatar', p.avatar, 'colour', p.colour,
        'me', m.student_id = auth.uid(), 'right', coalesce(w.right, 0), 'xp', coalesce(w.xp, 0), 'rounds', coalesce(w.rounds, 0),
        'id', case when p_staff and x.real is not null then m.student_id end, 'real', case when p_staff then x.real end) order by m.joined_at), '[]'::jsonb)
      from public.play_team_members m join public.play_profiles p on p.student_id = m.student_id
      left join lateral (select sum(r.correct) as right, sum(r.xp) as xp, count(*) as rounds from public.play_rounds r
        where r.team_id = t.id and r.student_id = m.student_id and r.removed_at is null and r.finished_at is not null and r.counts_at >= public.play_week()) w on true
      left join lateral (select case when p_staff then public.play_real(m.student_id) end as real) x on true
      where m.team_id = t.id))
  from public.play_teams t where t.id = p_team
$$;
create function public.play_my_team() returns jsonb language sql stable security definer set search_path = public as $$
  select public.play_team_shown(team_id, false) from public.play_team_members where student_id = auth.uid()
$$;

create function public.play_add_team(p_first text, p_second text, p_number integer, p_avatar text, p_colour text) returns uuid
language plpgsql security definer set search_path = public as $$
declare v_name text; v_code text; v_letters constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; v_bytes bytea; v_id uuid;
begin
  if not coalesce(p_first = any (public.play_words('first')) and p_second = any (public.play_words('team')) and p_number between 1 and 99
    and p_avatar = any (public.play_words('avatar')) and p_colour = any (public.play_words('colour')), false) then raise exception 'INVALID_TEAM'; end if;
  v_name := p_first || ' ' || p_second || ' ' || p_number;
  if exists (select 1 from public.play_teams where name = v_name) then raise exception 'TEAM_NAME_TAKEN'; end if;
  loop
    v_bytes := extensions.gen_random_bytes(6); v_code := '';
    for i in 0..5 loop v_code := v_code || substr(v_letters, get_byte(v_bytes, i) % length(v_letters) + 1, 1); end loop;
    exit when not exists (select 1 from public.play_teams where code = v_code);
  end loop;
  insert into public.play_teams (name, avatar, colour, code, maker) values (v_name, p_avatar, p_colour, v_code, auth.uid()) returning id into v_id;
  return v_id;
end $$;
create function public.play_need_player() returns void language plpgsql stable security definer set search_path = public as $$
begin
  perform public.live_need_student();
  if not public.play_can(auth.uid()) then raise exception 'STUDENTS_ONLY' using errcode = '42501'; end if;
end $$;
create function public.play_make_team(p_first text, p_second text, p_number integer, p_avatar text, p_colour text) returns uuid
language plpgsql security definer set search_path = public as $$
declare v uuid;
begin
  perform public.play_need_player();
  perform public.play_check(auth.uid(), 'quest');
  if exists (select 1 from public.play_team_members where student_id = auth.uid()) then raise exception 'TEAM_ALREADY'; end if;
  if (select count(*) from public.play_teams where maker = auth.uid() and created_at > now() - interval '7 days') >= 3 then raise exception 'TOO_MANY_TEAMS'; end if;
  v := public.play_add_team(p_first, p_second, p_number, p_avatar, p_colour);
  insert into public.play_team_members (student_id, team_id) values (auth.uid(), v);
  return v;
end $$;
-- Who is in it, before someone joins.
create function public.play_look_team(p_code text) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare t public.play_teams;
begin
  perform public.play_need_player();
  select * into t from public.play_teams where code = upper(btrim(p_code));
  if not found then raise exception 'TEAM_NOT_FOUND'; end if;
  return public.play_team_shown(t.id, false) - 'code' - 'mine';
end $$;
create function public.play_join_team(p_code text) returns uuid language plpgsql security definer set search_path = public as $$
declare t public.play_teams;
begin
  perform public.play_need_player();
  perform public.play_check(auth.uid(), 'quest');
  -- Holds the team, so that two students cannot both take the last place.
  select * into t from public.play_teams where code = upper(btrim(p_code)) for update;
  if not found then raise exception 'TEAM_NOT_FOUND'; end if;
  if exists (select 1 from public.play_team_members where student_id = auth.uid() and team_id = t.id) then return t.id; end if;
  if exists (select 1 from public.play_team_members where student_id = auth.uid()) then raise exception 'TEAM_ALREADY'; end if;
  if (select count(*) from public.play_team_members where team_id = t.id) >= 5 then raise exception 'TEAM_FULL'; end if;
  insert into public.play_team_members (student_id, team_id) values (auth.uid(), t.id);
  return t.id;
end $$;
-- A team that nobody is in, and that has never played, gives its name back.
create function public.play_drop_member(p_student uuid) returns uuid language plpgsql security definer set search_path = public as $$
declare v uuid;
begin
  delete from public.play_team_members where student_id = p_student returning team_id into v;
  if v is not null then
    delete from public.play_teams t where t.id = v and not exists (select 1 from public.play_team_members where team_id = v) and not exists (select 1 from public.play_rounds where team_id = v);
  end if;
  return v;
end $$;
create function public.play_leave_team() returns void language plpgsql security definer set search_path = public as $$
begin
  perform public.live_need_student();
  if exists (select 1 from public.play_rounds where student_id = auth.uid() and game = 'quest' and finished_at is null and ends_at > now()) then raise exception 'FINISH_FIRST'; end if;
  perform public.play_drop_member(auth.uid());
end $$;

-- The top ten teams, and the asking student's own with the two above and below it. Only teams of two or more.
create function public.play_team_board(p_week boolean) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare v_staff boolean; v jsonb; v_mine uuid := (select team_id from public.play_team_members where student_id = auth.uid());
begin
  if auth.uid() is null then raise exception 'NOT_SIGNED_IN' using errcode = '28000'; end if;
  v_staff := public.live_is_admin() or not public.has_role(auth.uid(), 'student');
  with sizes as (select team_id, count(*) as members from public.play_team_members group by team_id having count(*) >= 2),
  scores as (
    select r.team_id, sum(r.xp)::bigint as score from public.play_rounds r join public.play_profiles p on p.student_id = r.student_id
    where r.game = 'quest' and r.ranked and r.team_id is not null and r.removed_at is null and r.finished_at is not null and r.counts_at <= now() and not p.hidden and public.play_can(r.student_id)
      and (not p_week or r.counts_at >= public.play_week())
    group by r.team_id having sum(r.xp) > 0
  ), placed as (select s.*, z.members, rank() over (order by s.score desc) as place, row_number() over (order by s.score desc, s.team_id) as line from scores s join sizes z using (team_id)),
  mine as (select line from placed where team_id = v_mine), total as (select count(*) as n from placed)
  select jsonb_build_object('teams', (select n from total), 'enough', (select n from total) >= 3 or v_staff,
    'rows', (select coalesce(jsonb_agg(jsonb_build_object('place', x.place, 'score', x.score, 'nickname', t.name, 'avatar', t.avatar, 'colour', t.colour, 'members', x.members,
        'me', x.team_id is not distinct from v_mine, 'near', x.line > 10) order by x.line), '[]'::jsonb)
      from placed x join public.play_teams t on t.id = x.team_id
      where (((select n from total) >= 3 or v_staff) and (x.line <= 10 or x.line between (select line from mine) - 2 and (select line from mine) + 2)) or x.team_id = v_mine)) into v;
  return v;
end $$;

-- For mentors, school admins and our administrators ------------------------------------
create function public.play_is_staff() returns boolean language sql stable security definer set search_path = public as $$
  select auth.uid() is not null and (public.live_is_admin() or public.is_active_mentor(auth.uid()) or public.my_open_school() is not null)
$$;
-- Our administrators see every team. Others see teams that one of their own students is in, or that they set up. Real names follow
-- play_real(): a mentor or school admin sees only their own group's.
create function public.play_staff_teams() returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not public.play_is_staff() then raise exception 'NOT_ALLOWED' using errcode = '42501'; end if;
  return (select coalesce(jsonb_agg(public.play_team_shown(z.id, true) order by z.created_at desc), '[]'::jsonb) from (
    select t.id, t.created_at from public.play_teams t
    where t.maker = auth.uid() or exists (select 1 from public.play_team_members m where m.team_id = t.id and (public.live_is_admin() or public.play_real(m.student_id) is not null))
    order by t.created_at desc limit 300) z);
end $$;
-- A team for some of their own students. Each student is told, and joins it themselves. Returns how many were told.
create function public.play_staff_make_team(p_first text, p_second text, p_number integer, p_avatar text, p_colour text, p_students uuid[]) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v uuid; v_told uuid[];
begin
  if not public.play_is_staff() then raise exception 'NOT_ALLOWED' using errcode = '42501'; end if;
  if (select count(*) from public.play_teams where maker = auth.uid() and created_at > now() - interval '1 day') >= 20 then raise exception 'TOO_MANY_TEAMS'; end if;
  if coalesce(cardinality(p_students), 0) > 5 then raise exception 'TEAM_FULL'; end if;
  v := public.play_add_team(p_first, p_second, p_number, p_avatar, p_colour);
  select coalesce(array_agg(s.user_id), '{}') into v_told from public.students s
  where s.user_id = any (coalesce(p_students, '{}')) and public.play_can(s.user_id) and public.play_real(s.user_id) is not null
    and not exists (select 1 from public.play_team_members m where m.student_id = s.user_id);
  perform public.live_notify(v_told, 'You are invited to a team for Team Quest: ' || t.name || '. Open it to join.', '/game-room/team?code=' || t.code) from public.play_teams t where t.id = v;
  return jsonb_build_object('id', v, 'told', cardinality(v_told));
end $$;
-- Takes a student of their own out of a team. The points they won stay with it.
create function public.play_staff_remove(p_student uuid) returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.play_is_staff() or public.play_real(p_student) is null then raise exception 'NOT_ALLOWED' using errcode = '42501'; end if;
  if public.play_drop_member(p_student) is null then raise exception 'TEAM_NOT_FOUND'; end if;
  perform public.live_notify(array[p_student], 'You were taken out of your Team Quest team by a member of staff. You can join another one.', '/game-room/team');
  perform public.write_log('game_team', p_student, jsonb_build_object('team', jsonb_build_array(true, false)));
end $$;

-- As before, with the two new games at the end -------------------------------------------
create or replace function public.play_finish(p_student uuid, p_round uuid, p_answers jsonb, p_right boolean[]) returns void
language plpgsql security definer set search_path = public as $$
declare r public.play_rounds; d public.play_duels; o public.play_rounds; v_fast integer := 0; v_fresh integer; v_correct integer; v_wrong integer; v_time numeric; v_each integer; v_sprint boolean;
begin
  -- The duel first, always, so that two players finishing together never wait for each other.
  select x.* into d from public.play_duels x join public.play_rounds y on y.duel_id = x.id where y.id = p_round for update of x;
  select * into r from public.play_rounds where id = p_round and student_id = p_student for update;
  if not found then raise exception 'ROUND_NOT_FOUND'; end if;
  if r.finished_at is not null then return; end if;
  if d.ended_at is not null then raise exception 'DUEL_ENDED'; end if;
  if public.duel_paused(d) then raise exception 'DUEL_PAUSED'; end if;
  -- A few seconds more, for answers on their way over a slow connection.
  if now() > r.ends_at + interval '15 seconds' then raise exception 'ROUND_LATE'; end if;
  if p_right is null or cardinality(p_right) <> cardinality(r.questions) or jsonb_array_length(p_answers) <> cardinality(r.questions) then raise exception 'INVALID_ROUND'; end if;
  select count(*) filter (where x), count(*) filter (where not x) into v_correct, v_wrong from unnest(p_right) x;
  -- In a 60-second game a wrong answer takes away 4, and nobody gets more for being fast.
  v_sprint := r.game = 'best' or exists (select 1 from public.play_competitions where id = r.competition_id and style = 'best');
  if not v_sprint then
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
    points = greatest(0, v_correct * v_each - case when v_sprint then v_wrong * 4 else 0 end),
    xp = case when r.gives_xp then greatest(0, v_fresh * v_each - case when v_sprint then v_wrong * 4 else 0 end) else 0 end,
    counts_at = now()
  where id = r.id;
  if r.game = 'campus' and r.ranked then perform public.play_unlock(r.student_id, r.subject, r.place, r.topic, r.id, v_correct); end if;
  if r.team_id is not null then perform public.play_quest_done(r.team_id); end if;
  if r.duel_id is null then return; end if;
  if d.live then
    select * into o from public.play_rounds where duel_id = d.id and student_id <> p_student;
    if o.id is null then return;
    elsif o.finished_at is not null then update public.play_rounds set counts_at = now() where duel_id = d.id;
    else update public.play_rounds set counts_at = greatest(now(), o.ends_at + interval '20 seconds') where id = r.id; end if;
  elsif d.creator = p_student then
    update public.play_duels set expires_at = now() + interval '3 days' where id = d.id;
    update public.play_rounds set counts_at = now() + interval '3 days' where id = r.id;
  else
    update public.play_rounds set counts_at = now() where duel_id = d.id;
    perform public.live_notify(array[d.creator], 'Your JAMB Duel in ' || d.subject || ' has finished. See who won.', '/game-room/duel/' || d.id);
  end if;
end $$;


-- Nobody but the server ---------------------------------------------------------------
revoke execute on function public.play_week_quests(uuid), public.play_next_place(uuid, text), public.play_start_campus(uuid, text, text, text, text[], jsonb), public.play_unlock(uuid, text, text, text, uuid, integer),
  public.play_goal(uuid), public.play_team_right(uuid), public.play_quest_done(uuid), public.play_start_quest(uuid, text, text[], jsonb), public.play_team_shown(uuid, boolean),
  public.play_add_team(text, text, integer, text, text), public.play_need_player(), public.play_drop_member(uuid), public.play_is_staff(), public.play_places() from public, anon, authenticated;
grant execute on function public.play_next_place(uuid, text), public.play_start_campus(uuid, text, text, text, text[], jsonb), public.play_start_quest(uuid, text, text[], jsonb) to service_role;
revoke execute on function public.play_my_campus(), public.play_my_team(), public.play_make_team(text, text, integer, text, text), public.play_look_team(text), public.play_join_team(text), public.play_leave_team(),
  public.play_team_board(boolean), public.play_staff_teams(), public.play_staff_make_team(text, text, integer, text, text, uuid[]), public.play_staff_remove(uuid) from public, anon;
grant execute on function public.play_my_campus(), public.play_my_team(), public.play_make_team(text, text, integer, text, text), public.play_look_team(text), public.play_join_team(text), public.play_leave_team(),
  public.play_team_board(boolean), public.play_staff_teams(), public.play_staff_make_team(text, text, integer, text, text, uuid[]), public.play_staff_remove(uuid) to authenticated, service_role;
notify pgrst, 'reload schema';
