-- The fuller mentor application: profile photo, education, availability, mentoring approach, optional CV or LinkedIn, and
-- six confirmations. Apply this once, exactly as it is, as a new migration, after review-sign-ups.sql.
-- Applications already sent stay as they are. Only administrators can read what is added here. Students get a mentor's
-- photo and short bio, and only once that mentor is approved.

create table public.mentor_applications (
  user_id uuid primary key references public.mentors(user_id) on delete cascade,
  country text not null, state text not null, time_zone text not null,
  qualification text not null, institution text not null, course text not null, current_role_text text not null,
  days text[] not null, times text[] not null,
  hours_per_week integer not null check (hours_per_week between 1 and 40),
  max_students integer not null check (max_students between 1 and 50),
  approach text not null,
  linkedin text,
  -- A square JPEG as a data address. /9j/ is how every JPEG begins.
  photo text not null check (octet_length(photo) <= 250000 and photo ~ '^data:image/jpeg;base64,/9j/[A-Za-z0-9+/]+={0,2}$'),
  -- A PDF of at most 2 MB. JVBERi0 is how every PDF begins.
  cv text check (octet_length(cv) <= 2800000 and cv ~ '^data:application/pdf;base64,JVBERi0[A-Za-z0-9+/]+={0,2}$'),
  -- All six confirmations were ticked at this time, for this version of the code of conduct.
  confirmed_at timestamptz not null default now(),
  code_version text not null
);
-- Closed on purpose: only the functions below read or write it.
revoke all on public.mentor_applications from public, anon, authenticated;
grant all on public.mentor_applications to service_role;
alter table public.mentor_applications enable row level security;

create function public.word_count(p text) returns integer language sql immutable set search_path = public as $$
  select case when btrim(coalesce(p, '')) = '' then 0 else cardinality(regexp_split_to_array(btrim(p), '\s+')) end
$$;

create function public.submit_mentor_application(p jsonb) returns void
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
  if public.word_count(p ->> 'experience') < 150 or length(p ->> 'experience') > 4000 then raise exception 'INVALID_EXPERIENCE'; end if;
  if public.word_count(p ->> 'motivation') < 150 or length(p ->> 'motivation') > 4000 then raise exception 'INVALID_MOTIVATION'; end if;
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

-- The older, shorter application asked for no confirmations, so it can no longer be sent.
revoke execute on function public.apply_as_mentor(text, text[], text, text, text) from authenticated;

create function public.admin_mentor_application(p_id uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.has_role(auth.uid(), 'admin') then raise exception 'NOT_ALLOWED' using errcode = '42501'; end if;
  return (select to_jsonb(a) - 'cv' || jsonb_build_object('has_cv', a.cv is not null) from public.mentor_applications a where a.user_id = p_id);
end $$;
create function public.admin_mentor_cv(p_id uuid) returns text
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.has_role(auth.uid(), 'admin') then raise exception 'NOT_ALLOWED' using errcode = '42501'; end if;
  return (select cv from public.mentor_applications where user_id = p_id);
end $$;

-- What a student sees of an approved mentor: name, photo, subjects and bio. A mentor can see their own.
-- Mentors who joined before this have no card, because they did not know that students would read their introduction.
create function public.mentor_cards(p_ids uuid[]) returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', m.user_id, 'name', m.full_name, 'subjects', m.subjects, 'bio', m.bio, 'photo', a.photo)), '[]'::jsonb)
  from public.mentors m join public.mentor_applications a on a.user_id = m.user_id
  where m.user_id = any (p_ids[1:100]) and (m.user_id = auth.uid() or (public.is_active_mentor(m.user_id) and public.live_is_student()))
$$;

-- As before. Approving someone who applied with a student account also turns it into a mentor account.
create or replace function public.admin_review_mentor(p_mentor_id uuid, p_decision public.mentor_status, p_note text default null)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare v_student boolean := exists (select 1 from public.students where user_id = p_mentor_id);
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
  if not exists (select 1 from public.mentors where user_id = p_mentor_id) then raise exception 'NOT_FOUND'; end if;
  if v_student and p_decision = 'approved' then
    if not exists (select 1 from public.students where user_id = p_mentor_id and is_adult) then raise exception 'MENTOR_UNDER_18'; end if;
    -- One email has one type of account. The applicant agreed to this when they applied.
    delete from public.study_results where student_id = p_mentor_id;
    delete from public.students where user_id = p_mentor_id;
    update public.user_roles set role = 'mentor' where user_id = p_mentor_id and role = 'student';
  end if;
  update public.mentors
  set status = p_decision,
      review_note = nullif(btrim(coalesce(p_note, '')), ''),
      reviewed_at = now(),
      reviewed_by = auth.uid()
  where user_id = p_mentor_id;
  if p_decision = 'declined' then
    update public.students set mentor_id = null, linked_at = null where mentor_id = p_mentor_id;
  end if;
  if v_student then
    perform public.live_notify(array[p_mentor_id], case when p_decision = 'approved' then 'Your mentor application was approved. This is now a mentor account.'
      else 'We could not accept your mentor application this time. Your student account has not changed.' end, '/become-a-mentor');
  end if;
end;
$$;

revoke execute on function public.word_count(text), public.submit_mentor_application(jsonb), public.admin_mentor_application(uuid),
  public.admin_mentor_cv(uuid), public.mentor_cards(uuid[]) from public, anon, authenticated;
grant execute on function public.submit_mentor_application(jsonb), public.admin_mentor_application(uuid),
  public.admin_mentor_cv(uuid), public.mentor_cards(uuid[]) to authenticated, service_role;
notify pgrst, 'reload schema';
