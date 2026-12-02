DROP POLICY own_insert ON public.profiles;
DROP POLICY own_update ON public.profiles;
CREATE POLICY own_insert ON public.profiles FOR INSERT TO authenticated WITH CHECK (id = (select auth.uid()) AND original_user_id IS NULL AND coalesce((data->>'infiniteCoins')::boolean, false) = false);
CREATE POLICY own_update ON public.profiles FOR UPDATE TO authenticated USING (id = (select auth.uid())) WITH CHECK (id = (select auth.uid()) AND coalesce((data->>'infiniteCoins')::boolean, false) = false);
CREATE OR REPLACE FUNCTION public.claim_apex_sleigh() RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE e public.game_events; sn integer; u uuid := auth.uid();
BEGIN
IF u IS NULL THEN RAISE EXCEPTION 'Sign-in required'; END IF;
SELECT * INTO e FROM public.game_events WHERE event_id = 'christmas_sleigh' FOR UPDATE;
IF NOT e.migration_ready THEN RAISE EXCEPTION 'Existing event records must be imported before claims reopen'; END IF;
SELECT serial_number INTO sn FROM public.event_claims WHERE user_id = u AND event_id = e.event_id;
IF sn IS NOT NULL THEN RETURN jsonb_build_object('ok',true,'serialNumber',sn,'remaining',e.total_copies-e.claimed_count,'reason','already_owned'); END IF;
IF e.claimed_count >= e.total_copies THEN RETURN jsonb_build_object('ok',false,'serialNumber',null,'remaining',0,'reason','sold_out'); END IF;
sn := e.claimed_count + 1;
INSERT INTO public.event_claims VALUES (u,e.event_id,sn);
UPDATE public.game_events SET claimed_count = sn WHERE event_id = e.event_id;
RETURN jsonb_build_object('ok',true,'serialNumber',sn,'remaining',e.total_copies-sn);
END; $$;