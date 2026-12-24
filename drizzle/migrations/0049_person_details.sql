-- Age, gender, WhatsApp number and social media, asked for on every registration form. Many students are under 18, so
-- only the person and the administrators can read them: never a mentor, a school or another student.
create table public.person_details (
  user_id uuid primary key references auth.users(id) on delete cascade,
  age smallint not null check (age between 10 and 100),
  -- An age goes out of date, so the day it was given is kept beside it.
  age_on date not null default (now() at time zone 'Africa/Lagos')::date,
  gender text not null check (gender in ('female', 'male', 'undisclosed')),
  whatsapp text check (whatsapp ~ '^\+?[0-9]{8,15}$'),
  socials jsonb not null default '[]' check (jsonb_typeof(socials) = 'array' and jsonb_array_length(socials) <= 4),
  updated_at timestamptz not null default now()
);
alter table public.person_details enable row level security;
revoke all on public.person_details from public, anon, authenticated;
grant all on public.person_details to service_role;

create function public.save_my_details(p jsonb) returns void language plpgsql security definer set search_path = public as $$
declare v_phone text := nullif(btrim(coalesce(p ->> 'whatsapp', '')), ''); v_socials jsonb := coalesce(nullif(p -> 'socials', 'null'), '[]'); x jsonb; v_seen text[] := '{}'; v_clean jsonb := '[]';
begin
  if auth.uid() is null then raise exception 'NOT_SIGNED_IN' using errcode = '28000'; end if;
  if not exists (select 1 from auth.users where id = auth.uid() and email_confirmed_at is not null) then raise exception 'EMAIL_NOT_VERIFIED'; end if;
  if exists (select 1 from public.profiles where user_id = auth.uid() and suspended) then raise exception 'ACCOUNT_SUSPENDED'; end if;
  if coalesce(p ->> 'age', '') !~ '^\d{1,3}$' or (p ->> 'age')::integer not between 10 and 100 then raise exception 'INVALID_AGE'; end if;
  if (p ->> 'gender') is null or (p ->> 'gender') not in ('female', 'male', 'undisclosed') then raise exception 'INVALID_GENDER'; end if;
  if v_phone is not null and v_phone !~ '^\+?[0-9]{8,15}$' then raise exception 'INVALID_WHATSAPP'; end if;
  if jsonb_typeof(v_socials) <> 'array' or jsonb_array_length(v_socials) > 4 then raise exception 'INVALID_SOCIAL'; end if;
  for x in select value from jsonb_array_elements(v_socials) loop
    if jsonb_typeof(x) <> 'object' or (x ->> 'site') is null or (x ->> 'url') is null or (x ->> 'site') = any (v_seen) or length(x ->> 'url') > 200
      or (x ->> 'url') !~* (case x ->> 'site'
        when 'linkedin' then '^https://([a-z]{2,3}\.)?linkedin\.com/' when 'facebook' then '^https://([a-z]+\.)?(facebook|fb)\.com/'
        when 'instagram' then '^https://(www\.)?instagram\.com/' when 'twitter' then '^https://((www|mobile)\.)?(twitter|x)\.com/' else '^$' end || '[^\s<>"]+$')
      then raise exception 'INVALID_SOCIAL'; end if;
    v_seen := v_seen || (x ->> 'site');
    v_clean := v_clean || jsonb_build_object('site', x ->> 'site', 'url', x ->> 'url');
  end loop;
  insert into public.person_details as d (user_id, age, gender, whatsapp, socials) values (auth.uid(), (p ->> 'age')::smallint, p ->> 'gender', v_phone, v_clean)
  on conflict (user_id) do update set age_on = case when d.age = excluded.age then d.age_on else excluded.age_on end,
    age = excluded.age, gender = excluded.gender, whatsapp = excluded.whatsapp, socials = excluded.socials, updated_at = now();
end $$;

create function public.my_person_details() returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'NOT_SIGNED_IN' using errcode = '28000'; end if;
  return (select to_jsonb(d) - 'user_id' - 'updated_at' from public.person_details d where d.user_id = auth.uid());
end $$;

create function public.admin_person_details(p_user uuid) returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not coalesce(public.has_role(auth.uid(), 'admin'), false) then raise exception 'NOT_ALLOWED' using errcode = '42501'; end if;
  return (select to_jsonb(d) - 'user_id' - 'updated_at' from public.person_details d where d.user_id = p_user);
end $$;
revoke execute on function public.save_my_details(jsonb), public.my_person_details(), public.admin_person_details(uuid) from public, anon;
grant execute on function public.save_my_details(jsonb), public.my_person_details(), public.admin_person_details(uuid) to authenticated, service_role;

-- Whoever gave their age cannot join as someone older: parental consent depends on it.
create function public.check_joining_age() returns trigger language plpgsql security definer set search_path = public as $$
declare v_age smallint;
begin
  select age into v_age from public.person_details where user_id = new.user_id;
  if v_age is null then return new; end if;
  if tg_table_name = 'students' then
    if (v_age >= 18) is distinct from new.is_adult then raise exception 'AGE_MISMATCH'; end if;
  elsif v_age < 18 then raise exception 'MUST_BE_ADULT';
  end if;
  return new;
end $$;
revoke execute on function public.check_joining_age() from public, anon, authenticated;
create trigger joining_age before insert on public.students for each row execute function public.check_joining_age();
create trigger joining_age before insert on public.mentors for each row execute function public.check_joining_age();
create trigger joining_age before insert on public.user_roles for each row when (new.role in ('admin', 'school')) execute function public.check_joining_age();

-- As before, without a reason for applying. Copies of the page that are still open may send one.
CREATE OR REPLACE FUNCTION public.submit_mentor_application(p jsonb)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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
  if length(coalesce(p ->> 'motivation', '')) > 4000 then raise exception 'INVALID_MOTIVATION'; end if;
  if public.word_count(p ->> 'approach') < 50 or length(p ->> 'approach') > 4000 then raise exception 'INVALID_APPROACH'; end if;
  if v_link is not null and (length(v_link) > 200 or v_link !~* '^https://([a-z]{2,3}\.)?linkedin\.com/in/[^\s<>"]+$') then raise exception 'INVALID_LINKEDIN'; end if;
  if length(btrim(coalesce(p ->> 'code_version', ''))) not between 4 and 40 then raise exception 'INVALID_APPLICATION'; end if;

  insert into public.profiles (user_id, email) values (v_uid, coalesce(auth.jwt() ->> 'email', '')) on conflict (user_id) do nothing;
  insert into public.mentors (user_id, full_name, subjects, bio, experience, motivation)
  values (v_uid, btrim(p ->> 'full_name'), v_subjects, btrim(p ->> 'bio'), btrim(p ->> 'experience'), btrim(coalesce(p ->> 'motivation', '')));
  insert into public.mentor_applications (user_id, country, state, time_zone, qualification, institution, course, current_role_text,
    days, times, hours_per_week, max_students, approach, linkedin, photo, cv, code_version)
  values (v_uid, btrim(p ->> 'country'), btrim(p ->> 'state'), btrim(p ->> 'time_zone'), btrim(p ->> 'qualification'), btrim(p ->> 'institution'),
    btrim(p ->> 'course'), btrim(p ->> 'current_role'), v_days, v_times, (p ->> 'hours_per_week')::integer, (p ->> 'max_students')::integer,
    btrim(p ->> 'approach'), v_link, p ->> 'photo', nullif(p ->> 'cv', ''), btrim(p ->> 'code_version'));
  if v_role is null then insert into public.user_roles (user_id, role) values (v_uid, 'mentor'); end if;
end $function$;

notify pgrst, 'reload schema';
