drop policy if exists "Authenticated users can view available companies" on public.companies;

create policy "Authenticated users can view available companies"
  on public.companies
  for select
  to authenticated
  using (
    status in ('open', 'active')
    or exists (
      select 1
      from public.investments
      where company_id = id
        and user_id = auth.uid()
    )
  );
