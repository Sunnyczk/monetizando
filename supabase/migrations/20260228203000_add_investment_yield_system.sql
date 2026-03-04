create table if not exists public.company_distributions (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  reference_label text not null,
  amount numeric not null check (amount > 0),
  notes text,
  base_amount numeric not null default 0,
  investors_count integer not null default 0,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

alter table public.company_distributions
  add column if not exists company_id uuid references public.companies(id) on delete cascade,
  add column if not exists reference_label text,
  add column if not exists amount numeric,
  add column if not exists notes text,
  add column if not exists base_amount numeric not null default 0,
  add column if not exists investors_count integer not null default 0,
  add column if not exists created_by uuid references auth.users(id) on delete set null,
  add column if not exists created_at timestamptz not null default now();

alter table public.company_distributions enable row level security;

create index if not exists company_distributions_company_created_idx
  on public.company_distributions (company_id, created_at desc);

drop policy if exists "Admins can view all distributions" on public.company_distributions;
drop policy if exists "Admins can create distributions" on public.company_distributions;

create policy "Admins can view all distributions"
  on public.company_distributions
  for select
  to authenticated
  using (public.has_role(auth.uid(), 'admin'::text));

create policy "Admins can create distributions"
  on public.company_distributions
  for insert
  to authenticated
  with check (public.has_role(auth.uid(), 'admin'::text));

create table if not exists public.investment_earnings (
  id uuid primary key default gen_random_uuid(),
  distribution_id uuid not null references public.company_distributions(id) on delete cascade,
  investment_id uuid not null references public.investments(id) on delete cascade,
  company_id uuid not null references public.companies(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  amount numeric not null check (amount >= 0),
  created_at timestamptz not null default now()
);

alter table public.investment_earnings
  add column if not exists distribution_id uuid references public.company_distributions(id) on delete cascade,
  add column if not exists investment_id uuid references public.investments(id) on delete cascade,
  add column if not exists company_id uuid references public.companies(id) on delete cascade,
  add column if not exists user_id uuid references auth.users(id) on delete cascade,
  add column if not exists amount numeric,
  add column if not exists created_at timestamptz not null default now();

alter table public.investment_earnings enable row level security;

create unique index if not exists investment_earnings_distribution_investment_idx
  on public.investment_earnings (distribution_id, investment_id);

create index if not exists investment_earnings_user_created_idx
  on public.investment_earnings (user_id, created_at desc);

create index if not exists investment_earnings_company_created_idx
  on public.investment_earnings (company_id, created_at desc);

drop policy if exists "Users can view own investment earnings" on public.investment_earnings;
drop policy if exists "Admins can view all investment earnings" on public.investment_earnings;

create policy "Users can view own investment earnings"
  on public.investment_earnings
  for select
  using (auth.uid() = user_id);

create policy "Admins can view all investment earnings"
  on public.investment_earnings
  for select
  to authenticated
  using (public.has_role(auth.uid(), 'admin'::text));

alter table public.investments enable row level security;

drop policy if exists "Users can view own investments" on public.investments;
drop policy if exists "Users can create investments" on public.investments;
drop policy if exists "Admins can view all investments" on public.investments;

create policy "Users can view own investments"
  on public.investments
  for select
  using (auth.uid() = user_id);

create policy "Admins can view all investments"
  on public.investments
  for select
  to authenticated
  using (public.has_role(auth.uid(), 'admin'::text));

create or replace function public.get_available_balance(_user_id uuid default auth.uid())
returns numeric
language plpgsql
security definer
set search_path = public
as $$
declare
  _requester uuid := auth.uid();
  _transactions_balance numeric := 0;
  _pending_withdrawals numeric := 0;
begin
  if _requester is null then
    raise exception 'Usuario nao autenticado';
  end if;

  if _user_id is null then
    raise exception 'Usuario invalido';
  end if;

  if _requester <> _user_id and not public.has_role(_requester, 'admin'::text) then
    raise exception 'Acesso negado';
  end if;

  select coalesce(sum(amount), 0)
    into _transactions_balance
  from public.transactions
  where user_id = _user_id
    and coalesce(status, 'completed') = 'completed';

  select coalesce(sum(amount), 0)
    into _pending_withdrawals
  from public.withdrawal_requests
  where user_id = _user_id
    and status in ('pending', 'processing');

  return greatest(_transactions_balance - _pending_withdrawals, 0);
end;
$$;

create or replace function public.safe_invest(
  _company_id uuid,
  _amount numeric
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  _user_id uuid := auth.uid();
  _available numeric := 0;
  _investment_id uuid;
  _company public.companies%rowtype;
  _remaining_capacity numeric := 0;
begin
  if _user_id is null then
    raise exception 'Usuario nao autenticado';
  end if;

  if _company_id is null then
    raise exception 'Empresa invalida';
  end if;

  if _amount is null or _amount <= 0 then
    raise exception 'Valor do aporte invalido';
  end if;

  perform pg_advisory_xact_lock(hashtext(_user_id::text));
  perform pg_advisory_xact_lock(hashtext(_company_id::text));

  select *
    into _company
  from public.companies
  where id = _company_id
  for update;

  if not found then
    raise exception 'Empresa nao encontrada';
  end if;

  if _company.status not in ('open', 'active') then
    raise exception 'A empresa nao esta aberta para novos aportes';
  end if;

  if _amount < coalesce(_company.min_investment, 0) then
    raise exception 'Aporte minimo atual: %', coalesce(_company.min_investment, 0);
  end if;

  _available := public.get_available_balance(_user_id);

  if _amount > _available then
    raise exception 'Saldo insuficiente para investir';
  end if;

  if coalesce(_company.target_amount, 0) > 0 then
    _remaining_capacity := greatest(
      coalesce(_company.target_amount, 0) - coalesce(_company.total_raised, 0),
      0
    );

    if _amount > _remaining_capacity then
      raise exception 'A empresa possui apenas % disponivel para captar neste momento', _remaining_capacity;
    end if;
  end if;

  insert into public.investments (
    user_id,
    company_id,
    amount,
    status
  )
  values (
    _user_id,
    _company_id,
    _amount,
    'active'
  )
  returning id into _investment_id;

  update public.companies
  set total_raised = coalesce(total_raised, 0) + _amount,
      status = case
        when status = 'open' then 'active'
        else status
      end
  where id = _company_id;

  insert into public.transactions (
    user_id,
    type,
    amount,
    description,
    detail,
    company_id,
    status,
    created_at
  )
  values (
    _user_id,
    'investment',
    -abs(_amount),
    'Aporte em ' || _company.name,
    'Investimento confirmado',
    _company_id,
    'completed',
    now()
  );

  return _investment_id;
end;
$$;

create or replace function public.distribute_company_earnings(
  _company_id uuid,
  _amount numeric,
  _reference_label text,
  _notes text default null
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  _admin_id uuid := auth.uid();
  _company_name text;
  _distribution_id uuid;
  _base_amount numeric := 0;
  _investors_count integer := 0;
  _total_rows integer := 0;
  _remaining numeric := 0;
  _allocation numeric := 0;
  _period_label text;
  _record record;
begin
  if _admin_id is null or not public.has_role(_admin_id, 'admin'::text) then
    raise exception 'Acesso negado';
  end if;

  if _company_id is null then
    raise exception 'Empresa invalida';
  end if;

  if _amount is null or _amount <= 0 then
    raise exception 'Valor de rendimento invalido';
  end if;

  _period_label := trim(coalesce(_reference_label, ''));

  if _period_label = '' then
    raise exception 'Informe o periodo ou referencia da distribuicao';
  end if;

  perform pg_advisory_xact_lock(hashtext(_company_id::text));

  select name
    into _company_name
  from public.companies
  where id = _company_id;

  if _company_name is null then
    raise exception 'Empresa nao encontrada';
  end if;

  select
    coalesce(sum(amount), 0),
    count(*)
    into _base_amount, _investors_count
  from public.investments
  where company_id = _company_id
    and status = 'active';

  if _base_amount <= 0 or _investors_count = 0 then
    raise exception 'Nao ha investidores ativos para distribuir rendimento';
  end if;

  insert into public.company_distributions (
    company_id,
    reference_label,
    amount,
    notes,
    base_amount,
    investors_count,
    created_by
  )
  values (
    _company_id,
    _period_label,
    _amount,
    nullif(trim(coalesce(_notes, '')), ''),
    _base_amount,
    _investors_count,
    _admin_id
  )
  returning id into _distribution_id;

  select count(*)
    into _total_rows
  from public.investments
  where company_id = _company_id
    and status = 'active';

  _remaining := round(_amount::numeric, 2);

  for _record in
    select
      id,
      user_id,
      amount,
      row_number() over (order by invested_at, id) as row_num
    from public.investments
    where company_id = _company_id
      and status = 'active'
    order by invested_at, id
  loop
    if _record.row_num < _total_rows then
      _allocation := round((_amount * _record.amount / _base_amount)::numeric, 2);
      _allocation := least(_allocation, _remaining);
      _remaining := _remaining - _allocation;
    else
      _allocation := _remaining;
    end if;

    if _allocation <= 0 then
      continue;
    end if;

    insert into public.investment_earnings (
      distribution_id,
      investment_id,
      company_id,
      user_id,
      amount,
      created_at
    )
    values (
      _distribution_id,
      _record.id,
      _company_id,
      _record.user_id,
      _allocation,
      now()
    );

    insert into public.transactions (
      user_id,
      type,
      amount,
      description,
      detail,
      company_id,
      status,
      created_at
    )
    values (
      _record.user_id,
      'earning',
      _allocation,
      'Rendimento de ' || _company_name,
      'Periodo: ' || _period_label,
      _company_id,
      'completed',
      now()
    );
  end loop;

  return _distribution_id;
end;
$$;

create or replace function public.list_company_distributions()
returns table (
  id uuid,
  company_id uuid,
  company_name text,
  reference_label text,
  amount numeric,
  base_amount numeric,
  investors_count integer,
  notes text,
  created_at timestamptz,
  created_by uuid
)
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null or not public.has_role(auth.uid(), 'admin'::text) then
    raise exception 'Acesso negado';
  end if;

  return query
  select
    distribution.id,
    distribution.company_id,
    company.name,
    distribution.reference_label,
    distribution.amount,
    distribution.base_amount,
    distribution.investors_count,
    distribution.notes,
    distribution.created_at,
    distribution.created_by
  from public.company_distributions as distribution
  join public.companies as company
    on company.id = distribution.company_id
  order by distribution.created_at desc;
end;
$$;

create or replace function public.safe_withdraw(
  _amount numeric,
  _pix_key text
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  _user_id uuid := auth.uid();
  _available numeric := 0;
  _withdrawal_id uuid;
begin
  if _user_id is null then
    raise exception 'Usuario nao autenticado';
  end if;

  if _amount is null or _amount <= 0 then
    raise exception 'Valor invalido';
  end if;

  if _pix_key is null or length(trim(_pix_key)) < 3 then
    raise exception 'Chave Pix invalida';
  end if;

  if exists (
    select 1
    from public.withdrawal_requests
    where user_id = _user_id
      and status in ('pending', 'processing')
  ) then
    raise exception 'Voce ja possui um saque em processamento.';
  end if;

  _available := public.get_available_balance(_user_id);

  if _amount > _available then
    raise exception 'Saldo insuficiente para saque.';
  end if;

  insert into public.withdrawal_requests (user_id, amount, pix_key, status)
  values (_user_id, _amount, trim(_pix_key), 'pending')
  returning id into _withdrawal_id;

  return _withdrawal_id;
end;
$$;

grant execute on function public.get_available_balance(uuid) to authenticated;
grant execute on function public.safe_invest(uuid, numeric) to authenticated;
grant execute on function public.distribute_company_earnings(uuid, numeric, text, text) to authenticated;
grant execute on function public.list_company_distributions() to authenticated;
grant execute on function public.safe_withdraw(numeric, text) to authenticated;
