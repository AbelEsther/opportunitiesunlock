-- Stage 2 of the Game room: questions the Super Admin checks first, the Daily Brain Teaser and Spot the Mistake.
-- Nothing in play_items reaches a student until the Super Admin approves it. The first 99 are waiting to be checked.
-- The right answers never leave the database until a student has answered. Apply this once, exactly as it is, as a new migration,
-- after assign-and-logs.sql.

create table public.play_items (
  id uuid primary key default gen_random_uuid(),
  number integer generated always as identity unique,
  kind text not null check (kind in ('teaser', 'mistake')),
  subject text not null check (char_length(subject) between 2 and 60), topic text not null check (char_length(topic) between 2 and 120),
  prompt text not null check (char_length(btrim(prompt)) between 5 and 400),
  -- For a teaser, the four answers. For a mistake, four lines of working or notes.
  options text[] not null check (cardinality(options) = 4),
  -- The place of the right answer, or of the wrong line, from 0.
  answer integer not null check (answer between 0 and 3),
  why text not null check (char_length(btrim(why)) between 5 and 400),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  decided_at timestamptz, decided_email text
);
create index play_items_pick_idx on public.play_items (kind, status, subject);
-- One teaser for everyone each day, by the date in Nigeria.
create table public.play_days (day date primary key, item uuid not null references public.play_items(id) on delete cascade);
revoke all on public.play_items, public.play_days from public, anon, authenticated;
grant all on public.play_items, public.play_days to service_role;
alter table public.play_items enable row level security; alter table public.play_days enable row level security;

alter table public.play_rounds drop constraint play_rounds_game_check, add constraint play_rounds_game_check check (game in ('best', 'duel', 'competition', 'teaser', 'mistake'));
alter table public.play_paused drop constraint play_paused_game_check, add constraint play_paused_game_check check (game in ('best', 'duel', 'competition', 'teaser', 'mistake'));

-- Nicknames: the numbers other students already have with these two words, so the page can leave them out.
create function public.play_taken_numbers(p_first text, p_second text) returns integer[] language sql stable security definer set search_path = public as $$
  select coalesce(array_agg(split_part(nickname, ' ', 3)::integer), '{}') from public.play_profiles
  where auth.uid() is not null and student_id <> auth.uid() and nickname like p_first || ' ' || p_second || ' %'
    and p_first = any (public.play_words('first')) and p_second = any (public.play_words('second'))
$$;

create function public.play_day() returns date language sql stable set search_path = public as $$ select (now() at time zone 'Africa/Lagos')::date $$;
create function public.item_key(p_id uuid) returns text language sql immutable set search_path = public as $$ select 'item:' || p_id $$;
create function public.item_shown(i public.play_items) returns jsonb language sql stable set search_path = public as $$
  select jsonb_build_object('id', i.id, 'subject', i.subject, 'topic', i.topic, 'prompt', i.prompt, 'options', to_jsonb(i.options))
$$;
create function public.item_marked(i public.play_items, p_chosen integer) returns jsonb language sql stable set search_path = public as $$
  select jsonb_build_object('prompt', i.prompt, 'topic', i.topic, 'options', to_jsonb(i.options), 'right', i.answer, 'chosen', p_chosen, 'why', i.why)
$$;

-- Daily Brain Teaser ---------------------------------------------------------------
-- Today's question, chosen the first time anyone looks. One that was used comes back after 15 days at the earliest.
create function public.teaser_pick() returns uuid language plpgsql security definer set search_path = public as $$
declare v uuid;
begin
  if exists (select 1 from public.play_paused where game = 'teaser') then return null; end if;
  select d.item into v from public.play_days d join public.play_items i on i.id = d.item and i.status = 'approved' where d.day = public.play_day();
  if v is not null then return v; end if;
  perform pg_advisory_xact_lock(hashtext('teaser_pick'));
  select d.item into v from public.play_days d join public.play_items i on i.id = d.item and i.status = 'approved' where d.day = public.play_day();
  if v is not null then return v; end if;
  select i.id into v from public.play_items i where i.kind = 'teaser' and i.status = 'approved'
    and not exists (select 1 from public.play_days d where d.item = i.id and d.day > public.play_day() - 15 and d.day <> public.play_day())
  order by (select max(d.day) from public.play_days d where d.item = i.id and d.day < public.play_day()) nulls first, random() limit 1;
  if v is null then return null; end if;
  insert into public.play_days (day, item) values (public.play_day(), v) on conflict (day) do update set item = excluded.item;
  return v;
end $$;
-- For everyone, visitors too: today's question without its answer, and yesterday's with it. A student also gets their own answer.
create function public.teaser_today() returns jsonb language plpgsql security definer set search_path = public as $$
declare v_id uuid := public.teaser_pick(); i public.play_items; y public.play_items; r public.play_rounds; v_streak integer := 0; v_day date := public.play_day();
begin
  select * into i from public.play_items where id = v_id;
  select p.* into y from public.play_days d join public.play_items p on p.id = d.item and p.status = 'approved' where d.day = v_day - 1;
  if auth.uid() is not null then
    select * into r from public.play_rounds where student_id = auth.uid() and game = 'teaser' and started_at >= public.play_today() limit 1;
    -- Days in a row, ending today or, if they have still to answer, yesterday.
    if r.id is null then v_day := v_day - 1; end if;
    while exists (select 1 from public.play_rounds where student_id = auth.uid() and game = 'teaser' and (started_at at time zone 'Africa/Lagos')::date = v_day) loop
      v_streak := v_streak + 1; v_day := v_day - 1;
    end loop;
    -- They keep the question they answered, even if today's was changed after that.
    if r.id is not null then select * into i from public.play_items where public.item_key(id) = r.questions[1]; end if;
  end if;
  return jsonb_build_object('item', case when i.id is not null then public.item_shown(i) end,
    'mine', case when r.id is not null then public.item_marked(i, (r.answers ->> 0)::integer) || jsonb_build_object('xp', r.xp) end, 'streak', v_streak,
    'yesterday', case when y.id is not null then jsonb_build_object('subject', y.subject, 'prompt', y.prompt, 'answer', y.options[y.answer + 1], 'why', y.why) end);
end $$;
create function public.teaser_answer(p_item uuid, p_choice integer) returns void language plpgsql security definer set search_path = public as $$
declare i public.play_items; v_right boolean; v_fresh boolean;
begin
  perform public.live_need_student();
  perform public.play_check(auth.uid(), 'teaser');
  if p_choice is null or p_choice not between 0 and 3 then raise exception 'INVALID_ROUND'; end if;
  if exists (select 1 from public.play_rounds where student_id = auth.uid() and game = 'teaser' and started_at >= public.play_today()) then raise exception 'ALREADY_PLAYED'; end if;
  if p_item is distinct from public.teaser_pick() then raise exception 'TEASER_CHANGED'; end if;
  select * into i from public.play_items where id = p_item;
  v_right := i.answer = p_choice;
  v_fresh := not exists (select 1 from public.play_earned where student_id = auth.uid() and question = public.item_key(p_item) and at > now() - interval '14 days');
  insert into public.play_rounds (student_id, game, ranked, gives_xp, subject, questions, orders, started_at, ends_at, finished_at, answers, correct, wrong, points, xp, counts_at)
  values (auth.uid(), 'teaser', true, true, i.subject, array[public.item_key(p_item)], '[[0, 1, 2, 3]]'::jsonb, now(), now(), now(), jsonb_build_array(p_choice),
    v_right::integer, (not v_right)::integer, case when v_right then 10 else 0 end, case when v_right and v_fresh then 10 else 0 end, now());
  insert into public.play_earned (student_id, question) values (auth.uid(), public.item_key(p_item)) on conflict (student_id, question) do update set at = now();
end $$;

-- Practice ---------------------------------------------------------------------------
-- Anyone with a student account, approved or not. Marking gives away the answers, so these give no XP for 14 days afterwards,
-- and nobody can practise while they have a ranked game or competition with these questions open.
create function public.item_practice_ok() returns void language plpgsql stable security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'NOT_SIGNED_IN' using errcode = '28000'; end if;
  if not public.has_role(auth.uid(), 'student') then raise exception 'STUDENTS_ONLY' using errcode = '42501'; end if;
  if exists (select 1 from public.play_rounds where student_id = auth.uid() and questions[1] like 'item:%' and finished_at is null and ends_at > now()) then raise exception 'FINISH_FIRST'; end if;
end $$;
create function public.item_practice(p_kind text, p_subject text default null) returns jsonb language plpgsql volatile security definer set search_path = public as $$
begin
  perform public.item_practice_ok();
  return (select coalesce(jsonb_agg(public.item_shown(x)), '[]'::jsonb) from (select i.* from public.play_items i where i.status = 'approved' and i.kind = p_kind
    and case p_kind when 'mistake' then i.subject = p_subject
      else exists (select 1 from public.play_days d where d.item = i.id and d.day < public.play_day()) and not exists (select 1 from public.play_days d where d.item = i.id and d.day = public.play_day()) end
    order by random() limit 5) x);
end $$;
create function public.item_check(p_items uuid[], p_answers jsonb) returns jsonb language plpgsql security definer set search_path = public as $$
declare v jsonb;
begin
  perform public.item_practice_ok();
  if coalesce(cardinality(p_items), 0) not between 1 and 5 or jsonb_typeof(p_answers) <> 'array' or jsonb_array_length(p_answers) <> cardinality(p_items) then raise exception 'INVALID_ROUND'; end if;
  select jsonb_agg(public.item_marked(i, (p_answers ->> (t.n - 1)::integer)::integer) order by t.n) into v
  from unnest(p_items) with ordinality t(id, n) join public.play_items i on i.id = t.id and i.status = 'approved'
  where i.kind = 'mistake' or (exists (select 1 from public.play_days d where d.item = i.id and d.day < public.play_day()) and not exists (select 1 from public.play_days d where d.item = i.id and d.day = public.play_day()));
  if coalesce(jsonb_array_length(v), 0) <> cardinality(p_items) then raise exception 'QUESTIONS_CHANGED'; end if;
  insert into public.play_earned (student_id, question) select auth.uid(), public.item_key(x) from unnest(p_items) x
  where exists (select 1 from public.play_profiles where student_id = auth.uid()) on conflict (student_id, question) do update set at = now();
  return v;
end $$;

-- Spot the Mistake ---------------------------------------------------------------------
-- Five at a time, in five minutes, three ranked games a day. The subjects that have enough approved questions.
create function public.mistake_subjects() returns text[] language sql stable security definer set search_path = public as $$
  select coalesce(array_agg(subject order by subject), '{}') from (select subject from public.play_items where auth.uid() is not null and kind = 'mistake' and status = 'approved' group by subject having count(*) >= 5) x
$$;
create function public.mistake_paper(p_student uuid, p_round uuid) returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('round', r.id, 'left', greatest(1, floor(extract(epoch from r.ends_at - now()))), 'seconds', extract(epoch from r.ends_at - r.started_at)::integer,
    'questions', (select jsonb_agg(jsonb_build_object('prompt', i.prompt, 'options', to_jsonb(i.options)) order by t.n) from unnest(r.questions) with ordinality t(key, n) join public.play_items i on public.item_key(i.id) = t.key))
  from public.play_rounds r where r.id = p_round and r.student_id = p_student
$$;
create function public.mistake_start(p_subject text) returns jsonb language plpgsql security definer set search_path = public as $$
declare v_id uuid := (public.play_running(auth.uid(), 'mistake', p_subject, null, null) ->> 'id')::uuid; v_recent text[]; v_questions text[];
begin
  perform public.live_need_student();
  if v_id is null then
    perform public.play_check(auth.uid(), 'mistake');
    v_recent := public.play_recent(auth.uid());
    v_questions := array(select public.item_key(id) from public.play_items where kind = 'mistake' and status = 'approved' and subject = p_subject
      order by public.item_key(id) = any (v_recent), random() limit 5);
    if cardinality(v_questions) < 5 then raise exception 'TOO_FEW_QUESTIONS'; end if;
    v_id := public.play_begin(auth.uid(), 'mistake', true, p_subject, null, null, v_questions, '[[0,1,2,3],[0,1,2,3],[0,1,2,3],[0,1,2,3],[0,1,2,3]]'::jsonb, 300);
  end if;
  return public.mistake_paper(auth.uid(), v_id);
end $$;
-- Marked here. Sending it twice changes nothing, and gives the same result.
create function public.mistake_finish(p_round uuid, p_answers jsonb) returns jsonb language plpgsql security definer set search_path = public as $$
declare r public.play_rounds; v_right boolean[];
begin
  select * into r from public.play_rounds where id = p_round and student_id = auth.uid() and game = 'mistake';
  if not found then raise exception 'ROUND_NOT_FOUND'; end if;
  if r.finished_at is null then
    if jsonb_typeof(p_answers) <> 'array' or jsonb_array_length(p_answers) <> cardinality(r.questions) then raise exception 'INVALID_ROUND'; end if;
    select array_agg(i.answer = (p_answers ->> (t.n - 1)::integer)::integer order by t.n) into v_right
    from unnest(r.questions) with ordinality t(key, n) join public.play_items i on public.item_key(i.id) = t.key;
    perform public.play_finish(auth.uid(), r.id, p_answers, v_right);
    select * into r from public.play_rounds where id = r.id;
    -- They see every answer now, so none of these gives XP again for 14 days, right or wrong.
    insert into public.play_earned (student_id, question) select auth.uid(), x from unnest(r.questions) x on conflict (student_id, question) do nothing;
  end if;
  return jsonb_build_object('points', r.points, 'xp', r.xp, 'correct', r.correct, 'wrong', r.wrong, 'marked',
    (select jsonb_agg(public.item_marked(i, (r.answers ->> (t.n - 1)::integer)::integer) order by t.n) from unnest(r.questions) with ordinality t(key, n) join public.play_items i on public.item_key(i.id) = t.key));
end $$;

-- As before, with the two new games.
create or replace function public.play_me() returns jsonb language plpgsql stable security definer set search_path = public as $$
declare p public.play_profiles;
begin
  if auth.uid() is null then raise exception 'NOT_SIGNED_IN' using errcode = '28000'; end if;
  select * into p from public.play_profiles where student_id = auth.uid();
  return jsonb_build_object('can_rank', public.play_can(auth.uid()), 'paused', (select coalesce(jsonb_agg(game), '[]'::jsonb) from public.play_paused),
    'profile', case when p.student_id is not null then jsonb_build_object('nickname', p.nickname, 'avatar', p.avatar, 'colour', p.colour, 'rename_from', p.renamed_at + interval '7 days') end,
    'left', jsonb_build_object('best', greatest(0, 3 - public.play_attempts(auth.uid(), 'best')), 'duel', greatest(0, 3 - public.play_attempts(auth.uid(), 'duel')),
      'mistake', greatest(0, 3 - public.play_attempts(auth.uid(), 'mistake')), 'teaser', greatest(0, 1 - public.play_attempts(auth.uid(), 'teaser'))),
    'week_xp', (select coalesce(sum(xp), 0) from public.play_rounds where student_id = auth.uid() and removed_at is null and counts_at between public.play_week() and now()),
    'all_xp', (select coalesce(sum(xp), 0) from public.play_rounds where student_id = auth.uid() and removed_at is null and counts_at <= now()),
    'best', (select coalesce(jsonb_object_agg(subject, top), '{}'::jsonb) from (select subject, max(points) as top from public.play_rounds
      where student_id = auth.uid() and game = 'best' and removed_at is null and finished_at is not null group by subject) b));
end $$;

-- Questions to check, for the Super Admin only -----------------------------------------------
create function public.super_items() returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  perform public.need_admin(true);
  return (select coalesce(jsonb_agg(to_jsonb(i) || jsonb_build_object('last_day', (select max(day) from public.play_days d where d.item = i.id),
    'today', exists (select 1 from public.play_days d where d.item = i.id and d.day = public.play_day()))
    order by i.number), '[]'::jsonb) from public.play_items i);
end $$;
create function public.super_decide_item(p_id uuid, p_status text) returns void language plpgsql security definer set search_path = public as $$
declare v_old text; i public.play_items;
begin
  perform public.need_admin(true);
  if p_status is null or p_status not in ('pending', 'approved', 'rejected') then raise exception 'INVALID_DECISION'; end if;
  select status into v_old from public.play_items where id = p_id for update;
  if v_old is null then raise exception 'NOT_FOUND'; end if;
  if v_old = p_status then return; end if;
  update public.play_items set status = p_status, updated_at = now(), decided_at = now(), decided_email = public.email_of(auth.uid()) where id = p_id returning * into i;
  perform public.write_log('question', p_id, jsonb_build_object('status', jsonb_build_array(v_old, p_status)), 'number ' || i.number || ', ' || i.subject);
end $$;
-- A new question, or a change to one. Either way it waits to be approved.
create function public.super_save_item(p_id uuid, p jsonb) returns uuid language plpgsql security definer set search_path = public as $$
declare v uuid := p_id; v_options text[] := array(select btrim(x) from jsonb_array_elements_text(coalesce(p -> 'options', '[]'::jsonb)) x); n integer;
begin
  perform public.need_admin(true);
  if coalesce(p ->> 'kind', '') not in ('teaser', 'mistake') or length(btrim(coalesce(p ->> 'subject', ''))) not between 2 and 60 or length(btrim(coalesce(p ->> 'topic', ''))) not between 2 and 120
    or length(btrim(coalesce(p ->> 'prompt', ''))) not between 5 and 400 or length(btrim(coalesce(p ->> 'why', ''))) not between 5 and 400 or coalesce(p ->> 'answer', '') !~ '^[0-3]$'
    or cardinality(v_options) <> 4 or (select count(distinct x) from unnest(v_options) x where length(x) between 1 and 200) <> 4 then raise exception 'INVALID_ITEM'; end if;
  if p_id is null then
    insert into public.play_items (kind, subject, topic, prompt, options, answer, why)
    values (p ->> 'kind', btrim(p ->> 'subject'), btrim(p ->> 'topic'), btrim(p ->> 'prompt'), v_options, (p ->> 'answer')::integer, btrim(p ->> 'why')) returning id, number into v, n;
  else
    -- Students may be answering it now, or have answered it today.
    if exists (select 1 from public.play_days where item = p_id and day = public.play_day()) then raise exception 'ITEM_IN_USE'; end if;
    if exists (select 1 from public.play_rounds where finished_at is null and ends_at > now() and public.item_key(p_id) = any (questions)) then raise exception 'ITEM_IN_USE'; end if;
    update public.play_items set subject = btrim(p ->> 'subject'), topic = btrim(p ->> 'topic'), prompt = btrim(p ->> 'prompt'), options = v_options, answer = (p ->> 'answer')::integer,
      why = btrim(p ->> 'why'), status = 'pending', updated_at = now(), decided_at = null, decided_email = null where id = p_id returning number into n;
    if n is null then raise exception 'NOT_FOUND'; end if;
  end if;
  perform public.write_log('question', v, jsonb_build_object(case when p_id is null then 'added' else 'edited' end, true), 'number ' || n || ', ' || btrim(p ->> 'subject'));
  return v;
end $$;

revoke execute on function public.play_day(), public.item_key(uuid), public.item_shown(public.play_items), public.item_marked(public.play_items, integer), public.teaser_pick(),
  public.item_practice_ok(), public.mistake_paper(uuid, uuid) from public, anon, authenticated;
revoke execute on function public.play_taken_numbers(text, text), public.teaser_today(), public.teaser_answer(uuid, integer), public.item_practice(text, text), public.item_check(uuid[], jsonb),
  public.mistake_subjects(), public.mistake_start(text), public.mistake_finish(uuid, jsonb), public.super_items(), public.super_decide_item(uuid, text), public.super_save_item(uuid, jsonb) from public, anon;
grant execute on function public.play_taken_numbers(text, text), public.teaser_today(), public.teaser_answer(uuid, integer), public.item_practice(text, text), public.item_check(uuid[], jsonb),
  public.mistake_subjects(), public.mistake_start(text), public.mistake_finish(uuid, jsonb), public.super_items(), public.super_decide_item(uuid, text), public.super_save_item(uuid, jsonb) to authenticated, service_role;
grant execute on function public.teaser_today() to anon;

-- The first questions, all waiting to be checked.
insert into public.play_items (kind, subject, topic, prompt, options, answer, why) values
  ('teaser', 'Use of English', 'Concord', 'Choose the correct sentence.', array['Each of the boys are having a ball.', 'Each of the boys have a ball.', 'Each of the boys has a ball.', 'Each of the boy has a ball.'], 2, '“Each” is singular, so it takes “has”. The noun after “of” is plural: “the boys”.'),
  ('teaser', 'Use of English', 'Antonyms', 'Choose the word opposite in meaning to GENEROUS.', array['kind', 'wealthy', 'polite', 'stingy'], 3, 'A generous person gives freely. A stingy person does not like to give.'),
  ('teaser', 'Use of English', 'Idioms and meaning', '“He let the cat out of the bag” means that he', array['lost his pet', 'revealed a secret', 'bought something bad', 'told a lie'], 1, 'To let the cat out of the bag is to tell a secret, often by accident.'),
  ('teaser', 'Use of English', 'Oral English', 'Which word has a different vowel sound from the others?', array['heat', 'meat', 'great', 'seat'], 2, '“Seat”, “meat” and “heat” have the long sound in “see”. “Great” has the sound in “day”.'),
  ('teaser', 'Mathematics', 'Sequences and series', 'What comes next? 2, 6, 12, 20, 30, …', array['36', '42', '40', '44'], 1, 'The gaps are 4, 6, 8 and 10, so the next gap is 12. 30 + 12 = 42.'),
  ('teaser', 'Mathematics', 'Algebra', 'A pen and a book cost ₦1,100 together. The book costs ₦1,000 more than the pen. How much is the pen?', array['₦150', '₦110', '₦50', '₦100'], 2, 'Let the pen be x. Then x + (x + 1,000) = 1,100, so 2x = 100 and x = 50.'),
  ('teaser', 'Mathematics', 'Number and numeration', '5 workers dig 5 holes in 5 minutes. How long will 10 workers take to dig 10 holes?', array['10 minutes', '50 minutes', '1 minute', '5 minutes'], 3, 'Each worker digs one hole in 5 minutes. Ten workers dig ten holes in the same 5 minutes.'),
  ('teaser', 'Mathematics', 'Number and numeration', 'A price goes up by 10%, and then the new price goes down by 10%. The final price is', array['10% lower than at the start', '1% lower than at the start', '1% higher than at the start', 'the same as at the start'], 1, 'Start with ₦100. Up 10% is ₦110. 10% of ₦110 is ₦11, so it falls to ₦99.'),
  ('teaser', 'Physics', 'Motion', 'A stone and a feather are dropped from the same height in a vacuum. Which lands first?', array['The stone', 'The feather', 'They land together', 'Neither falls'], 2, 'In a vacuum there is no air resistance, so everything falls with the same acceleration.'),
  ('teaser', 'Physics', 'Waves and light', 'Why do you see lightning before you hear the thunder?', array['Lightning happens before thunder is made', 'Eyes work faster than ears', 'Sound travels only at night', 'Light travels faster than sound'], 3, 'Light travels at about 300,000 km each second. Sound in air travels at only about 340 m each second.'),
  ('teaser', 'Physics', 'Forces and energy', 'An astronaut has a mass of 60 kg on the Earth. What is her mass on the Moon?', array['600 kg', '60 kg', '10 kg', '0 kg'], 1, 'Mass is the amount of matter, so it stays the same. Her weight is what becomes smaller.'),
  ('teaser', 'Physics', 'Heat and matter', 'Ice floats on water because ice is', array['harder than water', 'denser than water', 'colder than water', 'less dense than water'], 3, 'Water expands when it freezes. The same mass takes up more space, so ice is less dense.'),
  ('teaser', 'Chemistry', 'Metals and non-metals', 'Which gas burns with a “pop” when a lighted splint is put into it?', array['Nitrogen', 'Carbon(IV) oxide', 'Hydrogen', 'Oxygen'], 2, 'The “pop” sound is the test for hydrogen. Oxygen relights a glowing splint.'),
  ('teaser', 'Chemistry', 'Acids, bases and salts', 'What is the chemical name of common salt?', array['Sodium carbonate', 'Potassium nitrate', 'Sodium chloride', 'Calcium chloride'], 2, 'Common salt is sodium chloride, NaCl.'),
  ('teaser', 'Chemistry', 'Periodic table and bonding', 'Diamond and graphite are both forms of', array['silicon', 'iron', 'sulphur', 'carbon'], 3, 'They are allotropes of carbon. Their atoms are joined in different ways, so they look and behave differently.'),
  ('teaser', 'Chemistry', 'Metals and non-metals', 'Which of these is a chemical change?', array['Rusting of iron', 'Melting of ice', 'Dissolving of sugar in water', 'Breaking of glass'], 0, 'Rusting makes a new substance, hydrated iron(III) oxide. The others are physical changes.'),
  ('teaser', 'Biology', 'Coordination and excretion', 'What is the largest organ of the human body?', array['The skin', 'The lungs', 'The liver', 'The brain'], 0, 'The skin covers the whole body. The liver is the largest organ inside it.'),
  ('teaser', 'Biology', 'Transport and respiration', 'Which part of the blood carries oxygen round the body?', array['Fibrinogen', 'Red blood cells', 'White blood cells', 'Platelets'], 1, 'Red blood cells contain haemoglobin, which carries oxygen.'),
  ('teaser', 'Biology', 'Nutrition', 'In which part of a green plant does most photosynthesis happen?', array['The seeds', 'The leaves', 'The flowers', 'The roots'], 1, 'Leaves have the most chloroplasts and a wide surface to catch light.'),
  ('teaser', 'Biology', 'Genetics and evolution', 'How many chromosomes does a normal human body cell have?', array['92', '23', '48', '46'], 3, 'Body cells have 23 pairs, which is 46. Sperm and egg cells have 23.'),
  ('teaser', 'Economics', 'Basic concepts', 'What is the basic economic problem?', array['Scarcity of resources', 'High taxes', 'Too many workers', 'Lack of banks'], 0, 'Human wants have no limit but resources are scarce, so people must choose.'),
  ('teaser', 'Economics', 'Demand and supply', 'Bread and butter are eaten together. If the price of bread rises, the demand for butter will most likely', array['rise', 'fall', 'become unlimited', 'stay exactly the same'], 1, 'They are complements. People buy less bread at the higher price, so they need less butter.'),
  ('teaser', 'Economics', 'National income, tax and trade', 'A tax that takes a higher percentage from people who earn more is called', array['indirect', 'regressive', 'proportional', 'progressive'], 3, 'With a progressive tax, the rate rises as income rises.'),
  ('teaser', 'Economics', 'Money and banking', 'Inflation means', array['a rise in the price of one good', 'a general and continuous rise in prices', 'an increase in the number of banks', 'a fall in all prices'], 1, 'Inflation is a rise in the general price level that goes on over time, not a rise in one price.'),
  ('teaser', 'Government', 'Basic concepts', 'The idea that nobody is above the law is called', array['federalism', 'the rule of law', 'separation of powers', 'sovereignty'], 1, 'Under the rule of law, everyone is equal before the law, leaders included.'),
  ('teaser', 'Government', 'Nigeria since nationalism', 'How many states does Nigeria have?', array['21', '30', '37', '36'], 3, 'Nigeria has 36 states and the Federal Capital Territory, Abuja, which is not a state.'),
  ('teaser', 'Government', 'Nigeria since nationalism', 'In which year did Nigeria become a republic?', array['1963', '1960', '1979', '1966'], 0, 'Nigeria became independent in 1960 and a republic on 1 October 1963.'),
  ('teaser', 'Government', 'Basic concepts', 'The right to vote in an election is called', array['franchise', 'referendum', 'veto', 'impeachment'], 0, 'Franchise, also called suffrage, is the right to vote.'),
  ('teaser', 'Literature in English', 'Figures of speech', '“The classroom was a zoo” is an example of', array['personification', 'simile', 'irony', 'metaphor'], 3, 'A metaphor says that one thing is another. A simile would use “like” or “as”.'),
  ('teaser', 'Literature in English', 'Poetry', 'How many lines does a sonnet have?', array['12', '14', '16', '8'], 1, 'A sonnet is a poem of 14 lines.'),
  ('teaser', 'Literature in English', 'Prose', 'A short story in which animals act like people to teach a lesson is called a', array['sonnet', 'ballad', 'biography', 'fable'], 3, 'A fable uses animals that speak and act like people, and it ends with a moral.'),
  ('teaser', 'Literature in English', 'Prose', 'The main character in a story is called the', array['protagonist', 'narrator', 'antagonist', 'playwright'], 0, 'The protagonist is the main character. The antagonist is against them.'),
  ('teaser', 'Principles of Accounts', 'Books of accounts and basic concepts', 'In the accounting equation, assets are equal to', array['income minus expenses', 'capital minus liabilities', 'capital plus liabilities', 'liabilities minus capital'], 2, 'Everything a business owns was paid for by its owner (capital) or by others (liabilities).'),
  ('teaser', 'Principles of Accounts', 'Books of accounts and basic concepts', 'In which book are credit sales of goods first recorded?', array['Cash book', 'Petty cash book', 'Sales journal', 'Purchases journal'], 2, 'The sales journal, also called the sales day book, is for goods sold on credit.'),
  ('teaser', 'Principles of Accounts', 'Books of accounts and basic concepts', 'Goods that the owner takes from the business for personal use are called', array['purchases', 'returns', 'drawings', 'discounts'], 2, 'Drawings are money or goods the owner takes out. They reduce capital.'),
  ('teaser', 'Principles of Accounts', 'Books of accounts and basic concepts', 'A trial balance is prepared to check that', array['the business made a profit', 'the bank balance is correct', 'total debits equal total credits', 'all customers have paid'], 2, 'If every transaction was entered twice, the two totals agree.'),
  ('teaser', 'Commerce', 'Trade', 'Who buys goods in large quantities from producers and sells them in smaller quantities to retailers?', array['A wholesaler', 'An insurer', 'A consumer', 'A hawker'], 0, 'The wholesaler stands between the producer and the retailer.'),
  ('teaser', 'Commerce', 'Trade', 'Which document tells a buyer how much to pay for goods sold on credit?', array['Catalogue', 'Receipt', 'Letter of enquiry', 'Invoice'], 3, 'The seller sends an invoice with the goods, prices and total. A receipt shows that money has been paid.'),
  ('teaser', 'Commerce', 'Finance, banking and the stock exchange', 'A cheque with two parallel lines drawn across its face is called', array['a crossed cheque', 'an open cheque', 'a stale cheque', 'a dishonoured cheque'], 0, 'A crossed cheque must be paid into a bank account. It cannot be cashed over the counter.'),
  ('teaser', 'Commerce', 'Introduction to commerce and production', 'Which of these is an aid to trade?', array['Insurance', 'Mining', 'Fishing', 'Farming'], 0, 'Aids to trade, such as insurance, banking, transport and warehousing, help goods reach buyers.'),
  ('teaser', 'Christian Religious Studies', 'The prophets', 'Who was thrown into the lions’ den?', array['Daniel', 'Elijah', 'Jonah', 'Samson'], 0, 'Daniel was thrown to the lions because he kept praying to God, and he was not hurt (Daniel 6).'),
  ('teaser', 'Christian Religious Studies', 'The birth and ministry of Jesus', 'How many apostles did Jesus choose?', array['70', '10', '12', '7'], 2, 'Jesus chose twelve and called them apostles (Luke 6:13).'),
  ('teaser', 'Christian Religious Studies', 'The birth and ministry of Jesus', 'In which river was Jesus baptised?', array['Tigris', 'Euphrates', 'Jordan', 'Nile'], 2, 'John baptised Jesus in the River Jordan (Mark 1:9).'),
  ('teaser', 'Christian Religious Studies', 'Creation, the patriarchs and the Exodus', 'Who explained the meaning of Pharaoh’s dreams?', array['Jacob', 'Aaron', 'Joseph', 'Moses'], 2, 'Joseph said the dreams meant seven years of plenty and then seven years of famine (Genesis 41).'),
  ('mistake', 'Use of English', 'Concord', 'A student wrote four sentences. Which line is wrong?', array['Everyone in the class has a book.', 'The captain, with his players, have arrived.', 'Bread and butter is my usual breakfast.', 'Neither of the girls is late.'], 1, 'It should be “has arrived”. The subject is “the captain”, which is singular. “With his players” does not change it.'),
  ('mistake', 'Use of English', 'Antonyms', 'A student wrote these pairs of opposites. Which line is wrong?', array['Transparent and clear', 'Timid and bold', 'Ancient and modern', 'Scarce and plentiful'], 0, '“Transparent” and “clear” mean the same. The opposite of transparent is opaque.'),
  ('mistake', 'Use of English', 'Idioms and meaning', 'A student wrote what these idioms mean. Which line is wrong?', array['To spill the beans is to reveal a secret.', 'To be under the weather is to feel ill.', 'To turn a deaf ear is to refuse to listen.', 'To burn the midnight oil is to waste fuel.'], 3, 'To burn the midnight oil is to work or study late into the night.'),
  ('mistake', 'Use of English', 'Oral English', 'A student listed the silent letter in each word. Which line is wrong?', array['In “hotel”, the h is silent.', 'In “knee”, the k is silent.', 'In “island”, the s is silent.', 'In “debt”, the b is silent.'], 0, 'The h in “hotel” is pronounced. It is silent in words such as “hour” and “honest”.'),
  ('mistake', 'Use of English', 'Sentence structure', 'A student wrote four sentences. Which line is wrong?', array['If I were you, I would apologise.', 'She has lived here since 2019.', 'He asked me where I was going.', 'I am looking forward to meet you.'], 3, 'It should be “looking forward to meeting you”. Here “to” is a preposition, so the -ing form follows it.'),
  ('mistake', 'Mathematics', 'Algebra', 'Solve 3(x − 2) = 2x + 5. Find the first line that is wrong.', array['3x − 2 = 2x + 5', '3x − 2x = 5 + 2', 'x = 5 + 2', 'x = 7'], 0, 'The 3 multiplies everything in the bracket: 3x − 6 = 2x + 5. Then x = 11.'),
  ('mistake', 'Mathematics', 'Indices and logarithms', 'Simplify 2³ × 2⁴ ÷ 2². Find the first line that is wrong.', array['The base is the same, so work with the powers.', '2³ × 2⁴ = 2¹²', '2¹² ÷ 2² = 2¹⁰', '2¹⁰ = 1,024'], 1, 'To multiply, add the powers: 2³ × 2⁴ = 2⁷. Then 2⁷ ÷ 2² = 2⁵ = 32.'),
  ('mistake', 'Mathematics', 'Number and numeration', 'A shirt that cost ₦5,000 is sold for ₦4,000. Find the percentage loss. Find the first line that is wrong.', array['Loss = ₦5,000 − ₦4,000 = ₦1,000', 'Percentage loss = loss ÷ cost price × 100', '= 1,000 ÷ 4,000 × 100', '= 25%'], 2, 'The cost price is ₦5,000, so it is 1,000 ÷ 5,000 × 100 = 20%.'),
  ('mistake', 'Mathematics', 'Statistics and probability', 'Find the median of 7, 3, 9, 5, 11, 1. Find the first line that is wrong.', array['In order: 1, 3, 5, 7, 9, 11', 'There are 6 numbers, so two are in the middle.', 'The middle two are 5 and 7.', 'Median = 5 + 7 = 12'], 3, 'The median is halfway between the middle two: (5 + 7) ÷ 2 = 6.'),
  ('mistake', 'Mathematics', 'Calculus', 'Find dy/dx at x = 2 when y = x³ − 4x² + 7. Find the first line that is wrong.', array['The derivative of x³ is 3x².', 'The derivative of −4x² is −8x.', 'The derivative of 7 is 7.', 'At x = 2: 12 − 16 + 7 = 3'], 2, 'The derivative of a constant is 0. At x = 2, dy/dx = 12 − 16 = −4.'),
  ('mistake', 'Physics', 'Motion', 'A car starts from rest and accelerates at 2 m/s² for 5 s. How far does it go? Find the first line that is wrong.', array['u = 0, a = 2 m/s², t = 5 s', 's = ut + ½at²', 's = 0 + ½ × 2 × 5', 's = 5 m'], 2, 'The time must be squared: s = ½ × 2 × 5² = 25 m.'),
  ('mistake', 'Physics', 'Forces and energy', 'A 10 kg box is pushed with 50 N against 20 N of friction. Find its acceleration. Find the first line that is wrong.', array['The push is 50 N forwards.', 'Friction is 20 N backwards.', 'Resultant force = 50 + 20 = 70 N', 'a = F ÷ m = 70 ÷ 10 = 7 m/s²'], 2, 'The forces are opposite, so subtract: 50 − 20 = 30 N. Then a = 30 ÷ 10 = 3 m/s².'),
  ('mistake', 'Physics', 'Heat and matter', 'A gas at 27 °C and 2 atm is heated to 127 °C at constant volume. Find the new pressure. Find the first line that is wrong.', array['P₁ ÷ T₁ = P₂ ÷ T₂', 'T₁ = 27 K and T₂ = 127 K', 'P₂ = 2 × 127 ÷ 27', 'P₂ is about 9.4 atm'], 1, 'Add 273 to change °C to kelvin: T₁ = 300 K and T₂ = 400 K. Then P₂ = 2 × 400 ÷ 300, about 2.7 atm.'),
  ('mistake', 'Physics', 'Electricity', 'Two 6 Ω resistors in parallel are joined to a 12 V battery. Find the current. Find the first line that is wrong.', array['1/R = 1/6 + 1/6', '1/R = 2/6', 'R = 2/6 Ω', 'I = 12 ÷ (2/6) = 36 A'], 2, 'Turn the fraction over: R = 6/2 = 3 Ω. Then I = 12 ÷ 3 = 4 A.'),
  ('mistake', 'Physics', 'Waves and light', 'A boy claps and hears the echo from a wall after 2 s. Sound travels at 340 m/s. How far is the wall? Find the first line that is wrong.', array['Distance = speed × time', '340 × 2 = 680 m', 'The sound went to the wall and came back.', 'So the wall is 680 m away.'], 3, '680 m is the distance there and back. The wall is 680 ÷ 2 = 340 m away.'),
  ('mistake', 'Chemistry', 'Moles and stoichiometry', 'How many moles are in 11 g of CO₂? (C = 12, O = 16) Find the first line that is wrong.', array['Molar mass = 12 + 16 = 28 g/mol', 'Moles = mass ÷ molar mass', '= 11 ÷ 28', '= about 0.39 mol'], 0, 'CO₂ has two oxygen atoms: 12 + 2 × 16 = 44 g/mol. Then 11 ÷ 44 = 0.25 mol.'),
  ('mistake', 'Chemistry', 'Acids, bases and salts', 'A student wrote these notes on acids and bases. Which line is wrong?', array['Acids turn blue litmus paper red.', 'Sodium hydroxide is an alkali.', 'A solution of pH 3 is more acidic than one of pH 5.', 'A solution of pH 9 is acidic.'], 3, 'A pH above 7 is alkaline, so pH 9 is alkaline. A pH of 7 is neutral.'),
  ('mistake', 'Chemistry', 'Periodic table and bonding', 'What ion does sodium form? Its atomic number is 11. Find the first line that is wrong.', array['A sodium atom has 11 electrons.', 'They are arranged 2, 8, 1.', 'It loses one electron when it reacts.', 'So it forms the ion Na⁻.'], 3, 'It lost a negative electron, so the ion is positive: Na⁺.'),
  ('mistake', 'Chemistry', 'Organic chemistry', 'A student wrote these notes on hydrocarbons. Which line is wrong?', array['Ethene decolourises bromine water.', 'Ethene is an alkane.', 'The general formula of the alkanes is CₙH₂ₙ₊₂.', 'Methane is an alkane.'], 1, 'Ethene has a double bond, so it is an alkene. Ethane is the alkane with two carbon atoms.'),
  ('mistake', 'Chemistry', 'Electrolysis and redox', 'A student wrote notes on the electrolysis of molten lead(II) bromide. Which line is wrong?', array['Lead ions move to the cathode.', 'Lead ions lose electrons at the cathode.', 'Bromine forms at the anode.', 'The cathode is the negative electrode.'], 1, 'Lead ions, Pb²⁺, gain two electrons each at the cathode and become lead. That is reduction.'),
  ('mistake', 'Biology', 'Transport and respiration', 'Follow blood through the heart. Find the first line that is wrong.', array['Blood from the body enters the right atrium.', 'It passes into the right ventricle.', 'It goes to the lungs through the pulmonary vein.', 'It comes back with oxygen to the left atrium.'], 2, 'Blood goes to the lungs through the pulmonary artery. The pulmonary vein brings it back.'),
  ('mistake', 'Biology', 'Nutrition', 'A student wrote these notes on digestion. Which line is wrong?', array['Bile is an enzyme that digests proteins.', 'The digestion of starch begins in the mouth.', 'Most digested food is absorbed in the small intestine.', 'Pepsin digests proteins in the stomach.'], 0, 'Bile is not an enzyme. It breaks fat into tiny drops so that lipase can digest it.'),
  ('mistake', 'Biology', 'Genetics and evolution', 'Two tall plants, both Tt, are crossed. T (tall) is dominant. Find the first line that is wrong.', array['Each parent makes gametes T and t.', 'The offspring are TT, Tt, Tt and tt.', 'TT and Tt plants are tall.', 'So tall and short plants are in the ratio 1 : 1.'], 3, 'Three of every four are tall (TT, Tt, Tt) and one is short (tt), so the ratio is 3 : 1.'),
  ('mistake', 'Biology', 'Ecology', 'Look at this food chain: grass, grasshopper, toad, snake. Which line is wrong?', array['The toad is a producer.', 'The snake is a tertiary consumer.', 'The grasshopper is a primary consumer.', 'The grass is the producer.'], 0, 'Only green plants are producers here. The toad eats the grasshopper, so it is a secondary consumer.'),
  ('mistake', 'Biology', 'Cells', 'A student wrote these notes on cells. Which line is wrong?', array['Animal cells have chloroplasts.', 'Plant and animal cells have a nucleus.', 'Mitochondria release energy from food.', 'Plant cells have a cell wall.'], 0, 'Chloroplasts are found in green plant cells, not in animal cells.'),
  ('mistake', 'Economics', 'Demand and supply', 'The price of rice falls and nothing else changes. Find the first line that is wrong.', array['At the lower price, more people can afford rice.', 'So the quantity demanded rises.', 'The whole demand curve shifts to the right.', 'More rice is bought than before.'], 2, 'A change in the good’s own price causes a movement along the demand curve. The curve shifts only when something else changes, such as income.'),
  ('mistake', 'Economics', 'Demand and supply', 'The price rises from ₦100 to ₦120 and the quantity bought falls from 50 to 30. Find the price elasticity of demand, ignoring the minus sign. Find the first line that is wrong.', array['Change in price = 20%', 'Change in quantity = 40%', 'Elasticity = 20 ÷ 40 = 0.5', 'So demand is inelastic.'], 2, 'Divide the change in quantity by the change in price: 40 ÷ 20 = 2. Demand is elastic.'),
  ('mistake', 'Economics', 'Production and costs', 'Fixed cost is ₦2,000, variable cost is ₦3,000 and output is 100 units. Find the first line that is wrong.', array['Total cost = ₦2,000 + ₦3,000 = ₦5,000', 'Average cost = total cost ÷ output', 'Average cost = ₦5,000 ÷ 100 = ₦50', 'Average fixed cost = ₦3,000 ÷ 100 = ₦30'], 3, '₦3,000 is the variable cost. Average fixed cost = ₦2,000 ÷ 100 = ₦20.'),
  ('mistake', 'Economics', 'Money and banking', 'A student wrote these notes on banks. Which line is wrong?', array['Commercial banks accept deposits and give loans.', 'Higher interest rates encourage people to borrow more.', 'The central bank is the banker to the government.', 'The central bank issues the country’s currency.'], 1, 'Higher interest rates make loans cost more, so people borrow less.'),
  ('mistake', 'Economics', 'Basic concepts', 'Ada has ₦2,000. She can buy a book or a shirt, and she buys the book. Find the first line that is wrong.', array['She cannot afford both.', 'So she has to choose.', 'She gives up the shirt.', 'Her opportunity cost is ₦2,000.'], 3, 'Opportunity cost is the next best thing given up, not the money. Here it is the shirt.'),
  ('mistake', 'Government', 'Constitution and organs of government', 'A student wrote these notes on the Nigerian government. Which line is wrong?', array['The judiciary interprets laws.', 'The executive carries out laws.', 'The Senate President is the head of the executive.', 'The legislature makes laws.'], 2, 'The President is the head of the executive. The Senate President leads the Senate, which is part of the legislature.'),
  ('mistake', 'Government', 'Nigeria since nationalism', 'A student wrote these notes on Nigeria’s history. Which line is wrong?', array['The Northern and Southern Protectorates were joined in 1914.', 'Nigeria became a republic in 1979.', 'Nigeria became independent in 1960.', 'Lord Lugard was the first Governor-General after they were joined.'], 1, 'Nigeria became a republic in 1963. The Second Republic began in 1979.'),
  ('mistake', 'Government', 'Constitution and organs of government', 'A student wrote these notes on the National Assembly. Which line is wrong?', array['It has two houses.', 'The Senate has 109 members.', 'Each state elects two senators.', 'The House of Representatives has 360 members.'], 2, 'Each of the 36 states elects three senators, and the Federal Capital Territory elects one: 108 + 1 = 109.'),
  ('mistake', 'Government', 'Systems of government', 'A student wrote these notes on systems of government. Which line is wrong?', array['In a federal system, power is shared between levels of government.', 'Nigeria has a federal system.', 'In a unitary system, power is concentrated in the central government.', 'In a confederation, the centre is stronger than the member states.'], 3, 'In a confederation the member states are stronger, and the centre is weak.'),
  ('mistake', 'Government', 'International relations', 'A student wrote these notes on ECOWAS. Which line is wrong?', array['It was set up in 1975.', 'Its headquarters are in Abuja.', 'It was created by the Treaty of Lagos.', 'Every country in Africa can be a member.'], 3, 'ECOWAS is for West African countries. The African Union is for the whole continent.'),
  ('mistake', 'Literature in English', 'Figures of speech', 'A student named the figure of speech in each phrase. Which line is wrong?', array['“He is a lion in battle” is a simile.', '“The wind whispered” is personification.', '“As brave as a lion” is a simile.', '“Deafening silence” is an oxymoron.'], 0, '“He is a lion” is a metaphor, because it does not use “like” or “as”.'),
  ('mistake', 'Literature in English', 'Poetry', 'A student wrote these notes on poetry. Which line is wrong?', array['A sonnet has 14 lines.', 'An elegy celebrates a wedding.', 'A couplet has two lines.', 'A quatrain has four lines.'], 1, 'An elegy mourns someone who has died. A wedding poem is an epithalamium.'),
  ('mistake', 'Literature in English', 'Drama', 'A student wrote these notes on drama. Which line is wrong?', array['Stage directions tell the actors what to do.', 'A play is written to be performed.', 'In a soliloquy, a character speaks their thoughts aloud, alone on stage.', 'An aside is heard by every character on stage.'], 3, 'An aside is meant for the audience. The other characters on stage do not hear it.'),
  ('mistake', 'Literature in English', 'Prose', 'A student wrote these notes on prose. Which line is wrong?', array['The antagonist helps the protagonist to succeed.', 'The protagonist is the main character.', 'The setting is where and when a story happens.', 'A first-person narrator uses “I”.'], 0, 'The antagonist is against the protagonist, and tries to stop them.'),
  ('mistake', 'Literature in English', 'Sound and rhythm', 'A student wrote these notes on sound in poetry. Which line is wrong?', array['“Buzz” is an example of assonance.', 'Alliteration repeats consonant sounds at the start of words.', 'Onomatopoeia is a word that sounds like what it means.', 'Assonance repeats vowel sounds.'], 0, '“Buzz” sounds like the noise a bee makes, so it is onomatopoeia.'),
  ('mistake', 'Principles of Accounts', 'Books of accounts and basic concepts', 'A business has assets of ₦500,000 and liabilities of ₦200,000. Find its capital. Find the first line that is wrong.', array['Assets = capital + liabilities', 'Capital = assets + liabilities', '= ₦500,000 + ₦200,000', '= ₦700,000'], 1, 'Capital = assets − liabilities = ₦500,000 − ₦200,000 = ₦300,000.'),
  ('mistake', 'Principles of Accounts', 'Final accounts and control accounts', 'Sales are ₦90,000, opening stock ₦10,000, purchases ₦60,000 and closing stock ₦15,000. Find the gross profit. Find the first line that is wrong.', array['Goods available = ₦10,000 + ₦60,000 = ₦70,000', 'Cost of goods sold = ₦70,000 + ₦15,000 = ₦85,000', 'Gross profit = sales − cost of goods sold', '= ₦90,000 − ₦85,000 = ₦5,000'], 1, 'Closing stock was not sold, so subtract it: ₦70,000 − ₦15,000 = ₦55,000. Gross profit = ₦35,000.'),
  ('mistake', 'Principles of Accounts', 'Final accounts and control accounts', 'A machine costs ₦100,000. It loses 10% a year by the reducing balance method. Find its value after 2 years. Find the first line that is wrong.', array['Year 1: 10% of ₦100,000 = ₦10,000', 'Value after year 1 = ₦90,000', 'Year 2: 10% of ₦100,000 = ₦10,000', 'Value after year 2 = ₦80,000'], 2, 'Use the reduced value in year 2: 10% of ₦90,000 = ₦9,000. The value is then ₦81,000.'),
  ('mistake', 'Principles of Accounts', 'Books of accounts and basic concepts', 'A trader buys goods for resale and pays cash. Find the first line that is wrong.', array['Every transaction has two entries.', 'Goods come in and cash goes out.', 'Debit the purchases account.', 'Debit the cash account.'], 3, 'Cash goes out, so credit the cash account.'),
  ('mistake', 'Principles of Accounts', 'Company and partnership accounts', 'Ade and Bola share a profit of ₦60,000 in the ratio 2 : 1. Find the first line that is wrong.', array['There are 2 + 1 = 3 parts.', 'One part = ₦60,000 ÷ 3 = ₦20,000', 'Ade gets 2 × ₦20,000 = ₦40,000', 'Bola gets ₦60,000 ÷ 2 = ₦30,000'], 3, 'Bola gets one part, which is ₦20,000. The two shares must add up to ₦60,000.'),
  ('mistake', 'Commerce', 'Introduction to commerce and production', 'A student sorted these jobs by type of production. Which line is wrong?', array['Mining is primary production.', 'Farming is primary production.', 'Banking is secondary production.', 'Building a house is secondary production.'], 2, 'Banking is a service, so it is tertiary production.'),
  ('mistake', 'Commerce', 'Trade', 'A student wrote these notes on trade. Which line is wrong?', array['Home trade happens within one country.', 'Foreign trade happens between countries.', 'Entrepôt trade is importing goods to sell them to another country.', 'Exports are goods bought from other countries.'], 3, 'Goods bought from other countries are imports. Exports are sold to other countries.'),
  ('mistake', 'Commerce', 'Insurance, transport, warehousing and communication', 'A student wrote these notes on insurance. Which line is wrong?', array['You must tell the insurer all the important facts.', 'The insured person pays a premium.', 'Indemnity puts you back where you were before the loss.', 'You can insure a house that belongs to a stranger.'], 3, 'You need an insurable interest: you must lose something yourself if the house is damaged.'),
  ('mistake', 'Commerce', 'Business organisation', 'A student wrote these notes on types of business. Which line is wrong?', array['A sole trader has limited liability.', 'A sole trader’s business has one owner.', 'A public limited company can sell its shares to the public.', 'A partnership is owned by two or more people.'], 0, 'A sole trader has unlimited liability, so their own property can be used to pay the debts of the business.'),
  ('mistake', 'Commerce', 'Trade', 'Goods are priced at ₦20,000. There is a 10% trade discount, then a 5% cash discount. Find the amount paid. Find the first line that is wrong.', array['Trade discount = 10% of ₦20,000 = ₦2,000', 'Price after it = ₦18,000', 'Cash discount = 5% of ₦20,000 = ₦1,000', 'Amount paid = ₦17,000'], 2, 'Cash discount is taken from the price after trade discount: 5% of ₦18,000 = ₦900. The amount paid is ₦17,100.'),
  ('mistake', 'Christian Religious Studies', 'Creation, the patriarchs and the Exodus', 'A student wrote these notes on Moses. Which line is wrong?', array['He received the Ten Commandments on Mount Sinai.', 'He led the Israelites across the Jordan into Canaan.', 'Pharaoh’s daughter found him in a basket.', 'God called him from a burning bush.'], 1, 'Moses died before they entered Canaan. Joshua led them across the Jordan (Joshua 3).'),
  ('mistake', 'Christian Religious Studies', 'Judges, Samuel and the kings', 'A student wrote these notes on the kings of Israel. Which line is wrong?', array['David became king after Solomon.', 'Solomon built the temple in Jerusalem.', 'Samuel anointed David.', 'David killed Goliath.'], 0, 'David became king after Saul. Solomon was David’s son and ruled after him.'),
  ('mistake', 'Christian Religious Studies', 'The birth and ministry of Jesus', 'A student wrote these notes on the birth of Jesus. Which line is wrong?', array['Herod was king at that time.', 'He was born in Bethlehem.', 'His family escaped with him to Babylon.', 'Wise men came from the east to see him.'], 2, 'Joseph took the child and his mother to Egypt (Matthew 2:13–14).'),
  ('mistake', 'Christian Religious Studies', 'The early church and Christian living', 'A student wrote these notes on the early church. Which line is wrong?', array['Saul met Jesus on the road to Jerusalem.', 'Stephen was stoned to death for his faith.', 'Peter preached, and about three thousand people were baptised.', 'The Holy Spirit came at Pentecost.'], 0, 'Saul was on the road to Damascus (Acts 9).'),
  ('mistake', 'Christian Religious Studies', 'The prophets', 'A student wrote these notes on the prophets. Which line is wrong?', array['Amos was a king before he became a prophet.', 'Elisha took over from Elijah.', 'Elijah challenged the prophets of Baal on Mount Carmel.', 'God sent Jonah to Nineveh.'], 0, 'Amos was a shepherd from Tekoa (Amos 1:1; 7:14).');
notify pgrst, 'reload schema';
