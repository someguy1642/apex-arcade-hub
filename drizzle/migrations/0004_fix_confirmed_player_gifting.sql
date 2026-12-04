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
  IF u IS NULL THEN
    RAISE EXCEPTION 'Sign-in required to send gifts';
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
  SET data = jsonb_set(coalesce(data, '{}'::jsonb), '{coins}', to_jsonb(next_sender_coins), true), updated_at = now()
  WHERE id = u;
  INSERT INTO public.credit_gifts (sender_id, sender_name, recipient_id, recipient_name, amount, note, wrap_style, status)
  VALUES (u, sender_name, p_recipient_id, recipient_name, p_amount, clean_note, clean_wrap, 'pending')
  RETURNING * INTO gift_row;
  RETURN jsonb_build_object(
    'ok', true, 'newCoins', next_sender_coins,
    'gift', jsonb_build_object(
      'id', gift_row.id, 'sender_id', gift_row.sender_id, 'sender_name', gift_row.sender_name,
      'recipient_id', gift_row.recipient_id, 'recipient_name', gift_row.recipient_name,
      'amount', gift_row.amount, 'note', gift_row.note, 'wrap_style', gift_row.wrap_style,
      'status', gift_row.status, 'created_at', gift_row.created_at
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
  IF u IS NULL THEN
    RAISE EXCEPTION 'Sign-in required to claim gifts';
  END IF;
  SELECT * INTO gift_row FROM public.credit_gifts WHERE id = p_gift_id FOR UPDATE;
  IF gift_row.id IS NULL OR gift_row.recipient_id <> u THEN
    RAISE EXCEPTION 'Gift not found';
  END IF;
  IF gift_row.status <> 'pending' THEN
    RAISE EXCEPTION 'This gift has already been claimed';
  END IF;
  SELECT * INTO recipient_row FROM public.profiles WHERE id = u FOR UPDATE;
  IF recipient_row.id IS NULL THEN
    RAISE EXCEPTION 'Driver profile not found';
  END IF;
  cur_coins := greatest(0, coalesce((recipient_row.data->>'coins')::integer, 0));
  next_coins := cur_coins + gift_row.amount;
  UPDATE public.credit_gifts SET status = 'claimed', claimed_at = now() WHERE id = p_gift_id;
  UPDATE public.profiles
  SET data = jsonb_set(coalesce(data, '{}'::jsonb), '{coins}', to_jsonb(next_coins), true), updated_at = now()
  WHERE id = u;
  RETURN jsonb_build_object('ok', true, 'amount', gift_row.amount, 'newCoins', next_coins, 'giftId', gift_row.id);
END;
$$;

REVOKE EXECUTE ON FUNCTION public.claim_credit_gift(uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.claim_credit_gift(uuid) TO authenticated, service_role;