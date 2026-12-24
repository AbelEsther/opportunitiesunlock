-- When someone writes to us from the contact page without logging in, and has an account with the same verified email or makes one
-- later, the message moves into that account. Administrators then see their name and answer inside the website.
-- A concern about a person is left out on purpose: it is answered by email only, because an account may be open in front of the
-- person it is about. Apply this once, exactly as it is, as a new migration, after mentor-asks.sql.

-- Set when a message was matched by its email. Anyone can type an email address there, so both sides are told how it arrived.
alter table public.reports add column linked_at timestamptz;
create index reports_unlinked_email_idx on public.reports (lower(email)) where user_id is null;

-- The account with this verified email, if it is a student, mentor or school.
create function public.account_for_email(p_email text) returns uuid language sql stable security definer set search_path = public as $$
  select u.id from auth.users u join public.user_roles r on r.user_id = u.id and r.role in ('student', 'mentor', 'school')
  where p_email is not null and lower(u.email) = lower(btrim(p_email)) and u.email_confirmed_at is not null limit 1
$$;
create function public.link_new_report() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.user_id is null and new.type <> 'concern_about_person' then
    new.user_id := public.account_for_email(new.email);
    if new.user_id is not null then new.linked_at := now(); end if;
  end if;
  return new;
end $$;
create trigger reports_link before insert on public.reports for each row execute function public.link_new_report();
create function public.link_old_reports() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.role in ('student', 'mentor', 'school') then
    update public.reports r set user_id = new.user_id, linked_at = now() from auth.users u
    where u.id = new.user_id and u.email_confirmed_at is not null and r.user_id is null and r.type <> 'concern_about_person' and lower(r.email) = lower(u.email);
  end if;
  return null;
end $$;
create trigger user_roles_link_reports after insert on public.user_roles for each row execute function public.link_old_reports();

-- The messages that are waiting already.
update public.reports r set user_id = public.account_for_email(r.email), linked_at = now()
where r.user_id is null and r.type <> 'concern_about_person' and public.account_for_email(r.email) is not null;

-- As before, and now they say when a message was matched by its email.
do $do$
declare v text := pg_get_functiondef('public.admin_full_cases(text, uuid)'::regprocedure); n text;
begin
  n := replace(v, '''sender'', r.email,', '''sender'', r.email, ''linked'', r.linked_at is not null,');
  if n = v then raise exception 'Not changed: admin_full_cases'; end if;
  execute n;
end $do$;
create or replace function public.my_messages() returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(to_jsonb(m) order by m.latest desc), '[]'::jsonb) from (
    select c.source, c.id, c.kind, c.body, c.created_at, c.linked, r.replies, greatest(c.created_at, r.latest) as latest
    from (
      select 'message' as source, id, type::text as kind, message as body, created_at, linked_at is not null as linked from public.reports where user_id = auth.uid()
      union all select 'report', id, kind, body, created_at, false from public.live_concerns where reporter_id = auth.uid()
    ) c cross join lateral (
      select max(x.created_at) as latest, coalesce(jsonb_agg(jsonb_build_object('id', x.id, 'from_admin', x.from_admin, 'body', x.body,
        'at', x.created_at, 'unread', x.from_admin and x.read_at is null) order by x.id), '[]'::jsonb) as replies
      from public.case_replies x where (c.source = 'message' and x.message_id = c.id) or (c.source = 'report' and x.concern_id = c.id)
    ) r
    where public.can_be_answered(auth.uid())
    order by greatest(c.created_at, r.latest) desc limit 100) m
$$;

revoke execute on function public.account_for_email(text), public.link_new_report(), public.link_old_reports() from public, anon, authenticated;
notify pgrst, 'reload schema';
