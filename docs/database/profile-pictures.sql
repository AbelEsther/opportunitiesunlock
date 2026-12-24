-- A picture for each person, and a logo for each school or organisation. Shown at the top of their own menu and on My details.
-- A student's picture is only ever sent to that student. A mentor's is on the card that students of their group already see.
create table public.profile_pictures (
  user_id uuid primary key references public.profiles(user_id) on delete cascade,
  image text not null constraint profile_pictures_photo check (octet_length(image) <= 250000 and image ~ '^data:image/jpeg;base64,/9j/[A-Za-z0-9+/]+={0,2}$'),
  updated_at timestamptz not null default now()
);
create table public.school_logos (
  school_id uuid primary key references public.schools(id) on delete cascade,
  image text not null constraint school_logos_photo check (octet_length(image) <= 250000 and image ~ '^data:image/jpeg;base64,/9j/[A-Za-z0-9+/]+={0,2}$'),
  updated_at timestamptz not null default now()
);
alter table public.profile_pictures enable row level security;
alter table public.school_logos enable row level security;
revoke all on public.profile_pictures, public.school_logos from public, anon, authenticated;
grant all on public.profile_pictures, public.school_logos to service_role;

-- The school this person is an admin of, whether or not it is switched on yet.
create function public.my_logo_school() returns uuid language sql stable security definer set search_path = public as $$
  select id from public.schools where owner_id = public.my_school_owner() and exists (select 1 from public.user_roles where user_id = auth.uid() and role = 'school')
$$;
revoke execute on function public.my_logo_school() from public, anon, authenticated;

-- `own` is false for the photo a mentor sent with their application, which stays when their own picture is removed.
create function public.my_picture() returns jsonb language plpgsql stable security definer set search_path = public as $$
declare v_school uuid := public.my_logo_school(); v text;
begin
  if auth.uid() is null then raise exception 'NOT_SIGNED_IN' using errcode = '28000'; end if;
  if v_school is not null then select image into v from public.school_logos where school_id = v_school;
  else select image into v from public.profile_pictures where user_id = auth.uid(); end if;
  if v is not null then return jsonb_build_object('image', v, 'own', true); end if;
  if v_school is null then select photo into v from public.mentor_applications a join public.mentors m on m.user_id = a.user_id where a.user_id = auth.uid(); end if;
  return jsonb_build_object('image', v, 'own', false);
end $$;

-- Null takes it away.
create function public.set_my_picture(p_image text) returns void language plpgsql security definer set search_path = public as $$
declare v_school uuid := public.my_logo_school();
begin
  if auth.uid() is null then raise exception 'NOT_SIGNED_IN' using errcode = '28000'; end if;
  if not public.account_is_active(auth.uid()) then raise exception 'ACCOUNT_SUSPENDED'; end if;
  if v_school is not null then
    if p_image is null then delete from public.school_logos where school_id = v_school;
    else insert into public.school_logos (school_id, image) values (v_school, p_image) on conflict (school_id) do update set image = excluded.image, updated_at = now(); end if;
    perform public.write_log('picture', v_school);
  else
    if p_image is null then delete from public.profile_pictures where user_id = auth.uid();
    else insert into public.profile_pictures (user_id, image) values (auth.uid(), p_image) on conflict (user_id) do update set image = excluded.image, updated_at = now(); end if;
    -- Students see a mentor's picture, so a change is in the activity log.
    if exists (select 1 from public.mentors where user_id = auth.uid()) then perform public.write_log('picture', auth.uid()); end if;
  end if;
end $$;
revoke execute on function public.my_picture(), public.set_my_picture(text) from public, anon;
grant execute on function public.my_picture(), public.set_my_picture(text) to authenticated, service_role;

-- As before, with the mentor's own picture first. A school's teacher, who sent no application, gets a card once they add one.
create or replace function public.mentor_cards(p_ids uuid[]) returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', m.user_id, 'name', m.full_name, 'subjects', m.subjects, 'bio', m.bio, 'photo', coalesce(i.image, a.photo))), '[]'::jsonb)
  from public.mentors m left join public.mentor_applications a on a.user_id = m.user_id left join public.profile_pictures i on i.user_id = m.user_id
  where coalesce(i.image, a.photo) is not null
    and m.user_id = any (p_ids[1:100]) and (m.user_id = auth.uid() or (public.is_active_mentor(m.user_id) and public.live_is_student()
    and exists (select 1 from public.students st where st.user_id = auth.uid()
      and (st.mentor_id = m.user_id or st.school_id is not distinct from public.mentor_school(m.user_id)))))
$$;
notify pgrst, 'reload schema';
