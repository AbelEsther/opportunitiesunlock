-- Student support, follow-ups, attendance with "excused", chosen-column reports, their history, and programme results.
-- Nothing here changes who may do what already: the full student export stays with the Super Admin, and so does every contact detail.

-- 1. Attendance: present, absent or excused. A student nobody has marked stays "not marked", and never counts as absent.
alter table public.live_attendance add column excused boolean not null default false, add column marked_at timestamptz, add column marked_by uuid references auth.users(id) on delete set null;
-- A rating alone makes a row too, so only rows a teacher or the Join button touched count as marked.
update public.live_attendance set marked_at = coalesce(joined_at, now()) where attended or joined_at is not null or stars is null;
create function public.keep_attendance() returns trigger language plpgsql security definer set search_path = public as $$
begin
  -- Joining a class counts as present, even for someone who was excused before it.
  if new.attended then new.excused := false; new.marked_at := coalesce(new.marked_at, now()); end if;
  return new;
end $$;
revoke execute on function public.keep_attendance() from public, anon, authenticated;
create trigger keep_attendance before insert or update on public.live_attendance for each row execute function public.keep_attendance();

create function public.live_set_attendance(p_id uuid, p_student uuid, p_status text) returns void language plpgsql security definer set search_path = public as $$
declare c public.live_classes;
begin
  perform public.live_need_host();
  if p_status is null or p_status not in ('present', 'absent', 'excused') then raise exception 'INVALID_STATUS'; end if;
  select * into c from public.live_classes where id = p_id;
  if not found or not public.live_can_run_class(c) or not exists (
    select 1 from public.live_invited(c.id, c.audience, c.subject, c.host_id, c.by_ou, c.starts_at + make_interval(mins => c.minutes)) i where i.student_id = p_student
  ) then raise exception 'NOT_FOUND'; end if;
  insert into public.live_attendance (class_id, student_id, attended, excused, marked_at, marked_by) values (p_id, p_student, p_status = 'present', p_status = 'excused', now(), auth.uid())
  on conflict (class_id, student_id) do update set attended = excluded.attended, excused = excluded.excused, marked_at = now(), marked_by = auth.uid();
end $$;
-- The old tick keeps working for pages that are still open.
create or replace function public.live_mark_attendance(p_id uuid, p_student uuid, p_attended boolean) returns void language sql security definer set search_path = public as $$
  select public.live_set_attendance(p_id, p_student, case when coalesce(p_attended, false) then 'present' else 'absent' end)
$$;
revoke execute on function public.live_set_attendance(uuid, uuid, text) from public, anon;
grant execute on function public.live_set_attendance(uuid, uuid, text) to authenticated, service_role;
-- As before, with excused and whether anyone has marked them.
CREATE OR REPLACE FUNCTION public.live_class_for_host(p_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare c public.live_classes;
begin
  perform public.live_need_host();
  select * into c from public.live_classes where id = p_id;
  if not found or not public.live_can_run_class(c) then raise exception 'NOT_FOUND'; end if;
  return to_jsonb(c) - 'host_id' || jsonb_build_object(
    'students', coalesce((select jsonb_agg(student_id) from public.live_invites where item_id = p_id), '[]'::jsonb),
    'questions', coalesce((
      select jsonb_agg(jsonb_build_object('name', s.preferred_name, 'body', x.body) order by x.created_at)
      from public.live_class_questions x join public.students s on s.user_id = x.student_id where x.class_id = p_id
    ), '[]'::jsonb),
    'attendance', coalesce((
      select jsonb_agg(jsonb_build_object('id', i.student_id, 'name', i.preferred_name, 'joined_at', a.joined_at,
        'attended', coalesce(a.attended, false), 'excused', coalesce(a.excused, false), 'marked', a.marked_at is not null, 'stars', a.stars, 'understood', a.understood) order by i.preferred_name)
      from public.live_invited(c.id, c.audience, c.subject, c.host_id, c.by_ou, c.starts_at + make_interval(mins => c.minutes)) i
      left join public.live_attendance a on a.class_id = c.id and a.student_id = i.student_id
    ), '[]'::jsonb)
  );
end $function$;

-- 2. What each student has done, in one place. Used by support, reports and results. Nobody can call it directly.
create function public.student_activity(p_from date default null, p_to date default null)
returns table (student_id uuid, last_active timestamptz, first_score numeric, latest_score numeric, tests integer, drop_from numeric, drop_to numeric, drop_kind text,
  sessions_done integer, sessions_total integer, invited integer, present integer, absent integer, excused integer, unmarked integer,
  quizzes integer, quizzes_taken integer, quizzes_missed integer, quiz_average numeric)
language sql stable security definer set search_path = public as $$
  with span as (select coalesce(p_from::timestamp at time zone 'Africa/Lagos', '-infinity') as a, coalesce((p_to + 1)::timestamp at time zone 'Africa/Lagos', 'infinity') as b),
  tries as (select t.quiz_id, t.student_id, t.started_at, t.submitted_at, q.closes_at,
      public.live_quiz_score(q.questions, t.paper, t.answers) * 100.0 / nullif(jsonb_array_length(q.questions), 0) as pct
    from public.live_quiz_attempts t join public.live_quizzes q on q.id = t.quiz_id),
  scores as (select r.student_id, r.kind, r."right" * 100.0 / r.total as pct, r.taken_at as at from public.study_results r, span where r.kind <> 'tutor' and r.taken_at >= span.a and r.taken_at < span.b
    union all select t.student_id, 'live', t.pct, t.closes_at from tries t, span where t.pct is not null and t.closes_at <= now() and t.closes_at >= span.a and t.closes_at < span.b),
  ranked as (select s.*, row_number() over (partition by s.student_id, s.kind order by s.at desc) as n from scores s),
  -- The latest result against the average of up to three before it, of the same kind.
  drops as (select distinct on (x.student_id) x.student_id, x.kind, x.was, x.now from (
      select r.student_id, r.kind, max(r.at) filter (where r.n = 1) as at, avg(r.pct) filter (where r.n between 2 and 4) as was, max(r.pct) filter (where r.n = 1) as now
      from ranked r group by r.student_id, r.kind) x where x.was is not null and x.was - x.now >= 10 order by x.student_id, x.at desc),
  -- Improvement is only measured between tests of the whole combination: the readiness test and mocks.
  full_tests as (select s.student_id, (array_agg(s.pct order by s.at))[1] as first, (array_agg(s.pct order by s.at desc))[1] as latest, count(*)::integer as n
    from scores s where s.kind in ('readiness', 'mock') group by s.student_id),
  classes as (select i.student_id, count(*)::integer as invited, count(*) filter (where a.attended)::integer as present, count(*) filter (where a.excused)::integer as excused,
      count(*) filter (where a.marked_at is not null and not a.attended and not a.excused)::integer as absent, count(*) filter (where a.marked_at is null)::integer as unmarked
    from span, public.live_classes c cross join lateral public.live_invited(c.id, c.audience, c.subject, c.host_id, c.by_ou, c.starts_at + make_interval(mins => c.minutes)) i
    left join public.live_attendance a on a.class_id = c.id and a.student_id = i.student_id
    where not c.cancelled and c.starts_at + make_interval(mins => c.minutes) <= now() and c.starts_at >= span.a and c.starts_at < span.b group by i.student_id),
  quizzes as (select i.student_id, count(*)::integer as n, count(t.quiz_id)::integer as taken, avg(t.pct) as average
    from span, public.live_quizzes q cross join lateral public.live_invited(q.id, q.audience, q.subject, q.host_id, q.by_ou, q.closes_at) i
    left join tries t on t.quiz_id = q.id and t.student_id = i.student_id
    where q.status in ('published', 'paused') and q.closes_at <= now() and q.closes_at >= span.a and q.closes_at < span.b group by i.student_id),
  plans as (select p.student_id, p.updated_at, count(slot) filter (where slot ->> 'done' = 'true')::integer as done, count(slot)::integer as total
    from public.study_progress p left join lateral jsonb_array_elements(case when jsonb_typeof(p.data #> '{plan,slots}') = 'array' then p.data #> '{plan,slots}' else '[]' end) slot on true group by p.student_id, p.updated_at)
  select s.user_id,
    nullif(greatest(coalesce(p.updated_at, '-infinity'), coalesce((select max(taken_at) from public.study_results r where r.student_id = s.user_id), '-infinity'),
      coalesce((select max(started_at) from tries t where t.student_id = s.user_id), '-infinity'), coalesce((select max(joined_at) from public.live_attendance a where a.student_id = s.user_id), '-infinity'),
      coalesce((select max(started_at) from public.play_rounds g where g.student_id = s.user_id), '-infinity')), '-infinity'),
    round(f.first), round(f.latest), coalesce(f.n, 0), round(d.was), round(d.now), d.kind, p.done, nullif(p.total, 0),
    coalesce(c.invited, 0), coalesce(c.present, 0), coalesce(c.absent, 0), coalesce(c.excused, 0), coalesce(c.unmarked, 0),
    coalesce(q.n, 0), coalesce(q.taken, 0), coalesce(q.n - q.taken, 0), round(q.average)
  from public.students s left join plans p on p.student_id = s.user_id left join full_tests f on f.student_id = s.user_id left join drops d on d.student_id = s.user_id
  left join classes c on c.student_id = s.user_id left join quizzes q on q.student_id = s.user_id
$$;
revoke execute on function public.student_activity(date, date) from public, anon, authenticated;

create function public.person_label(p_id uuid) returns text language sql stable security definer set search_path = public as $$
  select coalesce((select full_name || coalesce(' (' || lpad(member_number::text, 3, '0') || ')', '') from public.students where user_id = p_id),
    (select full_name || coalesce(' (' || lpad(member_number::text, 3, '0') || ')', '') from public.mentors where user_id = p_id), 'Someone whose account was deleted')
$$;
create function public.admin_label(p_id uuid) returns text language sql stable security definer set search_path = public as $$
  select coalesce((select name from public.admin_names where user_id = p_id), (select 'Opportunities Unlock' from public.platform_owner where user_id = p_id), (select email from public.profiles where user_id = p_id))
$$;
revoke execute on function public.person_label(uuid), public.admin_label(uuid) from public, anon, authenticated;

-- 3. Students who may need support. Looks at the last 30 days, and at 7 days for being inactive.
create function public.admin_support() returns jsonb language plpgsql stable security definer set search_path = public as $$
declare v_today date := (now() at time zone 'Africa/Lagos')::date;
begin
  perform public.need_admin(false);
  return (select coalesce(jsonb_agg(jsonb_build_object('id', s.user_id, 'name', public.person_label(s.user_id), 'group', coalesce(h.name, 'Opportunities Unlock'), 'mentor', m.full_name,
      'last_active', a.last_active, 'joined', s.created_at, 'inactive', coalesce(a.last_active, s.created_at) < now() - interval '7 days',
      'missed', a.quizzes_missed, 'quizzes', a.quizzes, 'absent', a.absent, 'drop_from', a.drop_from, 'drop_to', a.drop_to, 'drop_kind', a.drop_kind) order by s.full_name), '[]'::jsonb)
    from public.student_activity(v_today - 30, null) a join public.students s on s.user_id = a.student_id left join public.schools h on h.id = s.school_id left join public.mentors m on m.user_id = s.mentor_id
    where s.review_status = 'approved' and s.consent_status <> 'pending' and public.account_is_active(s.user_id)
      and (coalesce(a.last_active, s.created_at) < now() - interval '7 days' or a.quizzes_missed > 0 or a.absent > 0 or a.drop_from is not null));
end $$;

-- 4. How many students each mentor said they could support.
create function public.admin_mentor_limits() returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  perform public.need_admin(false);
  return (select coalesce(jsonb_object_agg(user_id, max_students), '{}'::jsonb) from public.mentor_applications);
end $$;

-- 5. Follow-ups: an administrator is asked to contact someone by a date, and records what happened.
create table public.follow_ups (
  id uuid primary key default gen_random_uuid(),
  person_id uuid not null references auth.users(id) on delete cascade,
  reason text not null check (char_length(reason) between 3 and 500),
  assigned_to uuid references auth.users(id) on delete set null,
  due date not null,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  resolved_at timestamptz,
  resolved_by uuid references auth.users(id) on delete set null
);
create table public.follow_up_notes (
  id bigint generated always as identity primary key,
  follow_up_id uuid not null references public.follow_ups(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 1000),
  by_id uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
create index follow_ups_open_idx on public.follow_ups (due) where resolved_at is null;
create index follow_up_notes_idx on public.follow_up_notes (follow_up_id);

create function public.admin_follow_ups() returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  perform public.need_admin(false);
  return jsonb_build_object('admins', (select coalesce(jsonb_agg(jsonb_build_object('id', r.user_id, 'name', public.admin_label(r.user_id), 'me', r.user_id = auth.uid()) order by public.admin_label(r.user_id)), '[]'::jsonb)
      from public.user_roles r where r.role = 'admin' and public.account_is_active(r.user_id)),
    'items', (select coalesce(jsonb_agg(jsonb_build_object('id', f.id, 'person_id', f.person_id, 'person', public.person_label(f.person_id),
        'kind', case when exists (select 1 from public.students where user_id = f.person_id) then 'student' else 'mentor' end, 'reason', f.reason, 'assigned_to', f.assigned_to,
        'assignee', public.admin_label(f.assigned_to), 'mine', coalesce(f.assigned_to = auth.uid(), false), 'due', f.due, 'created_at', f.created_at, 'created_by', public.admin_label(f.created_by),
        'resolved_at', f.resolved_at, 'resolved_by', public.admin_label(f.resolved_by),
        'notes', (select coalesce(jsonb_agg(jsonb_build_object('at', n.created_at, 'by', public.admin_label(n.by_id), 'body', n.body) order by n.id), '[]'::jsonb) from public.follow_up_notes n where n.follow_up_id = f.id))
        order by f.resolved_at desc nulls first, f.due), '[]'::jsonb) from (select * from public.follow_ups order by resolved_at desc nulls first, due limit 1000) f));
end $$;

create function public.save_follow_up(p jsonb) returns uuid language plpgsql security definer set search_path = public as $$
declare v_id uuid := nullif(p ->> 'id', '')::uuid; v_old public.follow_ups; v_to uuid := nullif(p ->> 'assigned_to', '')::uuid; v_due date := nullif(p ->> 'due', '')::date;
  v_person uuid := nullif(p ->> 'person_id', '')::uuid; v_reason text := btrim(coalesce(p ->> 'reason', ''));
begin
  perform public.need_admin(false);
  if v_id is not null then
    select * into v_old from public.follow_ups where id = v_id for update;
    if not found then raise exception 'NOT_FOUND'; end if;
    if v_old.resolved_at is not null then raise exception 'FOLLOW_UP_CLOSED'; end if;
    v_person := v_old.person_id;
  end if;
  if v_person is null or not (exists (select 1 from public.students where user_id = v_person) or exists (select 1 from public.mentors where user_id = v_person)) then raise exception 'NOT_FOUND'; end if;
  if char_length(v_reason) not between 3 and 500 then raise exception 'INVALID_REASON'; end if;
  if v_to is null or not exists (select 1 from public.user_roles where user_id = v_to and role = 'admin') or not public.account_is_active(v_to) then raise exception 'INVALID_ADMIN'; end if;
  if v_due is null or v_due > current_date + 366 or (v_due < (now() at time zone 'Africa/Lagos')::date and v_due is distinct from v_old.due) then raise exception 'INVALID_DUE'; end if;
  if v_id is null then insert into public.follow_ups (person_id, reason, assigned_to, due, created_by) values (v_person, v_reason, v_to, v_due, auth.uid()) returning id into v_id;
  else update public.follow_ups set reason = v_reason, assigned_to = v_to, due = v_due where id = v_id; end if;
  if v_to is distinct from v_old.assigned_to and v_to <> auth.uid() then
    perform public.live_notify(array[v_to], 'You have been asked to follow up with ' || public.person_label(v_person) || ' by ' || to_char(v_due, 'FMDD Mon YYYY') || '.', '/admin?section=followups');
  end if;
  perform public.write_log('follow_up', v_person, jsonb_build_object('status', case when v_old.id is null then 'opened' else 'changed' end, 'due', v_due));
  return v_id;
end $$;

create function public.add_follow_up_note(p_id uuid, p_body text) returns void language plpgsql security definer set search_path = public as $$
begin
  perform public.need_admin(false);
  if not exists (select 1 from public.follow_ups where id = p_id) then raise exception 'NOT_FOUND'; end if;
  if char_length(btrim(coalesce(p_body, ''))) not between 1 and 1000 then raise exception 'INVALID_NOTE'; end if;
  insert into public.follow_up_notes (follow_up_id, body, by_id) values (p_id, btrim(p_body), auth.uid());
end $$;
create function public.set_follow_up(p_id uuid, p_resolved boolean, p_note text default null) returns void language plpgsql security definer set search_path = public as $$
declare f public.follow_ups;
begin
  perform public.need_admin(false);
  select * into f from public.follow_ups where id = p_id for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  if p_resolved is null or p_resolved = (f.resolved_at is not null) then return; end if;
  if nullif(btrim(coalesce(p_note, '')), '') is not null then perform public.add_follow_up_note(p_id, p_note); end if;
  update public.follow_ups set resolved_at = case when p_resolved then now() end, resolved_by = case when p_resolved then auth.uid() end where id = p_id;
  perform public.write_log('follow_up', f.person_id, jsonb_build_object('status', case when p_resolved then 'resolved' else 'opened again' end));
end $$;

-- 6. Admission outcomes. Only one an administrator has seen proof of counts in any result.
create table public.admission_outcomes (
  student_id uuid primary key references public.students(user_id) on delete cascade,
  institution text not null check (char_length(institution) between 2 and 120),
  course text not null check (char_length(course) between 2 and 120),
  year smallint not null check (year between 2024 and 2100),
  verified_at timestamptz,
  verified_by uuid references auth.users(id) on delete set null,
  proof text check (proof in ('admission_letter', 'jamb_caps', 'school_portal')),
  updated_at timestamptz not null default now(),
  constraint admission_outcomes_proof check ((verified_at is null) = (proof is null))
);
create function public.admin_outcome(p_student uuid) returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  perform public.need_admin(false);
  return (select jsonb_build_object('institution', institution, 'course', course, 'year', year, 'proof', proof, 'verified_at', verified_at, 'verified_by', public.admin_label(verified_by)) from public.admission_outcomes where student_id = p_student);
end $$;
create function public.save_outcome(p_student uuid, p jsonb) returns void language plpgsql security definer set search_path = public as $$
declare v_proof text := nullif(p ->> 'proof', '');
begin
  perform public.need_admin(false);
  if not exists (select 1 from public.students where user_id = p_student) then raise exception 'NOT_FOUND'; end if;
  if p is null or p = 'null'::jsonb then
    delete from public.admission_outcomes where student_id = p_student;
  else
    if char_length(btrim(coalesce(p ->> 'institution', ''))) not between 2 and 120 or char_length(btrim(coalesce(p ->> 'course', ''))) not between 2 and 120
      or coalesce(p ->> 'year', '') !~ '^20\d\d$' or (p ->> 'year')::integer not between 2024 and extract(year from now())::integer + 1
      or (v_proof is not null and v_proof not in ('admission_letter', 'jamb_caps', 'school_portal')) then raise exception 'INVALID_OUTCOME'; end if;
    insert into public.admission_outcomes (student_id, institution, course, year, proof, verified_at, verified_by)
    values (p_student, btrim(p ->> 'institution'), btrim(p ->> 'course'), (p ->> 'year')::smallint, v_proof, case when v_proof is not null then now() end, case when v_proof is not null then auth.uid() end)
    on conflict (student_id) do update set institution = excluded.institution, course = excluded.course, year = excluded.year, proof = excluded.proof, verified_at = excluded.verified_at, verified_by = excluded.verified_by, updated_at = now();
  end if;
  perform public.write_log('outcome', p_student, jsonb_build_object('status', case when p is null or p = 'null'::jsonb then 'removed' when v_proof is null then 'not verified' else 'verified' end));
end $$;

-- 7. Reports with chosen columns, and a history of every download that nobody can change.
create table public.report_downloads (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  by_id uuid references auth.users(id) on delete set null,
  by_email text not null,
  kind text not null,
  columns text[] not null,
  filters jsonb not null default '{}',
  rows integer,
  format text not null,
  contact boolean not null default false
);
create function public.keep_download_history() returns trigger language plpgsql as $$
begin
  -- Only the link to a deleted administrator's account may be emptied. Their email stays.
  if tg_op = 'UPDATE' and new.by_id is null and to_jsonb(new) - 'by_id' = to_jsonb(old) - 'by_id' then return new; end if;
  raise exception 'LOG_IS_PERMANENT';
end $$;
revoke execute on function public.keep_download_history() from public, anon, authenticated;
create trigger keep_download_history before update or delete on public.report_downloads for each row execute function public.keep_download_history();
create trigger keep_download_history_all before truncate on public.report_downloads for each statement execute function public.keep_download_history();

create function public.report_columns(p_kind text) returns text[] language sql immutable as $$
  select case p_kind
    when 'students' then array['number', 'name', 'group', 'mentor', 'subjects', 'exam_year', 'state', 'status', 'consent', 'joined', 'last_active', 'first_score', 'latest_score', 'sessions', 'classes_invited', 'present', 'absent', 'excused', 'unmarked',
      'quizzes', 'quizzes_taken', 'quizzes_missed', 'quiz_average', 'outcome', 'age', 'gender', 'email', 'whatsapp', 'guardian_name', 'guardian_email']
    when 'mentors' then array['number', 'name', 'group', 'subjects', 'status', 'joined', 'students', 'can_support', 'classes_scheduled', 'classes_marked', 'quizzes_closed', 'follow_ups', 'age', 'gender', 'email', 'whatsapp']
    when 'attendance' then array['date', 'class', 'subject', 'teacher', 'number', 'name', 'group', 'attendance', 'joined_at']
    when 'quizzes' then array['date', 'quiz', 'subject', 'host', 'number', 'name', 'group', 'taken', 'score'] end
$$;
create function public.contact_columns() returns text[] language sql immutable as $$ select array['email', 'whatsapp', 'guardian_name', 'guardian_email'] $$;
revoke execute on function public.report_columns(text), public.contact_columns() from public, anon, authenticated;

create function public.report_rows(p_kind text, p_filters jsonb) returns setof jsonb language plpgsql stable security definer set search_path = public as $$
declare f_from date := nullif(p_filters ->> 'from', '')::date; f_to date := nullif(p_filters ->> 'to', '')::date; f_subject text := nullif(p_filters ->> 'subject', '');
  f_mentor uuid := nullif(p_filters ->> 'mentor', '')::uuid; f_group text := nullif(p_filters ->> 'group', ''); f_status text := nullif(p_filters ->> 'status', '');
begin
  if p_kind = 'students' then return query
    select jsonb_build_object('number', lpad(s.member_number::text, 3, '0'), 'name', s.full_name, 'group', coalesce(h.name, 'Opportunities Unlock'), 'mentor', coalesce(m.full_name, 'No mentor'), 'subjects', array_to_string(s.subjects, '; '),
      'exam_year', s.exam_year, 'state', s.state, 'status', x.status, 'consent', case s.consent_status when 'not_required' then '18 or over' when 'pending' then 'Waiting' else 'Recorded' end,
      'joined', s.created_at::date, 'last_active', a.last_active::date, 'first_score', a.first_score, 'latest_score', case when a.tests > 1 then a.latest_score end,
      'sessions', case when a.sessions_total is not null then a.sessions_done || ' of ' || a.sessions_total end, 'classes_invited', a.invited, 'present', a.present, 'absent', a.absent, 'excused', a.excused, 'unmarked', a.unmarked,
      'quizzes', a.quizzes, 'quizzes_taken', a.quizzes_taken, 'quizzes_missed', a.quizzes_missed, 'quiz_average', a.quiz_average,
      'outcome', case when o.verified_at is not null then o.course || ', ' || o.institution || ', ' || o.year end,
      'age', d.age, 'gender', case d.gender when 'undisclosed' then 'Prefer not to say' else initcap(d.gender) end, 'email', p.email, 'whatsapp', d.whatsapp, 'guardian_name', g.guardian_name, 'guardian_email', g.guardian_email)
    from public.students s join public.profiles p on p.user_id = s.user_id join public.student_activity(f_from, f_to) a on a.student_id = s.user_id
      cross join lateral (select case when p.suspended then 'Paused' when s.review_status = 'approved' then 'Approved' when s.review_status = 'pending' then 'Waiting' else 'Rejected' end as status) x
      left join public.schools h on h.id = s.school_id left join public.mentors m on m.user_id = s.mentor_id left join public.person_details d on d.user_id = s.user_id
      left join public.student_guardians g on g.student_id = s.user_id left join public.admission_outcomes o on o.student_id = s.user_id
    where (f_subject is null or f_subject = any (s.subjects)) and (f_mentor is null or s.mentor_id = f_mentor) and (f_status is null or x.status = f_status)
      and (f_group is null or coalesce(s.school_id::text, 'ours') = f_group) order by s.full_name, s.user_id;
  elsif p_kind = 'mentors' then return query
    select jsonb_build_object('number', lpad(m.member_number::text, 3, '0'), 'name', m.full_name, 'group', coalesce(h.name, 'Opportunities Unlock'), 'subjects', array_to_string(m.subjects, '; '), 'status', x.status, 'joined', m.created_at::date,
      'students', (select count(*) from public.students s where s.mentor_id = m.user_id), 'can_support', q.max_students,
      'classes_scheduled', c.n, 'classes_marked', c.marked,
      'quizzes_closed', (select count(*) from public.live_quizzes z where z.host_id = m.user_id and z.status in ('published', 'paused') and z.closes_at <= now() and (f_from is null or z.closes_at >= f_from::timestamp at time zone 'Africa/Lagos') and (f_to is null or z.closes_at < (f_to + 1)::timestamp at time zone 'Africa/Lagos')),
      'follow_ups', (select count(*) from public.follow_ups u where u.person_id = m.user_id and u.resolved_at is null),
      'age', d.age, 'gender', case d.gender when 'undisclosed' then 'Prefer not to say' else initcap(d.gender) end, 'email', p.email, 'whatsapp', d.whatsapp)
    from public.mentors m join public.profiles p on p.user_id = m.user_id left join public.school_teachers t on t.mentor_id = m.user_id and t.status <> 'removed' left join public.schools h on h.id = t.school_id
      left join public.mentor_applications q on q.user_id = m.user_id left join public.person_details d on d.user_id = m.user_id
      cross join lateral (select case when p.suspended then 'Paused' when m.status = 'approved' then 'Approved' when m.status = 'declined' then 'Rejected' else 'Waiting' end as status) x
      cross join lateral (select count(*) as n, count(*) filter (where exists (select 1 from public.live_attendance a where a.class_id = k.id and a.marked_at is not null)) as marked from public.live_classes k
        where coalesce(k.teacher_id, k.host_id) = m.user_id and not k.cancelled and k.starts_at + make_interval(mins => k.minutes) <= now()
          and (f_from is null or k.starts_at >= f_from::timestamp at time zone 'Africa/Lagos') and (f_to is null or k.starts_at < (f_to + 1)::timestamp at time zone 'Africa/Lagos')) c
    where (f_subject is null or f_subject = any (m.subjects)) and (f_mentor is null or m.user_id = f_mentor) and (f_status is null or x.status = f_status) and (f_group is null or coalesce(h.id::text, 'ours') = f_group) order by m.full_name, m.user_id;
  elsif p_kind = 'attendance' then return query
    select jsonb_build_object('date', to_char(c.starts_at at time zone 'Africa/Lagos', 'YYYY-MM-DD HH24:MI'), 'class', c.title, 'subject', c.subject, 'teacher', c.teacher_name, 'number', lpad(s.member_number::text, 3, '0'), 'name', s.full_name,
      'group', coalesce(h.name, 'Opportunities Unlock'), 'attendance', case when a.attended then 'Present' when a.excused then 'Excused' when a.marked_at is not null then 'Absent' else 'Not marked' end, 'joined_at', to_char(a.joined_at at time zone 'Africa/Lagos', 'HH24:MI'))
    from public.live_classes c cross join lateral public.live_invited(c.id, c.audience, c.subject, c.host_id, c.by_ou, c.starts_at + make_interval(mins => c.minutes)) i
      join public.students s on s.user_id = i.student_id left join public.schools h on h.id = s.school_id left join public.live_attendance a on a.class_id = c.id and a.student_id = s.user_id
    where not c.cancelled and c.starts_at + make_interval(mins => c.minutes) <= now() and (f_from is null or c.starts_at >= f_from::timestamp at time zone 'Africa/Lagos') and (f_to is null or c.starts_at < (f_to + 1)::timestamp at time zone 'Africa/Lagos')
      and (f_subject is null or c.subject = f_subject) and (f_mentor is null or coalesce(c.teacher_id, c.host_id) = f_mentor) and (f_group is null or coalesce(s.school_id::text, 'ours') = f_group) order by c.starts_at desc, c.id, s.full_name;
  elsif p_kind = 'quizzes' then return query
    select jsonb_build_object('date', to_char(q.closes_at at time zone 'Africa/Lagos', 'YYYY-MM-DD HH24:MI'), 'quiz', q.title, 'subject', q.subject, 'host', q.host_name, 'number', lpad(s.member_number::text, 3, '0'), 'name', s.full_name,
      'group', coalesce(h.name, 'Opportunities Unlock'), 'taken', case when t.quiz_id is null then 'Missed' when t.submitted_at is null then 'Started, not handed in' else 'Handed in' end,
      'score', case when t.quiz_id is not null then round(public.live_quiz_score(q.questions, t.paper, t.answers) * 100.0 / nullif(jsonb_array_length(q.questions), 0)) end)
    from public.live_quizzes q cross join lateral public.live_invited(q.id, q.audience, q.subject, q.host_id, q.by_ou, q.closes_at) i
      join public.students s on s.user_id = i.student_id left join public.schools h on h.id = s.school_id left join public.live_quiz_attempts t on t.quiz_id = q.id and t.student_id = s.user_id
    where q.status in ('published', 'paused') and q.closes_at <= now() and (f_from is null or q.closes_at >= f_from::timestamp at time zone 'Africa/Lagos') and (f_to is null or q.closes_at < (f_to + 1)::timestamp at time zone 'Africa/Lagos')
      and (f_subject is null or q.subject = f_subject) and (f_mentor is null or q.host_id = f_mentor) and (f_group is null or coalesce(s.school_id::text, 'ours') = f_group) order by q.closes_at desc, q.id, s.full_name;
  end if;
end $$;
revoke execute on function public.report_rows(text, jsonb) from public, anon, authenticated;

-- Without a format it is a preview: the number of records and the first five. With one, it is a download, and is written in the history.
create function public.admin_report(p_kind text, p_columns text[], p_filters jsonb default '{}', p_format text default null) returns jsonb language plpgsql security definer set search_path = public as $$
declare v_rows jsonb; v_total integer; v_contact boolean; v_filters jsonb;
begin
  perform public.need_admin(false);
  if public.report_columns(p_kind) is null then raise exception 'INVALID_REPORT'; end if;
  if coalesce(cardinality(p_columns), 0) = 0 or not p_columns <@ public.report_columns(p_kind) then raise exception 'INVALID_COLUMNS'; end if;
  if p_format is not null and p_format not in ('csv', 'excel', 'pdf') then raise exception 'INVALID_REPORT'; end if;
  v_contact := p_columns && public.contact_columns();
  if v_contact then perform public.need_admin(true); end if;
  if p_format is not null and not public.is_super_admin() and (select count(*) from public.report_downloads where by_id = auth.uid() and at > now() - interval '24 hours') >= 20 then raise exception 'TOO_MANY_DOWNLOADS'; end if;
  begin
    select jsonb_object_agg(k, v) into v_filters from jsonb_each_text(coalesce(p_filters, '{}')) as e(k, v) where k in ('from', 'to', 'subject', 'mentor', 'group', 'status') and v <> '';
    v_filters := coalesce(v_filters, '{}');
    select count(*), coalesce(jsonb_agg(x.r) filter (where p_format is not null or x.n <= 5), '[]'::jsonb) into v_total, v_rows from (
      select row_number() over () as n, (select jsonb_object_agg(c, r -> c) from unnest(p_columns) c) as r from public.report_rows(p_kind, v_filters) r) x;
  exception when invalid_text_representation or invalid_datetime_format or datetime_field_overflow then raise exception 'INVALID_FILTER'; end;
  if p_format is not null then
    insert into public.report_downloads (by_id, by_email, kind, columns, filters, rows, format, contact)
    values (auth.uid(), public.email_of(auth.uid()), p_kind, p_columns, v_filters || case when v_filters ? 'mentor' then jsonb_build_object('mentor', public.person_label((v_filters ->> 'mentor')::uuid)) else '{}' end
      || case when v_filters ? 'group' then jsonb_build_object('group', coalesce((select name from public.schools where id::text = v_filters ->> 'group'), 'Opportunities Unlock')) else '{}' end, v_total, p_format, v_contact);
    perform public.write_log('report_downloaded', null, jsonb_build_object('rows', v_total, 'contact', v_contact), p_kind);
  end if;
  return jsonb_build_object('total', v_total, 'rows', v_rows);
end $$;

-- 8. Programme results. With p_public, small numbers are hidden so that nobody can be recognised, and it is safe to give to partners.
create function public.programme_results(p_filters jsonb default '{}', p_public boolean default false, p_format text default null) returns jsonb language plpgsql security definer set search_path = public as $$
declare f_from date := nullif(p_filters ->> 'from', '')::date; f_to date := nullif(p_filters ->> 'to', '')::date; f_subject text := nullif(p_filters ->> 'subject', ''); v jsonb; v_by jsonb; k text;
begin
  perform public.need_admin(false);
  if p_public is null or (p_format is not null and p_format not in ('csv', 'pdf')) then raise exception 'INVALID_REPORT'; end if;
  with cohort as materialized (select s.*, a.*, d.gender, o.verified_at from public.students s join public.student_activity(null, null) a on a.student_id = s.user_id
      left join public.person_details d on d.user_id = s.user_id left join public.admission_outcomes o on o.student_id = s.user_id
      where s.review_status = 'approved' and (f_from is null or s.created_at::date >= f_from) and (f_to is null or s.created_at::date <= f_to) and (f_subject is null or f_subject = any (s.subjects)))
  select jsonb_build_object('enrolled', count(*), 'with_mentor', count(*) filter (where mentor_id is not null), 'active', count(*) filter (where last_active > now() - interval '7 days'),
      'planned', count(*) filter (where sessions_total is not null), 'finished_plan', count(*) filter (where sessions_done >= sessions_total), 'tested', count(*) filter (where tests > 0),
      'in_class', count(*) filter (where present > 0), 'in_quiz', count(*) filter (where quizzes_taken > 0), 'measured', count(*) filter (where tests > 1), 'improved', count(*) filter (where tests > 1 and latest_score > first_score),
      'first_average', round(avg(first_score) filter (where tests > 1)), 'latest_average', round(avg(latest_score) filter (where tests > 1)),
      'places_marked', coalesce(sum(present + absent), 0), 'places_present', coalesce(sum(present), 0), 'admitted', count(*) filter (where verified_at is not null)),
    jsonb_build_object('gender', (select coalesce(jsonb_object_agg(g, n), '{}') from (select coalesce(case gender when 'undisclosed' then 'Prefer not to say' else initcap(gender) end, 'Not recorded') g, count(*) n from cohort group by 1) x),
      'state', (select coalesce(jsonb_object_agg(state, n), '{}') from (select state, count(*) n from cohort group by 1) x),
      'subject', (select coalesce(jsonb_object_agg(sub, n), '{}') from (select sub, count(*) n from cohort, unnest(subjects) sub group by 1) x))
  into v, v_by from cohort;
  v := v || jsonb_build_object('mentors', (select count(*) from public.mentors m where public.is_active_mentor(m.user_id)),
    'classes', (select count(*) from public.live_classes c where not c.cancelled and exists (select 1 from public.live_attendance a where a.class_id = c.id and a.attended)
      and (f_from is null or c.starts_at::date >= f_from) and (f_to is null or c.starts_at::date <= f_to) and (f_subject is null or c.subject = f_subject)));
  if p_public then
    if (v ->> 'measured')::integer < 5 then v := v || '{"first_average": null, "latest_average": null}'; end if;
    -- The rate would give away the choice of very few students.
    if (v ->> 'in_class')::integer < 5 then v := v || '{"places_marked": null, "places_present": null}'; end if;
    for k in select key from jsonb_each(v) where key not in ('first_average', 'latest_average', 'places_marked', 'places_present', 'classes') loop
      if (v ->> k)::integer between 1 and 4 then v := v || jsonb_build_object(k, '<5'); end if;
    end loop;
    select jsonb_object_agg(e.key, (select coalesce(jsonb_object_agg(i.key, i.value) filter (where i.value::integer >= 5), '{}') || case when count(*) filter (where i.value::integer < 5) > 0 then '{"Others, fewer than 5 each": "<5"}'::jsonb else '{}' end
      from jsonb_each_text(e.value) i)) into v_by from jsonb_each(v_by) e;
  end if;
  if p_format is not null then
    insert into public.report_downloads (by_id, by_email, kind, columns, filters, rows, format) values (auth.uid(), public.email_of(auth.uid()), case when p_public then 'partner' else 'impact' end, '{}',
      (select coalesce(jsonb_object_agg(key, value), '{}') from jsonb_each_text(coalesce(p_filters, '{}')) where key in ('from', 'to', 'subject') and value <> ''), null, p_format);
    perform public.write_log('report_downloaded', null, '{}', case when p_public then 'partner' else 'impact' end);
  end if;
  return jsonb_build_object('numbers', v, 'by', v_by);
end $$;

-- Every download, with the Super Admin's full exports from before this page existed.
create function public.admin_downloads() returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  perform public.need_admin(false);
  return (select coalesce(jsonb_agg(to_jsonb(x) order by x.at desc), '[]'::jsonb) from (
    select at, by_email, kind, to_jsonb(columns) as columns, filters, rows, format, contact from public.report_downloads
    union all select at, actor_email, 'full_export', '[]'::jsonb, '{}'::jsonb, (details ->> 'students')::integer, 'csv', true from public.admin_log where action = 'students_exported'
    order by at desc limit 300) x);
end $$;

alter table public.follow_ups enable row level security;
alter table public.follow_up_notes enable row level security;
alter table public.admission_outcomes enable row level security;
alter table public.report_downloads enable row level security;
revoke all on public.follow_ups, public.follow_up_notes, public.admission_outcomes, public.report_downloads from public, anon, authenticated;
grant all on public.follow_ups, public.follow_up_notes, public.admission_outcomes, public.report_downloads to service_role;
revoke execute on function public.admin_support(), public.admin_mentor_limits(), public.admin_follow_ups(), public.save_follow_up(jsonb), public.add_follow_up_note(uuid, text), public.set_follow_up(uuid, boolean, text),
  public.admin_outcome(uuid), public.save_outcome(uuid, jsonb), public.admin_report(text, text[], jsonb, text), public.programme_results(jsonb, boolean, text), public.admin_downloads() from public, anon;
grant execute on function public.admin_support(), public.admin_mentor_limits(), public.admin_follow_ups(), public.save_follow_up(jsonb), public.add_follow_up_note(uuid, text), public.set_follow_up(uuid, boolean, text),
  public.admin_outcome(uuid), public.save_outcome(uuid, jsonb), public.admin_report(text, text[], jsonb, text), public.programme_results(jsonb, boolean, text), public.admin_downloads() to authenticated, service_role;
notify pgrst, 'reload schema';
