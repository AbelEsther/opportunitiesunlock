-- Saves each student's study plan and scores to their account, so they are there on any phone or computer.
-- Apply this once, exactly as it is, as a new migration. It adds one table and four functions, and changes nothing.
-- Results also go into study_results, as before. The saved tutor lesson and My Notes are never sent here.

create table public.study_progress (
  student_id uuid primary key references public.students(user_id) on delete cascade,
  data jsonb not null check (jsonb_typeof(data) = 'object' and octet_length(data::text) <= 2000000),
  -- Goes up by one with every save, so that two phones cannot overwrite each other without noticing.
  version integer not null default 1,
  updated_at timestamptz not null default now()
);
-- Closed on purpose: only the functions below read or write it.
revoke all on public.study_progress from public, anon, authenticated;
grant all on public.study_progress to service_role;
alter table public.study_progress enable row level security;

create function public.load_progress() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare v public.study_progress%rowtype;
begin
  if auth.uid() is null or not public.has_role(auth.uid(), 'student') then
    raise exception 'NOT_ALLOWED' using errcode = '42501';
  end if;
  select * into v from public.study_progress where student_id = auth.uid();
  if not found then return jsonb_build_object('version', 0, 'data', null); end if;
  return jsonb_build_object('version', v.version, 'data', v.data);
end $$;

-- p_version is the version this phone last saw. If another phone has saved since, nothing is written.
create function public.save_progress(p_data jsonb, p_version integer) returns integer
language plpgsql security definer set search_path = public as $$
declare v_version integer;
begin
  if auth.uid() is null or not public.has_role(auth.uid(), 'student') then
    raise exception 'NOT_ALLOWED' using errcode = '42501';
  end if;
  if p_data is null or p_version is null or p_data ? 'lesson' or p_data ? 'notes' then raise exception 'INVALID_PROGRESS'; end if;
  -- A plan with an impossible date is refused here, so that it can never stop a mentor's page from loading.
  perform (p_data #>> '{plan,startDate}')::date, (p_data #>> '{plan,weeks}')::integer;
  if p_version = 0 then
    insert into public.study_progress (student_id, data) values (auth.uid(), p_data)
    on conflict do nothing returning version into v_version;
  else
    update public.study_progress set data = p_data, version = version + 1, updated_at = now()
    where student_id = auth.uid() and version = p_version returning version into v_version;
  end if;
  if v_version is null then raise exception 'PROGRESS_CHANGED'; end if;
  return v_version;
end $$;

-- The student deletes their own saved work. Other phones then start empty too.
create function public.delete_progress() returns integer
language plpgsql security definer set search_path = public as $$
declare v_version integer;
begin
  if auth.uid() is null or not public.has_role(auth.uid(), 'student') then
    raise exception 'NOT_ALLOWED' using errcode = '42501';
  end if;
  delete from public.study_results where student_id = auth.uid();
  insert into public.study_progress (student_id, data) values (auth.uid(), '{}'::jsonb)
  on conflict (student_id) do update set data = '{}'::jsonb, version = study_progress.version + 1, updated_at = now()
  returning version into v_version;
  return v_version;
end $$;

-- For an approved mentor: how far each linked student is with their plan. Scores come from study_results.
create function public.mentor_plans() returns table (
  student_id uuid, week integer, weeks integer, week_done integer, week_total integer, done integer, total integer, updated_at timestamptz
) language sql stable security definer set search_path = public as $$
  select x.student_id, x.week, x.weeks,
    count(*) filter (where (slot ->> 'week')::integer = x.week and slot ->> 'done' = 'true')::integer,
    count(*) filter (where (slot ->> 'week')::integer = x.week)::integer,
    count(*) filter (where slot ->> 'done' = 'true')::integer,
    count(slot)::integer, x.updated_at
  from (
    select p.student_id, p.updated_at, p.data #> '{plan,slots}' as slots, (p.data #>> '{plan,weeks}')::integer as weeks,
      least((p.data #>> '{plan,weeks}')::integer, greatest(1,
        ((now() at time zone 'Africa/Lagos')::date - (p.data #>> '{plan,startDate}')::date) / 7 + 1)) as week
    from public.study_progress p join public.students s on s.user_id = p.student_id
    where s.mentor_id = auth.uid() and s.consent_status <> 'pending' and public.is_active_mentor(auth.uid())
      and public.account_is_active(s.user_id) and jsonb_typeof(p.data #> '{plan,slots}') = 'array'
      and p.data #>> '{plan,startDate}' ~ '^\d{4}-\d{2}-\d{2}$' and p.data #>> '{plan,weeks}' ~ '^\d{1,3}$'
  ) x left join lateral jsonb_array_elements(x.slots) slot on slot ->> 'week' ~ '^\d{1,3}$'
  group by x.student_id, x.week, x.weeks, x.updated_at
$$;

revoke execute on function public.load_progress(), public.save_progress(jsonb, integer), public.delete_progress(),
  public.mentor_plans() from public, anon;
grant execute on function public.load_progress(), public.save_progress(jsonb, integer), public.delete_progress(),
  public.mentor_plans() to authenticated, service_role;
notify pgrst, 'reload schema';
