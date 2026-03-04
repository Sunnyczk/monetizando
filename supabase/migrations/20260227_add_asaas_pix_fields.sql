-- Add Asaas Pix payment tracking to deposit_requests
ALTER TABLE deposit_requests
ADD COLUMN IF NOT EXISTS asaas_payment_id text UNIQUE,
ADD COLUMN IF NOT EXISTS pix_qr_code text,
ADD COLUMN IF NOT EXISTS pix_payload text,
ADD COLUMN IF NOT EXISTS pix_expiry_date timestamp with time zone;

-- Add index for faster lookups
CREATE INDEX IF NOT EXISTS idx_deposit_requests_asaas_payment_id 
ON deposit_requests(asaas_payment_id);

-- Create a function to handle Asaas webhook notifications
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
  _deposit_id uuid;
  _user_id uuid;
BEGIN
  -- Find the deposit request by asaas payment id
  SELECT id, user_id INTO _deposit_id, _user_id
  FROM deposit_requests
  WHERE asaas_payment_id = _payment_id;

  IF _deposit_id IS NULL THEN
    -- Try to find by external reference
    SELECT id, user_id INTO _deposit_id, _user_id
    FROM deposit_requests
    WHERE reference_code = _external_reference;
  END IF;

  IF _deposit_id IS NULL THEN
    RAISE EXCEPTION 'Deposit not found for payment %', _payment_id;
  END IF;

  -- Map Asaas status to our status
  CASE _payment_status
    WHEN 'CONFIRMED', 'RECEIVED' THEN
      -- Payment confirmed - auto-approve
      UPDATE deposit_requests
      SET status = 'confirmed', confirmed_at = now()
      WHERE id = _deposit_id;

      -- Create transaction for the user
      INSERT INTO transactions (user_id, type, amount, description, detail, status)
      VALUES (
        _user_id,
        'deposit',
        _amount,
        'Depósito confirmado via PIX',
        'Ref: ' || _external_reference,
        'completed'
      );

    WHEN 'DELETED', 'REFUNDED', 'DUNNING' THEN
      -- Payment failed or was deleted
      UPDATE deposit_requests
      SET status = 'rejected', confirmed_at = now()
      WHERE id = _deposit_id;

    ELSE
      -- Pending or other status - keep as is
      NULL;
  END CASE;
END;
$$;

-- Grant execute to authenticated users
GRANT EXECUTE ON FUNCTION public.handle_asaas_webhook(text, text, numeric, text) TO authenticated;
