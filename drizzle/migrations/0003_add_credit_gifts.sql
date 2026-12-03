CREATE TABLE public.racer_directory (
  user_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  player_name text NOT NULL,
  paint_color text NOT NULL DEFAULT '#ff2e55',
  car_model text NOT NULL DEFAULT 'viper',
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT ON public.racer_directory TO authenticated;
GRANT ALL ON public.racer_directory TO service_role;

ALTER TABLE public.racer_directory ENABLE ROW LEVEL SECURITY;

CREATE POLICY directory_read_authenticated
  ON public.racer_directory
  FOR SELECT
  TO authenticated
  USING (true);

CREATE INDEX racer_directory_updated_idx ON public.racer_directory (updated_at DESC);

CREATE OR REPLACE FUNCTION public.sync_racer_directory_from_profile()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_name text := btrim(coalesce(NEW.data->>'playerName', ''));
  v_paint text := coalesce(nullif(NEW.data->>'paintColor', ''), '#ff2e55');
  v_car text := coalesce(nullif(NEW.data->>'carModel', ''), 'viper');
BEGIN
  IF v_name = '' THEN
    v_name := 'Racer-' || left(NEW.id::text, 6);
  END IF;
  INSERT INTO public.racer_directory (user_id, player_name, paint_color, car_model, updated_at)
  VALUES (NEW.id, left(v_name, 32), left(v_paint, 16), left(v_car, 32), now())
  ON CONFLICT (user_id) DO UPDATE
    SET player_name = EXCLUDED.player_name,
        paint_color = EXCLUDED.paint_color,
        car_model = EXCLUDED.car_model,
        updated_at = now();
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_sync_racer_directory
  AFTER INSERT OR UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.sync_racer_directory_from_profile();

INSERT INTO public.racer_directory (user_id, player_name, paint_color, car_model, updated_at)
SELECT
  id,
  left(coalesce(nullif(btrim(data->>'playerName'), ''), 'Racer-' || left(id::text, 6)), 32),
  left(coalesce(nullif(data->>'paintColor', ''), '#ff2e55'), 16),
  left(coalesce(nullif(data->>'carModel', ''), 'viper'), 32),
  updated_at
FROM public.profiles
ON CONFLICT (user_id) DO NOTHING;

CREATE TABLE public.credit_gifts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sender_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  sender_name text NOT NULL,
  recipient_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  recipient_name text NOT NULL,
  amount integer NOT NULL CHECK (amount BETWEEN 50 AND 100000),
  note text NOT NULL DEFAULT '' CHECK (char_length(note) <= 120),
  wrap_style text NOT NULL DEFAULT 'crimson_gold' CHECK (wrap_style IN ('crimson_gold', 'frost_emerald', 'royal_obsidian', 'candy_stripe')),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'claimed')),
  created_at timestamptz NOT NULL DEFAULT now(),
  claimed_at timestamptz,
  CONSTRAINT credit_gifts_no_self CHECK (sender_id <> recipient_id)
);

GRANT SELECT ON public.credit_gifts TO authenticated;
GRANT ALL ON public.credit_gifts TO service_role;

ALTER TABLE public.credit_gifts ENABLE ROW LEVEL SECURITY;

CREATE POLICY gift_participants_select
  ON public.credit_gifts
  FOR SELECT
  TO authenticated
  USING (
    sender_id = (SELECT auth.uid())
    OR recipient_id = (SELECT auth.uid())
  );

CREATE INDEX credit_gifts_recipient_pending_idx
  ON public.credit_gifts (recipient_id, status, created_at DESC);

CREATE INDEX credit_gifts_sender_idx
  ON public.credit_gifts (sender_id, created_at DESC);

CREATE OR REPLACE FUNCTION public.send_credit_gift(
  p_recipient_id uuid,
  p_amount integer,
  p_note text DEFAULT '',
  p_wrap_style text DEFAULT 'crimson_gold'
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  u uuid := auth.uid();
  sender_row public.profiles;
  recipient_row public.profiles;
  sender_coins integer;
  next_sender_coins integer;
  sender_name text;
  recipient_name text;
  clean_note text := left(btrim(coalesce(p_note, '')), 120);
  clean_wrap text := coalesce(nullif(btrim(p_wrap_style), ''), 'crimson_gold');
  gift_row public.credit_gifts;
BEGIN
  IF u IS NULL OR coalesce(auth.jwt()->>'email_verified', 'false') <> 'true' THEN
    RAISE EXCEPTION 'Verified sign-in required to send gifts';
  END IF;

  IF p_recipient_id IS NULL OR p_recipient_id = u THEN
    RAISE EXCEPTION 'Cannot gift credits to yourself';
  END IF;

  IF p_amount IS NULL OR p_amount < 50 OR p_amount > 100000 THEN
    RAISE EXCEPTION 'Gift amount must be between 50 and 100,000 CR';
  END IF;

  IF clean_wrap NOT IN ('crimson_gold', 'frost_emerald', 'royal_obsidian', 'candy_stripe') THEN
    RAISE EXCEPTION 'Invalid gift wrap style';
  END IF;

  -- Lock sender and recipient in deterministic UUID order to prevent deadlocks
  IF u < p_recipient_id THEN
    SELECT * INTO sender_row FROM public.profiles WHERE id = u FOR UPDATE;
    SELECT * INTO recipient_row FROM public.profiles WHERE id = p_recipient_id FOR UPDATE;
  ELSE
    SELECT * INTO recipient_row FROM public.profiles WHERE id = p_recipient_id FOR UPDATE;
    SELECT * INTO sender_row FROM public.profiles WHERE id = u FOR UPDATE;
  END IF;

  IF sender_row.id IS NULL THEN
    RAISE EXCEPTION 'Your driver profile must be saved before sending gifts';
  END IF;

  IF recipient_row.id IS NULL THEN
    RAISE EXCEPTION 'Recipient driver not found';
  END IF;

  sender_coins := greatest(0, coalesce((sender_row.data->>'coins')::integer, 0));
  IF sender_coins < p_amount THEN
    RAISE EXCEPTION 'Not enough credits (have % CR, need % CR)', sender_coins, p_amount;
  END IF;

  next_sender_coins := sender_coins - p_amount;
  sender_name := left(coalesce(nullif(btrim(sender_row.data->>'playerName'), ''), 'Racer-' || left(u::text, 6)), 32);
  recipient_name := left(coalesce(nullif(btrim(recipient_row.data->>'playerName'), ''), 'Racer-' || left(p_recipient_id::text, 6)), 32);

  UPDATE public.profiles
  SET data = jsonb_set(coalesce(data, '{}'::jsonb), '{coins}', to_jsonb(next_sender_coins), true),
      updated_at = now()
  WHERE id = u;

  INSERT INTO public.credit_gifts (
    sender_id, sender_name, recipient_id, recipient_name, amount, note, wrap_style, status
  )
  VALUES (
    u, sender_name, p_recipient_id, recipient_name, p_amount, clean_note, clean_wrap, 'pending'
  )
  RETURNING * INTO gift_row;

  RETURN jsonb_build_object(
    'ok', true,
    'newCoins', next_sender_coins,
    'gift', jsonb_build_object(
      'id', gift_row.id,
      'sender_id', gift_row.sender_id,
      'sender_name', gift_row.sender_name,
      'recipient_id', gift_row.recipient_id,
      'recipient_name', gift_row.recipient_name,
      'amount', gift_row.amount,
      'note', gift_row.note,
      'wrap_style', gift_row.wrap_style,
      'status', gift_row.status,
      'created_at', gift_row.created_at
    )
  );
END;
$$;

REVOKE EXECUTE ON FUNCTION public.send_credit_gift(uuid, integer, text, text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.send_credit_gift(uuid, integer, text, text) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.claim_credit_gift(p_gift_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  u uuid := auth.uid();
  gift_row public.credit_gifts;
  recipient_row public.profiles;
  cur_coins integer;
  next_coins integer;
BEGIN
  IF u IS NULL OR coalesce(auth.jwt()->>'email_verified', 'false') <> 'true' THEN
    RAISE EXCEPTION 'Verified sign-in required to claim gifts';
  END IF;

  SELECT * INTO gift_row
  FROM public.credit_gifts
  WHERE id = p_gift_id
  FOR UPDATE;

  IF gift_row.id IS NULL OR gift_row.recipient_id <> u THEN
    RAISE EXCEPTION 'Gift not found';
  END IF;

  IF gift_row.status <> 'pending' THEN
    RAISE EXCEPTION 'This gift has already been claimed';
  END IF;

  SELECT * INTO recipient_row
  FROM public.profiles
  WHERE id = u
  FOR UPDATE;

  IF recipient_row.id IS NULL THEN
    RAISE EXCEPTION 'Driver profile not found';
  END IF;

  cur_coins := greatest(0, coalesce((recipient_row.data->>'coins')::integer, 0));
  next_coins := cur_coins + gift_row.amount;

  UPDATE public.credit_gifts
  SET status = 'claimed',
      claimed_at = now()
  WHERE id = p_gift_id;

  UPDATE public.profiles
  SET data = jsonb_set(coalesce(data, '{}'::jsonb), '{coins}', to_jsonb(next_coins), true),
      updated_at = now()
  WHERE id = u;

  RETURN jsonb_build_object(
    'ok', true,
    'amount', gift_row.amount,
    'newCoins', next_coins,
    'giftId', gift_row.id
  );
END;
$$;

REVOKE EXECUTE ON FUNCTION public.claim_credit_gift(uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.claim_credit_gift(uuid) TO authenticated, service_role;