-- Super Admin and Admin. The Super Admin controls who is an administrator, and sees the whole activity log. Everyone who
-- manages the programme must use two-factor authentication. All of it is enforced here, not only by hiding buttons.
-- Apply this once, exactly as it is, as a new migration. Nothing changes for today's administrators until
-- opportunitiesunlock@gmail.com sets itself up as Super Admin on the website. After that, ownership follows the
-- account's permanent ID, not its email address. There is always exactly one Super Admin.

create table public.platform_owner (
  only_one boolean primary key default true check (only_one),
  -- "restrict" stops the account being deleted, even by a tool, while it is the Super Admin.
  user_id uuid not null references auth.users(id) on delete restrict,
  since timestamptz not null default now(),
  offered_to uuid references auth.users(id) on delete set null,
  offered_at timestamptz
);
create table public.admin_invites (
  id uuid primary key default gen_random_uuid(),
  email text not null check (email = lower(email) and char_length(email) between 5 and 255),
  reason text not null check (char_length(btrim(reason)) between 5 and 500),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected', 'cancelled', 'accepted')),
  invited_by uuid references auth.users(id) on delete set null, invited_email text not null,
  decided_by uuid references auth.users(id) on delete set null, decided_email text,
  created_at timestamptz not null default now(), decided_at timestamptz, expires_at timestamptz,
  accepted_by uuid references auth.users(id) on delete set null, accepted_at timestamptz
);
create unique index admin_invites_one_open on public.admin_invites (email) where status in ('pending', 'approved');
-- No links to accounts on purpose: the record stays when an account goes. It holds numbers and IDs, not students' names.
create table public.admin_log (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  actor_id uuid, actor_email text,
  action text not null, target_id uuid, target text, details jsonb not null default '{}'::jsonb
);
create index admin_log_actor_idx on public.admin_log (actor_id, id desc);
create index admin_log_target_idx on public.admin_log (target_id, id desc);
-- Closed on purpose: only the functions below read or write these.
revoke all on public.platform_owner, public.admin_invites, public.admin_log from public, anon, authenticated, service_role;
grant select on public.platform_owner, public.admin_invites, public.admin_log to service_role;
alter table public.platform_owner enable row level security;
alter table public.admin_invites enable row level security;
alter table public.admin_log enable row level security;

create function public.admin_log_is_final() returns trigger language plpgsql set search_path = public as $$
begin raise exception 'ACTIVITY_LOG_IS_FINAL'; end $$;
create trigger admin_log_no_change before update or delete on public.admin_log for each row execute function public.admin_log_is_final();
create trigger admin_log_no_empty before truncate on public.admin_log for each statement execute function public.admin_log_is_final();

-- Who is asking ------------------------------------------------------------
create function public.two_factor_ok() returns boolean language sql stable set search_path = public as $$
  select coalesce(auth.jwt() ->> 'aal', 'aal1') = 'aal2'
$$;
-- As before. Once there is a Super Admin, an administrator who has not passed two-factor in this login is treated as nobody.
create or replace function public.has_role(_user_id uuid, _role public.app_role) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles r join public.profiles p on p.user_id = r.user_id
      where r.user_id = _user_id and r.role = _role and not p.suspended)
    and (_role <> 'admin' or _user_id is distinct from auth.uid() or public.two_factor_ok() or not exists (select 1 from public.platform_owner))
$$;
create function public.is_super_admin() returns boolean language sql stable security definer set search_path = public as $$
  select public.two_factor_ok() and public.has_role(auth.uid(), 'admin')
    and exists (select 1 from public.platform_owner where user_id = auth.uid())
$$;
create function public.need_admin(p_super boolean) returns void language plpgsql stable security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'NOT_SIGNED_IN' using errcode = '28000'; end if;
  if not public.has_role(auth.uid(), 'admin') then raise exception 'NOT_ALLOWED' using errcode = '42501'; end if;
  if p_super and not public.is_super_admin() then raise exception 'SUPER_ADMIN_ONLY' using errcode = '42501'; end if;
end $$;
create function public.email_of(p_id uuid) returns text language sql stable security definer set search_path = public as $$
  select email from public.profiles where user_id = p_id
$$;
create function public.verified_email() returns text language sql stable security definer set search_path = public as $$
  select lower(email) from auth.users where id = auth.uid() and email_confirmed_at is not null
$$;

-- The activity log ---------------------------------------------------------
create function public.log_label(p_id uuid) returns text language sql stable security definer set search_path = public as $$
  select coalesce(
    (select 'Student ' || lpad(member_number::text, 3, '0') from public.students where user_id = p_id),
    (select coalesce('Mentor ' || lpad(member_number::text, 3, '0'), 'Mentor applicant') from public.mentors where user_id = p_id),
    (select name from public.schools where owner_id = p_id or id = p_id limit 1),
    (select p.email from public.profiles p join public.user_roles r on r.user_id = p.user_id and r.role = 'admin' where p.user_id = p_id))
$$;
create function public.write_log(p_action text, p_target uuid default null, p_details jsonb default '{}'::jsonb, p_label text default null) returns void
language sql security definer set search_path = public as $$
  insert into public.admin_log (actor_id, actor_email, action, target_id, target, details)
  values (auth.uid(), public.email_of(auth.uid()), p_action, p_target, coalesce(p_label, public.log_label(p_target)), p_details)
$$;
create function public.acts_as_admin() returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles where user_id = auth.uid() and role = 'admin')
$$;
-- The first argument names the action, the second the ID column, and the rest the columns to watch.
create function public.log_admin_change() returns trigger language plpgsql security definer set search_path = public as $$
declare v_old jsonb := case when tg_op = 'UPDATE' then to_jsonb(old) end; v_new jsonb := to_jsonb(new); v_changes jsonb := '{}'::jsonb; v_key text;
  v_id uuid := (v_new ->> tg_argv[1])::uuid;
begin
  if not public.acts_as_admin() then return null; end if;
  if tg_op = 'INSERT' then
    perform public.write_log(tg_argv[0], v_id, jsonb_build_object('added', true), coalesce(v_new ->> 'title', public.log_label(v_id)));
    return null;
  end if;
  foreach v_key in array tg_argv[2:] loop
    if v_old -> v_key is distinct from v_new -> v_key then
      v_changes := v_changes || jsonb_build_object(v_key, case when v_key in ('mentor_id', 'school_id')
        then jsonb_build_array(public.log_label((v_old ->> v_key)::uuid), public.log_label((v_new ->> v_key)::uuid))
        else jsonb_build_array(v_old -> v_key, v_new -> v_key) end);
    end if;
  end loop;
  if v_changes <> '{}'::jsonb then
    perform public.write_log(tg_argv[0], v_id, v_changes, coalesce(v_new ->> 'title', public.log_label(v_id)));
  end if;
  return null;
end $$;
create trigger students_admin_log after update on public.students for each row execute function public.log_admin_change('student', 'user_id', 'review_status', 'consent_status', 'mentor_id', 'school_id');
create trigger mentors_admin_log after update on public.mentors for each row execute function public.log_admin_change('mentor', 'user_id', 'status');
create trigger schools_admin_log after update on public.schools for each row execute function public.log_admin_change('school', 'id', 'status', 'student_limit', 'teacher_limit', 'rejected_at');
create trigger profiles_admin_log after update on public.profiles for each row execute function public.log_admin_change('account', 'user_id', 'suspended');
create trigger reports_admin_log after update on public.reports for each row execute function public.log_admin_change('message', 'id', 'status');
create trigger concerns_admin_log after update on public.live_concerns for each row execute function public.log_admin_change('live_report', 'id', 'status');
create trigger classes_admin_log after insert or update on public.live_classes for each row execute function public.log_admin_change('class', 'id', 'starts_at', 'cancelled');
create trigger quizzes_admin_log after insert or update on public.live_quizzes for each row execute function public.log_admin_change('quiz', 'id', 'status');

create function public.log_admin_reply() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.from_admin then perform public.write_log('reply', coalesce(new.message_id, new.concern_id)); end if;
  return null;
end $$;
create trigger replies_admin_log after insert on public.case_replies for each row execute function public.log_admin_reply();

-- Any change of role that touches an administrator is recorded, however it is made.
create function public.log_role_change() returns trigger language plpgsql security definer set search_path = public as $$
declare v_old text := case when tg_op <> 'INSERT' then old.role::text end; v_new text := case when tg_op <> 'DELETE' then new.role::text end;
  v_id uuid := case when tg_op = 'DELETE' then old.user_id else new.user_id end;
begin
  if v_old = 'admin' or v_new = 'admin' or (tg_op <> 'DELETE' and public.acts_as_admin()) then
    perform public.write_log('role', v_id, jsonb_build_object('role', jsonb_build_array(v_old, v_new)),
      case when v_old = 'admin' or v_new = 'admin' then public.email_of(v_id) end);
  end if;
  return null;
end $$;
create trigger user_roles_log after insert or update or delete on public.user_roles for each row execute function public.log_role_change();

-- Protecting the Super Admin and other administrators ----------------------
create function public.protect_admin_role() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from public.platform_owner where user_id = old.user_id) then raise exception 'SUPER_ADMIN_PROTECTED'; end if;
  return case when tg_op = 'DELETE' then old else new end;
end $$;
create trigger user_roles_protect before update or delete on public.user_roles for each row execute function public.protect_admin_role();

create function public.protect_admin_account() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.suspended is not distinct from old.suspended then return new; end if;
  if new.suspended and exists (select 1 from public.platform_owner where user_id = new.user_id) then raise exception 'SUPER_ADMIN_PROTECTED'; end if;
  if auth.uid() is not null and exists (select 1 from public.platform_owner) and not public.is_super_admin()
    and exists (select 1 from public.user_roles where user_id = new.user_id and role = 'admin') then
    raise exception 'SUPER_ADMIN_ONLY' using errcode = '42501';
  end if;
  return new;
end $$;
create trigger profiles_protect_admin before update on public.profiles for each row execute function public.protect_admin_account();

-- Becoming the first Super Admin -------------------------------------------
create function public.may_claim() returns boolean language sql stable security definer set search_path = public as $$
  select not exists (select 1 from public.platform_owner) and public.verified_email() = 'opportunitiesunlock@gmail.com'
$$;
create function public.claim_super_admin() returns void language plpgsql security definer set search_path = public as $$
declare v_role public.app_role;
begin
  if auth.uid() is null then raise exception 'NOT_SIGNED_IN' using errcode = '28000'; end if;
  perform pg_advisory_xact_lock(hashtext('platform_owner'));
  if not public.may_claim() then raise exception 'NOT_ALLOWED' using errcode = '42501'; end if;
  if not public.two_factor_ok() then raise exception 'TWO_FACTOR_NEEDED'; end if;
  if exists (select 1 from public.profiles where user_id = auth.uid() and suspended) then raise exception 'ACCOUNT_SUSPENDED'; end if;
  select role into v_role from public.user_roles where user_id = auth.uid();
  if v_role is not null and v_role <> 'admin' then raise exception 'ACCOUNT_HAS_OTHER_TYPE'; end if;
  insert into public.profiles (user_id, email) values (auth.uid(), public.verified_email()) on conflict (user_id) do nothing;
  if v_role is null then insert into public.user_roles (user_id, role) values (auth.uid(), 'admin'); end if;
  insert into public.platform_owner (user_id) values (auth.uid());
  perform public.write_log('super_admin_set', auth.uid());
end $$;

-- What the website needs to know about the person asking. Safe to call before two-factor.
create function public.admin_access() returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'super', public.is_super_admin(),
    'owner_set', exists (select 1 from public.platform_owner),
    'two_factor_ok', public.two_factor_ok(),
    'can_claim', public.may_claim(),
    'other_type', exists (select 1 from public.user_roles where user_id = auth.uid() and role <> 'admin'),
    'offered', exists (select 1 from public.platform_owner where offered_to = auth.uid() and offered_at > now() - interval '7 days'),
    'invited_by', (select invited_email from public.admin_invites where email = public.verified_email() and status = 'approved' and expires_at > now()))
$$;

-- Inviting administrators --------------------------------------------------
create function public.invite_admin(p_email text, p_reason text) returns void language plpgsql security definer set search_path = public as $$
declare v_email text := lower(btrim(coalesce(p_email, ''))); v_role public.app_role; v_super boolean := public.is_super_admin(); v_id uuid;
begin
  perform public.need_admin(false);
  if not exists (select 1 from public.platform_owner) then raise exception 'NO_SUPER_ADMIN'; end if;
  if v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' or length(v_email) > 255 then raise exception 'INVALID_EMAIL'; end if;
  if char_length(btrim(coalesce(p_reason, ''))) not between 5 and 500 then raise exception 'INVALID_REASON'; end if;
  select r.role into v_role from auth.users u join public.user_roles r on r.user_id = u.id where lower(u.email) = v_email limit 1;
  if v_role = 'admin' then raise exception 'ALREADY_ADMIN'; end if;
  if v_role is not null then raise exception 'INVITE_OTHER_TYPE'; end if;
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
create function public.decide_admin_invite(p_id uuid, p_approve boolean) returns void language plpgsql security definer set search_path = public as $$
declare v public.admin_invites;
begin
  perform public.need_admin(true);
  if p_approve is null then raise exception 'INVALID_DECISION'; end if;
  update public.admin_invites set status = case when p_approve then 'approved' else 'rejected' end, decided_by = auth.uid(),
    decided_email = public.email_of(auth.uid()), decided_at = now(), expires_at = case when p_approve then now() + interval '14 days' end
  where id = p_id and status = 'pending' returning * into v;
  if v.id is null then raise exception 'INVITE_GONE'; end if;
  perform public.write_log(case when p_approve then 'invite_approved' else 'invite_rejected' end, p_id, '{}'::jsonb, v.email);
  if v.invited_by is not null then
    perform public.live_notify(array[v.invited_by], 'Your invitation to ' || v.email || case when p_approve then ' was approved. Tell them to open the invitation page.' else ' was not approved.' end, '/admin?section=team');
  end if;
end $$;
create function public.cancel_admin_invite(p_id uuid) returns void language plpgsql security definer set search_path = public as $$
declare v public.admin_invites;
begin
  perform public.need_admin(false);
  update public.admin_invites set status = 'cancelled' where id = p_id and status in ('pending', 'approved')
    and (invited_by = auth.uid() or public.is_super_admin()) returning * into v;
  if v.id is null then raise exception 'INVITE_GONE'; end if;
  perform public.write_log('invite_cancelled', p_id, '{}'::jsonb, v.email);
end $$;
create function public.accept_admin_invite() returns void language plpgsql security definer set search_path = public as $$
declare v public.admin_invites;
begin
  if auth.uid() is null then raise exception 'NOT_SIGNED_IN' using errcode = '28000'; end if;
  if not public.two_factor_ok() then raise exception 'TWO_FACTOR_NEEDED'; end if;
  if exists (select 1 from public.profiles where user_id = auth.uid() and suspended) then raise exception 'ACCOUNT_SUSPENDED'; end if;
  if exists (select 1 from public.user_roles where user_id = auth.uid()) then raise exception 'ACCOUNT_HAS_OTHER_TYPE'; end if;
  select * into v from public.admin_invites where email = public.verified_email() and status = 'approved' and expires_at > now() for update;
  if v.id is null then raise exception 'INVITE_GONE'; end if;
  insert into public.profiles (user_id, email) values (auth.uid(), v.email) on conflict (user_id) do nothing;
  insert into public.user_roles (user_id, role) values (auth.uid(), 'admin');
  update public.admin_invites set status = 'accepted', accepted_by = auth.uid(), accepted_at = now() where id = v.id;
  perform public.write_log('invite_accepted', v.id, jsonb_build_object('invited_by', v.invited_email, 'approved_by', v.decided_email), v.email);
end $$;

create function public.admin_team() returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  perform public.need_admin(false);
  return jsonb_build_object(
    'admins', (select coalesce(jsonb_agg(jsonb_build_object('id', p.user_id, 'email', p.email, 'suspended', p.suspended, 'since', r.created_at,
        'me', p.user_id = auth.uid(), 'super', o.user_id is not null,
        'offered', coalesce(w.offered_to = p.user_id and w.offered_at > now() - interval '7 days', false)) order by (o.user_id is null), r.created_at), '[]'::jsonb)
      from public.user_roles r join public.profiles p on p.user_id = r.user_id
      left join public.platform_owner o on o.user_id = r.user_id left join public.platform_owner w on true where r.role = 'admin'),
    'invites', (select coalesce(jsonb_agg(jsonb_build_object('id', i.id, 'email', i.email, 'reason', i.reason, 'invited_by', i.invited_email,
        'approved_by', i.decided_email, 'created_at', i.created_at, 'decided_at', i.decided_at, 'expires_at', i.expires_at, 'accepted_at', i.accepted_at,
        'mine', i.invited_by = auth.uid(), 'status', case when i.status = 'approved' and i.expires_at <= now() then 'expired' else i.status end)
        order by i.created_at desc), '[]'::jsonb)
      from (select * from public.admin_invites order by created_at desc limit 100) i));
end $$;

-- Only the Super Admin -----------------------------------------------------
create function public.super_remove_admin(p_user uuid) returns void language plpgsql security definer set search_path = public as $$
begin
  perform public.need_admin(true);
  -- The Super Admin cannot be removed: a trigger on the table refuses it.
  delete from public.user_roles where user_id = p_user and role = 'admin';
  if not found then raise exception 'NOT_FOUND'; end if;
  update public.admin_invites set status = 'cancelled' where invited_by = p_user and status in ('pending', 'approved');
  update public.platform_owner set offered_to = null, offered_at = null where offered_to = p_user;
end $$;
-- They type the email address again, so that ownership is never offered by one wrong click.
create function public.super_offer_ownership(p_user uuid, p_email text) returns void language plpgsql security definer set search_path = public as $$
begin
  perform public.need_admin(true);
  if p_user = auth.uid() or not exists (select 1 from public.user_roles r join public.profiles p on p.user_id = r.user_id
    where r.user_id = p_user and r.role = 'admin' and not p.suspended) then raise exception 'OFFER_ADMINS_ONLY'; end if;
  if lower(btrim(coalesce(p_email, ''))) <> lower(public.email_of(p_user)) then raise exception 'EMAIL_DOES_NOT_MATCH'; end if;
  update public.platform_owner set offered_to = p_user, offered_at = now();
  perform public.write_log('ownership_offered', p_user);
  perform public.live_notify(array[p_user], 'You have been asked to become the Super Admin.', '/admin?section=team');
end $$;
create function public.cancel_ownership_offer() returns void language plpgsql security definer set search_path = public as $$
declare v_to uuid;
begin
  perform public.need_admin(false);
  select offered_to into v_to from public.platform_owner for update;
  if v_to is null then return; end if;
  if v_to <> auth.uid() and not public.is_super_admin() then raise exception 'SUPER_ADMIN_ONLY' using errcode = '42501'; end if;
  update public.platform_owner set offered_to = null, offered_at = null;
  perform public.write_log('ownership_cancelled', v_to);
end $$;
create function public.accept_ownership() returns void language plpgsql security definer set search_path = public as $$
declare v_old uuid;
begin
  perform public.need_admin(false);
  if not public.two_factor_ok() then raise exception 'TWO_FACTOR_NEEDED'; end if;
  select user_id into v_old from public.platform_owner where offered_to = auth.uid() and offered_at > now() - interval '7 days' for update;
  if v_old is null then raise exception 'OFFER_GONE'; end if;
  update public.platform_owner set user_id = auth.uid(), since = now(), offered_to = null, offered_at = null;
  perform public.write_log('ownership_moved', auth.uid(), jsonb_build_object('from', public.email_of(v_old)));
  perform public.live_notify(array[v_old], public.email_of(auth.uid()) || ' is now the Super Admin. You are an administrator.', '/admin?section=team');
end $$;
create function public.super_export_students() returns jsonb language plpgsql security definer set search_path = public as $$
declare v jsonb;
begin
  perform public.need_admin(true);
  select coalesce(jsonb_agg(jsonb_build_object('number', s.member_number, 'full_name', s.full_name, 'preferred_name', s.preferred_name, 'email', p.email,
    'state', s.state, 'subjects', s.subjects, 'exam_year', s.exam_year, 'is_adult', s.is_adult, 'consent', s.consent_status, 'review', s.review_status,
    'paused', p.suspended, 'guardian_name', g.guardian_name, 'guardian_email', g.guardian_email, 'mentor', m.full_name, 'school', h.name, 'joined', s.created_at)
    order by s.member_number), '[]'::jsonb) into v
  from public.students s join public.profiles p on p.user_id = s.user_id left join public.student_guardians g on g.student_id = s.user_id
  left join public.mentors m on m.user_id = s.mentor_id left join public.schools h on h.id = s.school_id;
  perform public.write_log('students_exported', null, jsonb_build_object('students', jsonb_array_length(v)));
  return v;
end $$;

-- The website calls this just before it deletes one account. An administrator can delete 10 in a day; more than that is the
-- Super Admin's decision.
create function public.admin_before_delete(p_user uuid) returns void language plpgsql security definer set search_path = public as $$
begin
  perform public.need_admin(false);
  if exists (select 1 from public.user_roles where user_id = p_user and role = 'admin') then raise exception 'NOT_ALLOWED' using errcode = '42501'; end if;
  perform pg_advisory_xact_lock(hashtext('admin_delete:' || auth.uid()::text));
  if exists (select 1 from public.platform_owner) and not public.is_super_admin() and (select count(*) from public.admin_log
    where actor_id = auth.uid() and action = 'account_deleted' and at > now() - interval '1 day') >= 10 then raise exception 'DELETE_LIMIT'; end if;
  perform public.write_log('account_deleted', p_user);
end $$;
create function public.admin_delete_failed(p_user uuid) returns void language plpgsql security definer set search_path = public as $$
begin
  perform public.need_admin(false);
  perform public.write_log('account_delete_failed', p_user);
end $$;

-- An administrator sees what they did. The Super Admin sees everything.
create function public.admin_activity(p_before bigint default null) returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  perform public.need_admin(false);
  return (select coalesce(jsonb_agg(to_jsonb(l) - 'actor_id' - 'target_id' order by l.id desc), '[]'::jsonb)
    from (select * from public.admin_log where (public.is_super_admin() or actor_id = auth.uid()) and (p_before is null or id < p_before) order by id desc limit 100) l);
end $$;

-- Safeguarding: a concern stays closed until an administrator opens it, and each opening is recorded.
create function public.admin_full_cases(p_source text, p_id uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.has_role(auth.uid(), 'admin') then raise exception 'NOT_ALLOWED' using errcode = '42501'; end if;
  if p_source = 'message' then
    return (select coalesce(jsonb_agg(jsonb_build_object('id', r.id, 'kind', r.type, 'status', r.status, 'urgent', r.urgent,
      'body', r.message, 'sender', r.email, 'created_at', r.created_at,
      'name', coalesce((select t.full_name from public.students t where t.user_id = r.user_id),
        (select m.full_name from public.mentors m where m.user_id = r.user_id), (select h.name from public.schools h where h.owner_id = r.user_id)),
      'role', (select u.role from public.user_roles u where u.user_id = r.user_id),
      'can_reply', r.user_id is not null and public.can_be_answered(r.user_id), 'replies', public.case_reply_list(r.id, null),
      'pictures', (select count(*) from public.report_pictures p where p.report_id = r.id),
      'events', (select coalesce(jsonb_agg(jsonb_build_object('id', e.id, 'status', e.status, 'note', e.note, 'by', e.by_email,
        'at', e.created_at) order by e.id), '[]'::jsonb) from public.case_events e where e.message_id = r.id))
      order by r.created_at desc), '[]'::jsonb)
      from (select * from public.reports where p_id is null or id = p_id order by status = 'resolved', created_at desc limit 1000) r);
  end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'kind', c.kind, 'status', c.status, 'urgent', c.kind = 'concern',
    'body', c.body, 'sender', (select p.email from public.profiles p where p.user_id = c.reporter_id),
    'name', coalesce((select t.full_name from public.students t where t.user_id = c.reporter_id), (select m.full_name from public.mentors m where m.user_id = c.reporter_id)),
    'role', (select u.role from public.user_roles u where u.user_id = c.reporter_id),
    'can_reply', c.reporter_id is not null and public.can_be_answered(c.reporter_id), 'replies', public.case_reply_list(null, c.id),
    'created_at', c.created_at,
    'class_id', c.class_id, 'quiz_id', c.quiz_id, 'question', c.question, 'pictures', 0,
    'about', coalesce((select k.title from public.live_classes k where k.id = c.class_id), (select q.title from public.live_quizzes q where q.id = c.quiz_id)),
    'events', (select coalesce(jsonb_agg(jsonb_build_object('id', e.id, 'status', e.status, 'note', e.note, 'by', e.by_email,
      'at', e.created_at) order by e.id), '[]'::jsonb) from public.case_events e where e.concern_id = c.id))
    order by c.created_at desc), '[]'::jsonb)
    from (select * from public.live_concerns where p_id is null or id = p_id order by status = 'resolved', created_at desc limit 1000) c);
end $$;
create or replace function public.admin_list_cases(p_source text) returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(case when (x ->> 'urgent')::boolean then (x - 'body' - 'sender' - 'name' - 'role') || jsonb_build_object('locked', true,
    'body', '', 'sender', null, 'events', '[]'::jsonb, 'replies', '[]'::jsonb, 'pictures', 0) else x end), '[]'::jsonb)
  from jsonb_array_elements(public.admin_full_cases(p_source, null)) x
$$;
create function public.admin_open_case(p_source text, p_id uuid) returns jsonb language plpgsql security definer set search_path = public as $$
declare v jsonb := public.admin_full_cases(p_source, p_id) -> 0;
begin
  if v is null then raise exception 'NOT_FOUND'; end if;
  -- The page asks again after each reply. That is the same visit.
  if not exists (select 1 from public.admin_log where actor_id = auth.uid() and action = 'safeguarding_opened' and target_id = p_id and at > now() - interval '30 minutes') then
    perform public.write_log('safeguarding_opened', p_id);
  end if;
  return v;
end $$;
-- As before, without the words of a concern.
create or replace function public.live_list_reports(p_quiz uuid default null) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare q public.live_quizzes;
begin
  perform public.live_need_host();
  if p_quiz is not null then select * into q from public.live_quizzes where id = p_quiz; end if;
  if not public.live_is_admin() and (p_quiz is null or q.id is null or not public.live_can_run_quiz(q)) then
    raise exception 'NOT_ALLOWED' using errcode = '42501';
  end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object('id', r.id, 'kind', r.kind, 'body', case when r.kind = 'question' then r.body else '' end,
      'created_at', r.created_at, 'question', r.question, 'class_id', r.class_id, 'quiz_id', r.quiz_id, 'about', coalesce(c.title, z.title),
      'from', case when public.live_is_admin() and r.kind = 'question' then coalesce(s.full_name, m.full_name, 'An administrator') end) order by r.created_at)
    from public.live_concerns r
    left join public.live_classes c on c.id = r.class_id left join public.live_quizzes z on z.id = r.quiz_id
    left join public.students s on s.user_id = r.reporter_id left join public.mentors m on m.user_id = r.reporter_id
    where r.resolved_at is null and (p_quiz is null or (r.quiz_id = p_quiz and r.kind = 'question'))
  ), '[]'::jsonb);
end $$;
-- The words of a message now come only through the functions above. The website still counts messages directly.
revoke select on public.reports from authenticated;
grant select (id, type, status, urgent, created_at, updated_at) on public.reports to authenticated;

revoke execute on function public.admin_log_is_final(), public.two_factor_ok(), public.is_super_admin(), public.need_admin(boolean), public.email_of(uuid),
  public.verified_email(), public.log_label(uuid), public.write_log(text, uuid, jsonb, text), public.acts_as_admin(), public.log_admin_change(),
  public.log_admin_reply(), public.log_role_change(), public.protect_admin_role(), public.protect_admin_account(), public.may_claim(),
  public.claim_super_admin(), public.admin_access(), public.invite_admin(text, text), public.decide_admin_invite(uuid, boolean),
  public.cancel_admin_invite(uuid), public.accept_admin_invite(), public.admin_team(), public.super_remove_admin(uuid),
  public.super_offer_ownership(uuid, text), public.cancel_ownership_offer(), public.accept_ownership(), public.super_export_students(),
  public.admin_before_delete(uuid), public.admin_delete_failed(uuid), public.admin_activity(bigint), public.admin_full_cases(text, uuid),
  public.admin_open_case(text, uuid) from public, anon, authenticated;
grant execute on function public.claim_super_admin(), public.admin_access(), public.invite_admin(text, text), public.decide_admin_invite(uuid, boolean),
  public.cancel_admin_invite(uuid), public.accept_admin_invite(), public.admin_team(), public.super_remove_admin(uuid),
  public.super_offer_ownership(uuid, text), public.cancel_ownership_offer(), public.accept_ownership(), public.super_export_students(),
  public.admin_before_delete(uuid), public.admin_delete_failed(uuid), public.admin_activity(bigint), public.admin_open_case(text, uuid) to authenticated;
notify pgrst, 'reload schema';
