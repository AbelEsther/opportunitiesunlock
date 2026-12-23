REVOKE ALL ON public.study_results FROM public, anon, authenticated;
GRANT SELECT, INSERT ON public.study_results TO authenticated;
GRANT ALL ON public.study_results TO service_role;