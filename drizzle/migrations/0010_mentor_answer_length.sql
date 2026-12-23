-- Mentor applications: each of the three written answers needs at least 150 words, up to 4,000 characters.
-- Apply this once as a new migration. It replaces one function and leaves applications already sent as they are.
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
  if length(btrim(coalesce(p_bio, ''))) > 4000
     or cardinality(regexp_split_to_array(btrim(coalesce(p_bio, '')), '\s+')) < 150 then
    raise exception 'INVALID_BIO';
  end if;
  if length(btrim(coalesce(p_experience, ''))) > 4000
     or cardinality(regexp_split_to_array(btrim(coalesce(p_experience, '')), '\s+')) < 150 then
    raise exception 'INVALID_EXPERIENCE';
  end if;
  if length(btrim(coalesce(p_motivation, ''))) > 4000
     or cardinality(regexp_split_to_array(btrim(coalesce(p_motivation, '')), '\s+')) < 150 then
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
