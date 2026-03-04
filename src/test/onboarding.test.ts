import { describe, expect, it } from "vitest";
import { buildDemoCatalog } from "@/lib/companies";
import {
  getInvestmentRecommendation,
  isAutoOnboardingEligible,
  isOnboardingComplete,
} from "@/lib/onboarding";

describe("onboarding recommendation", () => {
  const completedProfile = {
    profession: "Engenheira",
    monthly_income_range: "8000_to_15000",
    investment_experience: "intermediate",
    investment_goal: "growth",
    investment_horizon: "long",
    risk_appetite: "moderate",
    planned_ticket_range: "1000_to_5000",
    preferred_sector: "ETFs",
  } as const;

  it("prioritizes lower-risk liquidity products for conservative beginners", () => {
    const recommendation = getInvestmentRecommendation(buildDemoCatalog(), {
      investment_experience: "beginner",
      investment_goal: "preserve",
      investment_horizon: "short",
      risk_appetite: "low",
      planned_ticket_range: "up_to_1000",
      preferred_sector: "Reserva e liquidez",
    });

    expect(recommendation?.company.name).toBe("Tesouro Selic");
  });

  it("uses sector preference to break ties for growth-oriented clients", () => {
    const recommendation = getInvestmentRecommendation(buildDemoCatalog(), {
      investment_experience: "advanced",
      investment_goal: "growth",
      investment_horizon: "long",
      risk_appetite: "high",
      planned_ticket_range: "above_5000",
      preferred_sector: "ETFs",
    });

    expect(recommendation?.company.name).toBe("ETF Internacional");
  });

  it("marks onboarding as complete only after completion date is set", () => {
    expect(
      isOnboardingComplete({
        ...completedProfile,
        onboarding_completed_at: null,
      })
    ).toBe(false);
    expect(
      isOnboardingComplete({
        ...completedProfile,
        onboarding_completed_at: "2026-03-03T10:00:00Z",
      })
    ).toBe(true);
  });

  it("treats profiles missing the new demographic fields as incomplete", () => {
    expect(
      isOnboardingComplete({
        ...completedProfile,
        profession: null,
        onboarding_completed_at: "2026-03-03T10:00:00Z",
      })
    ).toBe(false);
    expect(
      isOnboardingComplete({
        ...completedProfile,
        monthly_income_range: null,
        onboarding_completed_at: "2026-03-03T10:00:00Z",
      })
    ).toBe(false);
  });

  it("auto-opens onboarding only for users on their first sign-in", () => {
    expect(
      isAutoOnboardingEligible({
        created_at: "2026-03-03T10:00:00Z",
        last_sign_in_at: "2026-03-03T10:04:00Z",
      })
    ).toBe(true);

    expect(
      isAutoOnboardingEligible({
        created_at: "2026-03-01T10:00:00Z",
        last_sign_in_at: "2026-03-03T10:04:00Z",
      })
    ).toBe(false);
  });
});
