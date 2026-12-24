-- Run with a privileged database test connection, not as an application migration.
-- Uses eligible existing accounts and rolls back all changes, including notices and logs.
DO $$
DECLARE st uuid; mt uuid; ow uuid; rid uuid;
BEGIN
  BEGIN
    SELECT s.user_id, t.mentor_id, g.owner_id INTO st, mt, ow
    FROM public.students s
    JOIN public.school_teachers t ON t.school_id=s.school_id AND t.status='approved'
    JOIN public.schools g ON g.id=s.school_id AND g.status='active'
    WHERE s.review_status='approved' AND s.consent_status<>'pending'
      AND s.mentor_id IS NULL AND g.owner_id IS NOT NULL LIMIT 1;
    IF st IS NULL THEN RAISE EXCEPTION 'No eligible existing accounts for assignment test'; END IF;
    PERFORM set_config('request.jwt.claim.sub',ow::text,true);
    PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',ow,'role','authenticated','aal','aal2')::text,true);
    PERFORM public.school_assign_student(st, mt);
    SELECT id INTO rid FROM public.link_requests WHERE student_id=st AND mentor_id=mt AND status='pending' AND is_assignment;
    IF rid IS NULL OR (SELECT mentor_id FROM public.students WHERE user_id=st) IS NOT NULL THEN
      RAISE EXCEPTION 'Assignment did not wait for acceptance';
    END IF;
    PERFORM public.school_assign_student(st,mt);
    IF (SELECT count(*) FROM public.link_requests WHERE student_id=st AND status='pending' AND mentor_id IS NOT NULL) <> 1 THEN
      RAISE EXCEPTION 'Duplicate pending assignment';
    END IF;
    PERFORM set_config('request.jwt.claim.sub',st::text,true);
    PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',st,'role','authenticated')::text,true);
    BEGIN
      PERFORM public.answer_link_request(rid,true);
      RAISE EXCEPTION 'Wrong account could accept';
    EXCEPTION WHEN insufficient_privilege THEN NULL; END;
    PERFORM set_config('request.jwt.claim.sub',mt::text,true);
    PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',mt,'role','authenticated')::text,true);
    IF NOT EXISTS(SELECT 1 FROM public.incoming_link_requests() WHERE id=rid) THEN
      RAISE EXCEPTION 'Assignment missing from mentor dashboard';
    END IF;
    PERFORM public.answer_link_request(rid,true);
    IF (SELECT mentor_id FROM public.students WHERE user_id=st) IS DISTINCT FROM mt
      OR (SELECT status FROM public.link_requests WHERE id=rid)<>'accepted' THEN
      RAISE EXCEPTION 'Acceptance did not link the student';
    END IF;
    PERFORM set_config('request.jwt.claim.sub',ow::text,true);
    PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',ow,'role','authenticated','aal','aal2')::text,true);
    PERFORM public.school_assign_student(st,NULL);
    PERFORM public.school_assign_student(st,mt);
    SELECT id INTO rid FROM public.link_requests WHERE student_id=st AND mentor_id=mt AND status='pending';
    PERFORM set_config('request.jwt.claim.sub',mt::text,true);
    PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',mt,'role','authenticated')::text,true);
    PERFORM public.answer_link_request(rid,false);
    IF (SELECT mentor_id FROM public.students WHERE user_id=st) IS NOT NULL
      OR (SELECT status FROM public.link_requests WHERE id=rid)<>'declined' THEN
      RAISE EXCEPTION 'Rejection incorrectly linked the student';
    END IF;
    RAISE SQLSTATE 'ZX001' USING MESSAGE='Tests passed; roll back test changes';
  EXCEPTION WHEN SQLSTATE 'ZX001' THEN
    RAISE NOTICE 'PASS: pending assignment, no duplicates, wrong-account refusal, dashboard visibility, acceptance and rejection. All test changes rolled back.';
  END;
END $$;
