-- ---------- shared helpers ----------
CREATE FUNCTION public.content_touch() RETURNS trigger
LANGUAGE plpgsql SET search_path = public AS $$
begin
  new.updated_at := now();
  if new.approved and (tg_op = 'INSERT' or not old.approved) then
    new.approved_at := now();
  elsif not new.approved then
    new.approved_at := null;
  end if;
  return new;
end; $$;

CREATE FUNCTION public.set_updated_at() RETURNS trigger
LANGUAGE plpgsql SET search_path = public AS $$
begin
  new.updated_at := now();
  return new;
end; $$;

REVOKE EXECUTE ON FUNCTION public.content_touch(), public.set_updated_at() FROM public, anon, authenticated;

-- ---------- reports ----------
CREATE TYPE public.report_type AS ENUM ('technical_problem', 'wrong_question', 'concern_about_person', 'something_else');
CREATE TYPE public.report_status AS ENUM ('new', 'in_progress', 'resolved');

CREATE TABLE public.reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  type public.report_type NOT NULL,
  message text NOT NULL CHECK (char_length(btrim(message)) BETWEEN 10 AND 4000),
  email text CHECK (email IS NULL OR (char_length(email) BETWEEN 5 AND 255 AND email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$')),
  status public.report_status NOT NULL DEFAULT 'new',
  urgent boolean GENERATED ALWAYS AS (type = 'concern_about_person'::public.report_type) STORED,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX reports_status_created_idx ON public.reports (status, created_at DESC);
REVOKE ALL ON public.reports FROM public, anon, authenticated;
GRANT SELECT, UPDATE (status) ON public.reports TO authenticated;
GRANT ALL ON public.reports TO service_role;
ALTER TABLE public.reports ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins read reports" ON public.reports FOR SELECT TO authenticated
  USING ((SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role)));
CREATE POLICY "Admins update report status" ON public.reports FOR UPDATE TO authenticated
  USING ((SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role)))
  WITH CHECK ((SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role)));
CREATE TRIGGER reports_set_updated_at BEFORE UPDATE ON public.reports
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ---------- withdrawing parental consent ----------
ALTER TABLE public.students
  ADD COLUMN consent_withdrawn_at timestamptz,
  ADD COLUMN consent_withdrawn_by uuid;

CREATE FUNCTION public.admin_withdraw_consent(p_student_id uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
begin
  if not public.has_role(auth.uid(), 'admin') then
    raise exception 'NOT_ALLOWED' using errcode = '42501';
  end if;
  update public.students
  set consent_status = 'pending',
      consent_withdrawn_at = now(),
      consent_withdrawn_by = auth.uid(),
      mentor_id = null,
      linked_at = null
  where user_id = p_student_id and not is_adult and consent_status = 'received';
  if not found then
    raise exception 'NOT_FOUND';
  end if;
end; $$;
REVOKE EXECUTE ON FUNCTION public.admin_withdraw_consent(uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.admin_withdraw_consent(uuid) TO authenticated, service_role;

-- ---------- courses ----------
CREATE TABLE public.courses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  course text NOT NULL CHECK (char_length(btrim(course)) BETWEEN 2 AND 150),
  university text NOT NULL CHECK (char_length(btrim(university)) BETWEEN 2 AND 200),
  required_subjects text[] NOT NULL DEFAULT '{}',
  choose_count integer CHECK (choose_count IS NULL OR choose_count BETWEEN 1 AND 3),
  choose_from text[] NOT NULL DEFAULT '{}',
  o_level text NOT NULL DEFAULT '',
  special text,
  source_name text NOT NULL CHECK (char_length(btrim(source_name)) BETWEEN 2 AND 200),
  source_url text NOT NULL CHECK (source_url ~ '^https://' AND char_length(source_url) <= 2000),
  checked_on date NOT NULL,
  approved boolean NOT NULL DEFAULT false,
  approved_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (course, university)
);

-- ---------- scholarships ----------
CREATE TABLE public.scholarships (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL CHECK (char_length(btrim(name)) BETWEEN 2 AND 200),
  provider text NOT NULL CHECK (char_length(btrim(provider)) BETWEEN 2 AND 200),
  description text NOT NULL DEFAULT '',
  eligibility text NOT NULL DEFAULT '',
  deadline date,
  source_name text NOT NULL CHECK (char_length(btrim(source_name)) BETWEEN 2 AND 200),
  source_url text NOT NULL CHECK (source_url ~ '^https://' AND char_length(source_url) <= 2000),
  checked_on date NOT NULL,
  approved boolean NOT NULL DEFAULT false,
  approved_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- ---------- key dates ----------
CREATE TABLE public.key_dates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL CHECK (char_length(btrim(title)) BETWEEN 2 AND 200),
  starts_on date,
  ends_on date,
  note text NOT NULL DEFAULT '',
  source_name text NOT NULL CHECK (char_length(btrim(source_name)) BETWEEN 2 AND 200),
  source_url text NOT NULL CHECK (source_url ~ '^https://' AND char_length(source_url) <= 2000),
  checked_on date NOT NULL,
  approved boolean NOT NULL DEFAULT false,
  approved_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (ends_on IS NULL OR (starts_on IS NOT NULL AND ends_on >= starts_on))
);

-- ---------- student stories ----------
CREATE TABLE public.student_stories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  display_name text NOT NULL CHECK (char_length(btrim(display_name)) BETWEEN 1 AND 80),
  story text NOT NULL CHECK (char_length(btrim(story)) BETWEEN 20 AND 4000),
  exam_year integer CHECK (exam_year IS NULL OR exam_year BETWEEN 2000 AND 2100),
  approved boolean NOT NULL DEFAULT false,
  approved_at timestamptz,
  withdrawn_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (NOT (approved AND withdrawn_at IS NOT NULL))
);

-- Permission records are kept apart so visitors never see who the student is.
CREATE TABLE public.student_story_permissions (
  story_id uuid PRIMARY KEY REFERENCES public.student_stories(id) ON DELETE CASCADE,
  student_id uuid REFERENCES public.students(user_id) ON DELETE SET NULL,
  is_under_18 boolean NOT NULL,
  student_permitted_on date,
  parent_permitted_on date,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX student_story_permissions_student_idx ON public.student_story_permissions (student_id);

REVOKE ALL ON public.courses, public.scholarships, public.key_dates, public.student_stories, public.student_story_permissions
  FROM public, anon, authenticated;
GRANT SELECT ON public.courses, public.scholarships, public.key_dates, public.student_stories TO anon;
GRANT SELECT, INSERT, UPDATE ON public.courses, public.scholarships, public.key_dates, public.student_stories, public.student_story_permissions TO authenticated;
GRANT ALL ON public.courses, public.scholarships, public.key_dates, public.student_stories, public.student_story_permissions TO service_role;

ALTER TABLE public.courses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.scholarships ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.key_dates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_stories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_story_permissions ENABLE ROW LEVEL SECURITY;

CREATE FUNCTION public.story_permission_ok(_story_id uuid) RETURNS boolean
LANGUAGE sql STABLE SET search_path = public AS $$
  select exists (
    select 1 from public.student_story_permissions p
    where p.story_id = _story_id
      and p.student_permitted_on is not null
      and (not p.is_under_18 or p.parent_permitted_on is not null)
  )
$$;
REVOKE EXECUTE ON FUNCTION public.story_permission_ok(uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.story_permission_ok(uuid) TO authenticated, service_role;

CREATE FUNCTION public.check_story_approval() RETURNS trigger
LANGUAGE plpgsql SET search_path = public AS $$
begin
  if new.approved and not public.story_permission_ok(new.id) then
    raise exception 'PERMISSION_MISSING';
  end if;
  return new;
end; $$;

CREATE FUNCTION public.unapprove_story_without_permission() RETURNS trigger
LANGUAGE plpgsql SET search_path = public AS $$
declare
  v_id uuid;
begin
  if tg_op = 'DELETE' then v_id := old.story_id; else v_id := new.story_id; end if;
  if not public.story_permission_ok(v_id) then
    update public.student_stories set approved = false where id = v_id and approved;
  end if;
  return null;
end; $$;
REVOKE EXECUTE ON FUNCTION public.check_story_approval(), public.unapprove_story_without_permission() FROM public, anon, authenticated;

CREATE TRIGGER courses_touch BEFORE INSERT OR UPDATE ON public.courses FOR EACH ROW EXECUTE FUNCTION public.content_touch();
CREATE TRIGGER scholarships_touch BEFORE INSERT OR UPDATE ON public.scholarships FOR EACH ROW EXECUTE FUNCTION public.content_touch();
CREATE TRIGGER key_dates_touch BEFORE INSERT OR UPDATE ON public.key_dates FOR EACH ROW EXECUTE FUNCTION public.content_touch();
CREATE TRIGGER student_stories_check BEFORE INSERT OR UPDATE ON public.student_stories FOR EACH ROW EXECUTE FUNCTION public.check_story_approval();
CREATE TRIGGER student_stories_touch BEFORE INSERT OR UPDATE ON public.student_stories FOR EACH ROW EXECUTE FUNCTION public.content_touch();
CREATE TRIGGER student_story_permissions_touch BEFORE UPDATE ON public.student_story_permissions FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER student_story_permissions_changed AFTER UPDATE OR DELETE ON public.student_story_permissions FOR EACH ROW EXECUTE FUNCTION public.unapprove_story_without_permission();

-- courses
CREATE POLICY "Visitors read approved courses" ON public.courses FOR SELECT TO anon USING (approved);
CREATE POLICY "Signed-in read approved courses, admins all" ON public.courses FOR SELECT TO authenticated
  USING (approved OR (SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role)));
CREATE POLICY "Admins add courses" ON public.courses FOR INSERT TO authenticated
  WITH CHECK ((SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role)));
CREATE POLICY "Admins edit courses" ON public.courses FOR UPDATE TO authenticated
  USING ((SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role)))
  WITH CHECK ((SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role)));

-- scholarships: hidden from the day after the deadline, Nigerian time
CREATE POLICY "Visitors read open approved scholarships" ON public.scholarships FOR SELECT TO anon
  USING (approved AND (deadline IS NULL OR deadline >= (now() AT TIME ZONE 'Africa/Lagos')::date));
CREATE POLICY "Signed-in read open approved scholarships, admins all" ON public.scholarships FOR SELECT TO authenticated
  USING ((approved AND (deadline IS NULL OR deadline >= (now() AT TIME ZONE 'Africa/Lagos')::date))
    OR (SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role)));
CREATE POLICY "Admins add scholarships" ON public.scholarships FOR INSERT TO authenticated
  WITH CHECK ((SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role)));
CREATE POLICY "Admins edit scholarships" ON public.scholarships FOR UPDATE TO authenticated
  USING ((SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role)))
  WITH CHECK ((SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role)));

-- key dates
CREATE POLICY "Visitors read approved key dates" ON public.key_dates FOR SELECT TO anon USING (approved);
CREATE POLICY "Signed-in read approved key dates, admins all" ON public.key_dates FOR SELECT TO authenticated
  USING (approved OR (SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role)));
CREATE POLICY "Admins add key dates" ON public.key_dates FOR INSERT TO authenticated
  WITH CHECK ((SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role)));
CREATE POLICY "Admins edit key dates" ON public.key_dates FOR UPDATE TO authenticated
  USING ((SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role)))
  WITH CHECK ((SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role)));

-- story permissions: admins, and the student the story is about
CREATE POLICY "Admins and the student read story permissions" ON public.student_story_permissions FOR SELECT TO authenticated
  USING ((student_id = (SELECT auth.uid()) AND (SELECT public.account_is_active((SELECT auth.uid()))))
    OR (SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role)));
CREATE POLICY "Admins add story permissions" ON public.student_story_permissions FOR INSERT TO authenticated
  WITH CHECK ((SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role)));
CREATE POLICY "Admins edit story permissions" ON public.student_story_permissions FOR UPDATE TO authenticated
  USING ((SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role)))
  WITH CHECK ((SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role)));

-- stories
CREATE POLICY "Visitors read approved stories" ON public.student_stories FOR SELECT TO anon
  USING (approved AND withdrawn_at IS NULL);
CREATE POLICY "Signed-in read approved stories, own story, admins all" ON public.student_stories FOR SELECT TO authenticated
  USING ((approved AND withdrawn_at IS NULL)
    OR (SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role))
    OR id IN (SELECT p.story_id FROM public.student_story_permissions p WHERE p.student_id = (SELECT auth.uid())));
CREATE POLICY "Admins add stories" ON public.student_stories FOR INSERT TO authenticated
  WITH CHECK ((SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role)));
CREATE POLICY "Admins edit stories" ON public.student_stories FOR UPDATE TO authenticated
  USING ((SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role)))
  WITH CHECK ((SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role)));

CREATE FUNCTION public.withdraw_my_story(p_story_id uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
begin
  if auth.uid() is null then
    raise exception 'NOT_SIGNED_IN' using errcode = '28000';
  end if;
  update public.student_stories s
  set approved = false, withdrawn_at = coalesce(s.withdrawn_at, now())
  where s.id = p_story_id
    and exists (select 1 from public.student_story_permissions p where p.story_id = s.id and p.student_id = auth.uid());
  if not found then
    raise exception 'NOT_FOUND';
  end if;
end; $$;
REVOKE EXECUTE ON FUNCTION public.withdraw_my_story(uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.withdraw_my_story(uuid) TO authenticated, service_role;

-- ---------- certificates ----------
CREATE TABLE public.certificates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid NOT NULL REFERENCES public.students(user_id) ON DELETE CASCADE,
  programme text NOT NULL CHECK (char_length(btrim(programme)) BETWEEN 2 AND 200),
  issued_on date NOT NULL DEFAULT ((now() AT TIME ZONE 'Africa/Lagos')::date),
  code text NOT NULL UNIQUE DEFAULT ('OU-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 12))),
  issued_by uuid NOT NULL DEFAULT auth.uid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (student_id, programme)
);
REVOKE ALL ON public.certificates FROM public, anon, authenticated;
GRANT SELECT, INSERT ON public.certificates TO authenticated;
GRANT ALL ON public.certificates TO service_role;
ALTER TABLE public.certificates ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Students read own certificates, admins all" ON public.certificates FOR SELECT TO authenticated
  USING ((student_id = (SELECT auth.uid()) AND (SELECT public.account_is_active((SELECT auth.uid()))))
    OR (SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role)));
CREATE POLICY "Only admins issue certificates" ON public.certificates FOR INSERT TO authenticated
  WITH CHECK ((SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role)) AND issued_by = (SELECT auth.uid()));

-- ---------- parent updates ----------
CREATE TABLE public.parent_updates (
  student_id uuid PRIMARY KEY REFERENCES public.students(user_id) ON DELETE CASCADE,
  student_consented_at timestamptz,
  student_stopped_at timestamptz,
  parent_consented_at timestamptz,
  parent_stopped_at timestamptz,
  parent_recorded_by uuid,
  active boolean GENERATED ALWAYS AS (student_consented_at IS NOT NULL AND parent_consented_at IS NOT NULL) STORED,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
REVOKE ALL ON public.parent_updates FROM public, anon, authenticated;
GRANT SELECT ON public.parent_updates TO authenticated;
GRANT ALL ON public.parent_updates TO service_role;
ALTER TABLE public.parent_updates ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Students read own parent updates choice, admins all" ON public.parent_updates FOR SELECT TO authenticated
  USING ((student_id = (SELECT auth.uid()) AND (SELECT public.account_is_active((SELECT auth.uid()))))
    OR (SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role)));
CREATE TRIGGER parent_updates_set_updated_at BEFORE UPDATE ON public.parent_updates
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE FUNCTION public.set_my_parent_updates(p_agree boolean) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'NOT_SIGNED_IN' using errcode = '28000';
  end if;
  if p_agree is null then
    raise exception 'INVALID_DECISION';
  end if;
  if not public.account_is_active(v_uid) then
    raise exception 'ACCOUNT_SUSPENDED';
  end if;
  if not exists (select 1 from public.students where user_id = v_uid) then
    raise exception 'NOT_A_STUDENT';
  end if;
  insert into public.parent_updates (student_id, student_consented_at, student_stopped_at)
  values (v_uid, case when p_agree then now() end, case when not p_agree then now() end)
  on conflict (student_id) do update
    set student_consented_at = excluded.student_consented_at,
        student_stopped_at = excluded.student_stopped_at;
end; $$;

CREATE FUNCTION public.admin_set_parent_updates_consent(p_student_id uuid, p_agree boolean) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
begin
  if not public.has_role(auth.uid(), 'admin') then
    raise exception 'NOT_ALLOWED' using errcode = '42501';
  end if;
  if p_agree is null then
    raise exception 'INVALID_DECISION';
  end if;
  if not exists (select 1 from public.students where user_id = p_student_id) then
    raise exception 'NOT_FOUND';
  end if;
  if p_agree and not exists (select 1 from public.student_guardians where student_id = p_student_id) then
    raise exception 'NO_GUARDIAN';
  end if;
  insert into public.parent_updates (student_id, parent_consented_at, parent_stopped_at, parent_recorded_by)
  values (p_student_id, case when p_agree then now() end, case when not p_agree then now() end, auth.uid())
  on conflict (student_id) do update
    set parent_consented_at = excluded.parent_consented_at,
        parent_stopped_at = excluded.parent_stopped_at,
        parent_recorded_by = excluded.parent_recorded_by;
end; $$;

REVOKE EXECUTE ON FUNCTION public.set_my_parent_updates(boolean), public.admin_set_parent_updates_consent(uuid, boolean) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.set_my_parent_updates(boolean), public.admin_set_parent_updates_consent(uuid, boolean) TO authenticated, service_role;