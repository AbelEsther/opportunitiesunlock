-- Lets people attach up to three pictures to a "Wrong question" or "Technical problem" message on the Contact page.
-- Apply this once, exactly as it is, as a new migration. It adds one table and one function, and changes nothing else.
-- The browser makes each picture smaller and removes its hidden details, such as place, before it is sent.

create table public.report_pictures (
  id uuid primary key default gen_random_uuid(),
  report_id uuid not null references public.reports(id) on delete cascade,
  position smallint not null check (position between 1 and 3),
  -- A JPEG as a data address. /9j/ is how every JPEG begins.
  picture text not null check (
    octet_length(picture) <= 900000 and picture ~ '^data:image/jpeg;base64,/9j/[A-Za-z0-9+/]+={0,2}$'
  ),
  unique (report_id, position)
);
revoke all on public.report_pictures from public, anon, authenticated;
grant select on public.report_pictures to authenticated;
grant all on public.report_pictures to service_role;
alter table public.report_pictures enable row level security;
create policy "Admins read report pictures" on public.report_pictures for select to authenticated
  using ((select public.has_role((select auth.uid()), 'admin'::public.app_role)));

-- The message goes through submit_report, so its limit of three an hour covers pictures too.
create function public.submit_report_with_pictures(
  p_type public.report_type, p_message text, p_pictures text[], p_email text default null
) returns uuid
language plpgsql security definer set search_path = public as $$
declare v_id uuid;
begin
  if p_type not in ('wrong_question', 'technical_problem') or coalesce(cardinality(p_pictures), 0) not between 1 and 3 then
    raise exception 'INVALID_PICTURES';
  end if;
  v_id := public.submit_report(p_type, p_message, p_email);
  insert into public.report_pictures (report_id, position, picture)
  select v_id, place, item from unnest(p_pictures) with ordinality as t(item, place);
  return v_id;
end $$;
revoke execute on function public.submit_report_with_pictures(public.report_type, text, text[], text) from public;
grant execute on function public.submit_report_with_pictures(public.report_type, text, text[], text)
  to anon, authenticated, service_role;
notify pgrst, 'reload schema';
