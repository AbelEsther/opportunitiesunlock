-- Lets administrators answer people inside the site, and lets those people write back. It works for messages from the
-- contact page and for concerns from live classes and quizzes. Anyone without an account must leave an email address, so
-- that they can be answered by email. Apply this once, exactly as it is, as a new migration. Nothing is deleted.

-- Who sent a contact message, when they were logged in. Empty for visitors and for messages sent before now.
alter table public.reports add column user_id uuid references auth.users(id) on delete set null;
create index reports_user_idx on public.reports (user_id, created_at desc) where user_id is not null;

create table public.case_replies (
  id bigint generated always as identity primary key,
  message_id uuid references public.reports(id) on delete cascade,
  concern_id uuid references public.live_concerns(id) on delete cascade,
  from_admin boolean not null,
  by_id uuid references auth.users(id) on delete set null,
  by_email text,
  body text not null check (char_length(btrim(body)) between 1 and 2000),
  created_at timestamptz not null default now(),
  -- When the person opened an administrator's reply.
  read_at timestamptz,
  check (num_nonnulls(message_id, concern_id) = 1)
);
create index case_replies_message_idx on public.case_replies (message_id);
create index case_replies_concern_idx on public.case_replies (concern_id);
create index case_replies_by_idx on public.case_replies (by_id, created_at);
-- Closed on purpose: only the functions below read or write it.
revoke all on public.case_replies from public, anon, authenticated;
grant all on public.case_replies to service_role;
alter table public.case_replies enable row level security;

-- As before, and it now keeps who sent it. Visitors must give an email address.
create or replace function public.submit_report(p_type public.report_type, p_message text, p_email text default null) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_headers jsonb := coalesce(nullif(current_setting('request.headers', true), '')::jsonb, '{}'::jsonb);
  v_forwarded text := v_headers ->> 'x-forwarded-for';
  v_ip text := nullif(btrim(split_part(coalesce(v_forwarded, v_headers ->> 'x-real-ip', ''), ',', 1)), '');
  v_email text := coalesce(nullif(lower(btrim(p_email)), ''), nullif(lower(btrim(coalesce(auth.jwt() ->> 'email', ''))), ''));
  v_keys text[] := array[]::text[];
  v_key text;
  v_count integer;
  v_window timestamptz := date_trunc('hour', now());
  v_id uuid;
begin
  if v_email is null then raise exception 'EMAIL_NEEDED'; end if;
  if v_ip is not null then
    v_keys := array_append(v_keys, 'ip:' || encode(sha256(convert_to(v_ip, 'UTF8')), 'hex'));
  end if;
  v_keys := array_append(v_keys, 'email:' || encode(sha256(convert_to(v_email, 'UTF8')), 'hex'));

  delete from public.report_rate_limits where window_started_at < now() - interval '2 hours';
  for v_key in select unnest(v_keys) order by 1 loop
    insert into public.report_rate_limits (sender_key, window_started_at, message_count, updated_at)
    values (v_key, v_window, 1, now())
    on conflict (sender_key, window_started_at)
    do update set message_count = public.report_rate_limits.message_count + 1, updated_at = now()
    returning message_count into v_count;
    if v_count > 3 then raise exception 'TOO_MANY_REPORTS'; end if;
  end loop;

  insert into public.reports (type, message, email, user_id) values (p_type, p_message, v_email, auth.uid()) returning id into v_id;
  return v_id;
end $$;

-- True if this person can open their dashboard, and so can read a reply there. Everyone else is answered by email.
create function public.can_be_answered(p_user uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles r join public.profiles p on p.user_id = r.user_id
    where r.user_id = p_user and r.role in ('student', 'mentor', 'school') and not p.suspended)
$$;

create function public.case_owner(p_source text, p_id uuid) returns uuid
language sql stable security definer set search_path = public as $$
  select case p_source when 'message' then (select user_id from public.reports where id = p_id)
    when 'report' then (select reporter_id from public.live_concerns where id = p_id) end
$$;

create function public.admin_reply_case(p_source text, p_id uuid, p_body text) returns void
language plpgsql security definer set search_path = public as $$
declare v_user uuid := public.case_owner(p_source, p_id);
begin
  if not public.has_role(auth.uid(), 'admin') then raise exception 'NOT_ALLOWED' using errcode = '42501'; end if;
  if char_length(btrim(coalesce(p_body, ''))) not between 1 and 2000 then raise exception 'INVALID_REPLY'; end if;
  if v_user is null or not public.can_be_answered(v_user) then raise exception 'REPLY_BY_EMAIL'; end if;
  insert into public.case_replies (message_id, concern_id, from_admin, by_id, by_email, body)
  values (case when p_source = 'message' then p_id end, case when p_source = 'report' then p_id end, true, auth.uid(),
    (select email from public.profiles where user_id = auth.uid()), btrim(p_body));
  -- An answered message is no longer new. The tracking keeps the change.
  if p_source = 'message' then update public.reports set status = 'in_progress' where id = p_id and status = 'new';
  else update public.live_concerns set status = 'in_progress' where id = p_id and status = 'new'; end if;
  perform public.live_notify(array[v_user], 'You have a new message from Opportunities Unlock.', '/dashboard?section=messages');
end $$;

create function public.reply_to_case(p_source text, p_id uuid, p_body text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'NOT_SIGNED_IN' using errcode = '28000'; end if;
  if public.case_owner(p_source, p_id) is distinct from auth.uid() or not public.can_be_answered(auth.uid()) then
    raise exception 'NOT_ALLOWED' using errcode = '42501';
  end if;
  if char_length(btrim(coalesce(p_body, ''))) not between 1 and 2000 then raise exception 'INVALID_REPLY'; end if;
  if (select count(*) from public.case_replies where by_id = auth.uid() and created_at > now() - interval '1 day') >= 30 then
    raise exception 'TOO_MANY_REPLIES';
  end if;
  insert into public.case_replies (message_id, concern_id, from_admin, by_id, by_email, body)
  values (case when p_source = 'message' then p_id end, case when p_source = 'report' then p_id end, false, auth.uid(),
    (select email from public.profiles where user_id = auth.uid()), btrim(p_body));
  -- Back to new, even if it was resolved, so that an administrator sees it.
  if p_source = 'message' then update public.reports set status = 'new' where id = p_id and status <> 'new';
  else update public.live_concerns set status = 'new' where id = p_id and status <> 'new'; end if;
end $$;

-- A person's own messages and the answers. It never says which administrator answered.
create function public.my_messages() returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(to_jsonb(m) order by m.latest desc), '[]'::jsonb) from (
    select c.source, c.id, c.kind, c.body, c.created_at, r.replies, greatest(c.created_at, r.latest) as latest
    from (
      select 'message' as source, id, type::text as kind, message as body, created_at from public.reports where user_id = auth.uid()
      union all select 'report', id, kind, body, created_at from public.live_concerns where reporter_id = auth.uid()
    ) c cross join lateral (
      select max(x.created_at) as latest, coalesce(jsonb_agg(jsonb_build_object('id', x.id, 'from_admin', x.from_admin, 'body', x.body,
        'at', x.created_at, 'unread', x.from_admin and x.read_at is null) order by x.id), '[]'::jsonb) as replies
      from public.case_replies x where (c.source = 'message' and x.message_id = c.id) or (c.source = 'report' and x.concern_id = c.id)
    ) r
    where public.can_be_answered(auth.uid())
    order by greatest(c.created_at, r.latest) desc limit 100) m
$$;

create function public.read_my_messages() returns void
language sql security definer set search_path = public as $$
  update public.case_replies x set read_at = now()
  where x.from_admin and x.read_at is null and (
    x.message_id in (select id from public.reports where user_id = auth.uid())
    or x.concern_id in (select id from public.live_concerns where reporter_id = auth.uid()))
$$;

create function public.case_reply_list(p_message uuid, p_concern uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', x.id, 'from_admin', x.from_admin, 'body', x.body, 'at', x.created_at,
    'by', x.by_email, 'read_at', x.read_at) order by x.id), '[]'::jsonb)
  from public.case_replies x where x.message_id = p_message or x.concern_id = p_concern
$$;

-- As before, with the replies, whether the person can be answered in the site, and what kind of account they have.
create or replace function public.admin_list_cases(p_source text) returns jsonb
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
      from (select * from public.reports order by status = 'resolved', created_at desc limit 1000) r);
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
    from (select * from public.live_concerns order by status = 'resolved', created_at desc limit 1000) c);
end $$;

revoke execute on function public.can_be_answered(uuid), public.case_owner(text, uuid), public.case_reply_list(uuid, uuid),
  public.admin_reply_case(text, uuid, text), public.reply_to_case(text, uuid, text), public.my_messages(), public.read_my_messages()
  from public, anon, authenticated;
grant execute on function public.admin_reply_case(text, uuid, text), public.reply_to_case(text, uuid, text), public.my_messages(),
  public.read_my_messages() to authenticated, service_role;
notify pgrst, 'reload schema';
