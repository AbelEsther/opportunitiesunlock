CREATE TYPE public.school_status AS ENUM ('pending', 'active', 'paused');
CREATE TYPE public.school_teacher_status AS ENUM ('pending', 'approved', 'removed');

-- Random join codes: one letter and 12 random characters (48 random bits).
CREATE FUNCTION public.new_school_code(p_prefix text)
RETURNS text
LANGUAGE plpgsql
VOLATILE
SET search_path = public
AS $$
declare
  v_code text;
begin
  loop
    v_code := p_prefix || upper(encode(extensions.gen_random_bytes(6), 'hex'));
    exit when not exists (
      select 1 from public.schools s where s.student_code = v_code or s.teacher_code = v_code
    );
  end loop;
  return v_code;
end; $$;

CREATE TABLE public.schools (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL UNIQUE REFERENCES public.profiles(user_id) ON DELETE CASCADE,
  name text NOT NULL,
  town text NOT NULL,
  state text NOT NULL,
  contact_name text NOT NULL,
  contact_role text NOT NULL,
  phone text NOT NULL,
  status public.school_status NOT NULL DEFAULT 'pending',
  student_limit integer NOT NULL DEFAULT 0 CHECK (student_limit BETWEEN 0 AND 100000),
  teacher_limit integer NOT NULL DEFAULT 0 CHECK (teacher_limit BETWEEN 0 AND 10000),
  student_code text NOT NULL UNIQUE,
  teacher_code text NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX schools_status_created_idx ON public.schools (status, created_at DESC);

REVOKE EXECUTE ON FUNCTION public.new_school_code(text) FROM public, anon, authenticated;

REVOKE ALL ON public.schools FROM public, anon, authenticated;
GRANT SELECT ON public.schools TO authenticated;
GRANT ALL ON public.schools TO service_role;
ALTER TABLE public.schools ENABLE ROW LEVEL SECURITY;
CREATE POLICY "School reads own record, admins read all" ON public.schools
FOR SELECT TO authenticated USING (
  (owner_id = (select auth.uid()) and (select public.account_is_active((select auth.uid()))))
  or (select public.has_role((select auth.uid()), 'admin'))
);

-- One school per mentor. A row is only created by join_school_as_teacher, which refuses anyone who does not confirm they are 18 or over.
CREATE TABLE public.school_teachers (
  mentor_id uuid PRIMARY KEY REFERENCES public.mentors(user_id) ON DELETE CASCADE,
  school_id uuid NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  status public.school_teacher_status NOT NULL DEFAULT 'pending',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX school_teachers_school_status_idx ON public.school_teachers (school_id, status);

REVOKE ALL ON public.school_teachers FROM public, anon, authenticated;
GRANT SELECT ON public.school_teachers TO authenticated;
GRANT ALL ON public.school_teachers TO service_role;
ALTER TABLE public.school_teachers ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Teacher reads own row, school its own, admins all" ON public.school_teachers
FOR SELECT TO authenticated USING (
  (mentor_id = (select auth.uid()) and (select public.account_is_active((select auth.uid()))))
  or (select public.has_role((select auth.uid()), 'admin'))
  or school_id in (select s.id from public.schools s where s.owner_id = (select auth.uid()))
);

ALTER TABLE public.students ADD COLUMN school_id uuid REFERENCES public.schools(id) ON DELETE SET NULL;
CREATE INDEX students_school_id_idx ON public.students (school_id);

-- A school's teacher can only ever be linked with that school's students, whichever function does the linking.
CREATE FUNCTION public.check_student_school_link()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
begin
  if new.mentor_id is not null and exists (
    select 1 from public.school_teachers t
    where t.mentor_id = new.mentor_id and t.school_id is distinct from new.school_id
  ) then
    raise exception 'TEACHER_OTHER_SCHOOL';
  end if;
  return new;
end; $$;
REVOKE EXECUTE ON FUNCTION public.check_student_school_link() FROM public, anon, authenticated;
CREATE TRIGGER students_school_link BEFORE INSERT OR UPDATE OF mentor_id, school_id ON public.students
FOR EACH ROW EXECUTE FUNCTION public.check_student_school_link();

-- When a school record is deleted its teachers must not turn into independent approved mentors.
CREATE FUNCTION public.school_before_delete()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
begin
  update public.students set mentor_id = null, linked_at = null
  where mentor_id in (select t.mentor_id from public.school_teachers t where t.school_id = old.id);
  update public.mentors set status = 'declined', review_note = 'School account closed', reviewed_at = now()
  where user_id in (select t.mentor_id from public.school_teachers t where t.school_id = old.id);
  return old;
end; $$;
REVOKE EXECUTE ON FUNCTION public.school_before_delete() FROM public, anon, authenticated;
CREATE TRIGGER schools_before_delete BEFORE DELETE ON public.schools
FOR EACH ROW EXECUTE FUNCTION public.school_before_delete();

-- A school's teacher counts as active only while the school approved them, the school is active and its account is not suspended.
CREATE OR REPLACE FUNCTION public.is_active_mentor(_user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
  select exists (
    select 1
    from public.mentors m
    join public.profiles p on p.user_id = m.user_id
    where m.user_id = _user_id and m.status = 'approved' and not p.suspended
      and (
        not exists (select 1 from public.school_teachers t where t.mentor_id = m.user_id)
        or exists (
          select 1
          from public.school_teachers t
          join public.schools s on s.id = t.school_id
          join public.profiles sp on sp.user_id = s.owner_id
          where t.mentor_id = m.user_id and t.status = 'approved' and s.status = 'active' and not sp.suspended
        )
      )
  )
$$;

CREATE OR REPLACE FUNCTION public.get_my_mentor()
RETURNS TABLE(full_name text, subjects text[])
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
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
    and public.is_active_mentor(m.user_id)
$$;

CREATE OR REPLACE FUNCTION public.admin_link_student(p_student_id uuid, p_mentor_id uuid DEFAULT NULL::uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
declare
  v_consent public.consent_status;
  v_school uuid;
begin
  if not public.has_role(auth.uid(), 'admin') then
    raise exception 'NOT_ALLOWED' using errcode = '42501';
  end if;
  select consent_status, school_id into v_consent, v_school from public.students where user_id = p_student_id;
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
  if exists (select 1 from public.school_teachers t where t.mentor_id = p_mentor_id and t.school_id is distinct from v_school) then
    raise exception 'TEACHER_OTHER_SCHOOL';
  end if;
  update public.students set mentor_id = p_mentor_id, linked_at = now() where user_id = p_student_id;
end;
$$;

CREATE FUNCTION public.register_school(p_name text, p_town text, p_state text, p_contact_name text, p_contact_role text, p_phone text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
declare
  v_uid uuid := auth.uid();
  v_email text := coalesce(auth.jwt() ->> 'email', '');
begin
  if v_uid is null then
    raise exception 'NOT_SIGNED_IN' using errcode = '28000';
  end if;
  if exists (select 1 from public.user_roles where user_id = v_uid)
     or exists (select 1 from public.schools where owner_id = v_uid) then
    raise exception 'ACCOUNT_EXISTS';
  end if;
  if not exists (select 1 from auth.users where id = v_uid and email_confirmed_at is not null) then
    raise exception 'EMAIL_NOT_VERIFIED';
  end if;
  if exists (select 1 from public.profiles where user_id = v_uid and suspended) then
    raise exception 'ACCOUNT_SUSPENDED';
  end if;
  if coalesce(length(btrim(p_name)), 0) not between 2 and 120 then
    raise exception 'INVALID_NAME';
  end if;
  if coalesce(length(btrim(p_town)), 0) not between 2 and 80 then
    raise exception 'INVALID_TOWN';
  end if;
  if p_state is null or not (btrim(p_state) = any (array['Abia','Adamawa','Akwa Ibom','Anambra','Bauchi','Bayelsa','Benue','Borno','Cross River','Delta','Ebonyi','Edo','Ekiti','Enugu','Federal Capital Territory','Gombe','Imo','Jigawa','Kaduna','Kano','Katsina','Kebbi','Kogi','Kwara','Lagos','Nasarawa','Niger','Ogun','Ondo','Osun','Oyo','Plateau','Rivers','Sokoto','Taraba','Yobe','Zamfara','Outside Nigeria']::text[])) then
    raise exception 'INVALID_STATE';
  end if;
  if coalesce(length(btrim(p_contact_name)), 0) not between 2 and 100 then
    raise exception 'INVALID_CONTACT_NAME';
  end if;
  if coalesce(length(btrim(p_contact_role)), 0) not between 2 and 80 then
    raise exception 'INVALID_CONTACT_ROLE';
  end if;
  if p_phone is null or btrim(p_phone) !~ '^\+?[0-9][0-9 \-]{6,18}$' then
    raise exception 'INVALID_PHONE';
  end if;

  insert into public.profiles (user_id, email) values (v_uid, v_email) on conflict (user_id) do nothing;
  insert into public.schools (owner_id, name, town, state, contact_name, contact_role, phone, student_code, teacher_code)
  values (v_uid, btrim(p_name), btrim(p_town), btrim(p_state), btrim(p_contact_name), btrim(p_contact_role), btrim(p_phone),
          public.new_school_code('S'), public.new_school_code('T'));
  insert into public.user_roles (user_id, role) values (v_uid, 'school');
end; $$;

CREATE FUNCTION public.admin_set_school(p_school_id uuid, p_status public.school_status, p_student_limit integer, p_teacher_limit integer)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
begin
  if not public.has_role(auth.uid(), 'admin') then
    raise exception 'NOT_ALLOWED' using errcode = '42501';
  end if;
  if p_status is null or p_status = 'pending' then
    raise exception 'INVALID_DECISION';
  end if;
  if p_student_limit is null or p_student_limit not between 0 and 100000
     or p_teacher_limit is null or p_teacher_limit not between 0 and 10000 then
    raise exception 'INVALID_LIMIT';
  end if;
  update public.schools
  set status = p_status, student_limit = p_student_limit, teacher_limit = p_teacher_limit
  where id = p_school_id;
  if not found then
    raise exception 'NOT_FOUND';
  end if;
end; $$;

CREATE FUNCTION public.school_new_code(p_kind text)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
declare
  v_uid uuid := auth.uid();
  v_code text;
begin
  if v_uid is null or not public.has_role(v_uid, 'school') then
    raise exception 'NOT_ALLOWED' using errcode = '42501';
  end if;
  if p_kind = 'student' then
    v_code := public.new_school_code('S');
    update public.schools set student_code = v_code where owner_id = v_uid;
  elsif p_kind = 'teacher' then
    v_code := public.new_school_code('T');
    update public.schools set teacher_code = v_code where owner_id = v_uid;
  else
    raise exception 'INVALID_KIND';
  end if;
  if not found then
    raise exception 'NOT_FOUND';
  end if;
  return v_code;
end; $$;

CREATE FUNCTION public.join_school_as_student(p_code text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
declare
  v_uid uuid := auth.uid();
  v_code text := upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g'));
  v_current uuid;
  v_school public.schools%rowtype;
begin
  if v_uid is null then
    raise exception 'NOT_SIGNED_IN' using errcode = '28000';
  end if;
  if not public.account_is_active(v_uid) then
    raise exception 'ACCOUNT_SUSPENDED';
  end if;
  if not public.has_role(v_uid, 'student') then
    raise exception 'NOT_A_STUDENT';
  end if;
  select school_id into v_current from public.students where user_id = v_uid for update;
  if not found then
    raise exception 'NOT_A_STUDENT';
  end if;
  if v_current is not null then
    raise exception 'ALREADY_IN_SCHOOL';
  end if;
  select * into v_school from public.schools where student_code = v_code for update;
  if not found then
    raise exception 'INVALID_CODE';
  end if;
  if v_school.status <> 'active' or not public.account_is_active(v_school.owner_id) then
    raise exception 'SCHOOL_NOT_ACTIVE';
  end if;
  if (select count(*) from public.students where school_id = v_school.id) >= v_school.student_limit then
    raise exception 'SCHOOL_FULL';
  end if;
  update public.students set school_id = v_school.id where user_id = v_uid;
end; $$;

CREATE FUNCTION public.leave_school()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
declare
  v_uid uuid := auth.uid();
  v_school uuid;
  v_found boolean;
begin
  if v_uid is null then
    raise exception 'NOT_SIGNED_IN' using errcode = '28000';
  end if;
  select school_id into v_school from public.students where user_id = v_uid for update;
  v_found := found;
  if not v_found then
    raise exception 'NOT_A_STUDENT';
  end if;
  if v_school is null then
    raise exception 'NOT_IN_SCHOOL';
  end if;
  update public.students s
  set school_id = null,
      mentor_id = case when t.mentor_id is null then s.mentor_id end,
      linked_at = case when t.mentor_id is null then s.linked_at end
  from (select 1) one
  left join public.school_teachers t
    on t.school_id = v_school
   and t.mentor_id = (select mentor_id from public.students where user_id = v_uid)
  where s.user_id = v_uid;
end; $$;

CREATE FUNCTION public.join_school_as_teacher(p_code text, p_full_name text, p_subjects text[], p_is_adult boolean)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
declare
  v_uid uuid := auth.uid();
  v_email text := coalesce(auth.jwt() ->> 'email', '');
  v_code text := upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g'));
  v_school public.schools%rowtype;
begin
  if v_uid is null then
    raise exception 'NOT_SIGNED_IN' using errcode = '28000';
  end if;
  if exists (select 1 from public.user_roles where user_id = v_uid)
     or exists (select 1 from public.mentors where user_id = v_uid) then
    raise exception 'ACCOUNT_EXISTS';
  end if;
  if not exists (select 1 from auth.users where id = v_uid and email_confirmed_at is not null) then
    raise exception 'EMAIL_NOT_VERIFIED';
  end if;
  if exists (select 1 from public.profiles where user_id = v_uid and suspended) then
    raise exception 'ACCOUNT_SUSPENDED';
  end if;
  if p_is_adult is distinct from true then
    raise exception 'MUST_BE_ADULT';
  end if;
  if coalesce(length(btrim(p_full_name)), 0) not between 2 and 100 then
    raise exception 'INVALID_FULL_NAME';
  end if;
  if coalesce(cardinality(p_subjects), 0) not between 1 and 10
     or (select count(distinct btrim(x)) from unnest(p_subjects) x) <> cardinality(p_subjects)
     or exists (select 1 from unnest(p_subjects) x where coalesce(length(btrim(x)), 0) not between 2 and 60) then
    raise exception 'INVALID_SUBJECTS';
  end if;
  select * into v_school from public.schools where teacher_code = v_code for update;
  if not found then
    raise exception 'INVALID_CODE';
  end if;
  if v_school.status <> 'active' or not public.account_is_active(v_school.owner_id) then
    raise exception 'SCHOOL_NOT_ACTIVE';
  end if;
  if (select count(*) from public.school_teachers where school_id = v_school.id and status <> 'removed') >= v_school.teacher_limit then
    raise exception 'SCHOOL_FULL';
  end if;

  insert into public.profiles (user_id, email) values (v_uid, v_email) on conflict (user_id) do nothing;
  insert into public.mentors (user_id, full_name, subjects, bio, experience, motivation)
  values (v_uid, btrim(p_full_name), (select array_agg(btrim(x)) from unnest(p_subjects) x), '', '', '');
  insert into public.school_teachers (mentor_id, school_id) values (v_uid, v_school.id);
  insert into public.user_roles (user_id, role) values (v_uid, 'mentor');
end; $$;

CREATE FUNCTION public.school_review_teacher(p_mentor_id uuid, p_decision public.school_teacher_status)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
declare
  v_uid uuid := auth.uid();
  v_school public.schools%rowtype;
  v_current public.school_teacher_status;
begin
  if v_uid is null or not public.has_role(v_uid, 'school') then
    raise exception 'NOT_ALLOWED' using errcode = '42501';
  end if;
  if p_decision is null or p_decision = 'pending' then
    raise exception 'INVALID_DECISION';
  end if;
  select * into v_school from public.schools where owner_id = v_uid for update;
  if not found then
    raise exception 'NOT_FOUND';
  end if;
  select status into v_current from public.school_teachers
  where mentor_id = p_mentor_id and school_id = v_school.id for update;
  if not found then
    raise exception 'NOT_FOUND';
  end if;

  if p_decision = 'removed' then
    update public.school_teachers set status = 'removed' where mentor_id = p_mentor_id;
    update public.students set mentor_id = null, linked_at = null where mentor_id = p_mentor_id;
    return;
  end if;

  if v_school.status <> 'active' then
    raise exception 'SCHOOL_NOT_ACTIVE';
  end if;
  if not public.account_is_active(p_mentor_id) then
    raise exception 'TEACHER_SUSPENDED';
  end if;
  if exists (select 1 from public.mentors where user_id = p_mentor_id and status = 'declined') then
    raise exception 'TEACHER_DECLINED';
  end if;
  if v_current <> 'approved'
     and (select count(*) from public.school_teachers where school_id = v_school.id and status = 'approved') >= v_school.teacher_limit then
    raise exception 'SCHOOL_FULL';
  end if;
  update public.school_teachers set status = 'approved' where mentor_id = p_mentor_id;
  update public.mentors set status = 'approved', reviewed_at = now(), reviewed_by = v_uid
  where user_id = p_mentor_id and status = 'pending';
end; $$;

CREATE FUNCTION public.school_assign_student(p_student_id uuid, p_mentor_id uuid DEFAULT NULL)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
declare
  v_uid uuid := auth.uid();
  v_school public.schools%rowtype;
  v_consent public.consent_status;
  v_mentor uuid;
begin
  if v_uid is null or not public.has_role(v_uid, 'school') then
    raise exception 'NOT_ALLOWED' using errcode = '42501';
  end if;
  select * into v_school from public.schools where owner_id = v_uid for update;
  if not found then
    raise exception 'NOT_FOUND';
  end if;
  select consent_status, mentor_id into v_consent, v_mentor from public.students
  where user_id = p_student_id and school_id = v_school.id for update;
  if not found then
    raise exception 'NOT_FOUND';
  end if;
  if v_mentor is not null and not exists (
    select 1 from public.school_teachers where mentor_id = v_mentor and school_id = v_school.id
  ) then
    raise exception 'HAS_OTHER_MENTOR';
  end if;
  if p_mentor_id is null then
    update public.students set mentor_id = null, linked_at = null where user_id = p_student_id;
    return;
  end if;
  if v_school.status <> 'active' then
    raise exception 'SCHOOL_NOT_ACTIVE';
  end if;
  if v_consent = 'pending' then
    raise exception 'CONSENT_PENDING';
  end if;
  if not public.account_is_active(p_student_id) then
    raise exception 'STUDENT_SUSPENDED';
  end if;
  if not exists (
    select 1 from public.school_teachers
    where mentor_id = p_mentor_id and school_id = v_school.id and status = 'approved'
  ) or not public.is_active_mentor(p_mentor_id) then
    raise exception 'TEACHER_NOT_APPROVED';
  end if;
  update public.students set mentor_id = p_mentor_id, linked_at = now() where user_id = p_student_id;
end; $$;

-- What a school may see of its students: no state, age answer or parent details.
CREATE FUNCTION public.school_list_students()
RETURNS TABLE(student_id uuid, full_name text, preferred_name text, subjects text[], exam_year integer, consent_status public.consent_status, teacher_id uuid, teacher_name text)
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
  select st.user_id, st.full_name, st.preferred_name, st.subjects, st.exam_year, st.consent_status, st.mentor_id, m.full_name
  from public.schools s
  join public.students st on st.school_id = s.id
  left join public.mentors m on m.user_id = st.mentor_id
  where s.owner_id = auth.uid()
    and s.status = 'active'
    and public.has_role(auth.uid(), 'school')
  order by st.full_name
$$;

CREATE FUNCTION public.school_list_teachers()
RETURNS TABLE(mentor_id uuid, full_name text, subjects text[], status public.school_teacher_status, joined_at timestamptz)
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
  select t.mentor_id, m.full_name, m.subjects, t.status, t.created_at
  from public.schools s
  join public.school_teachers t on t.school_id = s.id
  join public.mentors m on m.user_id = t.mentor_id
  where s.owner_id = auth.uid()
    and s.status = 'active'
    and public.has_role(auth.uid(), 'school')
  order by m.full_name
$$;

-- For a student or teacher: the name of their school, never its codes.
CREATE FUNCTION public.get_my_school()
RETURNS TABLE(name text, town text, state text, school_status public.school_status, teacher_status public.school_teacher_status)
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
  select s.name, s.town, s.state, s.status, null::public.school_teacher_status
  from public.students st join public.schools s on s.id = st.school_id
  where st.user_id = auth.uid() and public.account_is_active(auth.uid())
  union all
  select s.name, s.town, s.state, s.status, t.status
  from public.school_teachers t join public.schools s on s.id = t.school_id
  where t.mentor_id = auth.uid() and public.account_is_active(auth.uid())
$$;

REVOKE EXECUTE ON FUNCTION
  public.register_school(text, text, text, text, text, text),
  public.admin_set_school(uuid, public.school_status, integer, integer),
  public.school_new_code(text),
  public.join_school_as_student(text),
  public.leave_school(),
  public.join_school_as_teacher(text, text, text[], boolean),
  public.school_review_teacher(uuid, public.school_teacher_status),
  public.school_assign_student(uuid, uuid),
  public.school_list_students(),
  public.school_list_teachers(),
  public.get_my_school()
FROM public, anon;
GRANT EXECUTE ON FUNCTION
  public.register_school(text, text, text, text, text, text),
  public.admin_set_school(uuid, public.school_status, integer, integer),
  public.school_new_code(text),
  public.join_school_as_student(text),
  public.leave_school(),
  public.join_school_as_teacher(text, text, text[], boolean),
  public.school_review_teacher(uuid, public.school_teacher_status),
  public.school_assign_student(uuid, uuid),
  public.school_list_students(),
  public.school_list_teachers(),
  public.get_my_school()
TO authenticated, service_role;