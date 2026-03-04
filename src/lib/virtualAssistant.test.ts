import { describe, expect, it } from "vitest";
import {
  buildVirtualAssistantReply,
  getVirtualAssistantQuickReplies,
  getVirtualAssistantWelcome,
  type VirtualAssistantContext,
} from "@/lib/virtualAssistant";

const authenticatedContext: VirtualAssistantContext = {
  pathname: "/dashboard",
  isAuthenticated: true,
  isAdmin: false,
  firstName: "Ana",
  profile: {
    profession: "Analista",
    monthly_income_range: "3000_to_8000",
    investment_experience: "beginner",
    investment_goal: "income",
    investment_horizon: "medium",
    risk_appetite: "moderate",
    preferred_sector: "Sem preferencia",
    planned_ticket_range: "1000_to_5000",
    onboarding_completed_at: "2026-03-01T12:00:00.000Z",
  },
};

describe("virtual assistant", () => {
  it("builds a contextual welcome message", () => {
    const reply = getVirtualAssistantWelcome(authenticatedContext);

    expect(reply.content).toContain("Ana");
    expect(reply.actions?.some((action) => action.label === "Carteira")).toBe(true);
  });

  it("answers deposit questions with a direct wallet action", () => {
    const reply = buildVirtualAssistantReply(
      "Como deposito saldo com pix?",
      authenticatedContext
    );

    expect(reply.content).toContain("Carteira");
    expect(reply.actions).toContainEqual({
      kind: "navigate",
      label: "Abrir Carteira",
      value: "/dashboard?tab=wallet",
    });
  });

  it("offers signup guidance to visitors", () => {
    const reply = buildVirtualAssistantReply("Quero criar conta", {
      pathname: "/",
      isAuthenticated: false,
      isAdmin: false,
      firstName: null,
    });

    expect(reply.actions).toContainEqual({
      kind: "navigate",
      label: "Criar conta",
      value: "/signup",
    });
  });

  it("changes quick replies for the invest page", () => {
    const replies = getVirtualAssistantQuickReplies({
      ...authenticatedContext,
      pathname: "/invest",
    });

    expect(replies.map((item) => item.label)).toEqual([
      "Quero investir",
      "Depositar saldo",
      "Falar com suporte",
    ]);
  });
});
