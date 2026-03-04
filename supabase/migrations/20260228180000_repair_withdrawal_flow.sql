create extension if not exists pgcrypto;

create table if not exists public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null,
  role text not null default 'user'
);

alter table public.user_roles enable row level security;

create unique index if not exists user_roles_user_id_role_idx
  on public.user_roles (user_id, role);

drop policy if exists "Users can view own roles" on public.user_roles;

create policy "Users can view own roles"
  on public.user_roles
  for select
  using (auth.uid() = user_id);

create or replace function public.has_role(_user_id uuid, _role text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.user_roles
    where user_id = _user_id
      and role::text = _role
  );
$$;

create table if not exists public.transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null,
  type text not null,
  amount numeric not null,
  description text not null,
  created_at timestamptz not null default now()
);

alter table public.transactions
  add column if not exists user_id uuid references auth.users(id) on delete cascade,
  add column if not exists type text,
  add column if not exists amount numeric,
  add column if not exists description text,
  add column if not exists detail text,
  add column if not exists status text default 'completed',
  add column if not exists company_id uuid,
  add column if not exists created_at timestamptz default now();

alter table public.transactions enable row level security;

drop policy if exists "Users can view own transactions" on public.transactions;
drop policy if exists "Admins can view all transactions" on public.transactions;
drop policy if exists "Admins can create transactions" on public.transactions;

create policy "Users can view own transactions"
  on public.transactions
  for select
  using (auth.uid() = user_id);

create policy "Admins can view all transactions"
  on public.transactions
  for select
  to authenticated
  using (public.has_role(auth.uid(), 'admin'::text));

create policy "Admins can create transactions"
  on public.transactions
  for insert
  to authenticated
  with check (public.has_role(auth.uid(), 'admin'::text));

create table if not exists public.deposit_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null,
  amount numeric not null,
  method text not null default 'pix',
  status text not null default 'pending',
  reference_code text not null default encode(gen_random_bytes(6), 'hex'),
  created_at timestamptz not null default now(),
  confirmed_at timestamptz
);

alter table public.deposit_requests
  add column if not exists user_id uuid references auth.users(id) on delete cascade,
  add column if not exists amount numeric,
  add column if not exists method text default 'pix',
  add column if not exists status text default 'pending',
  add column if not exists reference_code text default encode(gen_random_bytes(6), 'hex'),
  add column if not exists created_at timestamptz default now(),
  add column if not exists confirmed_at timestamptz,
  add column if not exists asaas_payment_id text,
  add column if not exists pix_qr_code text,
  add column if not exists pix_payload text,
  add column if not exists pix_expiry_date timestamptz;

alter table public.deposit_requests enable row level security;

drop policy if exists "Users can view own deposits" on public.deposit_requests;
drop policy if exists "Users can create own deposits" on public.deposit_requests;
drop policy if exists "Admins can view all deposits" on public.deposit_requests;
drop policy if exists "Admins can update deposits" on public.deposit_requests;

create policy "Users can view own deposits"
  on public.deposit_requests
  for select
  using (auth.uid() = user_id);

create policy "Users can create own deposits"
  on public.deposit_requests
  for insert
  with check (auth.uid() = user_id);

create policy "Admins can view all deposits"
  on public.deposit_requests
  for select
  to authenticated
  using (public.has_role(auth.uid(), 'admin'::text));

create policy "Admins can update deposits"
  on public.deposit_requests
  for update
  to authenticated
  using (public.has_role(auth.uid(), 'admin'::text));

alter table public.profiles enable row level security;

drop policy if exists "Admins can view all profiles" on public.profiles;

create policy "Admins can view all profiles"
  on public.profiles
  for select
  to authenticated
  using (public.has_role(auth.uid(), 'admin'::text));

alter table public.investments enable row level security;

drop policy if exists "Admins can view all investments" on public.investments;

create policy "Admins can view all investments"
  on public.investments
  for select
  to authenticated
  using (public.has_role(auth.uid(), 'admin'::text));

alter table public.companies enable row level security;

drop policy if exists "Admins can manage companies" on public.companies;

create policy "Admins can manage companies"
  on public.companies
  for all
  to authenticated
  using (public.has_role(auth.uid(), 'admin'::text))
  with check (public.has_role(auth.uid(), 'admin'::text));

create table if not exists public.withdrawal_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null,
  amount numeric not null,
  pix_key text,
  status text not null default 'pending',
  requested_at timestamptz not null default now(),
  processed_at timestamptz,
  created_at timestamptz not null default now()
);

alter table public.withdrawal_requests
  add column if not exists user_id uuid references auth.users(id) on delete cascade,
  add column if not exists amount numeric,
  add column if not exists pix_key text,
  add column if not exists status text default 'pending',
  add column if not exists requested_at timestamptz default now(),
  add column if not exists processed_at timestamptz,
  add column if not exists created_at timestamptz default now();

update public.withdrawal_requests
set status = 'approved'
where status = 'completed';

alter table public.withdrawal_requests
  alter column status set default 'pending',
  alter column requested_at set default now(),
  alter column created_at set default now();

do $$
begin
  if exists (
    select 1
    from pg_constraint
    where conname = 'withdrawal_requests_status_check'
      and conrelid = 'public.withdrawal_requests'::regclass
  ) then
    alter table public.withdrawal_requests
      drop constraint withdrawal_requests_status_check;
  end if;
end $$;

alter table public.withdrawal_requests
  add constraint withdrawal_requests_status_check
  check (status in ('pending', 'processing', 'approved', 'rejected'));

alter table public.withdrawal_requests enable row level security;

create index if not exists withdrawal_requests_user_status_idx
  on public.withdrawal_requests (user_id, status);

create index if not exists withdrawal_requests_requested_at_idx
  on public.withdrawal_requests (requested_at desc);

drop policy if exists "Users can view own withdrawals" on public.withdrawal_requests;
drop policy if exists "Users can create withdrawals" on public.withdrawal_requests;
drop policy if exists "Admins can view all withdrawals" on public.withdrawal_requests;
drop policy if exists "Admins can update withdrawals" on public.withdrawal_requests;
drop policy if exists "Users can update own withdrawals" on public.withdrawal_requests;

create policy "Users can view own withdrawals"
  on public.withdrawal_requests
  for select
  using (auth.uid() = user_id);

create policy "Users can create withdrawals"
  on public.withdrawal_requests
  for insert
  with check (auth.uid() = user_id);

create policy "Admins can view all withdrawals"
  on public.withdrawal_requests
  for select
  to authenticated
  using (public.has_role(auth.uid(), 'admin'::text));

create policy "Admins can update withdrawals"
  on public.withdrawal_requests
  for update
  to authenticated
  using (public.has_role(auth.uid(), 'admin'::text));

create or replace function public.list_deposit_requests()
returns table (
  id uuid,
  user_id uuid,
  amount numeric,
  reference_code text,
  status text,
  method text,
  created_at timestamptz,
  confirmed_at timestamptz,
  full_name text
)
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.has_role(auth.uid(), 'admin'::text) then
    raise exception 'Acesso negado';
  end if;

  return query
  select
    dr.id,
    dr.user_id,
    dr.amount,
    dr.reference_code,
    dr.status,
    dr.method,
    dr.created_at,
    dr.confirmed_at,
    p.full_name
  from public.deposit_requests dr
  left join public.profiles p on p.user_id = dr.user_id
  order by dr.created_at desc;
end;
$$;

create or replace function public.list_withdrawal_requests()
returns table (
  id uuid,
  user_id uuid,
  amount numeric,
  pix_key text,
  status text,
  requested_at timestamptz,
  created_at timestamptz,
  processed_at timestamptz,
  full_name text
)
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.has_role(auth.uid(), 'admin'::text) then
    raise exception 'Acesso negado';
  end if;

  return query
  select
    wr.id,
    wr.user_id,
    wr.amount,
    wr.pix_key,
    wr.status,
    wr.requested_at,
    wr.created_at,
    wr.processed_at,
    p.full_name
  from public.withdrawal_requests wr
  left join public.profiles p on p.user_id = wr.user_id
  order by coalesce(wr.requested_at, wr.created_at) desc;
end;
$$;

create or replace function public.approve_deposit(
  _request_id uuid
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  _dep public.deposit_requests%rowtype;
begin
  if not public.has_role(auth.uid(), 'admin'::text) then
    raise exception 'Acesso negado';
  end if;

  select *
    into _dep
  from public.deposit_requests
  where id = _request_id
  for update;

  if not found then
    raise exception 'Solicitacao de deposito nao encontrada';
  end if;

  if _dep.status <> 'pending' then
    raise exception 'Solicitacao de deposito ja processada';
  end if;

  update public.deposit_requests
  set status = 'confirmed',
      confirmed_at = now()
  where id = _request_id;

  insert into public.transactions (
    user_id,
    type,
    amount,
    description,
    detail,
    status,
    created_at
  )
  values (
    _dep.user_id,
    'deposit',
    abs(_dep.amount),
    'Deposito confirmado via Pix',
    'Ref: ' || coalesce(_dep.reference_code, '-'),
    'completed',
    now()
  );
end;
$$;

create or replace function public.reject_deposit(
  _request_id uuid
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.has_role(auth.uid(), 'admin'::text) then
    raise exception 'Acesso negado';
  end if;

  update public.deposit_requests
  set status = 'rejected',
      confirmed_at = now()
  where id = _request_id
    and status = 'pending';

  if not found then
    raise exception 'Solicitacao de deposito nao encontrada ou ja processada';
  end if;
end;
$$;

create or replace function public.grant_manual_credit(
  _user_id uuid,
  _amount numeric,
  _description text default 'Credito manual para testes'
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  _tx_id uuid;
begin
  if auth.uid() is null or not public.has_role(auth.uid(), 'admin'::text) then
    raise exception 'Acesso negado';
  end if;

  if _user_id is null then
    raise exception 'Usuario invalido';
  end if;

  if _amount is null or _amount <= 0 then
    raise exception 'Valor invalido';
  end if;

  insert into public.transactions (
    user_id,
    type,
    amount,
    description,
    detail,
    status,
    created_at
  )
  values (
    _user_id,
    'earning',
    _amount,
    coalesce(nullif(trim(_description), ''), 'Credito manual para testes'),
    'Credito manual admin',
    'completed',
    now()
  )
  returning id into _tx_id;

  return _tx_id;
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
  _total_earnings numeric := 0;
  _approved_withdrawals numeric := 0;
  _pending_withdrawals numeric := 0;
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

  select coalesce(sum(case when type = 'earning' then amount else 0 end), 0)
    into _total_earnings
  from public.transactions
  where user_id = _user_id;

  select coalesce(sum(amount), 0)
    into _approved_withdrawals
  from public.withdrawal_requests
  where user_id = _user_id
    and status = 'approved';

  select coalesce(sum(amount), 0)
    into _pending_withdrawals
  from public.withdrawal_requests
  where user_id = _user_id
    and status in ('pending', 'processing');

  _available := _total_earnings - _approved_withdrawals - _pending_withdrawals;

  if _amount > _available then
    raise exception 'Saldo insuficiente para saque.';
  end if;

  insert into public.withdrawal_requests (user_id, amount, pix_key, status)
  values (_user_id, _amount, trim(_pix_key), 'pending')
  returning id into _withdrawal_id;

  return _withdrawal_id;
end;
$$;

create or replace function public.approve_withdraw(
  _request_id uuid
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  _wd public.withdrawal_requests%rowtype;
begin
  if not public.has_role(auth.uid(), 'admin'::text) then
    raise exception 'Acesso negado';
  end if;

  select *
    into _wd
  from public.withdrawal_requests
  where id = _request_id
  for update;

  if not found then
    raise exception 'Solicitacao de saque nao encontrada';
  end if;

  if _wd.status <> 'pending' then
    raise exception 'Solicitacao de saque ja processada';
  end if;

  update public.withdrawal_requests
  set status = 'approved',
      processed_at = now()
  where id = _request_id;

  insert into public.transactions (
    user_id,
    type,
    amount,
    description,
    created_at
  )
  values (
    _wd.user_id,
    'withdrawal',
    -abs(_wd.amount),
    'Saque processado via Pix',
    now()
  );
end;
$$;

create or replace function public.reject_withdraw(
  _request_id uuid
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.has_role(auth.uid(), 'admin'::text) then
    raise exception 'Acesso negado';
  end if;

  update public.withdrawal_requests
  set status = 'rejected',
      processed_at = now()
  where id = _request_id
    and status = 'pending';

  if not found then
    raise exception 'Solicitacao de saque nao encontrada ou ja processada';
  end if;
end;
$$;

grant execute on function public.has_role(uuid, text) to authenticated;
grant execute on function public.list_deposit_requests() to authenticated;
grant execute on function public.list_withdrawal_requests() to authenticated;
grant execute on function public.safe_withdraw(numeric, text) to authenticated;
grant execute on function public.approve_withdraw(uuid) to authenticated;
grant execute on function public.reject_withdraw(uuid) to authenticated;
grant execute on function public.approve_deposit(uuid) to authenticated;
grant execute on function public.reject_deposit(uuid) to authenticated;
grant execute on function public.grant_manual_credit(uuid, numeric, text) to authenticated;
