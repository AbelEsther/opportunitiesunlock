-- How long a mentor would like to mentor for, asked at mentor registration, whoever they will mentor with.
-- Apply this once, exactly as it is, as a new migration. It adds one table and two functions, and changes nothing else.
create table public.mentoring_times (
  user_id uuid primary key references auth.users(id) on delete cascade,
  how_long text not null check (how_long in ('3m', '6m', '12m', 'more', 'unsure')),
  updated_at timestamptz not null default now()
);
-- Closed on purpose: only the functions below read or write it.
alter table public.mentoring_times enable row level security;
revoke all on public.mentoring_times from public, anon, authenticated;
grant all on public.mentoring_times to service_role;

-- Sent just before their application, or before they join their school. Only for themselves.
create function public.save_mentoring_time(p_time text) returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'NOT_SIGNED_IN' using errcode = '28000'; end if;
  if not exists (select 1 from auth.users where id = auth.uid() and email_confirmed_at is not null) then raise exception 'EMAIL_NOT_VERIFIED'; end if;
  if exists (select 1 from public.profiles where user_id = auth.uid() and suspended) then raise exception 'ACCOUNT_SUSPENDED'; end if;
  if p_time is null or p_time not in ('3m', '6m', '12m', 'more', 'unsure') then raise exception 'INVALID_MENTORING_TIME'; end if;
  insert into public.mentoring_times as t (user_id, how_long) values (auth.uid(), p_time)
  on conflict (user_id) do update set how_long = excluded.how_long, updated_at = now();
end $$;

-- Administrators get every mentor's answer. The admins of a school get only those of its own mentors. Nobody else gets any.
create function public.mentor_times() returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_object_agg(t.user_id, t.how_long), '{}'::jsonb)
  from public.mentoring_times t join public.mentors m on m.user_id = t.user_id
  where coalesce(public.has_role(auth.uid(), 'admin'), false)
    or (public.account_is_active(auth.uid()) and exists (select 1 from public.school_teachers s
      where s.mentor_id = t.user_id and s.status <> 'removed' and s.school_id = public.my_open_school()))
$$;

revoke execute on function public.save_mentoring_time(text), public.mentor_times() from public, anon, authenticated;
grant execute on function public.save_mentoring_time(text), public.mentor_times() to authenticated, service_role;
notify pgrst, 'reload schema';
