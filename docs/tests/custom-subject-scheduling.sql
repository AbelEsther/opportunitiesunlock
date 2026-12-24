-- Run with a privileged database test connection, not as an application migration.
-- Uses an eligible existing mentor and student, then rolls back every class, quiz, notice and log.
DO $$
DECLARE
  mt uuid;
  st uuid;
  past_class uuid;
  future_class uuid;
  long_quiz uuid;
  short_quiz uuid;
  refused boolean := false;
  pair record;
  class_input jsonb;
  quiz_input jsonb;
BEGIN
  FOR pair IN
    SELECT m.user_id AS mentor, s.user_id AS student
    FROM public.mentors m
    JOIN public.students s ON s.mentor_id = m.user_id
    WHERE m.status = 'approved' AND s.review_status = 'approved' AND s.consent_status <> 'pending'
  LOOP
    IF public.is_active_mentor(pair.mentor) AND public.account_is_active(pair.student) THEN
      mt := pair.mentor;
      st := pair.student;
      EXIT;
    END IF;
  END LOOP;
  IF mt IS NULL THEN RAISE EXCEPTION 'No eligible existing mentor and student for scheduling test'; END IF;

  PERFORM set_config('request.jwt.claim.sub', mt::text, true);
  PERFORM set_config('request.jwt.claims', jsonb_build_object('sub', mt, 'role', 'authenticated')::text, true);

  class_input := jsonb_build_object(
    'title', 'Custom subject scheduling test', 'subject', 'Creative writing', 'topic', 'Surds',
    'description', 'A temporary scheduling validation test.', 'minutes', 60,
    'audience', 'mentees', 'students', jsonb_build_array(st),
    'meeting_url', '', 'notes_url', '',
    'recorded', false, 'practice_after', false, 'quiz_id', '', 'teacher_id', '', 'request_id', ''
  );
  past_class := public.live_save_class(null, class_input || jsonb_build_object('starts_at', now() - interval '1 day'), 1);
  future_class := public.live_save_class(null, class_input || jsonb_build_object('starts_at', now() + interval '2 years'), 1);
  IF (SELECT starts_at FROM public.live_classes WHERE id = past_class) >= now()
    OR (SELECT starts_at FROM public.live_classes WHERE id = future_class) <= now() + interval '1 year' THEN
    RAISE EXCEPTION 'Class date limits are still active';
  END IF;

  quiz_input := jsonb_build_object(
    'title', 'Custom subject scheduling test', 'subject', 'Creative writing', 'minutes', 60,
    'audience', 'mentees', 'students', jsonb_build_array(st), 'leaderboard', false,
    'questions', jsonb_build_array(jsonb_build_object(
      'topic', 'Surds', 'prompt', 'Which option is correct?',
      'options', jsonb_build_array('One', 'Two', 'Three', 'Four'), 'correct', 0,
      'why', 'The first option is correct for this test.', 'passage', null
    ))
  );
  long_quiz := public.live_save_quiz(null, quiz_input || jsonb_build_object(
    'opens_at', now() + interval '1 day', 'closes_at', now() + interval '60 days'
  ));
  short_quiz := public.live_save_quiz(null, quiz_input || jsonb_build_object(
    'opens_at', now() + interval '1 day', 'closes_at', now() + interval '1 day 30 minutes'
  ));
  IF (SELECT closes_at - opens_at FROM public.live_quizzes WHERE id = long_quiz) <= interval '31 days'
    OR (SELECT closes_at - opens_at FROM public.live_quizzes WHERE id = short_quiz) >= make_interval(mins => 60) THEN
    RAISE EXCEPTION 'Quiz window limits are still active';
  END IF;

  BEGIN
    PERFORM public.live_save_quiz(null, quiz_input || jsonb_build_object(
      'opens_at', now() + interval '2 days', 'closes_at', now() + interval '1 day'
    ));
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM = 'INVALID_TIMES' THEN refused := true; ELSE RAISE; END IF;
  END;
  IF NOT refused THEN RAISE EXCEPTION 'A quiz was allowed to close before it opens'; END IF;

  RAISE SQLSTATE 'ZX001' USING MESSAGE = 'Tests passed; roll back test changes';
EXCEPTION WHEN SQLSTATE 'ZX001' THEN
  RAISE NOTICE 'PASS: past and two-years-ahead classes, 60-day and 30-minute quiz windows, and invalid-order refusal. All test changes rolled back.';
END $$;
