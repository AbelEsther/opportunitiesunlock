-- Mentors who are not linked to any school or organisation ("Other" at mentor sign-up).
-- Apply this once, exactly as it is, as a new migration. It adds one column and one function, and changes nothing else.
-- They fill in the same application, an administrator reviews it the same way, and nobody can mentor before approval.
-- Administrators see the answer in the application, because admin_mentor_application sends every column but the CV.
alter table public.mentor_applications add column if not exists independent boolean not null default false;

create or replace function public.submit_independent_application(p jsonb) returns void
language plpgsql security definer set search_path = public as $$
begin
  -- Makes every check, and sends the application. If it stops, nothing here is saved.
  perform public.submit_mentor_application(p);
  update public.mentor_applications set independent = true where user_id = auth.uid();
end $$;

revoke execute on function public.submit_independent_application(jsonb) from public, anon, authenticated;
grant execute on function public.submit_independent_application(jsonb) to authenticated, service_role;
notify pgrst, 'reload schema';
