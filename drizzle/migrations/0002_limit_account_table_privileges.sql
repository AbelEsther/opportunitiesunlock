revoke all on public.profiles, public.students, public.mentors, public.student_guardians, public.user_roles from public, anon, authenticated;
grant select on public.profiles, public.students, public.mentors, public.student_guardians, public.user_roles to authenticated;
grant all on public.profiles, public.students, public.mentors, public.student_guardians, public.user_roles to service_role;