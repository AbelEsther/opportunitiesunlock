-- An administrator, of Opportunities Unlock or of a school or organisation, can also be a mentor, with the same email.
-- The account keeps one type, administrator or school. Being a mentor as well is a record in public.mentors beside it.
-- Students still can never be anything else.

-- A mentor record no longer stops someone from being an administrator.
create or replace function public.check_one_account_type()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $$
begin
  if (new.role <> 'student' and exists (select 1 from public.students where user_id = new.user_id))
     or (new.role = 'student' and exists (select 1 from public.mentors where user_id = new.user_id))
     or (new.role <> 'school' and exists (select 1 from public.schools where owner_id = new.user_id)) then
    raise exception 'ACCOUNT_HAS_OTHER_TYPE';
  end if;
  return new;
end; $$;

-- An administrator becomes a mentor too. They are trusted already, so there is no application. It is in the activity log.
create function public.start_mentoring(p_full_name text, p_subjects text[], p_bio text, p_adult boolean, p_conduct boolean) returns void
language plpgsql security definer set search_path = public as $$
declare v_uid uuid := auth.uid(); v_school public.schools; v_team boolean; v_subjects text[];
begin
  if v_uid is null then raise exception 'NOT_SIGNED_IN' using errcode = '28000'; end if;
  v_team := public.has_role(v_uid, 'admin');
  if not v_team then
    select * into v_school from public.schools where id = public.my_open_school() for update;
    if v_school.id is null or not public.account_is_active(v_uid) then raise exception 'NOT_ALLOWED' using errcode = '42501'; end if;
  end if;
  if exists (select 1 from public.mentors where user_id = v_uid) then raise exception 'ALREADY_A_MENTOR'; end if;
  if p_adult is distinct from true then raise exception 'MUST_BE_ADULT'; end if;
  if p_conduct is distinct from true then raise exception 'NOT_CONFIRMED'; end if;
  if length(btrim(coalesce(p_full_name, ''))) not between 2 and 100 then raise exception 'INVALID_FULL_NAME'; end if;
  select array_agg(btrim(x)) into v_subjects from unnest(p_subjects) x;
  if coalesce(cardinality(v_subjects), 0) not between 1 and 10 or (select count(distinct x) from unnest(v_subjects) x) <> cardinality(v_subjects)
    or exists (select 1 from unnest(v_subjects) x where length(x) not between 2 and 60) then raise exception 'INVALID_SUBJECTS'; end if;
  -- The same rules as an application, because students read it.
  if public.word_count(p_bio) not between 20 and 100 or length(p_bio) > 1000 then raise exception 'INVALID_BIO'; end if;
  if p_bio ~* '(@|https?:|www\.|(\d[ \-()]*){9,})' then raise exception 'BIO_HAS_CONTACT'; end if;
  if not v_team and (select count(*) from public.school_teachers where school_id = v_school.id and status <> 'removed') >= v_school.teacher_limit then
    raise exception 'YOUR_MENTORS_FULL';
  end if;
  insert into public.mentors (user_id, full_name, subjects, bio, experience, motivation, status, reviewed_at, reviewed_by)
  values (v_uid, btrim(p_full_name), v_subjects, btrim(p_bio), '', '', 'approved', now(), v_uid);
  if not v_team then insert into public.school_teachers (mentor_id, school_id, status) values (v_uid, v_school.id, 'approved'); end if;
end $$;
revoke execute on function public.start_mentoring(text, text[], text, boolean, boolean) from public, anon;
grant execute on function public.start_mentoring(text, text[], text, boolean, boolean) to authenticated, service_role;

-- Two-factor protects the whole of an administrator's account, so their own mentoring needs it too.
create or replace function public.is_active_mentor(_user_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $$
  select exists (
    select 1 from public.mentors m join public.profiles p on p.user_id = m.user_id
    where m.user_id = _user_id and m.status = 'approved' and not p.suspended
      and (_user_id is distinct from auth.uid() or public.two_factor_ok() or not exists (select 1 from public.platform_owner)
        or not exists (select 1 from public.user_roles r where r.user_id = _user_id and r.role = 'admin'))
      and (not exists (select 1 from public.school_teachers t where t.mentor_id = m.user_id)
        or exists (select 1 from public.school_teachers t join public.schools s on s.id = t.school_id left join public.profiles sp on sp.user_id = s.owner_id
          where t.mentor_id = m.user_id and t.status = 'approved' and s.status = 'active' and not coalesce(sp.suspended, false))))
$$;

-- If someone else ended their mentoring, only the Super Admin can start their own again.
create or replace function public.admin_review_mentor(p_mentor_id uuid, p_decision mentor_status, p_note text DEFAULT NULL::text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $$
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
  if p_mentor_id = auth.uid() and p_decision = 'approved' and not public.is_super_admin()
    and not exists (select 1 from public.mentors where user_id = p_mentor_id and status = 'approved') then
    raise exception 'NOT_YOUR_OWN' using errcode = '42501';
  end if;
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

-- An approved mentor can be invited to be an administrator of the group they are in. They stay a mentor.
create or replace function public.invite_admin(p_email text, p_reason text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $$
declare v_email text := lower(btrim(coalesce(p_email, ''))); v_role public.app_role; v_super boolean := public.is_super_admin(); v_id uuid;
begin
  perform public.need_admin(false);
  if not exists (select 1 from public.platform_owner) then raise exception 'NO_SUPER_ADMIN'; end if;
  if v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' or length(v_email) > 255 then raise exception 'INVALID_EMAIL'; end if;
  if char_length(btrim(coalesce(p_reason, ''))) not between 5 and 500 then raise exception 'INVALID_REASON'; end if;
  select r.role into v_role from auth.users u join public.user_roles r on r.user_id = u.id where lower(u.email) = v_email limit 1;
  if v_role = 'admin' then raise exception 'ALREADY_ADMIN'; end if;
  if v_role is not null and not exists (select 1 from auth.users u where lower(u.email) = v_email and v_role = 'mentor'
    and public.is_active_mentor(u.id) and public.mentor_school(u.id) is null) then raise exception 'INVITE_OTHER_TYPE'; end if;
  update public.admin_invites set status = 'cancelled' where email = v_email and status = 'approved' and expires_at <= now();
  if exists (select 1 from public.admin_invites where email = v_email and status in ('pending', 'approved')) then raise exception 'ALREADY_INVITED'; end if;
  if (select count(*) from public.admin_invites where invited_by = auth.uid() and created_at > now() - interval '1 day') >= 10 then raise exception 'TOO_MANY_INVITES'; end if;
  insert into public.admin_invites (email, reason, invited_by, invited_email, status, decided_by, decided_email, decided_at, expires_at)
  values (v_email, btrim(p_reason), auth.uid(), public.email_of(auth.uid()), case when v_super then 'approved' else 'pending' end,
    case when v_super then auth.uid() end, case when v_super then public.email_of(auth.uid()) end, case when v_super then now() end,
    case when v_super then now() + interval '14 days' end) returning id into v_id;
  perform public.write_log('invite_sent', v_id, '{}'::jsonb, v_email);
  if v_super then perform public.write_log('invite_approved', v_id, '{}'::jsonb, v_email);
  else perform public.live_notify(array(select user_id from public.platform_owner), 'An administrator has invited someone to become an administrator. It needs your approval.', '/admin?section=team');
  end if;
end $$;

create or replace function public.accept_admin_invite()
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $$
declare v public.admin_invites;
begin
  if auth.uid() is null then raise exception 'NOT_SIGNED_IN' using errcode = '28000'; end if;
  if not public.two_factor_ok() then raise exception 'TWO_FACTOR_NEEDED'; end if;
  if exists (select 1 from public.profiles where user_id = auth.uid() and suspended) then raise exception 'ACCOUNT_SUSPENDED'; end if;
  if exists (select 1 from public.user_roles where user_id = auth.uid() and not (role = 'mentor'
    and public.is_active_mentor(auth.uid()) and public.mentor_school(auth.uid()) is null)) then raise exception 'ACCOUNT_HAS_OTHER_TYPE'; end if;
  select * into v from public.admin_invites where email = public.verified_email() and status = 'approved' and expires_at > now() for update;
  if v.id is null then raise exception 'INVITE_GONE'; end if;
  insert into public.profiles (user_id, email) values (auth.uid(), v.email) on conflict (user_id) do nothing;
  insert into public.user_roles (user_id, role) values (auth.uid(), 'admin') on conflict (user_id) do update set role = excluded.role;
  update public.admin_invites set status = 'accepted', accepted_by = auth.uid(), accepted_at = now() where id = v.id;
  perform public.write_log('invite_accepted', v.id, jsonb_build_object('invited_by', v.invited_email, 'approved_by', v.decided_email), v.email);
end $$;

create or replace function public.admin_invite_school_admin(p_school uuid, p_email text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $$
declare v_email text := lower(btrim(coalesce(p_email, '')));
begin
  perform public.need_admin(false);
  perform 1 from public.schools where id = p_school and status = 'active' for update;
  if not found then raise exception 'GROUP_NOT_ACTIVE'; end if;
  if v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' or length(v_email) > 255 then raise exception 'INVALID_EMAIL'; end if;
  if exists (select 1 from public.school_admins where school_id = p_school) then raise exception 'GROUP_HAS_TWO_ADMINS'; end if;
  if exists (select 1 from auth.users u join public.user_roles r on r.user_id = u.id where lower(u.email) = v_email
    and not (r.role = 'mentor' and public.is_active_mentor(u.id) and public.mentor_school(u.id) is not distinct from p_school)) then raise exception 'INVITE_OTHER_TYPE'; end if;
  insert into public.school_admin_invites (school_id, email) values (p_school, v_email)
  on conflict (school_id) do update set email = excluded.email, created_at = now();
end $$;

create or replace function public.school_invite_admin(p_email text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $$
declare v_email text := lower(btrim(coalesce(p_email, ''))); v_school uuid;
begin
  select id into v_school from public.schools where owner_id = auth.uid() and status = 'active' and public.account_is_active(auth.uid()) for update;
  if v_school is null then raise exception 'NOT_ALLOWED' using errcode = '42501'; end if;
  if v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' or length(v_email) > 255 then raise exception 'INVALID_EMAIL'; end if;
  if exists (select 1 from public.school_admins where school_id = v_school) then raise exception 'TWO_ADMINS_ALREADY'; end if;
  if exists (select 1 from auth.users u join public.user_roles r on r.user_id = u.id where lower(u.email) = v_email
    and not (r.role = 'mentor' and public.is_active_mentor(u.id) and public.mentor_school(u.id) is not distinct from v_school)) then raise exception 'INVITE_OTHER_TYPE'; end if;
  insert into public.school_admin_invites (school_id, email) values (v_school, v_email)
  on conflict (school_id) do update set email = excluded.email, created_at = now();
end $$;

create or replace function public.accept_school_admin_invite(p_full_name text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $$
declare s public.schools;
begin
  if auth.uid() is null then raise exception 'NOT_SIGNED_IN' using errcode = '28000'; end if;
  if exists (select 1 from public.profiles where user_id = auth.uid() and suspended) then raise exception 'ACCOUNT_SUSPENDED'; end if;
  if char_length(btrim(coalesce(p_full_name, ''))) not between 2 and 100 then raise exception 'INVALID_FULL_NAME'; end if;
  select h.* into s from public.school_admin_invites i join public.schools h on h.id = i.school_id
  where i.email = public.verified_email() and h.status = 'active' order by i.created_at desc limit 1 for update;
  if s.id is null then raise exception 'INVITE_GONE'; end if;
  if exists (select 1 from public.user_roles where user_id = auth.uid() and not (role = 'mentor'
    and public.is_active_mentor(auth.uid()) and public.mentor_school(auth.uid()) is not distinct from s.id)) then raise exception 'ACCOUNT_HAS_OTHER_TYPE'; end if;
  insert into public.profiles (user_id, email) values (auth.uid(), public.verified_email()) on conflict (user_id) do nothing;
  insert into public.user_roles (user_id, role) values (auth.uid(), 'school') on conflict (user_id) do update set role = excluded.role;
  if s.owner_id is null then
    update public.schools set owner_id = auth.uid(), contact_name = btrim(p_full_name) where id = s.id;
    perform public.write_log('school_admin_added', auth.uid(), '{}'::jsonb, public.verified_email(), array[s.id]);
  else insert into public.school_admins (user_id, school_id, full_name) values (auth.uid(), s.id, btrim(p_full_name)); end if;
  delete from public.school_admin_invites where school_id = s.id;
end $$;

create or replace function public.my_school_admin_invite()
 RETURNS text
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $$
  select s.name from public.school_admin_invites i join public.schools s on s.id = i.school_id
  where i.email = public.verified_email() and s.status = 'active' and not exists (select 1 from public.user_roles where user_id = auth.uid() and not (role = 'mentor'
      and public.is_active_mentor(auth.uid()) and public.mentor_school(auth.uid()) is not distinct from s.id))
  order by i.created_at desc limit 1
$$;

create or replace function public.admin_access()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $$
  select jsonb_build_object(
    'super', public.is_super_admin(),
    'owner_set', exists (select 1 from public.platform_owner),
    'two_factor_ok', public.two_factor_ok(),
    'can_claim', public.may_claim(),
    'other_type', exists (select 1 from public.user_roles where user_id = auth.uid() and role <> 'admin'
      and (public.may_claim() or not (role = 'mentor' and public.is_active_mentor(auth.uid()) and public.mentor_school(auth.uid()) is null))),
    'offered', exists (select 1 from public.platform_owner where offered_to = auth.uid() and offered_at > now() - interval '7 days'),
    'invited_by', (select invited_email from public.admin_invites where email = public.verified_email() and status = 'approved' and expires_at > now()))
$$;

-- Someone who stops being an administrator, but is a mentor too, goes back to being a mentor.
create or replace function public.super_remove_admin(p_user uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $$
begin
  perform public.need_admin(true);
  -- The Super Admin cannot be removed: a trigger on the table refuses it.
  if exists (select 1 from public.mentors where user_id = p_user) then
    update public.user_roles set role = 'mentor' where user_id = p_user and role = 'admin';
  else
    delete from public.user_roles where user_id = p_user and role = 'admin';
  end if;
  if not found then raise exception 'NOT_FOUND'; end if;
  update public.admin_invites set status = 'cancelled' where invited_by = p_user and status in ('pending', 'approved');
  update public.platform_owner set offered_to = null, offered_at = null where offered_to = p_user;
end $$;

create or replace function public.forget_school_admin()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $$
begin
  if exists (select 1 from public.mentors where user_id = old.user_id) then
    update public.user_roles set role = 'mentor' where user_id = old.user_id and role = 'school';
  else
    delete from public.user_roles where user_id = old.user_id and role = 'school';
  end if;
  return null;
end $$;

-- The activity log names an administrator by email, even when they are a mentor too.
create or replace function public.log_label(p_id uuid)
 RETURNS text
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $$
  select coalesce(
    (select p.email from public.profiles p join public.user_roles r on r.user_id = p.user_id and r.role = 'admin' where p.user_id = p_id),
    (select 'Student ' || lpad(member_number::text, 3, '0') from public.students where user_id = p_id),
    (select coalesce('Mentor ' || lpad(member_number::text, 3, '0'), 'Mentor applicant') from public.mentors where user_id = p_id),
    (select name from public.schools where owner_id = p_id or id = p_id limit 1))
$$;

-- Chats. Someone with both uses the administrator's or school's side, except with the students they mentor:
-- those are chats between two people, with a mentor's rules, and other administrators can read them like any mentor's.
create or replace function public.chat_me()
 RETURNS TABLE(id uuid, kind text, school_id uuid, name text)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $$
begin
  if auth.uid() is null then raise exception 'NOT_SIGNED_IN' using errcode = '28000'; end if;
  return query select x.id, x.kind, x.school_id, x.name from public.chat_people(auth.uid()) x where x.kind <> 'admin' or public.has_role(auth.uid(), 'admin')
    order by case x.kind when 'admin' then 0 when 'school' then 1 else 2 end limit 1;
  if not found then raise exception 'CHATS_NOT_OPEN' using errcode = '42501'; end if;
end $$;

create or replace function public.chat_name(p_id uuid)
 RETURNS text
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $$
  select coalesce((select name from public.chat_people(p_id) order by kind = 'admin' limit 1),
    (select preferred_name || coalesce(' (' || lpad(member_number::text, 3, '0') || ')', '') from public.students where user_id = p_id),
    (select full_name from public.mentors where user_id = p_id), (select contact_name from public.schools where owner_id = p_id), 'Someone')
$$;

create or replace function public.chat_list()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $$
declare me record; v_admin boolean;
begin
  select * into me from public.chat_me();
  v_admin := me.kind = 'admin';
  return (select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'team', c.b is null, 'last_at', c.last_at,
      'name', case when c.b is null and not v_admin then 'Opportunities Unlock' else public.chat_name(o.other) end,
      'kind', case when c.b is null and not v_admin then 'team' else (select x.kind from public.chat_people(o.other) x order by x.kind = 'admin' limit 1) end,
      'group', case when v_admin and c.b is null then coalesce((select h.name from public.chat_people(o.other) x join public.schools h on h.id = x.school_id limit 1), 'Opportunities Unlock') end,
      'last', left(l.body, 80), 'unread', (select count(*) from public.chat_messages m where m.chat_id = c.id
        and m.id > coalesce(r.last_id, 0) and case when c.b is null and v_admin then not m.from_team else m.sender is distinct from auth.uid() end),
      'stopped', case when c.stopped_by is null then null when c.stopped_by = auth.uid() then 'me' else 'them' end,
      'can_send', c.stopped_by is null and (c.b is null or public.may_chat(c.a, c.b))) order by c.last_at desc), '[]'::jsonb)
    from (select * from public.chats t where t.a = auth.uid() or t.b = auth.uid() or (v_admin and t.b is null) order by t.last_at desc limit 300) c
    cross join lateral (select case when c.b is null then c.a when c.a = auth.uid() then c.b else c.a end as other) o
    left join public.chat_reads r on r.chat_id = c.id and r.user_id is not distinct from case when c.b is null and v_admin then null else auth.uid() end
    left join lateral (select body from public.chat_messages m where m.chat_id = c.id order by m.id desc limit 1) l on true);
end $$;

create or replace function public.chat_send(p_chat uuid, p_to uuid, p_body text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $$
declare me record; c public.chats; v_admin boolean; v_body text := btrim(coalesce(p_body, '')); v_id bigint; v_to uuid; v_unread boolean;
  v_contact constant text := '([^\s@]+@[^\s@]+\.[a-z]{2,}|https?://|www\.|(\+?234|0)[ .-]?[789]([ .-]?\d){8,}|\+\d([ .-]?\d){8,})';
begin
  select * into me from public.chat_me();
  v_admin := me.kind = 'admin';
  if char_length(v_body) not between 1 and 2000 then raise exception 'INVALID_REPLY'; end if;
  -- People who run a group may give out a phone number or a link. Mentors and students may not.
  if me.kind in ('student', 'mentor') and v_body ~* v_contact then
    raise exception 'CHAT_HAS_CONTACT';
  end if;
  if (select count(*) from public.chat_messages where sender = auth.uid() and created_at > now() - interval '1 day') >= (case when me.kind = 'student' then 200 else 1000 end) then
    raise exception 'TOO_MANY_REPLIES';
  end if;
  if p_chat is not null then
    select * into c from public.chats where id = p_chat for update;
    if c.id is null or not public.in_chat(c) then raise exception 'NOT_ALLOWED' using errcode = '42501'; end if;
  else
    -- With no name, or from an administrator to anyone else, the other side is Opportunities Unlock.
    if p_to is null then
      if v_admin or (me.kind <> 'school' and me.school_id is not null) then raise exception 'INVALID_CONTACT'; end if;
      select * into c from public.chats where a = auth.uid() and b is null for update;
      if c.id is null then insert into public.chats (a) values (auth.uid()) returning * into c; end if;
    elsif v_admin and exists (select 1 from public.chat_people(p_to) x where x.kind <> 'admin')
      and not exists (select 1 from public.chat_people(p_to) x where x.kind = 'admin')
      and not (public.is_active_mentor(auth.uid()) and exists (select 1 from public.students s where s.user_id = p_to and s.mentor_id = auth.uid())) then
      select * into c from public.chats where a = p_to and b is null for update;
      if c.id is null then insert into public.chats (a) values (p_to) returning * into c; end if;
    else
      if not public.may_chat(auth.uid(), p_to) then raise exception 'INVALID_CONTACT'; end if;
      select * into c from public.chats where a = least(auth.uid(), p_to) and b = greatest(auth.uid(), p_to) for update;
      if c.id is null then
        if me.kind = 'student' and (select count(*) from public.chats x where (x.a = auth.uid() or x.b = auth.uid()) and x.created_at > now() - interval '1 day') >= 15 then
          raise exception 'TOO_MANY_CHATS';
        end if;
        insert into public.chats (a, b) values (least(auth.uid(), p_to), greatest(auth.uid(), p_to)) returning * into c;
      end if;
    end if;
  end if;
  if c.stopped_by is not null then raise exception 'CHAT_STOPPED'; end if;
  -- Checked every time, because someone may have left the group since.
  if c.b is not null and not public.may_chat(c.a, c.b) then raise exception 'INVALID_CONTACT'; end if;
  v_to := case when c.b is null then case when v_admin then c.a end when c.a = auth.uid() then c.b else c.a end;
  if v_admin and c.b is not null and v_body ~* v_contact and not exists (select 1 from public.user_roles where user_id = v_to and role = 'admin') then
    raise exception 'CHAT_HAS_CONTACT';
  end if;
  v_unread := exists (select 1 from public.chat_messages m where m.chat_id = c.id and m.sender is distinct from v_to
    and m.id > coalesce((select last_id from public.chat_reads r where r.chat_id = c.id and r.user_id is not distinct from v_to), 0));
  insert into public.chat_messages (chat_id, sender, from_team, body) values (c.id, auth.uid(), c.b is null and v_admin, v_body) returning id into v_id;
  update public.chats set last_at = now() where id = c.id;
  insert into public.chat_reads (chat_id, user_id, last_id) values (c.id, case when c.b is null and v_admin then null else auth.uid() end, v_id)
  on conflict (chat_id, user_id) do update set last_id = excluded.last_id;
  -- One notice until they look, not one for each message.
  if v_to is not null and not v_unread then
    perform public.live_notify(array[v_to], 'You have a new message from ' || case when c.b is null then 'Opportunities Unlock' else public.chat_name(auth.uid()) end || '.',
      case when exists (select 1 from public.user_roles where user_id = v_to and role = 'admin') then '/admin?section=inbox' else '/dashboard?section=messages' end);
  end if;
  return c.id;
end $$;

create or replace function public.admin_chats()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $$
begin
  perform public.need_admin(false);
  return (select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'number', c.number, 'a', public.chat_name(c.a), 'b', case when c.b is null then 'Opportunities Unlock' else public.chat_name(c.b) end,
      'a_kind', case ra.role when 'admin' then 'mentor' else ra.role::text end, 'b_kind', case rb.role when 'admin' then 'mentor' else rb.role::text end, 'group', coalesce((select h.name from public.chat_people(c.a) x join public.schools h on h.id = x.school_id limit 1), 'Opportunities Unlock'),
      'last_at', c.last_at, 'messages', (select count(*) from public.chat_messages m where m.chat_id = c.id), 'stopped', c.stopped_by is not null) order by c.last_at desc), '[]'::jsonb)
    from (select x.* from public.chats x where (select count(*) from public.user_roles r where r.role = 'admin' and r.user_id in (x.a, x.b)) < 2 order by x.last_at desc limit 500) c
    left join public.user_roles ra on ra.user_id = c.a left join public.user_roles rb on rb.user_id = c.b);
end $$;

create or replace function public.admin_read_chat(p_chat uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $$
declare c public.chats;
begin
  perform public.need_admin(false);
  select * into c from public.chats where id = p_chat;
  if c.id is null or (select count(*) from public.user_roles r where r.role = 'admin' and r.user_id in (c.a, c.b)) = 2 then raise exception 'NOT_ALLOWED' using errcode = '42501'; end if;
  -- A chat with Opportunities Unlock is the administrators' own, so opening it is not recorded.
  if c.b is not null and not exists (select 1 from public.admin_log where actor_id = auth.uid() and action = 'chat_read' and target_id = p_chat and at > now() - interval '30 minutes') then
    perform public.write_log('chat_read', p_chat, '{}'::jsonb, 'chat ' || c.number || ', between ' || coalesce(public.log_label(c.a), 'someone') || ' and ' || coalesce(public.log_label(c.b), 'someone'));
  end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('id', m.id, 'body', m.body, 'at', m.created_at,
      'who', case when m.from_team then 'Opportunities Unlock' || coalesce(' (' || public.email_of(m.sender) || ')', '') else public.chat_name(m.sender) end,
      'first', not m.from_team and m.sender is not distinct from c.a) order by m.id), '[]'::jsonb)
    from (select * from public.chat_messages where chat_id = c.id order by id desc limit 1000) m);
end $$;

create or replace function public.school_may_read(c chats)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $$
  select c.b is not null and auth.uid() not in (c.a, c.b)
    and (select count(*) from public.user_roles r where r.role = 'admin' and r.user_id in (c.a, c.b)) < 2
$$;

-- A school's admin who mentors gets both kinds of request, so each one now says which it is.
drop function public.incoming_link_requests();

create function public.incoming_link_requests()
 RETURNS TABLE(id uuid, name text, subjects text[], exam_year integer, created_at timestamp with time zone, for_mentor boolean)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $$
  select r.id, case when r.mentor_id is null then st.full_name else st.preferred_name end, st.subjects, st.exam_year, r.created_at, r.mentor_id is not null
  from public.link_requests r join public.students st on st.user_id = r.student_id
  where r.status = 'pending' and public.account_is_active(st.user_id) and (
    (r.mentor_id = auth.uid() and r.passed_at is not null and public.is_active_mentor(auth.uid()) and st.consent_status <> 'pending')
    or (st.school_id is null and exists (select 1 from public.schools s where s.id = r.school_id and s.owner_id = public.my_school_owner()
        and s.status = 'active' and public.account_is_active(auth.uid())))
  )
  order by r.created_at
$$;

revoke execute on function public.incoming_link_requests() from public, anon;
grant execute on function public.incoming_link_requests() to authenticated, service_role;

notify pgrst, 'reload schema';
