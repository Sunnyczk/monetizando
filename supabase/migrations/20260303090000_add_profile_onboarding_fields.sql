alter table public.profiles
  add column if not exists investment_experience text,
  add column if not exists investment_goal text,
  add column if not exists investment_horizon text,
  add column if not exists risk_appetite text,
  add column if not exists preferred_sector text,
  add column if not exists planned_ticket_range text,
  add column if not exists onboarding_completed_at timestamptz;
