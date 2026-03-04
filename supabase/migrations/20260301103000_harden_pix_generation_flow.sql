ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS asaas_customer_id text;

CREATE UNIQUE INDEX IF NOT EXISTS profiles_asaas_customer_id_idx
  ON public.profiles (asaas_customer_id)
  WHERE asaas_customer_id IS NOT NULL;

ALTER TABLE public.deposit_requests
  ADD COLUMN IF NOT EXISTS asaas_payment_status text,
  ADD COLUMN IF NOT EXISTS pix_generation_lock_id uuid,
  ADD COLUMN IF NOT EXISTS pix_generation_started_at timestamptz,
  ADD COLUMN IF NOT EXISTS pix_generation_error text;

CREATE INDEX IF NOT EXISTS idx_deposit_requests_pix_generation_started_at
  ON public.deposit_requests (pix_generation_started_at)
  WHERE pix_generation_lock_id IS NOT NULL;

CREATE OR REPLACE FUNCTION public.reserve_pix_payment(
  _deposit_id uuid,
  _amount numeric
)
RETURNS TABLE (
  deposit_id uuid,
  amount numeric,
  reference_code text,
  asaas_payment_id text,
  pix_generation_lock_id uuid
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _deposit public.deposit_requests%rowtype;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Usuario nao autenticado';
  END IF;

  IF _deposit_id IS NULL THEN
    RAISE EXCEPTION 'Deposito invalido';
  END IF;

  IF _amount IS NULL OR _amount < 100 THEN
    RAISE EXCEPTION 'Valor invalido';
  END IF;

  SELECT *
    INTO _deposit
  FROM public.deposit_requests
  WHERE id = _deposit_id
    AND user_id = auth.uid()
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Deposito nao encontrado';
  END IF;

  IF _deposit.status <> 'pending' THEN
    RAISE EXCEPTION 'Deposito ja processado';
  END IF;

  IF ROUND(COALESCE(_deposit.amount, 0)::numeric * 100) <>
     ROUND(COALESCE(_amount, 0)::numeric * 100) THEN
    RAISE EXCEPTION 'Valor do pagamento nao corresponde ao deposito';
  END IF;

  IF _deposit.asaas_payment_id IS NOT NULL THEN
    RETURN QUERY
    SELECT
      _deposit.id,
      _deposit.amount,
      _deposit.reference_code,
      _deposit.asaas_payment_id,
      NULL::uuid;
    RETURN;
  END IF;

  IF _deposit.pix_generation_lock_id IS NOT NULL
     AND _deposit.pix_generation_started_at IS NOT NULL
     AND _deposit.pix_generation_started_at > now() - interval '5 minutes' THEN
    RAISE EXCEPTION 'PIX ja esta sendo gerado para este deposito';
  END IF;

  UPDATE public.deposit_requests
  SET pix_generation_lock_id = gen_random_uuid(),
      pix_generation_started_at = now(),
      pix_generation_error = NULL,
      asaas_payment_status = NULL
  WHERE id = _deposit.id
  RETURNING *
    INTO _deposit;

  RETURN QUERY
  SELECT
    _deposit.id,
    _deposit.amount,
    _deposit.reference_code,
    _deposit.asaas_payment_id,
    _deposit.pix_generation_lock_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.finalize_pix_payment(
  _deposit_id uuid,
  _lock_id uuid,
  _payment_id text
)
RETURNS TABLE (
  deposit_id uuid,
  reference_code text,
  asaas_payment_id text
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _deposit public.deposit_requests%rowtype;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Usuario nao autenticado';
  END IF;

  IF _deposit_id IS NULL OR _lock_id IS NULL OR COALESCE(trim(_payment_id), '') = '' THEN
    RAISE EXCEPTION 'Parametros invalidos';
  END IF;

  UPDATE public.deposit_requests
  SET asaas_payment_id = _payment_id,
      asaas_payment_status = COALESCE(asaas_payment_status, 'PENDING'),
      method = 'pix',
      pix_generation_lock_id = NULL,
      pix_generation_started_at = NULL,
      pix_generation_error = NULL
  WHERE id = _deposit_id
    AND user_id = auth.uid()
    AND status = 'pending'
    AND asaas_payment_id IS NULL
    AND pix_generation_lock_id = _lock_id
  RETURNING *
    INTO _deposit;

  IF NOT FOUND THEN
    SELECT *
      INTO _deposit
    FROM public.deposit_requests
    WHERE id = _deposit_id
      AND user_id = auth.uid()
      AND asaas_payment_id = _payment_id
    LIMIT 1;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Deposito nao disponivel para registrar PIX';
    END IF;
  END IF;

  RETURN QUERY
  SELECT
    _deposit.id,
    _deposit.reference_code,
    _deposit.asaas_payment_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.cancel_pix_payment_reservation(
  _deposit_id uuid,
  _lock_id uuid,
  _error text default NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Usuario nao autenticado';
  END IF;

  UPDATE public.deposit_requests
  SET pix_generation_lock_id = NULL,
      pix_generation_started_at = NULL,
      pix_generation_error = COALESCE(NULLIF(trim(_error), ''), pix_generation_error)
  WHERE id = _deposit_id
    AND user_id = auth.uid()
    AND asaas_payment_id IS NULL
    AND pix_generation_lock_id = _lock_id;
END;
$$;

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
  _transaction_amount numeric;
BEGIN
  SELECT *
    INTO _deposit
  FROM public.deposit_requests
  WHERE asaas_payment_id = _payment_id
     OR reference_code = _external_reference
     OR id::text = _external_reference
  ORDER BY CASE WHEN asaas_payment_id = _payment_id THEN 0 ELSE 1 END,
           created_at DESC
  LIMIT 1
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Deposit not found for payment %', _payment_id;
  END IF;

  UPDATE public.deposit_requests
  SET asaas_payment_id = COALESCE(asaas_payment_id, _payment_id),
      asaas_payment_status = _payment_status,
      method = COALESCE(method, 'pix'),
      pix_generation_lock_id = NULL,
      pix_generation_started_at = NULL
  WHERE id = _deposit.id;

  _detail := 'Ref: ' || COALESCE(_deposit.reference_code, _external_reference, _payment_id);
  _transaction_amount := ABS(COALESCE(_deposit.amount, _amount));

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
          _transaction_amount,
          'Deposito confirmado via PIX',
          _detail,
          'completed'
        );
      END IF;

    WHEN 'DELETED', 'REFUNDED', 'DUNNING', 'OVERDUE' THEN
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

GRANT EXECUTE ON FUNCTION public.reserve_pix_payment(uuid, numeric) TO authenticated;
GRANT EXECUTE ON FUNCTION public.finalize_pix_payment(uuid, uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.cancel_pix_payment_reservation(uuid, uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.handle_asaas_webhook(text, text, numeric, text) TO authenticated;
