import { supabase } from "@/integrations/supabase/client";
import { demoCompanies, getDemoCompanyByName } from "@/lib/demoCompanies";
import { normalizeInvestmentName } from "@/lib/catalogNames";
import { MIN_INVESTMENT_AMOUNT } from "@/lib/investmentConfig";
import { getInvestmentDescription } from "@/lib/investmentCopy";
import { deriveDailyYieldPercent } from "@/lib/companyMetrics";

export interface CompanyOpportunity {
  id: string;
  name: string;
  sector: string;
  description: string | null;
  min_investment: number;
  total_raised: number;
  target_amount: number;
  monthly_revenue: number;
  daily_yield_percent: number;
  status: string;
  risk_level: string;
  founded_year: number | null;
  employee_count: number | null;
  city: string | null;
  state: string | null;
  isDemo?: boolean;
}

export type CompanyRow = Partial<CompanyOpportunity> & {
  id: string;
  name: string;
};

export const normalizeCompany = (
  company: CompanyRow,
  options?: { isDemo?: boolean }
): CompanyOpportunity => {
  const canonicalCompany = getDemoCompanyByName(company.name);
  const normalizedName = normalizeInvestmentName(company.name);
  const totalRaised = Number(
    company.total_raised ?? canonicalCompany?.total_raised ?? 0
  );
  const targetAmount = Number(
    company.target_amount ?? canonicalCompany?.target_amount ?? 250000
  );
  const monthlyRevenue = Number(
    company.monthly_revenue ?? canonicalCompany?.monthly_revenue ?? 0
  );
  const explicitDailyYield = Number(company.daily_yield_percent ?? Number.NaN);
  const configuredDailyYield = Number.isFinite(explicitDailyYield)
    ? explicitDailyYield
    : null;

  return {
    id: company.id,
    name: normalizedName,
    sector: company.sector || canonicalCompany?.sector || "Setor nao informado",
    description: getInvestmentDescription(
      normalizedName,
      company.sector || canonicalCompany?.sector,
      company.description
    ),
    min_investment: Number(
      company.min_investment ??
        canonicalCompany?.min_investment ??
        MIN_INVESTMENT_AMOUNT
    ),
    total_raised: totalRaised,
    target_amount: targetAmount,
    monthly_revenue: monthlyRevenue,
    daily_yield_percent: deriveDailyYieldPercent({
      daily_yield_percent:
        configuredDailyYield !== null && configuredDailyYield > 0
          ? configuredDailyYield
          : canonicalCompany?.daily_yield_percent ?? null,
      monthly_revenue: monthlyRevenue,
      total_raised:
        totalRaised > 0
          ? totalRaised
          : Number(canonicalCompany?.total_raised ?? 0),
    }),
    status: company.status || canonicalCompany?.status || "open",
    risk_level: company.risk_level || canonicalCompany?.risk_level || "moderate",
    founded_year: company.founded_year ?? canonicalCompany?.founded_year ?? null,
    employee_count:
      company.employee_count ?? canonicalCompany?.employee_count ?? null,
    city: company.city || canonicalCompany?.city || null,
    state: company.state || canonicalCompany?.state || null,
    isDemo: options?.isDemo ?? company.isDemo,
  };
};

export const buildDemoCatalog = (): CompanyOpportunity[] =>
  demoCompanies.map((company, index) =>
    normalizeCompany(
      {
        id: `demo-${index + 1}`,
        ...company,
      },
      { isDemo: true }
    )
  );

export const fetchPublishedCompanies = async () => {
  const { data, error } = await supabase
    .from("companies")
    .select("*")
    .in("status", ["open", "active"])
    .order("created_at", { ascending: false });

  if (error) {
    throw error;
  }

  return ((data || []) as CompanyRow[]).map((company) => normalizeCompany(company));
};
