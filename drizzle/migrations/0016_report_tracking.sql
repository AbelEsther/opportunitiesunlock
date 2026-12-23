-- Keeps a history of every contact message and every class or quiz report: who changed it, when, and any note.
-- Apply this once, exactly as it is, as a new migration, after report-pictures.sql. Nothing is deleted: messages that were
-- already marked as finished stay, with the date we have for them.

alter table public.live_concerns
  add column status text not null default 'new' check (status in ('new', 'in_progress', 'resolved'));
update public.live_concerns set status = 'resolved' where resolved_at is not null;

create table public.case_events (
  id bigint generated always as identity primary key,
  message_id uuid references public.reports(id) on delete cascade,
  concern_id uuid references public.live_concerns(id) on delete cascade,
  -- Null when someone only added a note.
  status text check (status in ('new', 'in_progress', 'resolved')),
  note text check (char_length(note) between 1 and 1000),
  by_id uuid references auth.users(id) on delete set null,
  by_email text,
  created_at timestamptz not null default now(),
  check (num_nonnulls(message_id, concern_id) = 1),
  check (status is not null or note is not null)
);
create index case_events_message_idx on public.case_events (message_id);
create index case_events_concern_idx on public.case_events (concern_id);
-- Closed on purpose: it is written by the triggers and read through the function below.
revoke all on public.case_events from public, anon, authenticated;
grant all on public.case_events to service_role;
alter table public.case_events enable row level security;

insert into public.case_events (message_id, status, created_at) select id, 'resolved', updated_at from public.reports where status = 'resolved';
insert into public.case_events (concern_id, status, created_at) select id, 'resolved', resolved_at from public.live_concerns where resolved_at is not null;

-- The older function only sets resolved_at, so this keeps the two in step.
create function public.sync_concern_status() returns trigger language plpgsql set search_path = public as $$
begin
  if new.resolved_at is not null and old.resolved_at is null then new.status := 'resolved';
  elsif new.status <> 'resolved' then new.resolved_at := null;
  elsif new.resolved_at is null then new.resolved_at := now();
  end if;
  return new;
end $$;
create trigger live_concerns_status before update on public.live_concerns
  for each row execute function public.sync_concern_status();

-- Written by the database itself, so no change can be made without leaving a trace.
create function public.log_case_event() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_note text := nullif(current_setting('app.case_note', true), '');
begin
  if new.status is distinct from old.status then
    insert into public.case_events (message_id, concern_id, status, note, by_id, by_email)
    values (case when tg_table_name = 'reports' then new.id end, case when tg_table_name = 'live_concerns' then new.id end,
      new.status::text, v_note, auth.uid(), (select email from public.profiles where user_id = auth.uid()));
  end if;
  return null;
end $$;
create trigger reports_log after update on public.reports for each row execute function public.log_case_event();
create trigger live_concerns_log after update on public.live_concerns for each row execute function public.log_case_event();

-- Changes the status, adds a note, or both.
create function public.admin_track_case(p_source text, p_id uuid, p_status text default null, p_note text default null) returns void
language plpgsql security definer set search_path = public as $$
declare v_note text := nullif(btrim(p_note), ''); v_old text;
begin
  if not public.has_role(auth.uid(), 'admin') then raise exception 'NOT_ALLOWED' using errcode = '42501'; end if;
  if char_length(v_note) > 1000 or p_source not in ('message', 'report')
    or p_status not in ('new', 'in_progress', 'resolved') then raise exception 'INVALID_CASE'; end if;
  if p_source = 'message' then select status::text into v_old from public.reports where id = p_id for update;
  else select status into v_old from public.live_concerns where id = p_id for update; end if;
  if v_old is null then raise exception 'NOT_FOUND'; end if;
  if p_status is not null and p_status <> v_old then
    perform set_config('app.case_note', coalesce(v_note, ''), true);
    if p_source = 'message' then update public.reports set status = p_status::public.report_status where id = p_id;
    else update public.live_concerns set status = p_status where id = p_id; end if;
    perform set_config('app.case_note', '', true);
  elsif v_note is not null then
    insert into public.case_events (message_id, concern_id, note, by_id, by_email)
    values (case when p_source = 'message' then p_id end, case when p_source = 'report' then p_id end, v_note, auth.uid(),
      (select email from public.profiles where user_id = auth.uid()));
  end if;
end $$;

create function public.admin_list_cases(p_source text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.has_role(auth.uid(), 'admin') then raise exception 'NOT_ALLOWED' using errcode = '42501'; end if;
  if p_source = 'message' then
    return (select coalesce(jsonb_agg(jsonb_build_object('id', r.id, 'kind', r.type, 'status', r.status, 'urgent', r.urgent,
      'body', r.message, 'sender', r.email, 'created_at', r.created_at,
      'pictures', (select count(*) from public.report_pictures p where p.report_id = r.id),
      'events', (select coalesce(jsonb_agg(jsonb_build_object('id', e.id, 'status', e.status, 'note', e.note, 'by', e.by_email,
        'at', e.created_at) order by e.id), '[]'::jsonb) from public.case_events e where e.message_id = r.id))
      order by r.created_at desc), '[]'::jsonb)
      from (select * from public.reports order by status = 'resolved', created_at desc limit 1000) r);
  end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'kind', c.kind, 'status', c.status, 'urgent', c.kind = 'concern',
    'body', c.body, 'sender', (select p.email from public.profiles p where p.user_id = c.reporter_id),
    'name', coalesce((select t.full_name from public.students t where t.user_id = c.reporter_id), (select m.full_name from public.mentors m where m.user_id = c.reporter_id)),
    'created_at', c.created_at,
    'class_id', c.class_id, 'quiz_id', c.quiz_id, 'question', c.question, 'pictures', 0,
    'about', coalesce((select k.title from public.live_classes k where k.id = c.class_id), (select q.title from public.live_quizzes q where q.id = c.quiz_id)),
    'events', (select coalesce(jsonb_agg(jsonb_build_object('id', e.id, 'status', e.status, 'note', e.note, 'by', e.by_email,
      'at', e.created_at) order by e.id), '[]'::jsonb) from public.case_events e where e.concern_id = c.id))
    order by c.created_at desc), '[]'::jsonb)
    from (select * from public.live_concerns order by status = 'resolved', created_at desc limit 1000) c);
end $$;

revoke execute on function public.sync_concern_status(), public.log_case_event(),
  public.admin_track_case(text, uuid, text, text), public.admin_list_cases(text) from public, anon, authenticated;
grant execute on function public.admin_track_case(text, uuid, text, text), public.admin_list_cases(text) to authenticated, service_role;
notify pgrst, 'reload schema';
