-- Mentor applications: teaching or mentoring experience and motivation need at least 50 words each.
-- This replaces the submission function. Applications already sent and every other limit stay as they are.
create or replace function public.submit_mentor_application(p jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid(); v_role public.app_role; v_subjects text[]; v_days text[]; v_times text[]; v_key text;
  v_link text := nullif(btrim(coalesce(p ->> 'linkedin', '')), '');
begin
  if v_uid is null then raise exception 'NOT_SIGNED_IN' using errcode = '28000'; end if;
  if not exists (select 1 from auth.users where id = v_uid and email_confirmed_at is not null) then raise exception 'EMAIL_NOT_VERIFIED'; end if;
  if exists (select 1 from public.profiles where user_id = v_uid and suspended) then raise exception 'ACCOUNT_SUSPENDED'; end if;
  select role into v_role from public.user_roles where user_id = v_uid;
  if exists (select 1 from public.mentors where user_id = v_uid) then raise exception 'ALREADY_APPLIED'; end if;
  -- A student can apply with the account they have. It stays a student account unless they are approved.
  if v_role is not null and v_role <> 'student' then raise exception 'ACCOUNT_EXISTS'; end if;
  if v_role = 'student' and not exists (select 1 from public.students where user_id = v_uid and is_adult) then raise exception 'MENTOR_UNDER_18'; end if;

  foreach v_key in array array['adult', 'accurate', 'conduct', 'payments', 'review', 'privacy'] loop
    if (p -> 'confirmed' ->> v_key) is distinct from 'true' then raise exception 'NOT_CONFIRMED'; end if;
  end loop;
  if v_role = 'student' and (p -> 'confirmed' ->> 'change') is distinct from 'true' then raise exception 'NOT_CONFIRMED'; end if;
  if jsonb_typeof(p -> 'subjects') is distinct from 'array' or jsonb_typeof(p -> 'days') is distinct from 'array'
    or jsonb_typeof(p -> 'times') is distinct from 'array' then raise exception 'INVALID_APPLICATION'; end if;
  select array_agg(btrim(x)) into v_subjects from jsonb_array_elements_text(p -> 'subjects') x;
  select array_agg(distinct x) into v_days from jsonb_array_elements_text(p -> 'days') x;
  select array_agg(distinct x) into v_times from jsonb_array_elements_text(p -> 'times') x;
  if length(btrim(coalesce(p ->> 'full_name', ''))) not between 2 and 100 then raise exception 'INVALID_FULL_NAME'; end if;
  if coalesce(cardinality(v_subjects), 0) not between 1 and 10 or (select count(distinct x) from unnest(v_subjects) x) <> cardinality(v_subjects)
    or exists (select 1 from unnest(v_subjects) x where length(x) not between 2 and 60) then raise exception 'INVALID_SUBJECTS'; end if;
  if v_days is null or not v_days <@ array['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
    or v_times is null or not v_times <@ array['Morning', 'Afternoon', 'Evening'] then raise exception 'INVALID_AVAILABILITY'; end if;
  if coalesce(p ->> 'hours_per_week', '') !~ '^\d{1,2}$' or coalesce(p ->> 'max_students', '') !~ '^\d{1,2}$'
    or (p ->> 'hours_per_week')::integer not between 1 and 40 or (p ->> 'max_students')::integer not between 1 and 50 then
    raise exception 'INVALID_AVAILABILITY';
  end if;
  foreach v_key in array array['country', 'state', 'time_zone', 'qualification', 'institution', 'course', 'current_role'] loop
    if length(btrim(coalesce(p ->> v_key, ''))) not between 2 and 120 then raise exception 'INVALID_APPLICATION'; end if;
  end loop;
  -- The bio is short because students read it. It must not carry a way to contact the mentor.
  if public.word_count(p ->> 'bio') not between 20 and 100 or length(p ->> 'bio') > 1000 then raise exception 'INVALID_BIO'; end if;
  if (p ->> 'bio') ~* '(@|https?:|www\.|(\d[ \-()]*){9,})' then raise exception 'BIO_HAS_CONTACT'; end if;
  if public.word_count(p ->> 'experience') < 50 or length(p ->> 'experience') > 4000 then raise exception 'INVALID_EXPERIENCE'; end if;
  if public.word_count(p ->> 'motivation') < 50 or length(p ->> 'motivation') > 4000 then raise exception 'INVALID_MOTIVATION'; end if;
  if public.word_count(p ->> 'approach') < 50 or length(p ->> 'approach') > 4000 then raise exception 'INVALID_APPROACH'; end if;
  if v_link is not null and (length(v_link) > 200 or v_link !~* '^https://([a-z]{2,3}\.)?linkedin\.com/in/[^\s<>"]+$') then raise exception 'INVALID_LINKEDIN'; end if;
  if length(btrim(coalesce(p ->> 'code_version', ''))) not between 4 and 40 then raise exception 'INVALID_APPLICATION'; end if;

  insert into public.profiles (user_id, email) values (v_uid, coalesce(auth.jwt() ->> 'email', '')) on conflict (user_id) do nothing;
  insert into public.mentors (user_id, full_name, subjects, bio, experience, motivation)
  values (v_uid, btrim(p ->> 'full_name'), v_subjects, btrim(p ->> 'bio'), btrim(p ->> 'experience'), btrim(p ->> 'motivation'));
  insert into public.mentor_applications (user_id, country, state, time_zone, qualification, institution, course, current_role_text,
    days, times, hours_per_week, max_students, approach, linkedin, photo, cv, code_version)
  values (v_uid, btrim(p ->> 'country'), btrim(p ->> 'state'), btrim(p ->> 'time_zone'), btrim(p ->> 'qualification'), btrim(p ->> 'institution'),
    btrim(p ->> 'course'), btrim(p ->> 'current_role'), v_days, v_times, (p ->> 'hours_per_week')::integer, (p ->> 'max_students')::integer,
    btrim(p ->> 'approach'), v_link, p ->> 'photo', nullif(p ->> 'cv', ''), btrim(p ->> 'code_version'));
  if v_role is null then insert into public.user_roles (user_id, role) values (v_uid, 'mentor'); end if;
end $$;
