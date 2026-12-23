-- New students wait until an administrator approves or rejects them, as mentors and schools already do. A school can now
-- be rejected too. Students who are already here stay approved. Apply this once, exactly as it is, as a new migration.
-- A student who is waiting can practise and make a study plan. They cannot use the tutor, live classes, live quizzes or
-- games with others, or be linked with a mentor or a school.

alter table public.students
  add column review_status text not null default 'approved' check (review_status in ('pending', 'approved', 'rejected')),
  add column review_note text,
  add column reviewed_at timestamptz,
  add column reviewed_by uuid references auth.users(id) on delete set null;
-- Everyone above got 'approved'. From here, a new student starts as waiting.
alter table public.students alter column review_status set default 'pending';
create index students_review_idx on public.students (created_at) where review_status = 'pending';

alter table public.schools add column rejected_at timestamptz, add column review_note text;

create function public.student_is_approved(p_id uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.students where user_id = p_id and review_status = 'approved')
$$;

-- Every way of linking a student passes through here: a code, a request, a school, a mentor or an administrator.
create function public.need_student_review() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.review_status <> 'approved' and ((new.mentor_id is not null and new.mentor_id is distinct from old.mentor_id)
    or (new.school_id is not null and new.school_id is distinct from old.school_id)) then
    raise exception 'STUDENT_NOT_REVIEWED';
  end if;
  return new;
end $$;
create trigger students_need_review before update on public.students for each row execute function public.need_student_review();

create function public.need_review_to_ask() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if not public.student_is_approved(new.student_id) then raise exception 'STUDENT_NOT_REVIEWED'; end if;
  return new;
end $$;
create trigger link_requests_need_review before insert on public.link_requests for each row execute function public.need_review_to_ask();

-- As before, and the student must be approved. Live classes, live quizzes and games with others all ask this.
create or replace function public.live_is_student() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.students s join public.profiles p on p.user_id = s.user_id
    where s.user_id = auth.uid() and s.consent_status <> 'pending' and s.review_status = 'approved' and not p.suspended
  )
$$;

create or replace function public.live_invited(
  p_item uuid, p_audience text, p_subject text, p_host uuid, p_by_ou boolean, p_ends timestamptz
) returns table (student_id uuid, preferred_name text)
language sql stable security definer set search_path = public as $$
  select s.user_id, s.preferred_name
  from public.students s join public.profiles p on p.user_id = s.user_id
  where s.consent_status <> 'pending' and s.review_status = 'approved' and not p.suspended
    and greatest(s.created_at, coalesce(s.consent_recorded_at, s.created_at), coalesce(s.reviewed_at, s.created_at)) < p_ends
    and (p_by_ou or (s.mentor_id = p_host and s.linked_at < p_ends and public.is_active_mentor(p_host)))
    and case p_audience
      when 'all' then p_by_ou
      when 'subject' then p_by_ou and p_subject = any (s.subjects)
      when 'mentees' then not p_by_ou
      else exists (select 1 from public.live_invites i where i.item_id = p_item and i.student_id = s.user_id)
    end
$$;

create or replace function public.live_people() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare v_admin boolean := public.live_is_admin();
begin
  perform public.live_need_host();
  return jsonb_build_object(
    'students', coalesce((
      select jsonb_agg(jsonb_build_object('id', s.user_id, 'name', s.preferred_name, 'subjects', s.subjects) order by s.preferred_name)
      from public.students s join public.profiles p on p.user_id = s.user_id
      where s.consent_status <> 'pending' and s.review_status = 'approved' and not p.suspended and (v_admin or s.mentor_id = auth.uid())
    ), '[]'::jsonb),
    'mentors', case when v_admin then coalesce((
      select jsonb_agg(jsonb_build_object('id', m.user_id, 'name', m.full_name, 'subjects', m.subjects) order by m.full_name)
      from public.mentors m where public.is_active_mentor(m.user_id)
    ), '[]'::jsonb) else '[]'::jsonb end
  );
end $$;

create function public.admin_review_student(p_student_id uuid, p_approve boolean, p_note text default null) returns void
language plpgsql security definer set search_path = public as $$
declare v text := case when p_approve then 'approved' else 'rejected' end; v_old text;
begin
  if not public.has_role(auth.uid(), 'admin') then raise exception 'NOT_ALLOWED' using errcode = '42501'; end if;
  if p_approve is null then raise exception 'INVALID_DECISION'; end if;
  if length(coalesce(p_note, '')) > 1000 then raise exception 'INVALID_NOTE'; end if;
  select review_status into v_old from public.students where user_id = p_student_id for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  if v_old = v then return; end if;
  update public.students set review_status = v, review_note = case when not p_approve then nullif(btrim(coalesce(p_note, '')), '') end,
    reviewed_at = now(), reviewed_by = auth.uid(),
    mentor_id = case when p_approve then mentor_id end, linked_at = case when p_approve then linked_at end,
    school_id = case when p_approve then school_id end
  where user_id = p_student_id;
  if p_approve then
    perform public.live_notify(array[p_student_id], 'Your account has been approved.', '/dashboard');
  else
    update public.link_requests set status = 'cancelled', decided_at = now() where student_id = p_student_id and status = 'pending';
  end if;
end $$;

-- Only for a school that has not been switched on. An active school is paused instead.
create function public.admin_reject_school(p_school_id uuid, p_note text default null) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.has_role(auth.uid(), 'admin') then raise exception 'NOT_ALLOWED' using errcode = '42501'; end if;
  if length(coalesce(p_note, '')) > 1000 then raise exception 'INVALID_NOTE'; end if;
  update public.schools set rejected_at = now(), review_note = nullif(btrim(coalesce(p_note, '')), '') where id = p_school_id and status = 'pending';
  if not found then raise exception 'INVALID_DECISION'; end if;
end $$;

create function public.clear_school_rejection() returns trigger language plpgsql set search_path = public as $$
begin
  if new.status <> 'pending' then new.rejected_at := null; new.review_note := null; end if;
  return new;
end $$;
create trigger schools_clear_rejection before update on public.schools for each row execute function public.clear_school_rejection();

revoke execute on function public.student_is_approved(uuid), public.need_student_review(), public.need_review_to_ask(),
  public.clear_school_rejection(), public.admin_review_student(uuid, boolean, text), public.admin_reject_school(uuid, text)
  from public, anon, authenticated;
grant execute on function public.admin_review_student(uuid, boolean, text), public.admin_reject_school(uuid, text) to authenticated, service_role;
notify pgrst, 'reload schema';
