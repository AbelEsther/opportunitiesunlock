-- Lets a mentor or teacher give one subject that is not on the JAMB list, saved as "Other: Further Mathematics".
-- Apply this once, exactly as it is, as a new migration. Students, and the lists schools upload, keep the same rules as before.
create function public.validate_mentor_subjects() returns trigger language plpgsql set search_path = public as $$
declare v_other text[];
begin
  if array_position(new.subjects, null) is not null then raise exception 'INVALID_SUBJECTS'; end if;
  v_other := array(select s from unnest(new.subjects) s where s like 'Other:%');
  -- Students can see this, so it cannot hold a phone number or an email address.
  if cardinality(v_other) > 1 or (cardinality(v_other) = 1 and v_other[1] !~ '^Other: [^@0-9<>[:space:]][^@0-9<>]{1,49}$') then
    raise exception 'INVALID_SUBJECTS';
  end if;
  if not (array(select s from unnest(new.subjects) s where s not like 'Other:%') <@ array['Use of English','Agricultural Science','Arabic','Biology','Chemistry','Christian Religious Studies','Commerce','Computer Studies','Economics','Fine Arts','French','Geography','Government','Hausa','History','Home Economics','Igbo','Islamic Studies','Literature in English','Mathematics','Music','Physical and Health Education','Physics','Principles of Accounts','Yoruba']::text[]) then
    raise exception 'INVALID_SUBJECTS';
  end if;
  return new;
end $$;
revoke execute on function public.validate_mentor_subjects() from public, anon, authenticated;
drop trigger validate_mentor_subjects on public.mentors;
create trigger validate_mentor_subjects before insert or update on public.mentors
  for each row execute function public.validate_mentor_subjects();
