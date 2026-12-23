CREATE TABLE public.report_rate_limits (
  sender_key text NOT NULL,
  window_started_at timestamptz NOT NULL,
  message_count integer NOT NULL CHECK (message_count > 0),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (sender_key, window_started_at)
);

REVOKE ALL ON public.report_rate_limits FROM public, anon, authenticated;
GRANT ALL ON public.report_rate_limits TO service_role;
ALTER TABLE public.report_rate_limits ENABLE ROW LEVEL SECURITY;

CREATE FUNCTION public.submit_report(
  p_type public.report_type,
  p_message text,
  p_email text DEFAULT NULL
) RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_headers jsonb := coalesce(nullif(current_setting('request.headers', true), '')::jsonb, '{}'::jsonb);
  v_forwarded text := v_headers ->> 'x-forwarded-for';
  v_ip text := nullif(btrim(split_part(coalesce(v_forwarded, v_headers ->> 'x-real-ip', ''), ',', 1)), '');
  v_email text := nullif(lower(btrim(p_email)), '');
  v_keys text[] := ARRAY[]::text[];
  v_key text;
  v_count integer;
  v_window timestamptz := date_trunc('hour', now());
  v_id uuid;
BEGIN
  IF v_ip IS NOT NULL THEN
    v_keys := array_append(v_keys, 'ip:' || encode(sha256(convert_to(v_ip, 'UTF8')), 'hex'));
  END IF;

  IF v_email IS NOT NULL THEN
    v_keys := array_append(v_keys, 'email:' || encode(sha256(convert_to(v_email, 'UTF8')), 'hex'));
  END IF;

  IF cardinality(v_keys) = 0 THEN
    v_keys := ARRAY['connection:unavailable'];
  END IF;

  DELETE FROM public.report_rate_limits
  WHERE window_started_at < now() - interval '2 hours';

  FOR v_key IN SELECT unnest(v_keys) ORDER BY 1 LOOP
    INSERT INTO public.report_rate_limits (sender_key, window_started_at, message_count, updated_at)
    VALUES (v_key, v_window, 1, now())
    ON CONFLICT (sender_key, window_started_at)
    DO UPDATE SET
      message_count = public.report_rate_limits.message_count + 1,
      updated_at = now()
    RETURNING message_count INTO v_count;

    IF v_count > 3 THEN
      RAISE EXCEPTION 'TOO_MANY_REPORTS';
    END IF;
  END LOOP;

  INSERT INTO public.reports (type, message, email)
  VALUES (p_type, p_message, v_email)
  RETURNING id INTO v_id;

  RETURN v_id;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.submit_report(public.report_type, text, text) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.submit_report(public.report_type, text, text) TO anon, authenticated, service_role;