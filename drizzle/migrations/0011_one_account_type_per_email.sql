-- One email, one type of account: student, mentor, school or administrator, never two.
-- First run the check below. If it returns any row, stop and ask the owner which type each person keeps.
--   select p.email, array_agg(r.role) from public.user_roles r join public.profiles p using (user_id)
--   group by p.email having count(*) > 1;
create unique index user_roles_one_per_user on public.user_roles (user_id);

-- Also stops a role being changed by hand while the person still has another type of record.
-- For example, a student cannot be made an administrator until their student record is gone.
create function public.check_one_account_type() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if (new.role <> 'student' and exists (select 1 from public.students where user_id = new.user_id))
     or (new.role <> 'mentor' and exists (select 1 from public.mentors where user_id = new.user_id))
     or (new.role <> 'school' and exists (select 1 from public.schools where owner_id = new.user_id)) then
    raise exception 'ACCOUNT_HAS_OTHER_TYPE';
  end if;
  return new;
end; $$;
revoke execute on function public.check_one_account_type() from public, anon, authenticated;
create trigger user_roles_one_account_type before insert or update of role, user_id on public.user_roles
for each row execute function public.check_one_account_type();
