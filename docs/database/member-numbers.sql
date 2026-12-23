-- Gives every student and every approved mentor a number: 001, 002, 003 and so on. Students and mentors are counted apart.
-- Apply this once, exactly as it is, as a new migration. People already here are numbered in the order they joined.
-- A number never changes and is never given to someone else, even if the account is deleted.

create sequence public.student_numbers;
create sequence public.mentor_numbers;
revoke all on sequence public.student_numbers, public.mentor_numbers from public, anon, authenticated;

alter table public.students add column member_number integer unique;
alter table public.mentors add column member_number integer unique;

update public.students s set member_number = x.n
from (select user_id, row_number() over (order by created_at, user_id) as n from public.students) x where x.user_id = s.user_id;
update public.mentors m set member_number = x.n
from (select user_id, row_number() over (order by created_at, user_id) as n from public.mentors where status = 'approved') x where x.user_id = m.user_id;
select setval('public.student_numbers', coalesce(max(member_number), 0) + 1, false) from public.students;
select setval('public.mentor_numbers', coalesce(max(member_number), 0) + 1, false) from public.mentors;

create function public.set_member_number() returns trigger language plpgsql security definer set search_path = public as $$
begin
  new.member_number := case when tg_op = 'UPDATE' then old.member_number end;
  if new.member_number is not null then return new; end if;
  if tg_table_name = 'students' then new.member_number := nextval('public.student_numbers');
  -- A mentor gets a number when they are approved, so that declined applications leave no gaps.
  elsif to_jsonb(new) ->> 'status' = 'approved' then new.member_number := nextval('public.mentor_numbers');
  end if;
  return new;
end $$;
create trigger students_number before insert or update on public.students for each row execute function public.set_member_number();
create trigger mentors_number before insert or update on public.mentors for each row execute function public.set_member_number();

-- For a school: the numbers of its own students and teachers.
create function public.school_numbers() returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_object_agg(x.id, x.n), '{}'::jsonb) from (
    select st.user_id as id, st.member_number as n from public.schools s join public.students st on st.school_id = s.id
    where s.owner_id = auth.uid() and s.status = 'active' and public.account_is_active(auth.uid())
    union all
    select m.user_id, m.member_number from public.schools s join public.school_teachers t on t.school_id = s.id and t.status <> 'removed'
    join public.mentors m on m.user_id = t.mentor_id
    where s.owner_id = auth.uid() and s.status = 'active' and public.account_is_active(auth.uid())) x
  where x.n is not null
$$;

revoke execute on function public.set_member_number(), public.school_numbers() from public, anon, authenticated;
grant execute on function public.school_numbers() to authenticated, service_role;
notify pgrst, 'reload schema';
