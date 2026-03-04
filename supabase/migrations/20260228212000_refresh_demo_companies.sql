update public.companies
set
  name = 'Atlas Renda Prime',
  sector = 'Fintech',
  description = 'Infraestrutura de cobranca e conciliacao para operacoes B2B com receita recorrente, carteira ativa de clientes e alto potencial de expansao em meios de pagamento.',
  min_investment = 50,
  target_amount = 320000,
  total_raised = 278000,
  monthly_revenue = 64200,
  status = 'active',
  risk_level = 'low',
  founded_year = 2019,
  employee_count = 31,
  city = 'Sao Paulo',
  state = 'SP',
  updated_at = now()
where name = 'TechSol Ltda';

update public.companies
set
  name = 'Verde Consumo Plus',
  sector = 'Alimentacao',
  description = 'Marca de alimentacao natural com operacao omnichannel, recompra elevada e distribuicao crescente em redes premium e canais proprios.',
  min_investment = 50,
  target_amount = 240000,
  total_raised = 182000,
  monthly_revenue = 48700,
  status = 'active',
  risk_level = 'moderate',
  founded_year = 2020,
  employee_count = 22,
  city = 'Curitiba',
  state = 'PR',
  updated_at = now()
where name = 'EcoFood ME';

update public.companies
set
  name = 'Rota Log Alpha',
  sector = 'Logistica',
  description = 'Plataforma SaaS para roteirizacao e controle de entregas com contratos corporativos, churn baixo e crescimento consistente em operacoes urbanas.',
  min_investment = 50,
  target_amount = 280000,
  total_raised = 231000,
  monthly_revenue = 59800,
  status = 'active',
  risk_level = 'low',
  founded_year = 2018,
  employee_count = 36,
  city = 'Campinas',
  state = 'SP',
  updated_at = now()
where name = 'LogiMax SA';

update public.companies
set
  name = 'Prisma Saude Income',
  sector = 'Saude',
  description = 'Rede de saude preventiva com assinatura mensal, unidades enxutas e taxa crescente de renovacao em consultas, exames e acompanhamento recorrente.',
  min_investment = 50,
  target_amount = 260000,
  total_raised = 121000,
  monthly_revenue = 33800,
  status = 'open',
  risk_level = 'moderate',
  founded_year = 2021,
  employee_count = 19,
  city = 'Florianopolis',
  state = 'SC',
  updated_at = now()
where name = 'NovaTech';

update public.companies
set
  name = 'Campo Agro Valor',
  sector = 'Agronegocio',
  description = 'Operacao de alimentos premium e rastreaveis com contratos B2B, margem em evolucao e posicionamento forte em producao de alto valor agregado.',
  min_investment = 50,
  target_amount = 340000,
  total_raised = 136000,
  monthly_revenue = 41600,
  status = 'open',
  risk_level = 'moderate',
  founded_year = 2020,
  employee_count = 27,
  city = 'Ribeirao Preto',
  state = 'SP',
  updated_at = now()
where name = 'AgroVerde';

update public.companies
set
  name = 'Viva Performance Yield',
  sector = 'Bem-estar',
  description = 'Rede boutique de studios fitness com recorrencia alta, marca bem posicionada e oportunidade de expansao em bairros de renda media e alta.',
  min_investment = 50,
  target_amount = 420000,
  total_raised = 168000,
  monthly_revenue = 57100,
  status = 'open',
  risk_level = 'moderate',
  founded_year = 2022,
  employee_count = 41,
  city = 'Belo Horizonte',
  state = 'MG',
  updated_at = now()
where name = 'UrbanFit';

insert into public.companies (
  name,
  sector,
  description,
  min_investment,
  total_raised,
  target_amount,
  monthly_revenue,
  status,
  risk_level,
  founded_year,
  employee_count,
  city,
  state
)
select
  'Lume Solar Renda',
  'Energia',
  'Operacao de energia solar por assinatura para pequenas empresas com contratos previsiveis, CAC controlado e forte demanda por reducao de custo fixo.',
  50,
  94000,
  300000,
  36200,
  'open',
  'low',
  2021,
  18,
  'Goiania',
  'GO'
where not exists (
  select 1
  from public.companies
  where name = 'Lume Solar Renda'
);

insert into public.companies (
  name,
  sector,
  description,
  min_investment,
  total_raised,
  target_amount,
  monthly_revenue,
  status,
  risk_level,
  founded_year,
  employee_count,
  city,
  state
)
select
  'Mira Educacao Growth',
  'Educacao',
  'Plataforma de educacao aplicada ao mercado de trabalho com trilhas escalaveis, contratos corporativos e monetizacao combinando assinatura e licenciamento.',
  50,
  72000,
  220000,
  29400,
  'open',
  'moderate',
  2022,
  16,
  'Recife',
  'PE'
where not exists (
  select 1
  from public.companies
  where name = 'Mira Educacao Growth'
);
