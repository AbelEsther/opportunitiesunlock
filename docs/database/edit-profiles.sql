-- Changing a profile. Students change their own. Administrators change students and mentors, and a school's admins
-- change those in their own school. Only the Super Admin changes an administrator, a school or its admins.
-- Numbers, emails, types of account, codes, consent and approval can never be changed here.

-- The same rules as before for age, gender, WhatsApp and social media, now for anyone the caller has been allowed to change.
create function public.write_person_details(p_user uuid, p jsonb)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare v_phone text := nullif(btrim(coalesce(p ->> 'whatsapp', '')), ''); v_socials jsonb := coalesce(nullif(p -> 'socials', 'null'), '[]'); x jsonb; v_seen text[] := '{}'; v_clean jsonb := '[]';
begin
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
  insert into public.person_details as d (user_id, age, gender, whatsapp, socials) values (p_user, (p ->> 'age')::smallint, p ->> 'gender', v_phone, v_clean)
  on conflict (user_id) do update set age_on = case when d.age = excluded.age then d.age_on else excluded.age_on end,
    age = excluded.age, gender = excluded.gender, whatsapp = excluded.whatsapp, socials = excluded.socials, updated_at = now();
end $function$;
CREATE OR REPLACE FUNCTION public.save_my_details(p jsonb)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if auth.uid() is null then raise exception 'NOT_SIGNED_IN' using errcode = '28000'; end if;
  if not exists (select 1 from auth.users where id = auth.uid() and email_confirmed_at is not null) then raise exception 'EMAIL_NOT_VERIFIED'; end if;
  if exists (select 1 from public.profiles where user_id = auth.uid() and suspended) then raise exception 'ACCOUNT_SUSPENDED'; end if;
  perform public.write_person_details(auth.uid(), p);
end $function$;

-- Who is asking, for this person: 'self', 'team', 'school' or 'super'. Anyone else is refused.
create function public.profile_editor(p_kind text, p_id uuid) returns text language plpgsql stable security definer set search_path = public as $$
declare
  v_me uuid := auth.uid(); v_team boolean := coalesce(public.has_role(auth.uid(), 'admin'), false); v_super boolean := coalesce(public.is_super_admin(), false) and coalesce(public.has_role(auth.uid(), 'admin'), false);
  v_school uuid; v_role text := (select role::text from public.user_roles where user_id = p_id);
begin
  if v_me is null then raise exception 'NOT_SIGNED_IN' using errcode = '28000'; end if;
  if coalesce(public.account_is_active(v_me), false) then
    select id into v_school from public.schools where id = public.my_logo_school() and status = 'active';
    if p_kind = 'student' and exists (select 1 from public.students where user_id = p_id) then
      if p_id = v_me and v_role = 'student' then return 'self'; end if;
      if v_team then return 'team'; end if;
      if v_school = (select school_id from public.students where user_id = p_id) then return 'school'; end if;
    elsif p_kind = 'mentor' and exists (select 1 from public.mentors where user_id = p_id) then
      -- A mentor who is an administrator too is for the Super Admin, or for themselves.
      if v_team and (v_super or p_id = v_me or v_role is distinct from 'admin') then return 'team'; end if;
      if v_school = public.mentor_school(p_id) and (v_role = 'mentor' or p_id = v_me) then return 'school'; end if;
    elsif p_kind = 'admin' and v_role = 'admin' then
      if v_super then return 'super'; end if;
    elsif p_kind = 'school' and exists (select 1 from public.schools where id = p_id) then
      if v_super then return 'super'; end if;
    end if;
  end if;
  raise exception 'NOT_ALLOWED' using errcode = '42501';
end $$;

-- What the form starts with.
create function public.profile_to_edit(p_kind text, p_id uuid) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare v_by text := public.profile_editor(p_kind, p_id); v_fields jsonb;
begin
  if p_kind = 'student' then
    select jsonb_build_object('full_name', full_name, 'preferred_name', preferred_name, 'state', state, 'subjects', subjects, 'exam_year', exam_year)
    into v_fields from public.students where user_id = p_id;
  elsif p_kind = 'mentor' then
    select jsonb_build_object('full_name', full_name, 'subjects', subjects, 'bio', bio) || case when v_by = 'team' then jsonb_build_object('experience', experience) else '{}' end
    into v_fields from public.mentors where user_id = p_id;
    if v_by = 'team' then
      v_fields := v_fields || coalesce((select jsonb_build_object('country', country, 'state', state, 'qualification', qualification, 'institution', institution,
        'course', course, 'current_role_text', current_role_text, 'hours_per_week', hours_per_week, 'max_students', max_students)
        from public.mentor_applications where user_id = p_id), '{}');
    end if;
  elsif p_kind = 'admin' then
    v_fields := jsonb_build_object('name', coalesce((select name from public.admin_names where user_id = p_id), ''));
  else
    select jsonb_build_object('name', name, 'town', town, 'state', state, 'contact_name', contact_name, 'contact_role', contact_role, 'phone', phone,
      'address', coalesce(address, ''), 'school_phone', coalesce(school_phone, ''), 'kind', kind)
      || coalesce((select jsonb_build_object('second_name', full_name) from public.school_admins where school_id = p_id), '{}')
    into v_fields from public.schools where id = p_id;
  end if;
  return jsonb_build_object('by', v_by, 'fields', v_fields, 'person_allowed', v_by in ('team', 'super') and p_kind <> 'school',
    'person', case when v_by in ('team', 'super') and p_kind <> 'school' then (select to_jsonb(d) - 'user_id' - 'updated_at' from public.person_details d where d.user_id = p_id) end);
end $$;

-- Saves the answers in p, and, for administrators, the person's age, gender, WhatsApp and social media in p -> 'person'.
create function public.edit_profile(p_kind text, p_id uuid, p jsonb) returns void language plpgsql security definer set search_path = public as $$
declare
  v_by text := public.profile_editor(p_kind, p_id); v_old jsonb := public.profile_to_edit(p_kind, p_id) -> 'fields'; v_new jsonb; v_changed text[] := '{}'; v_key text; v_to uuid[];
  v_year integer := extract(year from now() at time zone 'Africa/Lagos')::integer; v_subjects text[]; v_before jsonb; v_link text;
begin
  if jsonb_typeof(p) is distinct from 'object' then raise exception 'INVALID_APPLICATION'; end if;
  -- Only what the form was given can come back.
  select coalesce(jsonb_object_agg(k, case when jsonb_typeof(p -> k) = 'string' then to_jsonb(btrim(p ->> k)) else p -> k end), '{}') into v_new
  from jsonb_object_keys(v_old) k where p ? k and k <> 'kind' and p -> k <> 'null';
  for v_key in select k from jsonb_object_keys(v_new) k where v_new -> k is distinct from v_old -> k order by k loop v_changed := v_changed || v_key; end loop;
  v_new := v_old || v_new;

  if 'full_name' = any (v_changed) and length(v_new ->> 'full_name') not between 2 and 100 then raise exception 'INVALID_FULL_NAME'; end if;
  if 'subjects' = any (v_changed) then
    if jsonb_typeof(v_new -> 'subjects') <> 'array' then raise exception 'INVALID_SUBJECTS'; end if;
    select array_agg(btrim(x)) into v_subjects from jsonb_array_elements_text(v_new -> 'subjects') x;
    if (select count(distinct x) from unnest(v_subjects) x) is distinct from cardinality(v_subjects) or exists (select 1 from unnest(v_subjects) x where length(x) not between 2 and 60)
      or (p_kind = 'student' and (cardinality(v_subjects) <> 4 or not 'Use of English' = any (v_subjects)))
      or (p_kind = 'mentor' and coalesce(cardinality(v_subjects), 0) not between 1 and 10) or v_subjects is null then raise exception 'INVALID_SUBJECTS'; end if;
  else
    v_subjects := array(select jsonb_array_elements_text(v_new -> 'subjects'));
  end if;

  if v_changed <> '{}' then
    if p_kind = 'student' then
      if length(v_new ->> 'preferred_name') not between 1 and 50 then raise exception 'INVALID_PREFERRED_NAME'; end if;
      if 'exam_year' = any (v_changed) and (coalesce(v_new ->> 'exam_year', '') !~ '^\d{4}$' or (v_new ->> 'exam_year')::integer not between v_year and v_year + 6) then raise exception 'INVALID_EXAM_YEAR'; end if;
      update public.students set full_name = v_new ->> 'full_name', preferred_name = v_new ->> 'preferred_name', state = v_new ->> 'state', subjects = v_subjects,
        exam_year = (v_new ->> 'exam_year')::integer where user_id = p_id;
    elsif p_kind = 'mentor' then
      -- Students read the bio, so it must not carry a way to contact the mentor.
      if 'bio' = any (v_changed) then
        if public.word_count(v_new ->> 'bio') not between 20 and 100 or length(v_new ->> 'bio') > 1000 then raise exception 'INVALID_BIO'; end if;
        if (v_new ->> 'bio') ~* '(@|https?:|www\.|(\d[ \-()]*){9,})' then raise exception 'BIO_HAS_CONTACT'; end if;
      end if;
      if 'experience' = any (v_changed) and (public.word_count(v_new ->> 'experience') < 50 or length(v_new ->> 'experience') > 4000) then raise exception 'INVALID_EXPERIENCE'; end if;
      update public.mentors set full_name = v_new ->> 'full_name', subjects = v_subjects, bio = v_new ->> 'bio', experience = coalesce(v_new ->> 'experience', experience) where user_id = p_id;
      if v_new ? 'country' then
        foreach v_key in array array['country', 'state', 'qualification', 'institution', 'course', 'current_role_text'] loop
          if v_key = any (v_changed) and length(v_new ->> v_key) not between 2 and 120 then raise exception 'INVALID_APPLICATION'; end if;
        end loop;
        if coalesce(v_new ->> 'hours_per_week', '') !~ '^\d{1,2}$' or coalesce(v_new ->> 'max_students', '') !~ '^\d{1,2}$'
          or (v_new ->> 'hours_per_week')::integer not between 1 and 40 or (v_new ->> 'max_students')::integer not between 1 and 50 then raise exception 'INVALID_AVAILABILITY'; end if;
        update public.mentor_applications set country = v_new ->> 'country', state = v_new ->> 'state', qualification = v_new ->> 'qualification', institution = v_new ->> 'institution',
          course = v_new ->> 'course', current_role_text = v_new ->> 'current_role_text', hours_per_week = (v_new ->> 'hours_per_week')::integer, max_students = (v_new ->> 'max_students')::integer
        where user_id = p_id;
      end if;
    elsif p_kind = 'admin' then
      insert into public.admin_names (user_id, name) values (p_id, v_new ->> 'name') on conflict (user_id) do update set name = excluded.name, updated_at = now();
    else
      if length(v_new ->> 'name') not between 2 and 120 then raise exception 'INVALID_NAME'; end if;
      if length(v_new ->> 'town') not between 2 and 80 then raise exception 'INVALID_TOWN'; end if;
      if 'state' = any (v_changed) and not (v_new ->> 'state') = any (array['Abia','Adamawa','Akwa Ibom','Anambra','Bauchi','Bayelsa','Benue','Borno','Cross River','Delta','Ebonyi','Edo','Ekiti','Enugu','Federal Capital Territory','Gombe','Imo','Jigawa','Kaduna','Kano','Katsina','Kebbi','Kogi','Kwara','Lagos','Nasarawa','Niger','Ogun','Ondo','Osun','Oyo','Plateau','Rivers','Sokoto','Taraba','Yobe','Zamfara','Outside Nigeria']) then raise exception 'INVALID_STATE'; end if;
      if 'contact_name' = any (v_changed) and length(v_new ->> 'contact_name') not between 2 and 100 then raise exception 'INVALID_CONTACT_NAME'; end if;
      if 'contact_role' = any (v_changed) and length(v_new ->> 'contact_role') not between 2 and 80 then raise exception 'INVALID_CONTACT_ROLE'; end if;
      if 'phone' = any (v_changed) and (v_new ->> 'phone') !~ '^\+?[0-9][0-9 \-]{6,18}$' then raise exception 'INVALID_PHONE'; end if;
      if 'school_phone' = any (v_changed) and (v_new ->> 'school_phone') !~ '^\+?[0-9][0-9 \-]{6,18}$' then raise exception 'INVALID_PHONE'; end if;
      if 'address' = any (v_changed) and length(v_new ->> 'address') not between 5 and 200 then raise exception 'INVALID_ADDRESS'; end if;
      update public.schools set name = v_new ->> 'name', town = v_new ->> 'town', state = v_new ->> 'state', contact_name = v_new ->> 'contact_name', contact_role = v_new ->> 'contact_role',
        phone = v_new ->> 'phone', address = nullif(v_new ->> 'address', ''), school_phone = nullif(v_new ->> 'school_phone', '') where id = p_id;
      if 'second_name' = any (v_changed) then
        if length(v_new ->> 'second_name') not between 2 and 100 then raise exception 'INVALID_FULL_NAME'; end if;
        update public.school_admins set full_name = v_new ->> 'second_name' where school_id = p_id;
      end if;
    end if;
  end if;

  if jsonb_typeof(p -> 'person') = 'object' then
    if v_by not in ('team', 'super') or p_kind = 'school' then raise exception 'NOT_ALLOWED' using errcode = '42501'; end if;
    if p_kind <> 'student' and (p -> 'person' ->> 'age') ~ '^\d{1,3}$' and (p -> 'person' ->> 'age')::integer < 18 then raise exception 'INVALID_AGE'; end if;
    v_before := (select to_jsonb(d) - 'updated_at' from public.person_details d where d.user_id = p_id);
    perform public.write_person_details(p_id, p -> 'person');
    if v_before is distinct from (select to_jsonb(d) - 'updated_at' from public.person_details d where d.user_id = p_id) then v_changed := v_changed || 'age, gender, WhatsApp or social media'::text; end if;
  end if;
  if v_changed = '{}' then return; end if;

  -- The log says what was changed, never the old or new answers.
  perform public.write_log('profile_edited', p_id, jsonb_build_object('changed', array_to_string(v_changed, ', ')));
  if p_id is distinct from auth.uid() then
    v_to := case when p_kind = 'school' then public.school_admin_ids(p_id) else array[p_id] end;
    v_link := case p_kind when 'student' then '/dashboard?section=profile' else '/settings' end;
    perform public.live_notify(v_to, case when v_by = 'school' then 'An admin of your group' else 'Opportunities Unlock' end || ' changed your details. Check that they are right, and send us a message if not.', v_link);
  end if;
end $$;

revoke all on function public.write_person_details(uuid, jsonb), public.profile_editor(text, uuid), public.profile_to_edit(text, uuid), public.edit_profile(text, uuid, jsonb) from public, anon, authenticated;
grant execute on function public.profile_to_edit(text, uuid), public.edit_profile(text, uuid, jsonb) to authenticated;
notify pgrst, 'reload schema';
