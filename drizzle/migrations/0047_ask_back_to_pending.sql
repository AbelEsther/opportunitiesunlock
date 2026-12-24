-- An offer of places that was accepted can go back to pending, and the mentor is told. Everything else is as in mentor-asks.sql.
CREATE OR REPLACE FUNCTION public.decide_mentor_ask(p_id uuid, p_decision text, p_note text DEFAULT NULL::text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare x record; a public.mentor_asks; v_old text;
begin
  select * into x from public.ask_for_group(p_id); a := x.a; v_old := a.status;
  if p_decision is null or p_decision not in ('approve', 'decline', 'pending') then raise exception 'INVALID_DECISION'; end if;
  if length(coalesce(p_note, '')) > 1000 then raise exception 'INVALID_NOTE'; end if;
  if a.status = 'cancelled' then raise exception 'ASK_TAKEN_BACK'; end if;
  if a.status = 'done' or (a.kind = 'student' and a.status = 'approved') or (p_decision = 'pending' and not (a.status = 'declined' or (a.kind = 'places' and a.status in ('pending', 'approved')))) then raise exception 'ASK_DECIDED'; end if;
  if p_decision = 'approve' and a.kind = 'student' then perform public.link_for_ask(a.student_id, a.mentor_id, x.v_school); end if;
  update public.mentor_asks set status = case p_decision when 'approve' then 'approved' when 'decline' then 'declined' else 'pending' end,
    decided_at = case when p_decision <> 'pending' then now() end, decided_by = case when p_decision <> 'pending' then auth.uid() end,
    reason = case when p_decision = 'decline' then nullif(btrim(p_note), '') end where id = a.id returning * into a;
  if a.status = v_old then return; end if;
  if p_decision = 'decline' then perform public.live_notify(array[a.mentor_id], 'An administrator did not approve your request for ' || case a.kind when 'student' then 'a student.' else 'more students.' end, '/dashboard?section=ask');
  elsif p_decision = 'approve' and a.kind = 'places' then perform public.live_notify(array[a.mentor_id], 'An administrator has approved your request for more students. They will show under My students as they are given to you.', '/dashboard?section=ask');
  elsif p_decision = 'pending' and v_old = 'approved' then perform public.live_notify(array[a.mentor_id], 'An administrator is looking at your request for more students again.', '/dashboard?section=ask');
  end if;
  perform public.write_log('mentor_ask', a.mentor_id, jsonb_build_object('decision', jsonb_build_array(v_old, a.status)), public.log_label(a.mentor_id) || case when a.kind = 'student' then ' asking for ' || public.log_label(a.student_id) else ' offering ' || a.places || ' places' end);
end $function$;
