CREATE TABLE public.study_results (
  id uuid PRIMARY KEY,
  student_id uuid NOT NULL REFERENCES public.students(user_id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (char_length(kind) BETWEEN 1 AND 40),
  week integer CHECK (week IS NULL OR week BETWEEN 1 AND 104),
  subjects text[] NOT NULL DEFAULT '{}' CHECK (cardinality(subjects) <= 10),
  topics jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(topics) = 'array' AND pg_column_size(topics) <= 65536),
  "right" integer NOT NULL CHECK ("right" >= 0),
  total integer NOT NULL CHECK (total > 0 AND total <= 1000),
  taken_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT study_results_right_within_total CHECK ("right" <= total)
);

CREATE INDEX study_results_student_taken_idx ON public.study_results (student_id, taken_at DESC);

GRANT SELECT, INSERT ON public.study_results TO authenticated;
GRANT ALL ON public.study_results TO service_role;

ALTER TABLE public.study_results ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Students add their own results"
ON public.study_results
FOR INSERT
TO authenticated
WITH CHECK (
  student_id = (SELECT auth.uid())
  AND (SELECT public.account_is_active((SELECT auth.uid())))
);

CREATE POLICY "Read own results, linked approved mentor, admins"
ON public.study_results
FOR SELECT
TO authenticated
USING (
  (
    student_id = (SELECT auth.uid())
    AND (SELECT public.account_is_active((SELECT auth.uid())))
  )
  OR (SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role))
  OR (
    (SELECT public.is_active_mentor((SELECT auth.uid())))
    AND student_id IN (
      SELECT s.user_id
      FROM public.students s
      WHERE s.mentor_id = (SELECT auth.uid())
        AND s.consent_status <> 'pending'::public.consent_status
        AND public.account_is_active(s.user_id)
    )
  )
);