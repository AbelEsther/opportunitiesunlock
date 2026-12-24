-- A JAMB Duel with a friend is played live. The student who sets it up gets a code to send, or invites someone by name or student
-- number. They start it when the friend is in, and can pause, continue or end it. Only approved students can join.
-- A duel against any student stays as it was: each plays in their own time.
-- A mentor competition can now also be a 60-second game or Spot the Mistake.
-- It also puts chats with Opportunities Unlock on the administrators' page of everyone's chats.
-- Apply this once, exactly as it is, as a new migration, after question-checks.sql.

alter table public.play_duels
  add column live boolean not null default false,
  add column code text unique,
  add column pauses integer not null default 0,
  -- While this is in the future, the clock is stopped. It goes on by itself then, so nobody is left waiting.
  add column paused_until timestamptz,
  add column ended_at timestamptz;
create table public.play_duel_invites (
  duel_id uuid not null references public.play_duels(id) on delete cascade,
  student_id uuid not null references public.students(user_id) on delete cascade,
  invited_by uuid not null references public.students(user_id) on delete cascade,
  created_at timestamptz not null default now(), primary key (duel_id, student_id)
);
create index play_duel_invites_student_idx on public.play_duel_invites (student_id, created_at desc);
create index play_duel_invites_by_idx on public.play_duel_invites (invited_by, created_at desc);
revoke all on public.play_duel_invites from public, anon, authenticated;
grant all on public.play_duel_invites to service_role;
alter table public.play_duel_invites enable row level security;

create function public.duel_paused(d public.play_duels) returns boolean language sql stable set search_path = public as $$ select coalesce(d.paused_until > now(), false) $$;
create function public.duel_started(p_duel uuid) returns boolean language sql stable security definer set search_path = public as $$ select exists (select 1 from public.play_rounds where duel_id = p_duel) $$;

-- For the server: it picks the questions, so the student does not see them first.
create function public.play_open_duel(p_student uuid, p_subject text, p_ranked boolean, p_questions text[]) returns uuid language plpgsql security definer set search_path = public as $$
declare v uuid; v_code text; v_letters constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; v_bytes bytea;
begin
  perform public.play_check(p_student, 'duel');
  if p_ranked and public.play_attempts(p_student, 'duel') >= 3 then raise exception 'NO_ATTEMPTS_LEFT'; end if;
  if cardinality(p_questions) not between 5 and 20 then raise exception 'INVALID_ROUND'; end if;
  if (select count(*) from public.play_duels where creator = p_student and live and created_at > now() - interval '1 day') >= 20 then raise exception 'TOO_MANY_GAMES'; end if;
  -- One room at a time.
  update public.play_duels d set ended_at = now() where creator = p_student and live and ended_at is null and not public.duel_started(d.id);
  loop
    v_bytes := extensions.gen_random_bytes(6); v_code := '';
    for i in 0..5 loop v_code := v_code || substr(v_letters, get_byte(v_bytes, i) % length(v_letters) + 1, 1); end loop;
    exit when not exists (select 1 from public.play_duels where code = v_code);
  end loop;
  insert into public.play_duels (subject, ranked, open, live, code, questions, creator, expires_at) values (p_subject, p_ranked, false, true, v_code, p_questions, p_student, now() + interval '24 hours') returning id into v;
  return v;
end $$;

-- By the code, or by opening the link or invitation.
create function public.duel_join(p_duel uuid default null, p_code text default null) returns uuid language plpgsql security definer set search_path = public as $$
declare d public.play_duels;
begin
  perform public.play_check(auth.uid(), 'duel');
  select * into d from public.play_duels where live and case when p_duel is not null then id = p_duel else code = upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g')) end for update;
  if d.id is null then raise exception 'DUEL_NO_CODE'; end if;
  if auth.uid() in (d.creator, d.opponent) then return d.id; end if;
  if d.ended_at is not null or d.expires_at <= now() then raise exception 'DUEL_OVER'; end if;
  if d.opponent is not null then raise exception 'DUEL_TAKEN'; end if;
  if d.ranked and public.play_attempts(auth.uid(), 'duel') >= 3 then raise exception 'NO_ATTEMPTS_LEFT'; end if;
  update public.play_duels set opponent = auth.uid() where id = d.id;
  perform public.live_notify(array[d.creator], (select nickname from public.play_profiles where student_id = auth.uid()) || ' has joined your JAMB Duel. Start it when you are ready.', '/game-room/duel/' || d.id);
  return d.id;
end $$;
create function public.duel_leave(p_duel uuid) returns void language plpgsql security definer set search_path = public as $$
begin
  perform 1 from public.play_duels where id = p_duel for update;
  if public.duel_started(p_duel) then raise exception 'DUEL_STARTED'; end if;
  update public.play_duels set opponent = null where id = p_duel and live and opponent = auth.uid();
end $$;
-- An exact full name, nickname or student number. It never shows who was found.
create function public.duel_invite(p_duel uuid, p_who text) returns void language plpgsql security definer set search_path = public as $$
declare d public.play_duels; v_who text := lower(regexp_replace(btrim(coalesce(p_who, '')), '\s+', ' ', 'g')); v uuid[];
begin
  perform public.play_check(auth.uid(), 'duel');
  select * into d from public.play_duels where id = p_duel and live and creator = auth.uid();
  if d.id is null or d.ended_at is not null or d.expires_at <= now() or public.duel_started(d.id) then raise exception 'DUEL_OVER'; end if;
  if length(v_who) < 1 or length(v_who) > 100 then raise exception 'INVITE_NOT_FOUND'; end if;
  -- Ten a day, so that nobody can bother others or use it to find out who has an account.
  if (select count(*) from public.play_duel_invites where invited_by = auth.uid() and created_at > now() - interval '1 day') >= 10 then raise exception 'INVITE_LIMIT'; end if;
  v := array(select s.user_id from public.students s left join public.play_profiles p on p.student_id = s.user_id
    where s.user_id <> auth.uid() and public.play_can(s.user_id)
      and (case when v_who ~ '^\d{1,8}$' then s.member_number = v_who::integer else lower(regexp_replace(btrim(s.full_name), '\s+', ' ', 'g')) = v_who or lower(p.nickname) = v_who end) limit 2);
  if cardinality(v) = 0 then raise exception 'INVITE_NOT_FOUND'; end if;
  if cardinality(v) > 1 then raise exception 'INVITE_USE_NUMBER'; end if;
  if (select count(*) from public.play_duel_invites where invited_by = auth.uid() and student_id = v[1] and created_at > now() - interval '1 day') >= 3 then raise exception 'INVITE_LIMIT'; end if;
  insert into public.play_duel_invites (duel_id, student_id, invited_by) values (d.id, v[1], auth.uid()) on conflict do nothing;
  if found then perform public.live_notify(v, (select nickname from public.play_profiles where student_id = auth.uid()) || ' has invited you to a JAMB Duel in ' || d.subject || '.', '/game-room/duel/' || d.id); end if;
end $$;

-- The student who set it up is in charge ----------------------------------------------
create function public.duel_mine(p_duel uuid) returns public.play_duels language plpgsql security definer set search_path = public as $$
declare d public.play_duels;
begin
  select * into d from public.play_duels where id = p_duel and live and creator = auth.uid() for update;
  if d.id is null then raise exception 'NOT_ALLOWED' using errcode = '42501'; end if;
  if d.ended_at is not null then raise exception 'DUEL_ENDED'; end if;
  return d;
end $$;
-- Four options in a new order for each question.
create function public.play_orders(p_count integer) returns jsonb language sql volatile set search_path = public as $$
  select jsonb_agg(o) from generate_series(1, p_count) n, lateral (select jsonb_agg(v order by random()) as o from generate_series(0, 3) v where n > 0) x
$$;
create function public.duel_start(p_duel uuid) returns void language plpgsql security definer set search_path = public as $$
declare d public.play_duels := public.duel_mine(p_duel); v uuid;
begin
  if public.duel_started(d.id) then return; end if;
  if d.expires_at <= now() then raise exception 'DUEL_OVER'; end if;
  if d.opponent is null then raise exception 'DUEL_ALONE'; end if;
  foreach v in array array[d.creator, d.opponent] loop
    perform public.play_check(v, 'duel');
    if d.ranked and public.play_attempts(v, 'duel') >= 3 then raise exception 'DUEL_NO_ATTEMPTS'; end if;
  end loop;
  foreach v in array array[d.creator, d.opponent] loop
    perform public.play_begin(v, 'duel', d.ranked, d.subject, d.id, null, d.questions, public.play_orders(cardinality(d.questions)), 480);
  end loop;
end $$;
-- Twice at most, five minutes each. Both clocks move on by the time that was lost, so nobody gains or loses.
create function public.duel_pause(p_duel uuid) returns void language plpgsql security definer set search_path = public as $$
declare d public.play_duels := public.duel_mine(p_duel);
begin
  if public.duel_paused(d) then return; end if;
  if not exists (select 1 from public.play_rounds where duel_id = d.id and finished_at is null and ends_at > now()) then raise exception 'DUEL_ENDED'; end if;
  if d.pauses >= 2 then raise exception 'DUEL_NO_PAUSES'; end if;
  update public.play_duels set pauses = pauses + 1, paused_until = now() + interval '5 minutes' where id = d.id;
  update public.play_rounds set started_at = started_at + interval '5 minutes', ends_at = ends_at + interval '5 minutes' where duel_id = d.id and finished_at is null;
  update public.play_rounds set counts_at = counts_at + interval '5 minutes' where duel_id = d.id and finished_at is not null and counts_at > now();
end $$;
create function public.duel_continue(p_duel uuid) returns void language plpgsql security definer set search_path = public as $$
declare d public.play_duels := public.duel_mine(p_duel); v_left interval := d.paused_until - now();
begin
  if not public.duel_paused(d) then return; end if;
  update public.play_duels set paused_until = now() where id = d.id;
  update public.play_rounds set started_at = started_at - v_left, ends_at = ends_at - v_left where duel_id = d.id and finished_at is null;
  update public.play_rounds set counts_at = counts_at - v_left where duel_id = d.id and finished_at is not null and counts_at > now();
end $$;
-- Before it starts, this closes the room. After, an unfinished side does not count. It still uses up the ranked game of the
-- student who ended it, so that ending is no way out of losing, but not the other's.
create function public.duel_end(p_duel uuid) returns void language plpgsql security definer set search_path = public as $$
declare d public.play_duels := public.duel_mine(p_duel);
begin
  if public.duel_started(d.id) and not exists (select 1 from public.play_rounds where duel_id = d.id and finished_at is null and ends_at > now()) then raise exception 'DUEL_ENDED'; end if;
  update public.play_duels set ended_at = now(), paused_until = null where id = d.id;
  update public.play_rounds set started_at = least(started_at, now()), ends_at = least(ends_at, now()), gives_xp = gives_xp and student_id = d.creator where duel_id = d.id and finished_at is null;
  update public.play_rounds set counts_at = now() where duel_id = d.id and finished_at is not null and counts_at > now();
  perform public.live_notify(array[d.opponent], (select nickname from public.play_profiles where student_id = d.creator) || ' ended your JAMB Duel in ' || d.subject || '.', '/game-room/duel/' || d.id);
end $$;

-- Rooms this student is in, and duels they are invited to.
create function public.duel_rooms() returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'rooms', (select coalesce(jsonb_agg(jsonb_build_object('id', d.id, 'subject', d.subject, 'ranked', d.ranked, 'started', public.duel_started(d.id), 'mine', d.creator = auth.uid(),
        'against', (select case when p.hidden then 'Another player' else p.nickname end from public.play_profiles p where p.student_id = case when d.creator = auth.uid() then d.opponent else d.creator end)) order by d.created_at desc), '[]'::jsonb)
      from public.play_duels d where d.live and d.ended_at is null and auth.uid() in (d.creator, d.opponent)
        and (exists (select 1 from public.play_rounds r where r.duel_id = d.id and r.student_id = auth.uid() and r.finished_at is null and r.ends_at > now()) or (not public.duel_started(d.id) and d.expires_at > now()))),
    'invites', (select coalesce(jsonb_agg(jsonb_build_object('id', d.id, 'subject', d.subject, 'ranked', d.ranked, 'nickname', case when p.hidden then 'Another player' else p.nickname end, 'avatar', p.avatar, 'colour', p.colour) order by i.created_at desc), '[]'::jsonb)
      from public.play_duel_invites i join public.play_duels d on d.id = i.duel_id join public.play_profiles p on p.student_id = d.creator
      where i.student_id = auth.uid() and d.opponent is null and d.ended_at is null and d.expires_at > now()))
$$;

-- As before, with live duels ---------------------------------------------------------------
create or replace function public.play_running(p_student uuid, p_game text, p_subject text, p_duel uuid, p_competition uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select to_jsonb(r) || jsonb_build_object('left', floor(extract(epoch from r.ends_at - now()))) from public.play_rounds r
  where r.student_id = p_student and r.game = p_game and r.finished_at is null and r.ends_at > now() + interval '3 seconds'
    and case p_game when 'best' then r.subject = p_subject when 'competition' then r.competition_id = p_competition
      else r.duel_id = p_duel or (p_duel is null and r.subject = p_subject) end
    -- The questions stay hidden while a duel is paused.
    and not exists (select 1 from public.play_duels d where d.id = r.duel_id and (public.duel_paused(d) or d.ended_at is not null))
  order by r.started_at desc limit 1
$$;
create or replace function public.play_join_duel(p_student uuid, p_duel uuid, p_orders jsonb) returns uuid
language plpgsql security definer set search_path = public as $$
declare d public.play_duels; v_seconds integer;
begin
  perform public.play_check(p_student, 'duel');
  select * into d from public.play_duels where id = p_duel for update;
  if not found or d.expires_at is null then raise exception 'DUEL_NOT_FOUND'; end if;
  if d.live then raise exception 'DUEL_NOT_STARTED'; end if;
  if d.creator = p_student or d.opponent is not null then raise exception 'DUEL_TAKEN'; end if;
  if d.expires_at <= now() then raise exception 'DUEL_OVER'; end if;
  -- The same time as the first player had, so that a duel started before this change stays fair.
  select extract(epoch from ends_at - started_at)::integer into v_seconds from public.play_rounds where duel_id = d.id and student_id = d.creator;
  update public.play_duels set opponent = p_student where id = d.id;
  -- If the second player never sends their answers, the first does not wait for three days.
  update public.play_rounds set counts_at = least(counts_at, now() + make_interval(secs => v_seconds + 20)) where duel_id = d.id and student_id = d.creator;
  return public.play_begin(p_student, 'duel', d.ranked, d.subject, d.id, null, d.questions, p_orders, v_seconds);
end $$;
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
create or replace function public.play_duel(p_id uuid) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare d public.play_duels; me public.play_rounds; it public.play_rounds; v_shown boolean; v_other uuid; v_in boolean; v_paused boolean;
begin
  if auth.uid() is null then raise exception 'NOT_SIGNED_IN' using errcode = '28000'; end if;
  select * into d from public.play_duels where id = p_id;
  if d.id is null then raise exception 'DUEL_NOT_FOUND'; end if;
  v_in := auth.uid() is not distinct from d.creator or auth.uid() is not distinct from d.opponent;
  select * into me from public.play_rounds where duel_id = d.id and student_id = auth.uid();
  if d.live and not v_in then
    if d.ended_at is not null then raise exception 'DUEL_OVER'; elsif d.opponent is not null then raise exception 'DUEL_TAKEN'; end if;
  elsif not d.live and me.id is null and (d.expires_at is null or d.opponent is not null) then raise exception 'DUEL_TAKEN'; end if;
  v_other := case when d.creator = auth.uid() then d.opponent else d.creator end;
  select * into it from public.play_rounds where duel_id = d.id and student_id = v_other;
  v_paused := public.duel_paused(d);
  -- Both have played, or the other one ran out of time.
  v_shown := me.id is not null and (me.finished_at is not null or me.ends_at < now()) and coalesce(it.finished_at is not null or it.ends_at + interval '20 seconds' < now(), d.expires_at <= now(), false);
  return jsonb_build_object('id', d.id, 'subject', d.subject, 'ranked', d.ranked, 'open', d.open, 'count', cardinality(d.questions), 'expires_at', d.expires_at,
    'over', d.opponent is null and coalesce(d.expires_at <= now(), false), 'mine', d.creator = auth.uid(), 'round', me.id, 'played', me.id is not null,
    'running', me.id is not null and me.finished_at is null and me.ends_at > now() and not v_paused and d.ended_at is null, 'shown', v_shown,
    'late', me.id is not null and me.finished_at is null and me.ends_at <= now(),
    'live', d.live, 'in', v_in, 'code', case when v_in then d.code end, 'pauses_left', 2 - d.pauses, 'paused_until', case when v_paused then d.paused_until end, 'finished', me.finished_at is not null,
    'state', case when d.ended_at is not null then 'ended' when me.id is null then case when d.opponent is null then 'waiting' else 'ready' end when v_paused then 'paused' else 'playing' end,
    'me', case when me.id is not null or (d.live and v_in) then (select jsonb_build_object('nickname', nickname, 'avatar', avatar, 'colour', colour, 'points', case when v_shown then me.points end, 'correct', case when v_shown then me.correct end, 'xp', case when v_shown then me.xp end) from public.play_profiles where student_id = auth.uid()) end,
    'them', case when v_other is not null then (select jsonb_build_object('nickname', case when hidden then 'Another player' else nickname end, 'avatar', avatar, 'colour', colour, 'points', case when v_shown and it.id is not null then it.points end, 'correct', case when v_shown and it.id is not null then it.correct end) from public.play_profiles where student_id = v_other) end);
end $$;
create or replace function public.play_my_duels() returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(to_jsonb(z) order by z.created_at desc), '[]'::jsonb) from (
    select d.id, d.subject, d.ranked, d.created_at, d.expires_at, d.ended_at is not null as ended, coalesce(r.counts_at <= now(), r.finished_at is null and r.ends_at + interval '20 seconds' < now()) as shown,
      r.finished_at is null and r.ends_at > now() as running, case when p.hidden then 'Another player' else p.nickname end as against,
      case when d.ended_at is null and r.counts_at <= now() and o.id is not null then sign(r.points - o.points)::integer end as won
    from public.play_rounds r join public.play_duels d on d.id = r.duel_id
    left join public.play_rounds o on o.duel_id = d.id and o.student_id <> r.student_id left join public.play_profiles p on p.student_id = o.student_id
    where r.student_id = auth.uid() and d.created_at > now() - interval '30 days' order by d.created_at desc limit 20) z
$$;

-- Kinds of competition ------------------------------------------------------------------------
-- quiz is as before. best is 20 short questions in 60 seconds, and mistake is five problems from Spot the Mistake in five minutes.
alter table public.play_competitions add column style text not null default 'quiz' check (style in ('quiz', 'best', 'mistake'));
alter table public.play_competitions drop constraint play_competitions_minutes_check, add constraint play_competitions_minutes_check check (minutes between 1 and 60);
create or replace function public.play_new_competition(p jsonb) returns uuid language plpgsql security definer set search_path = public as $$
declare v_ou boolean := public.live_is_admin(); v_id uuid; v_opens timestamptz := greatest(now(), (p ->> 'opens_at')::timestamptz); v_closes timestamptz := (p ->> 'closes_at')::timestamptz;
  v_style text := coalesce(p ->> 'style', 'quiz'); v_count integer; v_minutes integer;
begin
  perform public.live_need_host();
  if exists (select 1 from public.play_paused where game = 'competition') then raise exception 'GAME_PAUSED'; end if;
  if v_closes is null or v_closes < v_opens + interval '10 minutes' or v_closes > now() + interval '62 days' then raise exception 'INVALID_TIMES'; end if;
  if (select count(*) from public.play_competitions where host_id = auth.uid() and created_at > now() - interval '1 day') >= 10 then raise exception 'TOO_MANY_GAMES'; end if;
  v_count := case v_style when 'best' then 20 when 'mistake' then 5 else (p ->> 'count')::integer end;
  v_minutes := case v_style when 'best' then 1 when 'mistake' then 5 else (p ->> 'minutes')::integer end;
  if v_style not in ('quiz', 'best', 'mistake') or coalesce(v_count not between 5 and 20, true) or coalesce(v_minutes not between 1 and 60, true) or (v_style = 'quiz' and v_minutes < 2) then raise exception 'INVALID_MINUTES'; end if;
  insert into public.play_competitions (host_id, by_ou, host_name, title, subject, topics, count, minutes, audience, opens_at, closes_at, style)
  values (auth.uid(), v_ou, case when v_ou then 'Opportunities Unlock' else (select full_name from public.mentors where user_id = auth.uid()) end,
    public.live_text(p, 'title', 3, 80), public.live_text(p, 'subject', 2, 60), array(select left(t, 120) from jsonb_array_elements_text(coalesce(p -> 'topics', '[]'::jsonb)) t limit 20),
    v_count, v_minutes, p ->> 'audience', v_opens, v_closes, v_style) returning id into v_id;
  perform public.live_set_invites(v_id, p, v_ou, auth.uid());
  return v_id;
end $$;
-- For the server only: five approved problems, and the problems of one round in order.
create function public.play_pick_items(p_subject text) returns text[] language sql volatile security definer set search_path = public as $$
  select array(select public.item_key(id) from public.play_items where kind = 'mistake' and status = 'approved' and subject = p_subject order by random() limit 5)
$$;
create function public.play_items_for(p_keys text[]) returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('key', t.key, 'topic', i.topic, 'prompt', i.prompt, 'options', to_jsonb(i.options), 'answer', i.answer, 'why', i.why) order by t.n), '[]'::jsonb)
  from unnest(p_keys) with ordinality t(key, n) join public.play_items i on public.item_key(i.id) = t.key
$$;
create function public.play_competition_items(p_id uuid) returns text[] language sql stable security definer set search_path = public as $$
  select case when questions[1] like 'item:%' then questions end from public.play_competitions where id = p_id
$$;
revoke execute on function public.play_pick_items(text), public.play_items_for(text[]), public.play_competition_items(uuid) from public, anon, authenticated;
grant execute on function public.play_pick_items(text), public.play_items_for(text[]), public.play_competition_items(uuid) to service_role;

-- Everyone's chats, now with the ones that Opportunities Unlock is in. A chat between two administrators stays under Messages.
create or replace function public.admin_chats() returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  perform public.need_admin(false);
  return (select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'number', c.number, 'a', public.chat_name(c.a), 'b', case when c.b is null then 'Opportunities Unlock' else public.chat_name(c.b) end,
      'a_kind', ra.role, 'b_kind', rb.role, 'group', coalesce((select h.name from public.chat_people(c.a) x join public.schools h on h.id = x.school_id limit 1), 'Opportunities Unlock'),
      'last_at', c.last_at, 'messages', (select count(*) from public.chat_messages m where m.chat_id = c.id), 'stopped', c.stopped_by is not null) order by c.last_at desc), '[]'::jsonb)
    from (select x.* from public.chats x where not exists (select 1 from public.user_roles r where r.role = 'admin' and r.user_id in (x.a, x.b)) order by x.last_at desc limit 500) c
    left join public.user_roles ra on ra.user_id = c.a left join public.user_roles rb on rb.user_id = c.b);
end $$;
create or replace function public.admin_read_chat(p_chat uuid) returns jsonb language plpgsql security definer set search_path = public as $$
declare c public.chats;
begin
  perform public.need_admin(false);
  select * into c from public.chats where id = p_chat;
  if c.id is null or exists (select 1 from public.user_roles r where r.role = 'admin' and r.user_id in (c.a, c.b)) then raise exception 'NOT_ALLOWED' using errcode = '42501'; end if;
  -- A chat with Opportunities Unlock is the administrators' own, so opening it is not recorded.
  if c.b is not null and not exists (select 1 from public.admin_log where actor_id = auth.uid() and action = 'chat_read' and target_id = p_chat and at > now() - interval '30 minutes') then
    perform public.write_log('chat_read', p_chat, '{}'::jsonb, 'chat ' || c.number || ', between ' || coalesce(public.log_label(c.a), 'someone') || ' and ' || coalesce(public.log_label(c.b), 'someone'));
  end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('id', m.id, 'body', m.body, 'at', m.created_at,
      'who', case when m.from_team then 'Opportunities Unlock' || coalesce(' (' || public.email_of(m.sender) || ')', '') else public.chat_name(m.sender) end,
      'first', not m.from_team and m.sender is not distinct from c.a) order by m.id), '[]'::jsonb)
    from (select * from public.chat_messages where chat_id = c.id order by id desc limit 1000) m);
end $$;

revoke execute on function public.duel_paused(public.play_duels), public.duel_started(uuid), public.play_open_duel(uuid, text, boolean, text[]), public.duel_mine(uuid), public.play_orders(integer) from public, anon, authenticated;
grant execute on function public.play_open_duel(uuid, text, boolean, text[]) to service_role;
revoke execute on function public.duel_join(uuid, text), public.duel_leave(uuid), public.duel_invite(uuid, text), public.duel_start(uuid), public.duel_pause(uuid), public.duel_continue(uuid),
  public.duel_end(uuid), public.duel_rooms() from public, anon;
grant execute on function public.duel_join(uuid, text), public.duel_leave(uuid), public.duel_invite(uuid, text), public.duel_start(uuid), public.duel_pause(uuid), public.duel_continue(uuid),
  public.duel_end(uuid), public.duel_rooms() to authenticated, service_role;
notify pgrst, 'reload schema';
