
-- Add pix_key to profiles for saving user's default PIX key
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS pix_key text;

-- Create deposit_requests table for tracking deposits
CREATE TABLE public.deposit_requests (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid NOT NULL,
  amount numeric NOT NULL,
  method text NOT NULL DEFAULT 'pix',
  status text NOT NULL DEFAULT 'pending',
  reference_code text NOT NULL DEFAULT encode(gen_random_bytes(6), 'hex'),
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  confirmed_at timestamp with time zone
);

ALTER TABLE public.deposit_requests ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can create own deposits" ON public.deposit_requests
  FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can view own deposits" ON public.deposit_requests
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Admins can view all deposits" ON public.deposit_requests
  FOR SELECT USING (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins can update deposits" ON public.deposit_requests
  FOR UPDATE USING (has_role(auth.uid(), 'admin'::app_role));
