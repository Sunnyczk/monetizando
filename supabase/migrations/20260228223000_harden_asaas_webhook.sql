CREATE OR REPLACE FUNCTION public.handle_asaas_webhook(
  _payment_id text,
  _payment_status text,
  _amount numeric,
  _external_reference text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _deposit public.deposit_requests%rowtype;
  _detail text;
BEGIN
  SELECT *
    INTO _deposit
  FROM public.deposit_requests
  WHERE asaas_payment_id = _payment_id
     OR reference_code = _external_reference
  ORDER BY CASE WHEN asaas_payment_id = _payment_id THEN 0 ELSE 1 END,
           created_at DESC
  LIMIT 1
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Deposit not found for payment %', _payment_id;
  END IF;

  UPDATE public.deposit_requests
  SET asaas_payment_id = COALESCE(asaas_payment_id, _payment_id),
      method = COALESCE(method, 'pix')
  WHERE id = _deposit.id;

  _detail := 'Ref: ' || COALESCE(_deposit.reference_code, _external_reference, _payment_id);

  CASE _payment_status
    WHEN 'CONFIRMED', 'RECEIVED' THEN
      UPDATE public.deposit_requests
      SET status = 'confirmed',
          confirmed_at = COALESCE(confirmed_at, now())
      WHERE id = _deposit.id
        AND status <> 'confirmed';

      IF NOT EXISTS (
        SELECT 1
        FROM public.transactions
        WHERE user_id = _deposit.user_id
          AND type = 'deposit'
          AND detail = _detail
          AND status = 'completed'
      ) THEN
        INSERT INTO public.transactions (
          user_id,
          type,
          amount,
          description,
          detail,
          status
        )
        VALUES (
          _deposit.user_id,
          'deposit',
          _amount,
          'Deposito confirmado via PIX',
          _detail,
          'completed'
        );
      END IF;

    WHEN 'DELETED', 'REFUNDED', 'DUNNING' THEN
      IF _deposit.status <> 'confirmed' THEN
        UPDATE public.deposit_requests
        SET status = 'rejected',
            confirmed_at = COALESCE(confirmed_at, now())
        WHERE id = _deposit.id;
      END IF;

    ELSE
      NULL;
  END CASE;
END;
$$;

GRANT EXECUTE ON FUNCTION public.handle_asaas_webhook(text, text, numeric, text) TO authenticated;
