-- Extra time is given by the person who runs a class, live quiz or game, and always to everyone in it.
-- Apply this once, exactly as it is, as a new migration, after school-chats.sql.

-- These two no longer let one student give themselves more time. p_extra stays so that a page already open still works.
create or replace function public.live_start_quiz(p_id uuid, p_nickname text default null, p_extra integer default 0) returns jsonb
language plpgsql security definer set search_path = public as $$
declare q public.live_quizzes := public.live_find_quiz(p_id); a public.live_quiz_attempts;
begin
  select * into a from public.live_quiz_attempts where quiz_id = p_id and student_id = auth.uid();
  if found then return public.live_paper(q, a); end if;
  if q.status = 'paused' then raise exception 'QUIZ_PAUSED'; end if;
  if now() < q.opens_at or now() >= q.closes_at then raise exception 'QUIZ_NOT_OPEN'; end if;
  insert into public.live_quiz_attempts (quiz_id, student_id, ends_at, paper, answers, nickname)
  select p_id, auth.uid(),
    least(q.closes_at, now() + make_interval(mins => q.minutes)),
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

create or replace function public.game_start(p_code text, p_extra integer default 0) returns void
language plpgsql security definer set search_path = public as $$
declare r public.game_rooms := public.game_find(p_code);
begin
  if now() >= r.closes_at then raise exception 'GAME_OVER'; end if;
  -- Starting again changes nothing, so a page that loads twice does not lose time or gain it.
  update public.game_players set started_at = now(), ends_at = now() + make_interval(mins => r.minutes),
    answers = array_fill(null::integer, array[cardinality(r.questions)])
  where room_id = r.id and student_id = auth.uid() and started_at is null;
  if not found and not exists (select 1 from public.game_players where room_id = r.id and student_id = auth.uid()) then raise exception 'GAME_NOT_JOINED'; end if;
end $$;

-- More time in a live quiz, for everyone who has not finished. It also closes later, or those who began last would get none.
create function public.live_add_quiz_time(p_id uuid, p_minutes integer) returns void
language plpgsql security definer set search_path = public as $$
declare q public.live_quizzes; v_more interval := make_interval(mins => p_minutes);
begin
  perform public.live_need_host();
  if p_minutes is null or p_minutes not in (5, 10, 15, 30) then raise exception 'INVALID_EXTRA_TIME'; end if;
  select * into q from public.live_quizzes where id = p_id for update;
  if not found or not public.live_can_run_quiz(q) then raise exception 'NOT_FOUND'; end if;
  if q.status not in ('published', 'paused') or q.closes_at <= now() then raise exception 'EXTRA_TIME_TOO_LATE'; end if;
  if q.minutes + p_minutes > 180 then raise exception 'EXTRA_TIME_LIMIT'; end if;
  update public.live_quizzes set minutes = minutes + p_minutes, closes_at = closes_at + v_more where id = p_id returning * into q;
  update public.live_quiz_attempts set ends_at = least(q.closes_at, ends_at + v_more)
  where quiz_id = p_id and submitted_at is null and ends_at > now();
  perform public.live_notify(
    array(select i.student_id from public.live_invited(q.id, q.audience, q.subject, q.host_id, q.by_ou, q.closes_at) i
      where not exists (select 1 from public.live_quiz_attempts a where a.quiz_id = q.id and a.student_id = i.student_id and (a.submitted_at is not null or a.ends_at <= now()))),
    p_minutes || ' minutes added for everyone: ' || q.title || '. You have ' || q.minutes || ' minutes, and it closes ' || public.live_wat(q.closes_at) || '.',
    '/live-quizzes/' || p_id);
end $$;

-- The time this student has left. Their page asks while they work, so that added time reaches them.
create function public.live_quiz_time(p_id uuid) returns integer
language plpgsql stable security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'NOT_SIGNED_IN' using errcode = '28000'; end if;
  return (select case when submitted_at is null then greatest(0, floor(extract(epoch from ends_at - now())))::integer else 0 end
    from public.live_quiz_attempts where quiz_id = p_id and student_id = auth.uid());
end $$;

create function public.live_add_class_time(p_id uuid, p_minutes integer) returns void
language plpgsql security definer set search_path = public as $$
declare c public.live_classes; v_ends timestamptz;
begin
  perform public.live_need_host();
  if p_minutes is null or p_minutes not in (5, 10, 15, 30) then raise exception 'INVALID_EXTRA_TIME'; end if;
  select * into c from public.live_classes where id = p_id for update;
  if not found or not public.live_can_run_class(c) then raise exception 'NOT_FOUND'; end if;
  if c.cancelled or c.starts_at + make_interval(mins => c.minutes) <= now() then raise exception 'EXTRA_TIME_TOO_LATE'; end if;
  if c.minutes + p_minutes > 240 then raise exception 'EXTRA_TIME_LIMIT'; end if;
  update public.live_classes set minutes = minutes + p_minutes where id = p_id returning * into c;
  v_ends := c.starts_at + make_interval(mins => c.minutes);
  perform public.live_notify(
    array(select student_id from public.live_invited(c.id, c.audience, c.subject, c.host_id, c.by_ou, v_ends)),
    p_minutes || ' minutes added to the class: ' || c.title || '. It now ends ' || public.live_wat(v_ends) || '.', '/live-classes/' || p_id);
end $$;

-- The student, mentor or administrator who started a game can add time, for everyone who has not finished.
create function public.game_add_time(p_code text, p_minutes integer) returns void
language plpgsql security definer set search_path = public as $$
declare r public.game_rooms := public.game_find(p_code);
begin
  if p_minutes is null or p_minutes not in (1, 2, 5, 10) then raise exception 'INVALID_EXTRA_TIME'; end if;
  select * into r from public.game_rooms where id = r.id for update;
  if r.host_id is distinct from auth.uid() and not public.live_is_admin() then raise exception 'NOT_ALLOWED' using errcode = '42501'; end if;
  if r.closes_at <= now() then raise exception 'EXTRA_TIME_TOO_LATE'; end if;
  if r.minutes + p_minutes > 60 then raise exception 'EXTRA_TIME_LIMIT'; end if;
  update public.game_rooms set minutes = minutes + p_minutes where id = r.id;
  update public.game_players set ends_at = ends_at + make_interval(mins => p_minutes)
  where room_id = r.id and started_at is not null and finished_at is null and ends_at > now();
end $$;

revoke execute on function public.live_add_quiz_time(uuid, integer), public.live_quiz_time(uuid), public.live_add_class_time(uuid, integer),
  public.game_add_time(text, integer) from public, anon;
grant execute on function public.live_add_quiz_time(uuid, integer), public.live_quiz_time(uuid), public.live_add_class_time(uuid, integer),
  public.game_add_time(text, integer) to authenticated, service_role;
notify pgrst, 'reload schema';
