-- The name an administrator is known by, shown under their picture in place of their email. Only they read it here.
create table public.admin_names (
  user_id uuid primary key references public.profiles(user_id) on delete cascade,
  name text not null constraint admin_names_name check (name = btrim(name) and char_length(name) between 2 and 60 and position('@' in name) = 0),
  updated_at timestamptz not null default now()
);
alter table public.admin_names enable row level security;
revoke all on public.admin_names from public, anon, authenticated;
grant all on public.admin_names to service_role;

create function public.set_admin_name(p_name text) returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'NOT_SIGNED_IN' using errcode = '28000'; end if;
  if not exists (select 1 from public.user_roles where user_id = auth.uid() and role = 'admin') or not public.account_is_active(auth.uid()) then
    raise exception 'NOT_ALLOWED' using errcode = '42501';
  end if;
  insert into public.admin_names (user_id, name) values (auth.uid(), btrim(p_name)) on conflict (user_id) do update set name = excluded.name, updated_at = now();
end $$;
revoke execute on function public.set_admin_name(text) from public, anon;
grant execute on function public.set_admin_name(text) to authenticated, service_role;

-- As before, with the administrator's name.
create or replace function public.my_picture() returns jsonb language plpgsql stable security definer set search_path = public as $$
declare v_school uuid := public.my_logo_school(); v text; v_name text;
begin
  if auth.uid() is null then raise exception 'NOT_SIGNED_IN' using errcode = '28000'; end if;
  select n.name into v_name from public.admin_names n join public.user_roles r on r.user_id = n.user_id and r.role = 'admin' where n.user_id = auth.uid();
  if v_school is not null then select image into v from public.school_logos where school_id = v_school;
  else select image into v from public.profile_pictures where user_id = auth.uid(); end if;
  if v is not null then return jsonb_build_object('image', v, 'own', true, 'name', v_name); end if;
  if v_school is null then select photo into v from public.mentor_applications a join public.mentors m on m.user_id = a.user_id where a.user_id = auth.uid(); end if;
  return jsonb_build_object('image', v, 'own', false, 'name', v_name);
end $$;
notify pgrst, 'reload schema';
