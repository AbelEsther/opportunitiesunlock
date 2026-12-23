-- Makes it harder for someone who does not run a school to register one, and stops a new school being switched on
-- until an administrator has recorded that they checked it. Apply this once, exactly as it is, as a new migration.
-- Schools that are already active or paused are not affected.

alter table public.schools
  add column address text,
  add column school_phone text,
  add column website text,
  add column approval_number text,
  -- When the person ticked that they may register the school.
  add column declared_at timestamptz,
  add column check_needed boolean not null default true;
update public.schools set check_needed = false where status <> 'pending';

-- Kept apart from the schools table, because a school can read its own row there.
create table public.school_checks (
  school_id uuid primary key references public.schools(id) on delete cascade,
  by_id uuid references auth.users(id) on delete set null,
  by_email text,
  created_at timestamptz not null default now()
);
revoke all on public.school_checks from public, anon, authenticated;
grant all on public.school_checks to service_role;
alter table public.school_checks enable row level security;

create function public.need_school_check() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.status = 'active' and old.status <> 'active' and new.check_needed
    and not exists (select 1 from public.school_checks where school_id = new.id) then
    raise exception 'SCHOOL_NOT_CHECKED';
  end if;
  return new;
end $$;
create trigger schools_need_check before update on public.schools for each row execute function public.need_school_check();

create function public.admin_check_school(p_school_id uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.has_role(auth.uid(), 'admin') then raise exception 'NOT_ALLOWED' using errcode = '42501'; end if;
  insert into public.school_checks (school_id, by_id, by_email)
  select id, auth.uid(), (select email from public.profiles where user_id = auth.uid()) from public.schools where id = p_school_id
  on conflict do nothing;
end $$;

create function public.admin_school_checks() returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.has_role(auth.uid(), 'admin') then raise exception 'NOT_ALLOWED' using errcode = '42501'; end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('id', school_id, 'by', by_email, 'at', created_at)), '[]'::jsonb) from public.school_checks);
end $$;

-- The older function stays for its own checks, but only the new one below can be called from the website.
revoke execute on function public.register_school(text, text, text, text, text, text) from authenticated;

create function public.register_checked_school(p jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_address text := btrim(coalesce(p ->> 'address', '')); v_phone text := btrim(coalesce(p ->> 'school_phone', ''));
  v_website text := nullif(btrim(coalesce(p ->> 'website', '')), ''); v_number text := nullif(btrim(coalesce(p ->> 'approval_number', '')), '');
begin
  if coalesce(p ->> 'contact_role', '') not in ('Owner or proprietor', 'Principal or head teacher', 'Vice principal', 'School administrator') then
    raise exception 'SCHOOL_LEADERS_ONLY';
  end if;
  if (p ->> 'declared') is distinct from 'true' then raise exception 'SCHOOL_NOT_DECLARED'; end if;
  if length(v_address) not between 5 and 200 then raise exception 'INVALID_ADDRESS'; end if;
  if v_phone !~ '^\+?[0-9][0-9 \-]{6,18}$' then raise exception 'INVALID_PHONE'; end if;
  if regexp_replace(v_phone, '\D', '', 'g') = regexp_replace(coalesce(p ->> 'phone', ''), '\D', '', 'g') then raise exception 'SAME_PHONE'; end if;
  if length(v_website) > 200 or length(v_number) > 60 then raise exception 'INVALID_SCHOOL_DETAILS'; end if;
  perform public.register_school(p ->> 'name', p ->> 'town', p ->> 'state', p ->> 'contact_name', p ->> 'contact_role', p ->> 'phone');
  update public.schools set address = v_address, school_phone = v_phone, website = v_website, approval_number = v_number, declared_at = now()
  where owner_id = auth.uid();
end $$;

revoke execute on function public.need_school_check(), public.admin_check_school(uuid), public.admin_school_checks(),
  public.register_checked_school(jsonb) from public, anon, authenticated;
grant execute on function public.admin_check_school(uuid), public.admin_school_checks(), public.register_checked_school(jsonb) to authenticated, service_role;
notify pgrst, 'reload schema';
