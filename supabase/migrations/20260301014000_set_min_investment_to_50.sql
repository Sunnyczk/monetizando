alter table public.companies
add column if not exists min_investment numeric not null default 50;

alter table public.companies
alter column min_investment set default 50;

update public.companies
set min_investment = 50
where min_investment is distinct from 50;
