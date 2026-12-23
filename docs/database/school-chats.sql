-- The admins of a school or organisation can read the chats inside their own group, to keep people safe.
-- They see only what was written while the people were in that group, and each time one opens a chat it is recorded.
-- Apply this once, exactly as it is, as a new migration, after groups-and-chats.sql.

-- The group the writer was in when they wrote. Null means Opportunities Unlock, or before this file was applied.
alter table public.chat_messages add column school_id uuid references public.schools(id) on delete set null;
create index chat_messages_school_idx on public.chat_messages (school_id, chat_id, id desc) where school_id is not null;

create function public.stamp_chat_group() returns trigger language plpgsql security definer set search_path = public as $$
begin
  new.school_id := (select x.school_id from public.chat_people(new.sender) x where x.kind <> 'admin' limit 1);
  return new;
end $$;
create trigger chat_messages_group before insert on public.chat_messages for each row execute function public.stamp_chat_group();

-- The group this person runs, or an error.
create function public.my_chat_group() returns uuid language plpgsql stable security definer set search_path = public as $$
declare v_id uuid;
begin
  select x.school_id into v_id from public.chat_me() x where x.kind = 'school';
  if v_id is null then raise exception 'NOT_ALLOWED' using errcode = '42501'; end if;
  return v_id;
end $$;

-- Not chats with Opportunities Unlock, chats between the two admins, or the reader's own, which are in their Messages.
create function public.school_may_read(c public.chats) returns boolean language sql stable security definer set search_path = public as $$
  select c.b is not null and auth.uid() not in (c.a, c.b)
    and not exists (select 1 from public.user_roles r where r.role = 'admin' and r.user_id in (c.a, c.b))
$$;

create function public.school_chats() returns jsonb language plpgsql stable security definer set search_path = public as $$
declare v_school uuid := public.my_chat_group();
begin
  return (select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'number', c.number, 'a', public.chat_name(c.a), 'b', public.chat_name(c.b),
      'a_kind', ra.role, 'b_kind', rb.role, 'group', (select name from public.schools where id = v_school),
      'last_at', c.last_here, 'messages', c.messages, 'stopped', c.stopped_by is not null) order by c.last_here desc), '[]'::jsonb)
    from (select x.*, w.last_here, w.messages from public.chats x
      join (select m.chat_id, max(m.created_at) as last_here, count(*) as messages from public.chat_messages m where m.school_id = v_school group by m.chat_id) w on w.chat_id = x.id
      where public.school_may_read(x) order by w.last_here desc limit 500) c
    left join public.user_roles ra on ra.user_id = c.a left join public.user_roles rb on rb.user_id = c.b);
end $$;

create function public.school_read_chat(p_chat uuid) returns jsonb language plpgsql security definer set search_path = public as $$
declare v_school uuid := public.my_chat_group(); c public.chats;
begin
  select * into c from public.chats where id = p_chat;
  if c.id is null or not public.school_may_read(c) or not exists (select 1 from public.chat_messages where chat_id = c.id and school_id = v_school) then
    raise exception 'NOT_ALLOWED' using errcode = '42501';
  end if;
  if not exists (select 1 from public.admin_log where actor_id = auth.uid() and action = 'chat_read' and target_id = p_chat and at > now() - interval '30 minutes') then
    perform public.write_log('chat_read', p_chat, '{}'::jsonb, 'chat ' || c.number || ', between ' || coalesce(public.log_label(c.a), 'someone') || ' and '
      || coalesce(public.log_label(c.b), 'someone') || ', for ' || (select name from public.schools where id = v_school));
  end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('id', m.id, 'body', m.body, 'at', m.created_at, 'who', public.chat_name(m.sender), 'first', m.sender is not distinct from c.a) order by m.id), '[]'::jsonb)
    from (select * from public.chat_messages where chat_id = c.id and school_id = v_school order by id desc limit 1000) m);
end $$;

revoke execute on function public.stamp_chat_group(), public.my_chat_group(), public.school_may_read(public.chats), public.school_chats(), public.school_read_chat(uuid)
  from public, anon, authenticated;
grant execute on function public.school_chats(), public.school_read_chat(uuid) to authenticated, service_role;
notify pgrst, 'reload schema';
