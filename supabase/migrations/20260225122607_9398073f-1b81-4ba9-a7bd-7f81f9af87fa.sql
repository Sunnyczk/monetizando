
-- =====================================================
-- PHASE 1: FINANCIAL BLINDAGE - RPC FUNCTIONS
-- =====================================================

-- 1. safe_deposit: Creates a deposit request securely
CREATE OR REPLACE FUNCTION public.safe_deposit(
  _amount numeric
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _user_id uuid := auth.uid();
  _deposit_id uuid;
BEGIN
  -- Validate user is authenticated
  IF _user_id IS NULL THEN
    RAISE EXCEPTION 'Usuário não autenticado';
  END IF;

  -- Validate amount
  IF _amount IS NULL OR _amount < 100 THEN
    RAISE EXCEPTION 'Valor mínimo de depósito é R$ 100,00';
  END IF;

  IF _amount > 1000000 THEN
    RAISE EXCEPTION 'Valor máximo de depósito é R$ 1.000.000,00';
  END IF;

  -- Create deposit request
  INSERT INTO deposit_requests (user_id, amount)
  VALUES (_user_id, _amount)
  RETURNING id INTO _deposit_id;

  RETURN _deposit_id;
END;
$$;

-- 2. safe_withdraw: Creates a withdrawal request with full validation
CREATE OR REPLACE FUNCTION public.safe_withdraw(
  _amount numeric,
  _pix_key text
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _user_id uuid := auth.uid();
  _available numeric;
  _total_earnings numeric;
  _total_withdrawn numeric;
  _pending_withdrawals numeric;
  _withdrawal_id uuid;
BEGIN
  -- Validate user
  IF _user_id IS NULL THEN
    RAISE EXCEPTION 'Usuário não autenticado';
  END IF;

  -- Validate amount
  IF _amount IS NULL OR _amount <= 0 THEN
    RAISE EXCEPTION 'Valor inválido';
  END IF;

  -- Validate PIX key
  IF _pix_key IS NULL OR length(trim(_pix_key)) < 3 THEN
    RAISE EXCEPTION 'Chave PIX inválida';
  END IF;

  -- Block multiple pending withdrawals
  IF EXISTS (
    SELECT 1 FROM withdrawal_requests
    WHERE user_id = _user_id AND status = 'pending'
  ) THEN
    RAISE EXCEPTION 'Você já possui um saque pendente. Aguarde o processamento antes de solicitar outro.';
  END IF;

  -- Calculate available balance from transactions
  SELECT COALESCE(SUM(
    CASE WHEN type = 'earning' THEN amount ELSE 0 END
  ), 0) INTO _total_earnings
  FROM transactions WHERE user_id = _user_id AND status = 'completed';

  SELECT COALESCE(SUM(amount), 0) INTO _total_withdrawn
  FROM withdrawal_requests WHERE user_id = _user_id AND status = 'approved';

  SELECT COALESCE(SUM(amount), 0) INTO _pending_withdrawals
  FROM withdrawal_requests WHERE user_id = _user_id AND status = 'pending';

  _available := _total_earnings - _total_withdrawn - _pending_withdrawals;

  IF _amount > _available THEN
    RAISE EXCEPTION 'Saldo insuficiente. Disponível: R$ %', to_char(_available, 'FM999G999G999D00');
  END IF;

  -- Create withdrawal request
  INSERT INTO withdrawal_requests (user_id, amount, pix_key)
  VALUES (_user_id, _amount, _pix_key)
  RETURNING id INTO _withdrawal_id;

  RETURN _withdrawal_id;
END;
$$;

-- 3. approve_withdraw: Admin approves a withdrawal
CREATE OR REPLACE FUNCTION public.approve_withdraw(
  _request_id uuid
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _wd withdrawal_requests%ROWTYPE;
BEGIN
  -- Verify admin
  IF NOT has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'Acesso negado';
  END IF;

  -- Get and lock the request
  SELECT * INTO _wd FROM withdrawal_requests
  WHERE id = _request_id FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Solicitação não encontrada';
  END IF;

  IF _wd.status != 'pending' THEN
    RAISE EXCEPTION 'Solicitação já processada';
  END IF;

  -- Update status
  UPDATE withdrawal_requests
  SET status = 'approved', processed_at = now()
  WHERE id = _request_id;

  -- Create transaction record
  INSERT INTO transactions (user_id, type, amount, description, detail, status)
  VALUES (
    _wd.user_id,
    'withdrawal',
    -_wd.amount,
    'Saque aprovado via PIX',
    _wd.pix_key,
    'completed'
  );
END;
$$;

-- 4. reject_withdraw: Admin rejects a withdrawal
CREATE OR REPLACE FUNCTION public.reject_withdraw(
  _request_id uuid
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _wd withdrawal_requests%ROWTYPE;
BEGIN
  -- Verify admin
  IF NOT has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'Acesso negado';
  END IF;

  SELECT * INTO _wd FROM withdrawal_requests
  WHERE id = _request_id FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Solicitação não encontrada';
  END IF;

  IF _wd.status != 'pending' THEN
    RAISE EXCEPTION 'Solicitação já processada';
  END IF;

  UPDATE withdrawal_requests
  SET status = 'rejected', processed_at = now()
  WHERE id = _request_id;
END;
$$;

-- 5. approve_deposit: Admin confirms a deposit
CREATE OR REPLACE FUNCTION public.approve_deposit(
  _request_id uuid
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _dep deposit_requests%ROWTYPE;
BEGIN
  IF NOT has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'Acesso negado';
  END IF;

  SELECT * INTO _dep FROM deposit_requests
  WHERE id = _request_id FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Depósito não encontrado';
  END IF;

  IF _dep.status != 'pending' THEN
    RAISE EXCEPTION 'Depósito já processado';
  END IF;

  -- Approve deposit
  UPDATE deposit_requests
  SET status = 'confirmed', confirmed_at = now()
  WHERE id = _request_id;

  -- Create transaction for the user
  INSERT INTO transactions (user_id, type, amount, description, detail, status)
  VALUES (
    _dep.user_id,
    'deposit',
    _dep.amount,
    'Depósito confirmado via PIX',
    'Ref: ' || _dep.reference_code,
    'completed'
  );
END;
$$;

-- 6. reject_deposit: Admin rejects a deposit
CREATE OR REPLACE FUNCTION public.reject_deposit(
  _request_id uuid
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _dep deposit_requests%ROWTYPE;
BEGIN
  IF NOT has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'Acesso negado';
  END IF;

  SELECT * INTO _dep FROM deposit_requests
  WHERE id = _request_id FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Depósito não encontrado';
  END IF;

  IF _dep.status != 'pending' THEN
    RAISE EXCEPTION 'Depósito já processado';
  END IF;

  UPDATE deposit_requests
  SET status = 'rejected', confirmed_at = now()
  WHERE id = _request_id;
END;
$$;

-- Grant execute to authenticated users
GRANT EXECUTE ON FUNCTION public.safe_deposit(numeric) TO authenticated;
GRANT EXECUTE ON FUNCTION public.safe_withdraw(numeric, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.approve_withdraw(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.reject_withdraw(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.approve_deposit(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.reject_deposit(uuid) TO authenticated;
