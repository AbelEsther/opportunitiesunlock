-- A school uploads a list of its teachers. When a teacher then creates an account with an email on that list,
-- they join the school at once: the school has already vouched for them, and the email has been confirmed.
-- Apply this once, exactly as it is, as a new migration. It adds one table and five functions, and changes nothing.

create table public.school_teacher_invites (
  school_id uuid not null references public.schools(id) on delete cascade,
  email text not null check (email = lower(email) and length(email) between 5 and 255 and email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  full_name text not null check (length(full_name) between 2 and 100),
  subjects text[] not null check (cardinality(subjects) between 1 and 10),
  created_at timestamptz not null default now(),
  primary key (school_id, email)
);
create index school_teacher_invites_email_idx on public.school_teacher_invites (email);
-- Closed on purpose: only the functions below read or write it.
revoke all on public.school_teacher_invites from public, anon, authenticated;
grant all on public.school_teacher_invites to service_role;
alter table public.school_teacher_invites enable row level security;
create trigger validate_invite_subjects before insert or update on public.school_teacher_invites
for each row execute function public.validate_account_subjects();

-- p_teachers: [{name, email, subjects: []}]. An email already on the list is brought up to date.
create function public.school_add_teachers(p_teachers jsonb) returns integer
language plpgsql security definer set search_path = public as $$
declare v_school public.schools%rowtype; v_used integer; t jsonb;
begin
  if auth.uid() is null or not public.has_role(auth.uid(), 'school') then
    raise exception 'NOT_ALLOWED' using errcode = '42501';
  end if;
  select * into v_school from public.schools where owner_id = auth.uid() for update;
  if not found or v_school.status <> 'active' then raise exception 'SCHOOL_NOT_ACTIVE'; end if;
  if jsonb_typeof(p_teachers) is distinct from 'array' or jsonb_array_length(p_teachers) not between 1 and 500 then
    raise exception 'INVALID_LIST';
  end if;
  for t in select * from jsonb_array_elements(p_teachers) loop
    if jsonb_typeof(t -> 'subjects') is distinct from 'array' then raise exception 'INVALID_LIST'; end if;
    insert into public.school_teacher_invites (school_id, email, full_name, subjects)
    values (v_school.id, lower(btrim(t ->> 'email')), btrim(t ->> 'name'),
      (select array_agg(distinct btrim(x)) from jsonb_array_elements_text(t -> 'subjects') x))
    on conflict (school_id, email) do update set full_name = excluded.full_name, subjects = excluded.subjects;
  end loop;
  -- Someone who already teaches at this school does not need an invitation as well.
  delete from public.school_teacher_invites i using public.school_teachers st, public.profiles p
  where i.school_id = v_school.id and st.school_id = v_school.id and st.status = 'approved'
    and p.user_id = st.mentor_id and lower(p.email) = i.email;
  select (select count(*) from public.school_teachers where school_id = v_school.id and status <> 'removed')
       + (select count(*) from public.school_teacher_invites where school_id = v_school.id) into v_used;
  if v_used > v_school.teacher_limit then raise exception 'SCHOOL_FULL'; end if;
  return jsonb_array_length(p_teachers);
end $$;

create function public.school_list_invites() returns table (email text, full_name text, subjects text[])
language sql stable security definer set search_path = public as $$
  select i.email, i.full_name, i.subjects
  from public.school_teacher_invites i join public.schools s on s.id = i.school_id
  where s.owner_id = auth.uid() and s.status = 'active' and public.has_role(auth.uid(), 'school')
  order by i.full_name
$$;

create function public.school_remove_invite(p_email text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or not public.has_role(auth.uid(), 'school') then
    raise exception 'NOT_ALLOWED' using errcode = '42501';
  end if;
  delete from public.school_teacher_invites
  where email = lower(btrim(p_email)) and school_id = (select id from public.schools where owner_id = auth.uid());
end $$;

-- For someone who has confirmed their email and has no type of account yet.
create function public.my_school_invites() returns table (school_id uuid, school_name text, full_name text, subjects text[])
language sql stable security definer set search_path = public as $$
  select s.id, s.name, i.full_name, i.subjects
  from auth.users u
  join public.school_teacher_invites i on i.email = lower(u.email)
  join public.schools s on s.id = i.school_id
  where u.id = auth.uid() and u.email_confirmed_at is not null and s.status = 'active'
    and public.account_is_active(s.owner_id)
    and not exists (select 1 from public.user_roles r where r.user_id = u.id)
  order by s.name
$$;

create function public.accept_school_invite(p_school_id uuid, p_full_name text, p_subjects text[], p_is_adult boolean) returns void
language plpgsql security definer set search_path = public as $$
declare v_uid uuid := auth.uid(); v_email text; v_school public.schools%rowtype;
begin
  if v_uid is null then raise exception 'NOT_SIGNED_IN' using errcode = '28000'; end if;
  select lower(email) into v_email from auth.users where id = v_uid and email_confirmed_at is not null;
  if v_email is null then raise exception 'EMAIL_NOT_VERIFIED'; end if;
  if exists (select 1 from public.profiles where user_id = v_uid and suspended) then raise exception 'ACCOUNT_SUSPENDED'; end if;
  if exists (select 1 from public.user_roles where user_id = v_uid) or exists (select 1 from public.mentors where user_id = v_uid) then
    raise exception 'ACCOUNT_EXISTS';
  end if;
  if p_is_adult is distinct from true then raise exception 'MUST_BE_ADULT'; end if;
  if coalesce(length(btrim(p_full_name)), 0) not between 2 and 100 then raise exception 'INVALID_FULL_NAME'; end if;
  if coalesce(cardinality(p_subjects), 0) not between 1 and 10
     or (select count(distinct btrim(x)) from unnest(p_subjects) x) <> cardinality(p_subjects) then
    raise exception 'INVALID_SUBJECTS';
  end if;
  select s.* into v_school from public.schools s where s.id = p_school_id for update;
  if not found or not exists (select 1 from public.school_teacher_invites where school_id = p_school_id and email = v_email) then
    raise exception 'NOT_INVITED';
  end if;
  if v_school.status <> 'active' or not public.account_is_active(v_school.owner_id) then raise exception 'SCHOOL_NOT_ACTIVE'; end if;
  if (select count(*) from public.school_teachers where school_id = v_school.id and status <> 'removed') >= v_school.teacher_limit then
    raise exception 'SCHOOL_FULL';
  end if;
  insert into public.profiles (user_id, email) values (v_uid, v_email) on conflict (user_id) do nothing;
  insert into public.mentors (user_id, full_name, subjects, bio, experience, motivation, status, reviewed_at, reviewed_by)
  values (v_uid, btrim(p_full_name), (select array_agg(btrim(x)) from unnest(p_subjects) x), '', '', '', 'approved', now(), v_school.owner_id);
  insert into public.school_teachers (mentor_id, school_id, status) values (v_uid, v_school.id, 'approved');
  insert into public.user_roles (user_id, role) values (v_uid, 'mentor');
  delete from public.school_teacher_invites where email = v_email;
end $$;

revoke execute on function public.school_add_teachers(jsonb), public.school_list_invites(), public.school_remove_invite(text),
  public.my_school_invites(), public.accept_school_invite(uuid, text, text[], boolean) from public, anon;
grant execute on function public.school_add_teachers(jsonb), public.school_list_invites(), public.school_remove_invite(text),
  public.my_school_invites(), public.accept_school_invite(uuid, text, text[], boolean) to authenticated, service_role;
notify pgrst, 'reload schema';
