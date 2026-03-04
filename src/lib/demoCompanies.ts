import type { TablesInsert } from "@/integrations/supabase/types";
import { supabase } from "@/integrations/supabase/client";
import {
  isLegacyInvestmentName,
  normalizeInvestmentName,
} from "@/lib/catalogNames";
import { MIN_INVESTMENT_AMOUNT } from "@/lib/investmentConfig";
import { getInvestmentDescription } from "@/lib/investmentCopy";

export const demoCompanies: TablesInsert<"companies">[] = [
  {
    name: "Tesouro Selic",
    sector: "Reserva e liquidez",
    description: getInvestmentDescription("Tesouro Selic", "Reserva e liquidez"),
    min_investment: MIN_INVESTMENT_AMOUNT,
    total_raised: 278000,
    target_amount: 320000,
    monthly_revenue: 3420,
    daily_yield_percent: 0.041,
    status: "active",
    risk_level: "low",
    founded_year: null,
    employee_count: null,
    city: null,
    state: null,
  },
  {
    name: "CDB Liquidez Diaria",
    sector: "Renda fixa",
    description: getInvestmentDescription("CDB Liquidez Diaria", "Renda fixa"),
    min_investment: MIN_INVESTMENT_AMOUNT,
    total_raised: 182000,
    target_amount: 240000,
    monthly_revenue: 2130,
    daily_yield_percent: 0.039,
    status: "active",
    risk_level: "low",
    founded_year: null,
    employee_count: null,
    city: null,
    state: null,
  },
  {
    name: "LCI / LCA Isentas",
    sector: "Renda fixa isenta",
    description: getInvestmentDescription("LCI / LCA Isentas", "Renda fixa isenta"),
    min_investment: MIN_INVESTMENT_AMOUNT,
    total_raised: 231000,
    target_amount: 280000,
    monthly_revenue: 2560,
    daily_yield_percent: 0.037,
    status: "active",
    risk_level: "low",
    founded_year: null,
    employee_count: null,
    city: null,
    state: null,
  },
  {
    name: "Debenture Incentivada",
    sector: "Credito privado",
    description: getInvestmentDescription("Debenture Incentivada", "Credito privado"),
    min_investment: MIN_INVESTMENT_AMOUNT,
    total_raised: 121000,
    target_amount: 260000,
    monthly_revenue: 1740,
    daily_yield_percent: 0.048,
    status: "open",
    risk_level: "moderate",
    founded_year: null,
    employee_count: null,
    city: null,
    state: null,
  },
  {
    name: "Fundo Imobiliario (FII)",
    sector: "Fundos imobiliarios",
    description: getInvestmentDescription("Fundo Imobiliario (FII)", "Fundos imobiliarios"),
    min_investment: MIN_INVESTMENT_AMOUNT,
    total_raised: 136000,
    target_amount: 340000,
    monthly_revenue: 1800,
    daily_yield_percent: 0.044,
    status: "open",
    risk_level: "moderate",
    founded_year: null,
    employee_count: null,
    city: null,
    state: null,
  },
  {
    name: "ETF Internacional",
    sector: "ETFs",
    description: getInvestmentDescription("ETF Internacional", "ETFs"),
    min_investment: MIN_INVESTMENT_AMOUNT,
    total_raised: 168000,
    target_amount: 420000,
    monthly_revenue: 2520,
    daily_yield_percent: 0.05,
    status: "open",
    risk_level: "moderate",
    founded_year: null,
    employee_count: null,
    city: null,
    state: null,
  },
  {
    name: "BDR Global",
    sector: "Exposicao internacional",
    description: getInvestmentDescription("BDR Global", "Exposicao internacional"),
    min_investment: MIN_INVESTMENT_AMOUNT,
    total_raised: 94000,
    target_amount: 300000,
    monthly_revenue: 1610,
    daily_yield_percent: 0.057,
    status: "open",
    risk_level: "moderate",
    founded_year: null,
    employee_count: null,
    city: null,
    state: null,
  },
  {
    name: "Fundo Multimercado",
    sector: "Fundos",
    description: getInvestmentDescription("Fundo Multimercado", "Fundos"),
    min_investment: MIN_INVESTMENT_AMOUNT,
    total_raised: 72000,
    target_amount: 220000,
    monthly_revenue: 1010,
    daily_yield_percent: 0.047,
    status: "open",
    risk_level: "moderate",
    founded_year: null,
    employee_count: null,
    city: null,
    state: null,
  },
];

export const getDemoCompanyByName = (name?: string | null) => {
  const normalizedName = normalizeInvestmentName(name);

  return (
    demoCompanies.find(
      (company) => normalizeInvestmentName(company.name) === normalizedName
    ) || null
  );
};

const buildLegacyCompanyPayload = (
  company: TablesInsert<"companies">
) => ({
  name: company.name,
  sector: company.sector,
  monthly_revenue: Number(company.monthly_revenue || 0),
  status: company.status || "open",
});

const isMissingColumnError = (error: { message?: string } | null) =>
  typeof error?.message === "string" &&
  error.message.includes("Could not find the") &&
  error.message.includes("column");

export const publishDemoCompanies = async () => {
  const { data: existingRows, error: selectError } = await supabase
    .from("companies")
    .select("id, name");

  if (selectError) {
    throw selectError;
  }

  const rowsNeedingRename = (existingRows || []).filter((row) =>
    isLegacyInvestmentName(row.name)
  );

  if (rowsNeedingRename.length > 0) {
    const renameResults = await Promise.all(
      rowsNeedingRename.map((row) =>
        supabase
          .from("companies")
          .update({ name: normalizeInvestmentName(row.name) })
          .eq("id", row.id)
      )
    );

    const renameError = renameResults.find(({ error }) => error)?.error;

    if (renameError) {
      throw renameError;
    }
  }

  const existingNames = new Set(
    (existingRows || []).map((row) => normalizeInvestmentName(row.name))
  );
  const missingCompanies = demoCompanies.filter(
    (company) => !existingNames.has(company.name)
  );

  if (missingCompanies.length === 0) {
    return 0;
  }

  const { error: insertError } = await supabase
    .from("companies")
    .insert(missingCompanies);

  if (!insertError) {
    return missingCompanies.length;
  }

  if (!isMissingColumnError(insertError)) {
    throw insertError;
  }

  const { error: legacyInsertError } = await supabase
    .from("companies")
    .insert(missingCompanies.map(buildLegacyCompanyPayload));

  if (legacyInsertError) {
    throw legacyInsertError;
  }

  return missingCompanies.length;
};
