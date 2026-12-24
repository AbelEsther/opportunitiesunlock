-- The admins of a school or organisation can set up a competition in the Game room for their own students.
-- `school_id` is set only on those. A mentor's and our own competitions stay as they are.
alter table public.play_competitions add column school_id uuid references public.schools(id) on delete cascade;

-- Everyone a competition is for. A group's competition follows its students: someone who leaves the group is out.
create function public.play_invited(c public.play_competitions) returns table (student_id uuid, preferred_name text)
language sql stable security definer set search_path = public as $$
  select i.student_id, i.preferred_name from public.live_invited(c.id, c.audience, c.subject, c.host_id, c.by_ou, c.closes_at) i where c.school_id is null
  union all
  select s.user_id, s.preferred_name from public.students s join public.schools h on h.id = s.school_id
  where s.school_id = c.school_id and h.status = 'active' and public.play_can(s.user_id)
    and case c.audience when 'all' then true when 'subject' then c.subject = any (s.subjects)
      else exists (select 1 from public.live_invites i where i.item_id = c.id and i.student_id = s.user_id) end
$$;
revoke execute on function public.play_invited(public.play_competitions) from public, anon, authenticated;
grant execute on function public.play_invited(public.play_competitions) to service_role;

-- For the form: the students of this person's own group.
create function public.live_group_people() returns jsonb language plpgsql stable security definer set search_path = public as $$
declare v_school uuid := public.my_open_school();
begin
  if v_school is null then raise exception 'NOT_ALLOWED' using errcode = '42501'; end if;
  return jsonb_build_object('mentors', '[]'::jsonb, 'students', coalesce((
    select jsonb_agg(jsonb_build_object('id', s.user_id, 'name', s.full_name, 'subjects', s.subjects) order by s.full_name)
    from public.students s where s.school_id = v_school and public.play_can(s.user_id)), '[]'::jsonb));
end $$;
revoke execute on function public.live_group_people() from public, anon;
grant execute on function public.live_group_people() to authenticated, service_role;

-- Either admin of the group can see and close its competitions.
create or replace function public.play_runs(c play_competitions)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $$
  select public.live_is_admin() or (c.school_id is null and c.host_id = auth.uid() and public.is_active_mentor(auth.uid()))
    or coalesce(c.school_id = public.my_open_school(), false)
$$;

-- Setting one up. A school's admin sets it up for the group, even when they are a mentor too.
create or replace function public.play_new_competition(p jsonb)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $$
declare v_ou boolean := public.live_is_admin(); v_id uuid; v_opens timestamptz := greatest(now(), (p ->> 'opens_at')::timestamptz); v_closes timestamptz := (p ->> 'closes_at')::timestamptz;
  v_style text := coalesce(p ->> 'style', 'quiz'); v_count integer; v_minutes integer; v_school uuid := public.my_open_school();
begin
  if v_school is null then perform public.live_need_host(); end if;
  if exists (select 1 from public.play_paused where game = 'competition') then raise exception 'GAME_PAUSED'; end if;
  if v_closes is null or v_closes < v_opens + interval '10 minutes' or v_closes > now() + interval '62 days' then raise exception 'INVALID_TIMES'; end if;
  if (select count(*) from public.play_competitions where host_id = auth.uid() and created_at > now() - interval '1 day') >= 10 then raise exception 'TOO_MANY_GAMES'; end if;
  v_count := case v_style when 'best' then 20 when 'mistake' then 5 else (p ->> 'count')::integer end;
  v_minutes := case v_style when 'best' then 1 when 'mistake' then 5 else (p ->> 'minutes')::integer end;
  if v_style not in ('quiz', 'best', 'mistake') or coalesce(v_count not between 5 and 20, true) or coalesce(v_minutes not between 1 and 60, true) or (v_style = 'quiz' and v_minutes < 2) then raise exception 'INVALID_MINUTES'; end if;
  insert into public.play_competitions (host_id, by_ou, host_name, title, subject, topics, count, minutes, audience, opens_at, closes_at, style, school_id)
  values (auth.uid(), v_ou, case when v_ou then 'Opportunities Unlock' when v_school is not null then (select name from public.schools where id = v_school) else (select full_name from public.mentors where user_id = auth.uid()) end,
    public.live_text(p, 'title', 3, 80), public.live_text(p, 'subject', 2, 60), array(select left(t, 120) from jsonb_array_elements_text(coalesce(p -> 'topics', '[]'::jsonb)) t limit 20),
    v_count, v_minutes, p ->> 'audience', v_opens, v_closes, v_style, v_school) returning id into v_id;
  if v_school is null then
    perform public.live_set_invites(v_id, p, v_ou, auth.uid());
  elsif coalesce(p ->> 'audience', '') not in ('all', 'subject', 'chosen') then raise exception 'INVALID_AUDIENCE';
  elsif p ->> 'audience' = 'chosen' then
    insert into public.live_invites (item_id, student_id) select v_id, s.user_id from public.students s
    where s.school_id = v_school and s.user_id::text in (select jsonb_array_elements_text(coalesce(p -> 'students', '[]'::jsonb)));
    if not found then raise exception 'NOBODY_INVITED'; end if;
  end if;
  return v_id;
end $$;

-- The rest is as before, but asks play_invited().
create or replace function public.play_fill_competition(p_id uuid, p_questions text[])
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $$
declare c public.play_competitions;
begin
  update public.play_competitions set questions = p_questions where id = p_id and questions is null and cardinality(p_questions) = count returning * into c;
  if not found then raise exception 'INVALID_ROUND'; end if;
  perform public.live_notify(array(select student_id from public.play_invited(c)),
    c.host_name || ' has invited you to a competition: ' || c.title || '. Play before ' || public.live_wat(c.closes_at) || '.', '/game-room/competition/' || c.id);
end $$;

create or replace function public.play_start_competition(p_student uuid, p_competition uuid, p_orders jsonb)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $$
declare c public.play_competitions;
begin
  perform public.play_check(p_student, 'competition');
  select * into c from public.play_competitions where id = p_competition;
  if not found or c.questions is null or not exists (select 1 from public.play_invited(c) i where i.student_id = p_student) then raise exception 'COMPETITION_NOT_FOUND'; end if;
  if now() < c.opens_at or now() >= c.closes_at then raise exception 'COMPETITION_NOT_OPEN'; end if;
  if exists (select 1 from public.play_rounds where competition_id = c.id and student_id = p_student) then raise exception 'ALREADY_PLAYED'; end if;
  return public.play_begin(p_student, 'competition', true, c.subject, null, c.id, c.questions, p_orders, c.minutes * 60);
end $$;

create or replace function public.play_competition(p_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $$
declare c public.play_competitions; v_staff boolean; v_mine public.play_rounds; v_see boolean;
begin
  if auth.uid() is null then raise exception 'NOT_SIGNED_IN' using errcode = '28000'; end if;
  select * into c from public.play_competitions where id = p_id;
  v_staff := c.id is not null and public.play_runs(c);
  if c.id is null or not (v_staff or exists (select 1 from public.play_invited(c) i where i.student_id = auth.uid())) then raise exception 'COMPETITION_NOT_FOUND'; end if;
  select * into v_mine from public.play_rounds where competition_id = c.id and student_id = auth.uid();
  -- Scores stay hidden from someone who has still to play.
  v_see := v_staff or v_mine.finished_at is not null or v_mine.ends_at < now() or c.closes_at <= now();
  return to_jsonb(c) - 'questions' - 'host_id' - 'school_id' || jsonb_build_object('staff', v_staff, 'see', v_see, 'over', c.closes_at <= now(), 'round', v_mine.id, 'played', v_mine.id is not null,
    'finished', v_mine.finished_at is not null, 'running', v_mine.finished_at is null and v_mine.ends_at > now(),
    'invited', case when v_staff then (select count(*) from public.play_invited(c)) end,
    'players', (select coalesce(jsonb_agg(to_jsonb(x) order by x.place, x.nickname), '[]'::jsonb) from (
      select case when v_see then rank() over (order by r.points desc) end as place, p.nickname, p.avatar, p.colour, r.student_id = auth.uid() as me,
        case when v_see then r.points end as points, case when v_see then r.correct end as correct, case when v_staff then public.play_real(r.student_id) end as real
      from public.play_rounds r join public.play_profiles p on p.student_id = r.student_id
      where r.competition_id = c.id and r.removed_at is null and (r.finished_at is not null or r.ends_at < now()) and (v_staff or r.student_id = auth.uid() or (not p.hidden and public.play_can(p.student_id)))) x));
end $$;

create or replace function public.play_competitions()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $$
  select coalesce(jsonb_agg(to_jsonb(z) order by z.over, z.closes_at), '[]'::jsonb) from (
    select c.id, c.title, c.subject, c.host_name, c.opens_at, c.closes_at, c.count, c.minutes, c.closes_at <= now() as over, public.play_runs(c) as mine,
      exists (select 1 from public.play_rounds r where r.competition_id = c.id and r.student_id = auth.uid()) as played,
      (select count(*) from public.play_rounds r where r.competition_id = c.id and r.finished_at is not null) as players
    from public.play_competitions c where auth.uid() is not null and c.questions is not null and c.closes_at > now() - interval '30 days'
      and (public.play_runs(c) or exists (select 1 from public.play_invited(c) i where i.student_id = auth.uid()))
    order by c.closes_at desc limit 100) z
$$;

notify pgrst, 'reload schema';
