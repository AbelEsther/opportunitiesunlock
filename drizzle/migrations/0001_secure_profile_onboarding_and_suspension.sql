-- Accounts are created at sign-up, but roles only at validated onboarding.
create or replace function public.create_account_profile() returns trigger
language plpgsql security definer set search_path = public as $$
begin
 insert into public.profiles(user_id,email) values(new.id,coalesce(new.email,'')) on conflict(user_id) do update set email=excluded.email;
 return new;
end; $$;
revoke execute on function public.create_account_profile() from public, anon, authenticated;
create trigger create_account_profile after insert or update of email on auth.users for each row execute function public.create_account_profile();
insert into public.profiles(user_id,email) select id,coalesce(email,'') from auth.users on conflict(user_id) do nothing;

create or replace function public.has_role(_user_id uuid, _role public.app_role) returns boolean language sql stable security definer set search_path = public as $$
 select exists(select 1 from public.user_roles r join public.profiles p on p.user_id=r.user_id where r.user_id=_user_id and r.role=_role and not p.suspended)
$$;
create or replace function public.account_is_active(_user_id uuid) returns boolean language sql stable security definer set search_path=public as $$
 select exists(select 1 from public.profiles where user_id=_user_id and not suspended)
$$;
revoke execute on function public.account_is_active(uuid) from public,anon;
grant execute on function public.account_is_active(uuid) to authenticated,service_role;
alter policy "Read own record, linked approved mentor, admins" on public.students to authenticated using (
 (user_id=(select auth.uid()) and (select public.account_is_active((select auth.uid()))))
 or (select public.has_role((select auth.uid()),'admin'))
 or (mentor_id=(select auth.uid()) and consent_status<>'pending' and (select public.is_active_mentor((select auth.uid()))) and public.account_is_active(user_id))
);
alter policy "Student reads own guardian, admins read all" on public.student_guardians to authenticated using (
 (student_id=(select auth.uid()) and (select public.account_is_active((select auth.uid())))) or (select public.has_role((select auth.uid()),'admin'))
);
create or replace function public.validate_account_subjects() returns trigger language plpgsql set search_path=public as $$
begin
 if not (new.subjects <@ array['Use of English','Agricultural Science','Arabic','Biology','Chemistry','Christian Religious Studies','Commerce','Computer Studies','Economics','Fine Arts','French','Geography','Government','Hausa','History','Home Economics','Igbo','Islamic Studies','Literature in English','Mathematics','Music','Physical and Health Education','Physics','Principles of Accounts','Yoruba']::text[]) or array_position(new.subjects,null) is not null then raise exception 'INVALID_SUBJECTS'; end if;
 if tg_table_name='students' then
 if not (new.state = any(array['Abia','Adamawa','Akwa Ibom','Anambra','Bauchi','Bayelsa','Benue','Borno','Cross River','Delta','Ebonyi','Edo','Ekiti','Enugu','Federal Capital Territory','Gombe','Imo','Jigawa','Kaduna','Kano','Katsina','Kebbi','Kogi','Kwara','Lagos','Nasarawa','Niger','Ogun','Ondo','Osun','Oyo','Plateau','Rivers','Sokoto','Taraba','Yobe','Zamfara','Outside Nigeria']::text[])) then raise exception 'INVALID_STATE'; end if;
 end if;
 return new;
end; $$;
create trigger validate_student_subjects before insert or update on public.students for each row execute function public.validate_account_subjects();
create trigger validate_mentor_subjects before insert or update on public.mentors for each row execute function public.validate_account_subjects();

create or replace function public.dashboard_counts() returns table(total_students bigint,total_mentors bigint,pending_mentors bigint,consent_waiting bigint) language sql stable security invoker set search_path=public as $$
 select (select count(*) from public.students),(select count(*) from public.mentors),(select count(*) from public.mentors where status='pending'),(select count(*) from public.students where consent_status='pending') where public.has_role(auth.uid(),'admin')
$$;
revoke execute on function public.dashboard_counts() from public,anon;
grant execute on function public.dashboard_counts() to authenticated;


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
  if not exists (select 1 from auth.users where id = v_uid and email_confirmed_at is not null) then raise exception 'EMAIL_NOT_VERIFIED'; end if;
  if exists (select 1 from public.profiles where user_id = v_uid and suspended) then raise exception 'ACCOUNT_SUSPENDED'; end if;
  if exists (select 1 from public.user_roles where user_id = v_uid)
 then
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

  insert into public.profiles (user_id, email) values (v_uid, v_email) on conflict (user_id) do nothing;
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
  if not exists (select 1 from auth.users where id = v_uid and email_confirmed_at is not null) then raise exception 'EMAIL_NOT_VERIFIED'; end if;
  if exists (select 1 from public.profiles where user_id = v_uid and suspended) then raise exception 'ACCOUNT_SUSPENDED'; end if;
  if exists (select 1 from public.user_roles where user_id = v_uid)
 then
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

  insert into public.profiles (user_id, email) values (v_uid, v_email) on conflict (user_id) do nothing;
  insert into public.mentors (user_id, full_name, subjects, bio, experience, motivation)
  values (
    v_uid, btrim(p_full_name),
    (select array_agg(btrim(x)) from unnest(p_subjects) x),
    btrim(p_bio), btrim(p_experience), btrim(p_motivation)
  );
  insert into public.user_roles (user_id, role) values (v_uid, 'mentor');
end;
$$;