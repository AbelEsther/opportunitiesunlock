-- Lets a linked mentor see when a student's study week is about to end with sessions unfinished.
-- Apply this once, exactly as it is, as a new migration, after study-progress.sql. It replaces one function and
-- changes no tables. Unfinished sessions from earlier weeks count in the current week, because they move there.

drop function public.mentor_plans();

create function public.mentor_plans() returns table (
  student_id uuid, week integer, weeks integer, week_done integer, week_total integer, done integer, total integer,
  updated_at timestamptz, days_left integer
) language sql stable security definer set search_path = public as $$
  select x.student_id, x.week, x.weeks,
    count(*) filter (where (slot ->> 'week')::integer = x.week and slot ->> 'done' = 'true')::integer,
    count(*) filter (where (slot ->> 'week')::integer = x.week
      or ((slot ->> 'week')::integer < x.week and slot ->> 'done' is distinct from 'true'))::integer,
    count(*) filter (where slot ->> 'done' = 'true')::integer,
    count(slot)::integer, x.updated_at,
    -- 0 on the last day of the week. Below 0 once the whole plan is over.
    x.starts + x.week * 7 - 1 - x.today
  from (
    select p.student_id, p.updated_at, p.data #> '{plan,slots}' as slots, (p.data #>> '{plan,weeks}')::integer as weeks,
      (p.data #>> '{plan,startDate}')::date as starts, (now() at time zone 'Africa/Lagos')::date as today,
      least((p.data #>> '{plan,weeks}')::integer, greatest(1,
        ((now() at time zone 'Africa/Lagos')::date - (p.data #>> '{plan,startDate}')::date) / 7 + 1)) as week
    from public.study_progress p join public.students s on s.user_id = p.student_id
    where s.mentor_id = auth.uid() and s.consent_status <> 'pending' and public.is_active_mentor(auth.uid())
      and public.account_is_active(s.user_id) and jsonb_typeof(p.data #> '{plan,slots}') = 'array'
      and p.data #>> '{plan,startDate}' ~ '^\d{4}-\d{2}-\d{2}$' and p.data #>> '{plan,weeks}' ~ '^\d{1,3}$'
  ) x left join lateral jsonb_array_elements(x.slots) slot on slot ->> 'week' ~ '^\d{1,3}$'
  group by x.student_id, x.week, x.weeks, x.updated_at, x.starts, x.today
$$;

revoke execute on function public.mentor_plans() from public, anon;
grant execute on function public.mentor_plans() to authenticated, service_role;
notify pgrst, 'reload schema';
