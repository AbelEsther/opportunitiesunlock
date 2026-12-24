-- An administrator can change a decision: back to pending from approved or rejected, and an approved school to rejected.
-- Approving, and rejecting a student or mentor, already work from any status. The activity log records each change.
-- Apply this once, exactly as it is, as a new migration, after extra-time.sql.

-- Back to waiting. Links with a school or mentor stay, so approving again puts everything back as it was, but nothing
-- that needs approval works until then.
create function public.admin_set_pending(p_kind text, p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare v_old text;
begin
  if not public.has_role(auth.uid(), 'admin') then raise exception 'NOT_ALLOWED' using errcode = '42501'; end if;
  if p_kind = 'student' then
    select review_status into v_old from public.students where user_id = p_id for update;
    if not found then raise exception 'NOT_FOUND'; end if;
    if v_old = 'pending' then return; end if;
    update public.students set review_status = 'pending', review_note = null, reviewed_at = null, reviewed_by = null where user_id = p_id;
    perform public.live_notify(array[p_id], 'We are checking your account again. The answer will appear on your dashboard.', '/dashboard');
  elsif p_kind = 'mentor' then
    -- A school decides about its own teachers.
    if exists (select 1 from public.school_teachers where mentor_id = p_id) then raise exception 'INVALID_DECISION'; end if;
    select status::text into v_old from public.mentors where user_id = p_id for update;
    if not found then raise exception 'NOT_FOUND'; end if;
    if v_old = 'pending' then return; end if;
    update public.mentors set status = 'pending', review_note = null, reviewed_at = null, reviewed_by = null where user_id = p_id;
    perform public.live_notify(array[p_id], 'We are looking at your mentor application again. The answer will appear on this website.', '/become-a-mentor');
  elsif p_kind = 'school' then
    update public.schools set status = 'pending', rejected_at = null, review_note = null where id = p_id;
    if not found then raise exception 'NOT_FOUND'; end if;
  else
    raise exception 'INVALID_DECISION';
  end if;
end $$;

-- As before, and also for a school that was approved. Its teachers lose access to its students, as when it is paused.
create or replace function public.admin_reject_school(p_school_id uuid, p_note text default null) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.has_role(auth.uid(), 'admin') then raise exception 'NOT_ALLOWED' using errcode = '42501'; end if;
  if length(coalesce(p_note, '')) > 1000 then raise exception 'INVALID_NOTE'; end if;
  update public.schools set status = 'pending', rejected_at = now(), review_note = nullif(btrim(coalesce(p_note, '')), '') where id = p_school_id;
  if not found then raise exception 'NOT_FOUND'; end if;
end $$;

revoke execute on function public.admin_set_pending(text, uuid) from public, anon;
grant execute on function public.admin_set_pending(text, uuid) to authenticated, service_role;
notify pgrst, 'reload schema';
