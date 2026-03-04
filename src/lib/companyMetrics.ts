type DailyYieldSource = {
  daily_yield_percent?: number | null;
  monthly_revenue?: number | null;
  total_raised?: number | null;
};

const toFiniteNumber = (value: unknown) => {
  const parsed =
    typeof value === "number"
      ? value
      : typeof value === "string"
        ? Number(value)
        : Number.NaN;

  return Number.isFinite(parsed) ? parsed : null;
};

export const getCompanyDailyRevenue = (monthlyRevenue: number) =>
  Number(monthlyRevenue || 0) / 30;

export const deriveDailyYieldPercent = (company: DailyYieldSource) => {
  const explicitPercent = toFiniteNumber(company.daily_yield_percent);

  if (explicitPercent !== null) {
    return Math.max(explicitPercent, 0);
  }

  const monthlyRevenue = toFiniteNumber(company.monthly_revenue) ?? 0;
  const totalRaised = toFiniteNumber(company.total_raised) ?? 0;

  if (monthlyRevenue <= 0 || totalRaised <= 0) {
    return 0;
  }

  return Number(
    ((getCompanyDailyRevenue(monthlyRevenue) / totalRaised) * 100).toFixed(4)
  );
};

export const getProjectedDailyYield = (
  investedAmount: number,
  dailyYieldPercent: number
) => Number(investedAmount || 0) * (Math.max(dailyYieldPercent, 0) / 100);

export const getTargetParticipationShare = (
  investedAmount: number,
  targetAmount: number
) => {
  const normalizedInvestment = Number(investedAmount || 0);
  const normalizedTarget = Number(targetAmount || 0);

  if (normalizedInvestment <= 0 || normalizedTarget <= 0) {
    return 0;
  }

  return normalizedInvestment / normalizedTarget;
};
