create type public.app_role as enum ('admin', 'student', 'mentor');
create type public.consent_status as enum ('not_required', 'pending', 'received');
create type public.mentor_status as enum ('pending', 'approved', 'declined');

-- Roles -------------------------------------------------------------------
create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  role public.app_role not null,
  created_at timestamptz not null default now(),
  unique (user_id, role)
);
grant select on public.user_roles to authenticated;
grant all on public.user_roles to service_role;
alter table public.user_roles enable row level security;

create or replace function public.has_role(_user_id uuid, _role public.app_role)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.user_roles where user_id = _user_id and role = _role
  )
$$;

do $$
begin
  if exists (select 1 from pg_policies where roles && array['public', 'anon']::name[] and concat(qual, ' ', with_check) ~ '(^|[^A-Za-z0-9_.]|public\.)has_role\(') then
    raise exception 'a policy that calls has_role still applies to anon: add to authenticated before this revoke';
  end if;
end $$;
revoke execute on function public.has_role(uuid, public.app_role) from public, anon;
grant execute on function public.has_role(uuid, public.app_role) to authenticated, service_role;

create policy "Read own roles, admins read all"
on public.user_roles for select to authenticated
using (user_id = (select auth.uid()) or (select public.has_role((select auth.uid()), 'admin')));

-- Accounts ----------------------------------------------------------------
create table public.profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  suspended boolean not null default false,
  suspended_at timestamptz,
  created_at timestamptz not null default now()
);
grant select on public.profiles to authenticated;
grant all on public.profiles to service_role;
alter table public.profiles enable row level security;

create policy "Read own account, admins read all"
on public.profiles for select to authenticated
using (user_id = (select auth.uid()) or (select public.has_role((select auth.uid()), 'admin')));

-- Mentors -----------------------------------------------------------------
create table public.mentors (
  user_id uuid primary key references public.profiles(user_id) on delete cascade,
  full_name text not null,
  subjects text[] not null,
  bio text not null,
  experience text not null,
  motivation text not null,
  status public.mentor_status not null default 'pending',
  review_note text,
  reviewed_at timestamptz,
  reviewed_by uuid,
  created_at timestamptz not null default now()
);
create index mentors_status_created_idx on public.mentors (status, created_at desc);
grant select on public.mentors to authenticated;
grant all on public.mentors to service_role;
alter table public.mentors enable row level security;

create policy "Read own application, admins read all"
on public.mentors for select to authenticated
using (user_id = (select auth.uid()) or (select public.has_role((select auth.uid()), 'admin')));

-- Students ----------------------------------------------------------------
create table public.students (
  user_id uuid primary key references public.profiles(user_id) on delete cascade,
  full_name text not null,
  preferred_name text not null,
  state text not null,
  subjects text[] not null,
  exam_year integer not null,
  is_adult boolean not null,
  consent_status public.consent_status not null,
  consent_recorded_at timestamptz,
  consent_recorded_by uuid,
  mentor_id uuid references public.mentors(user_id) on delete set null,
  linked_at timestamptz,
  created_at timestamptz not null default now()
);
create index students_mentor_id_idx on public.students (mentor_id);
create index students_consent_created_idx on public.students (consent_status, created_at desc);
create index students_created_idx on public.students (created_at desc);
grant select on public.students to authenticated;
grant all on public.students to service_role;
alter table public.students enable row level security;

create or replace function public.is_active_mentor(_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.mentors m
    join public.profiles p on p.user_id = m.user_id
    where m.user_id = _user_id and m.status = 'approved' and not p.suspended
  )
$$;
revoke execute on function public.is_active_mentor(uuid) from public, anon;
grant execute on function public.is_active_mentor(uuid) to authenticated, service_role;

create policy "Read own record, linked approved mentor, admins"
on public.students for select to authenticated
using (
  user_id = (select auth.uid())
  or (select public.has_role((select auth.uid()), 'admin'))
  or (
    mentor_id = (select auth.uid())
    and consent_status <> 'pending'
    and (select public.is_active_mentor((select auth.uid())))
  )
);

-- Parent or guardian details (never visible to mentors) ---------------------
create table public.student_guardians (
  student_id uuid primary key references public.students(user_id) on delete cascade,
  guardian_name text not null,
  guardian_email text not null,
  created_at timestamptz not null default now()
);
grant select on public.student_guardians to authenticated;
grant all on public.student_guardians to service_role;
alter table public.student_guardians enable row level security;

create policy "Student reads own guardian, admins read all"
on public.student_guardians for select to authenticated
using (student_id = (select auth.uid()) or (select public.has_role((select auth.uid()), 'admin')));

-- Sign-up actions -----------------------------------------------------------
create or replace function public.register_student(
  p_full_name text,
  p_preferred_name text,
  p_state text,
  p_subjects text[],
  p_exam_year integer,
  p_is_adult boolean,
  p_guardian_name text default null,
  p_guardian_email text default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_email text := coalesce(auth.jwt() ->> 'email', '');
  v_year integer := extract(year from now())::integer;
begin
  if v_uid is null then
    raise exception 'NOT_SIGNED_IN' using errcode = '28000';
  end if;
  if exists (select 1 from public.user_roles where user_id = v_uid)
     or exists (select 1 from public.profiles where user_id = v_uid) then
    raise exception 'ACCOUNT_EXISTS';
  end if;
  if coalesce(length(btrim(p_full_name)), 0) not between 2 and 100 then
    raise exception 'INVALID_FULL_NAME';
  end if;
  if coalesce(length(btrim(p_preferred_name)), 0) not between 1 and 50 then
    raise exception 'INVALID_PREFERRED_NAME';
  end if;
  if coalesce(length(btrim(p_state)), 0) not between 2 and 60 then
    raise exception 'INVALID_STATE';
  end if;
  if coalesce(cardinality(p_subjects), 0) <> 4
     or not ('Use of English' = any (p_subjects))
     or (select count(distinct btrim(x)) from unnest(p_subjects) x) <> 4
     or exists (select 1 from unnest(p_subjects) x where coalesce(length(btrim(x)), 0) not between 2 and 60) then
    raise exception 'INVALID_SUBJECTS';
  end if;
  if p_exam_year is null or p_exam_year not between v_year and v_year + 6 then
    raise exception 'INVALID_EXAM_YEAR';
  end if;
  if p_is_adult is null then
    raise exception 'INVALID_AGE_ANSWER';
  end if;
  if not p_is_adult then
    if coalesce(length(btrim(p_guardian_name)), 0) not between 2 and 100 then
      raise exception 'INVALID_GUARDIAN_NAME';
    end if;
    if coalesce(length(btrim(p_guardian_email)), 0) not between 5 and 255
       or btrim(p_guardian_email) !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
      raise exception 'INVALID_GUARDIAN_EMAIL';
    end if;
    if lower(btrim(p_guardian_email)) = lower(v_email) then
      raise exception 'GUARDIAN_EMAIL_SAME_AS_STUDENT';
    end if;
  end if;

  insert into public.profiles (user_id, email) values (v_uid, v_email);
  insert into public.students (user_id, full_name, preferred_name, state, subjects, exam_year, is_adult, consent_status)
  values (
    v_uid, btrim(p_full_name), btrim(p_preferred_name), btrim(p_state),
    (select array_agg(btrim(x)) from unnest(p_subjects) x),
    p_exam_year, p_is_adult,
    case when p_is_adult then 'not_required'::public.consent_status else 'pending'::public.consent_status end
  );
  if not p_is_adult then
    insert into public.student_guardians (student_id, guardian_name, guardian_email)
    values (v_uid, btrim(p_guardian_name), lower(btrim(p_guardian_email)));
  end if;
  insert into public.user_roles (user_id, role) values (v_uid, 'student');
end;
$$;
revoke execute on function public.register_student(text, text, text, text[], integer, boolean, text, text) from public, anon;
grant execute on function public.register_student(text, text, text, text[], integer, boolean, text, text) to authenticated;

create or replace function public.apply_as_mentor(
  p_full_name text,
  p_subjects text[],
  p_bio text,
  p_experience text,
  p_motivation text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_email text := coalesce(auth.jwt() ->> 'email', '');
begin
  if v_uid is null then
    raise exception 'NOT_SIGNED_IN' using errcode = '28000';
  end if;
  if exists (select 1 from public.user_roles where user_id = v_uid)
     or exists (select 1 from public.profiles where user_id = v_uid) then
    raise exception 'ACCOUNT_EXISTS';
  end if;
  if coalesce(length(btrim(p_full_name)), 0) not between 2 and 100 then
    raise exception 'INVALID_FULL_NAME';
  end if;
  if coalesce(cardinality(p_subjects), 0) not between 1 and 10
     or (select count(distinct btrim(x)) from unnest(p_subjects) x) <> cardinality(p_subjects)
     or exists (select 1 from unnest(p_subjects) x where coalesce(length(btrim(x)), 0) not between 2 and 60) then
    raise exception 'INVALID_SUBJECTS';
  end if;
  if coalesce(length(btrim(p_bio)), 0) not between 20 and 600 then
    raise exception 'INVALID_BIO';
  end if;
  if coalesce(length(btrim(p_experience)), 0) not between 20 and 1500 then
    raise exception 'INVALID_EXPERIENCE';
  end if;
  if coalesce(length(btrim(p_motivation)), 0) not between 20 and 1500 then
    raise exception 'INVALID_MOTIVATION';
  end if;

  insert into public.profiles (user_id, email) values (v_uid, v_email);
  insert into public.mentors (user_id, full_name, subjects, bio, experience, motivation)
  values (
    v_uid, btrim(p_full_name),
    (select array_agg(btrim(x)) from unnest(p_subjects) x),
    btrim(p_bio), btrim(p_experience), btrim(p_motivation)
  );
  insert into public.user_roles (user_id, role) values (v_uid, 'mentor');
end;
$$;
revoke execute on function public.apply_as_mentor(text, text[], text, text, text) from public, anon;
grant execute on function public.apply_as_mentor(text, text[], text, text, text) to authenticated;

-- What a student may know about their mentor --------------------------------
create or replace function public.get_my_mentor()
returns table (full_name text, subjects text[])
language sql
stable
security definer
set search_path = public
as $$
  select m.full_name, m.subjects
  from public.students s
  join public.mentors m on m.user_id = s.mentor_id
  join public.profiles mp on mp.user_id = m.user_id
  join public.profiles sp on sp.user_id = s.user_id
  where s.user_id = auth.uid()
    and s.consent_status <> 'pending'
    and m.status = 'approved'
    and not mp.suspended
    and not sp.suspended
$$;
revoke execute on function public.get_my_mentor() from public, anon;
grant execute on function public.get_my_mentor() to authenticated;

-- Admin actions -------------------------------------------------------------
create or replace function public.admin_stats()
returns table (total_students bigint, approved_mentors bigint, pending_mentors bigint, consent_waiting bigint)
language sql
stable
security definer
set search_path = public
as $$
  select
    (select count(*) from public.students),
    (select count(*) from public.mentors where status = 'approved'),
    (select count(*) from public.mentors where status = 'pending'),
    (select count(*) from public.students where consent_status = 'pending')
  where public.has_role(auth.uid(), 'admin')
$$;
revoke execute on function public.admin_stats() from public, anon;
grant execute on function public.admin_stats() to authenticated;

create or replace function public.admin_review_mentor(p_mentor_id uuid, p_decision public.mentor_status, p_note text default null)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.has_role(auth.uid(), 'admin') then
    raise exception 'NOT_ALLOWED' using errcode = '42501';
  end if;
  if p_decision is null or p_decision = 'pending' then
    raise exception 'INVALID_DECISION';
  end if;
  if length(coalesce(p_note, '')) > 1000 then
    raise exception 'INVALID_NOTE';
  end if;
  update public.mentors
  set status = p_decision,
      review_note = nullif(btrim(coalesce(p_note, '')), ''),
      reviewed_at = now(),
      reviewed_by = auth.uid()
  where user_id = p_mentor_id;
  if not found then
    raise exception 'NOT_FOUND';
  end if;
  if p_decision = 'declined' then
    update public.students set mentor_id = null, linked_at = null where mentor_id = p_mentor_id;
  end if;
end;
$$;
revoke execute on function public.admin_review_mentor(uuid, public.mentor_status, text) from public, anon;
grant execute on function public.admin_review_mentor(uuid, public.mentor_status, text) to authenticated;

create or replace function public.admin_record_consent(p_student_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.has_role(auth.uid(), 'admin') then
    raise exception 'NOT_ALLOWED' using errcode = '42501';
  end if;
  update public.students
  set consent_status = 'received', consent_recorded_at = now(), consent_recorded_by = auth.uid()
  where user_id = p_student_id and consent_status = 'pending';
  if not found then
    raise exception 'NOT_FOUND';
  end if;
end;
$$;
revoke execute on function public.admin_record_consent(uuid) from public, anon;
grant execute on function public.admin_record_consent(uuid) to authenticated;

create or replace function public.admin_link_student(p_student_id uuid, p_mentor_id uuid default null)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_consent public.consent_status;
begin
  if not public.has_role(auth.uid(), 'admin') then
    raise exception 'NOT_ALLOWED' using errcode = '42501';
  end if;
  select consent_status into v_consent from public.students where user_id = p_student_id;
  if not found then
    raise exception 'NOT_FOUND';
  end if;
  if p_mentor_id is null then
    update public.students set mentor_id = null, linked_at = null where user_id = p_student_id;
    return;
  end if;
  if v_consent = 'pending' then
    raise exception 'CONSENT_PENDING';
  end if;
  if exists (select 1 from public.profiles where user_id = p_student_id and suspended) then
    raise exception 'STUDENT_SUSPENDED';
  end if;
  if not public.is_active_mentor(p_mentor_id) then
    raise exception 'MENTOR_NOT_APPROVED';
  end if;
  update public.students set mentor_id = p_mentor_id, linked_at = now() where user_id = p_student_id;
end;
$$;
revoke execute on function public.admin_link_student(uuid, uuid) from public, anon;
grant execute on function public.admin_link_student(uuid, uuid) to authenticated;

create or replace function public.admin_set_suspended(p_user_id uuid, p_suspended boolean)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.has_role(auth.uid(), 'admin') then
    raise exception 'NOT_ALLOWED' using errcode = '42501';
  end if;
  if p_suspended is null then
    raise exception 'INVALID_DECISION';
  end if;
  if p_user_id = auth.uid() then
    raise exception 'CANNOT_SUSPEND_SELF';
  end if;
  update public.profiles
  set suspended = p_suspended, suspended_at = case when p_suspended then now() else null end
  where user_id = p_user_id;
  if not found then
    raise exception 'NOT_FOUND';
  end if;
end;
$$;
revoke execute on function public.admin_set_suspended(uuid, boolean) from public, anon;
grant execute on function public.admin_set_suspended(uuid, boolean) to authenticated;