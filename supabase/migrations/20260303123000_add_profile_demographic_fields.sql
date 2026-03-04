alter table public.profiles
  add column if not exists profession text,
  add column if not exists monthly_income_range text;
