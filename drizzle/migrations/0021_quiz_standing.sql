-- Shows students their live quiz score as soon as they finish, and how it compares with everyone else who has finished.
-- Apply this once, exactly as it is, as a new migration. It adds one function and changes nothing else.
-- It names nobody. The questions and answers stay hidden until the quiz closes, as before.

create function public.live_quiz_standing(p_id uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare q public.live_quizzes := public.live_find_quiz(p_id); r jsonb;
begin
  with done as (
    select x.student_id, public.live_quiz_score(q.questions, x.paper, x.answers) as score,
      coalesce(x.submitted_at, x.ends_at) - x.started_at as took
    from public.live_quiz_attempts x where x.quiz_id = p_id and (x.submitted_at is not null or x.ends_at <= now())
  ), placed as (
    -- If two students are level, the faster one is ahead, as on the leaderboard.
    select student_id, score, rank() over (order by score desc, took) as place from done
  )
  select jsonb_build_object('right', p.score, 'total', jsonb_array_length(q.questions), 'place', p.place, 'finished', a.finished,
    -- With only two students, an average would give away the other one's score.
    'average', case when a.finished > 2 then a.average end, 'best', case when a.finished > 2 then a.best end)
  into r
  from placed p cross join (select count(*) as finished, round(avg(score), 2) as average, max(score) as best from done) a
  where p.student_id = auth.uid();
  if r is null then raise exception 'RESULTS_NOT_READY'; end if;
  return r;
end $$;

revoke execute on function public.live_quiz_standing(uuid) from public, anon;
grant execute on function public.live_quiz_standing(uuid) to authenticated, service_role;
notify pgrst, 'reload schema';
