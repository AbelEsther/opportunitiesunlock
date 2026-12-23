-- Lets administrators see every class and every request for one: when it was scheduled, moved or cancelled, and who asked.
-- It lists finished quizzes with how many took part. It also lets mentors and schools ask for a class, as students can. Apply this once, exactly as it is, as a new migration.

create table public.class_events (
  id bigint generated always as identity primary key,
  class_id uuid not null references public.live_classes(id) on delete cascade,
  kind text not null check (kind in ('scheduled', 'moved', 'cancelled')),
  from_at timestamptz,
  to_at timestamptz,
  by_id uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
create index class_events_class_idx on public.class_events (class_id);

-- Mentors and schools who asked for a topic. Students are in live_request_votes, as before.
create table public.class_request_askers (
  request_id uuid not null references public.live_requests(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (request_id, user_id)
);
-- Closed on purpose: only the trigger and the functions below read or write these.
revoke all on public.class_events, public.class_request_askers from public, anon, authenticated;
grant all on public.class_events, public.class_request_askers to service_role;
alter table public.class_events enable row level security;
alter table public.class_request_askers enable row level security;

-- Empty for votes made before now, because their date was not kept.
alter table public.live_request_votes add column created_at timestamptz;
alter table public.live_request_votes alter column created_at set default now();

insert into public.class_events (class_id, kind, to_at, by_id, created_at) select id, 'scheduled', starts_at, host_id, created_at from public.live_classes;

create function public.log_class_event() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    insert into public.class_events (class_id, kind, to_at, by_id) values (new.id, 'scheduled', new.starts_at, auth.uid());
  elsif new.starts_at is distinct from old.starts_at then
    -- Weekly classes are made first and then given their own dates, in the same step. That is not a move.
    if new.created_at = now() then
      update public.class_events set to_at = new.starts_at where class_id = new.id and kind = 'scheduled';
    else
      insert into public.class_events (class_id, kind, from_at, to_at, by_id) values (new.id, 'moved', old.starts_at, new.starts_at, auth.uid());
    end if;
  end if;
  if tg_op = 'UPDATE' and new.cancelled and not old.cancelled then
    insert into public.class_events (class_id, kind, by_id) values (new.id, 'cancelled', auth.uid());
  end if;
  return null;
end $$;
create trigger live_classes_log after insert or update on public.live_classes for each row execute function public.log_class_event();

-- For a mentor or a school with an active account.
create function public.request_class_for_group(p_subject text, p_topic text) returns void
language plpgsql security definer set search_path = public as $$
declare v_id uuid; v_subject text := btrim(coalesce(p_subject, '')); v_topic text := regexp_replace(btrim(coalesce(p_topic, '')), '\s+', ' ', 'g');
begin
  if auth.uid() is null then raise exception 'NOT_SIGNED_IN' using errcode = '28000'; end if;
  if not (public.is_active_mentor(auth.uid()) or (public.account_is_active(auth.uid())
    and exists (select 1 from public.schools where owner_id = auth.uid() and status = 'active'))) then
    raise exception 'NOT_ALLOWED' using errcode = '42501';
  end if;
  if length(v_subject) not between 2 and 60 or length(v_topic) not between 2 and 120 then raise exception 'INVALID_TOPIC'; end if;
  if (select count(*) from public.class_request_askers a join public.live_requests r on r.id = a.request_id
      where a.user_id = auth.uid() and not r.closed) >= 20 then raise exception 'TOO_MANY_REQUESTS'; end if;
  insert into public.live_requests (subject, topic) values (v_subject, v_topic) on conflict do nothing;
  select id into v_id from public.live_requests where subject = v_subject and lower(topic) = lower(v_topic) and not closed;
  insert into public.class_request_askers (request_id, user_id) values (v_id, auth.uid()) on conflict do nothing;
end $$;

-- As before, and it now counts mentors and schools too.
create or replace function public.live_list_requests() returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', r.id, 'subject', r.subject, 'topic', r.topic, 'votes', v.votes, 'voted', v.voted)
    order by v.votes desc, r.created_at), '[]'::jsonb)
  from public.live_requests r
  cross join lateral (select count(*) as votes, coalesce(bool_or(who = auth.uid()), false) as voted from (
    select student_id as who from public.live_request_votes where request_id = r.id
    union all select user_id from public.class_request_askers where request_id = r.id) a) v
  where not r.closed and v.votes > 0
    and (public.live_is_student() or public.live_is_admin() or public.is_active_mentor(auth.uid()))
$$;

create function public.class_askers(p_request uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('kind', kind, 'name', name, 'email', email, 'school', school, 'at', at) order by at nulls first, name), '[]'::jsonb)
  from (
    select 'student' as kind, s.full_name as name, p.email, h.name as school, v.created_at as at
    from public.live_request_votes v join public.students s on s.user_id = v.student_id join public.profiles p on p.user_id = s.user_id
    left join public.schools h on h.id = s.school_id where v.request_id = p_request
    union all
    select case when o.id is not null then 'school' else 'mentor' end, coalesce(o.name || ' (' || o.contact_name || ')', m.full_name), p.email,
      coalesce(o.name, h.name), a.created_at
    from public.class_request_askers a join public.profiles p on p.user_id = a.user_id
    left join public.schools o on o.owner_id = a.user_id left join public.mentors m on m.user_id = a.user_id
    left join public.school_teachers t on t.mentor_id = a.user_id and t.status = 'approved' left join public.schools h on h.id = t.school_id
    where a.request_id = p_request) x
$$;

create function public.admin_class_board() returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.live_is_admin() then raise exception 'NOT_ALLOWED' using errcode = '42501'; end if;
  return jsonb_build_object(
    'requests', (select coalesce(jsonb_agg(jsonb_build_object('id', r.id, 'subject', r.subject, 'topic', r.topic, 'created_at', r.created_at,
        'closed', r.closed, 'class_id', r.class_id, 'askers', public.class_askers(r.id)) order by r.closed, r.created_at desc), '[]'::jsonb)
      from (select * from public.live_requests order by closed, created_at desc limit 300) r),
    'classes', (select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'title', c.title, 'subject', c.subject, 'topic', c.topic,
        'starts_at', c.starts_at, 'minutes', c.minutes, 'cancelled', c.cancelled, 'teacher', c.teacher_name, 'host', c.host_name,
        'host_kind', case when c.by_ou then 'admin' else 'mentor' end,
        'host_email', (select email from public.profiles where user_id = c.host_id),
        'school', (select h.name from public.school_teachers t join public.schools h on h.id = t.school_id where t.status = 'approved' and t.mentor_id = coalesce(c.teacher_id, c.host_id)),
        'invited', (select count(*) from public.live_invited(c.id, c.audience, c.subject, c.host_id, c.by_ou, c.starts_at + make_interval(mins => c.minutes))),
        'attended', (select count(*) from public.live_attendance a where a.class_id = c.id and a.attended),
        'askers', (select coalesce(jsonb_agg(x.item), '[]'::jsonb) from public.live_requests r, jsonb_array_elements(public.class_askers(r.id)) as x(item) where r.class_id = c.id),
        'events', (select coalesce(jsonb_agg(jsonb_build_object('id', e.id, 'kind', e.kind, 'from', e.from_at, 'to', e.to_at, 'at', e.created_at,
            'by', (select email from public.profiles where user_id = e.by_id)) order by e.id), '[]'::jsonb) from public.class_events e where e.class_id = c.id)
      ) order by c.starts_at desc), '[]'::jsonb)
      from (select * from public.live_classes order by starts_at desc limit 500) c));
end $$;

-- Quizzes that have closed, with who made them and how many students took part. No student is named here.
create function public.admin_quiz_board() returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.live_is_admin() then raise exception 'NOT_ALLOWED' using errcode = '42501'; end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('id', q.id, 'title', q.title, 'subject', q.subject, 'opens_at', q.opens_at,
      'closes_at', q.closes_at, 'minutes', q.minutes, 'questions', jsonb_array_length(q.questions), 'host', q.host_name,
      'host_kind', case when q.by_ou then 'admin' else 'mentor' end,
      'host_email', (select email from public.profiles where user_id = q.host_id),
      'school', (select h.name from public.school_teachers t join public.schools h on h.id = t.school_id where t.status = 'approved' and t.mentor_id = q.host_id and not q.by_ou),
      'invited', (select count(*) from public.live_invited(q.id, q.audience, q.subject, q.host_id, q.by_ou, q.closes_at)),
      'took_part', a.took_part, 'submitted', a.submitted, 'average', a.average) order by q.closes_at desc), '[]'::jsonb)
    from (select * from public.live_quizzes where status in ('published', 'paused') and closes_at <= now() order by closes_at desc limit 500) q
    cross join lateral (select count(*) as took_part, count(x.submitted_at) as submitted,
      round(avg(public.live_quiz_score(q.questions, x.paper, x.answers) * 100.0 / nullif(jsonb_array_length(q.questions), 0))) as average
      from public.live_quiz_attempts x where x.quiz_id = q.id) a);
end $$;

revoke execute on function public.log_class_event(), public.class_askers(uuid) from public, anon, authenticated;
revoke execute on function public.request_class_for_group(text, text), public.admin_class_board(), public.admin_quiz_board() from public, anon;
grant execute on function public.request_class_for_group(text, text), public.admin_class_board(), public.admin_quiz_board() to authenticated, service_role;
notify pgrst, 'reload schema';
