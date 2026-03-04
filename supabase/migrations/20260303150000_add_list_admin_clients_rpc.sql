create or replace function public.list_admin_clients()
returns table (
  user_id uuid,
  email text,
  phone text,
  created_at timestamptz,
  last_sign_in_at timestamptz,
  full_name text,
  profession text,
  monthly_income_range text,
  investment_experience text,
  investment_goal text,
  investment_horizon text,
  risk_appetite text,
  preferred_sector text,
  planned_ticket_range text,
  onboarding_completed_at timestamptz,
  pending_withdrawals numeric,
  pending_withdrawal_count bigint,
  pending_deposits numeric,
  pending_deposit_count bigint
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
  with withdrawal_summary as (
    select
      wr.user_id,
      coalesce(
        sum(case when wr.status in ('pending', 'processing') then wr.amount else 0 end),
        0
      )::numeric as pending_withdrawals,
      count(*) filter (where wr.status in ('pending', 'processing'))::bigint
        as pending_withdrawal_count
    from public.withdrawal_requests wr
    group by wr.user_id
  ),
  deposit_summary as (
    select
      dr.user_id,
      coalesce(
        sum(case when dr.status = 'pending' then dr.amount else 0 end),
        0
      )::numeric as pending_deposits,
      count(*) filter (where dr.status = 'pending')::bigint as pending_deposit_count
    from public.deposit_requests dr
    group by dr.user_id
  )
  select
    au.id as user_id,
    au.email::text as email,
    nullif(au.phone, '')::text as phone,
    au.created_at,
    au.last_sign_in_at,
    coalesce(
      nullif(p.full_name, ''),
      nullif(au.raw_user_meta_data->>'full_name', ''),
      nullif(split_part(coalesce(au.email, ''), '@', 1), '')
    )::text as full_name,
    p.profession,
    p.monthly_income_range,
    p.investment_experience,
    p.investment_goal,
    p.investment_horizon,
    p.risk_appetite,
    p.preferred_sector,
    p.planned_ticket_range,
    p.onboarding_completed_at,
    coalesce(ws.pending_withdrawals, 0)::numeric as pending_withdrawals,
    coalesce(ws.pending_withdrawal_count, 0)::bigint as pending_withdrawal_count,
    coalesce(ds.pending_deposits, 0)::numeric as pending_deposits,
    coalesce(ds.pending_deposit_count, 0)::bigint as pending_deposit_count
  from auth.users au
  left join public.profiles p on p.user_id = au.id
  left join withdrawal_summary ws on ws.user_id = au.id
  left join deposit_summary ds on ds.user_id = au.id
  where not exists (
    select 1
    from public.user_roles ur
    where ur.user_id = au.id
      and ur.role = 'admin'
  )
  order by au.created_at desc;
end;
$$;

grant execute on function public.list_admin_clients() to authenticated;
