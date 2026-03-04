alter table public.companies
add column if not exists daily_yield_percent numeric not null default 0;

alter table public.companies
drop constraint if exists companies_daily_yield_percent_check;

alter table public.companies
add constraint companies_daily_yield_percent_check
check (daily_yield_percent >= 0);

update public.companies
set daily_yield_percent = 0
where daily_yield_percent is null;

do $$
begin
  if exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'companies'
      and column_name = 'total_raised'
  ) then
    execute $sql$
      update public.companies
      set daily_yield_percent = round(
        case
          when coalesce(total_raised, 0) > 0 and coalesce(monthly_revenue, 0) > 0 then
            ((monthly_revenue / 30) / total_raised) * 100
          else 0
        end,
        4
      )
      where daily_yield_percent = 0
    $sql$;
  end if;
end
$$;

comment on column public.companies.daily_yield_percent is
'Percentual diario estimado usado para projecoes de rendimento no app.';
