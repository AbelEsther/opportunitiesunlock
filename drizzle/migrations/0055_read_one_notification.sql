-- Opening one notification marks that one as read, on every device. Nobody can mark someone else's.
create function public.live_read_notice(p_id uuid) returns void language sql security definer set search_path = public as $$
  update public.live_notices set read_at = now() where id = p_id and user_id = auth.uid() and read_at is null
$$;
revoke all on function public.live_read_notice(uuid) from public, anon;
grant execute on function public.live_read_notice(uuid) to authenticated;
notify pgrst, 'reload schema';
