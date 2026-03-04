CREATE OR REPLACE FUNCTION public.grant_manual_credit(
  _user_id uuid,
  _amount numeric,
  _description text DEFAULT 'Credito manual para testes'
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _tx_id uuid;
BEGIN
  IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'Acesso negado';
  END IF;

  IF _user_id IS NULL THEN
    RAISE EXCEPTION 'Usuario invalido';
  END IF;

  IF _amount IS NULL OR _amount <= 0 THEN
    RAISE EXCEPTION 'Valor invalido';
  END IF;

  INSERT INTO public.transactions (
    user_id,
    type,
    amount,
    description,
    detail,
    status
  )
  VALUES (
    _user_id,
    'earning',
    _amount,
    COALESCE(NULLIF(trim(_description), ''), 'Credito manual para testes'),
    'Credito manual admin',
    'completed'
  )
  RETURNING id INTO _tx_id;

  RETURN _tx_id;
END;
$$;

GRANT EXECUTE ON FUNCTION public.grant_manual_credit(uuid, numeric, text) TO authenticated;
