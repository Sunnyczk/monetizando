import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const investmentMocks = vi.hoisted(() => ({
  requireValidSession: vi.fn(),
  refreshSession: vi.fn(),
}));

vi.mock("@/lib/authSession", () => ({
  requireValidSession: investmentMocks.requireValidSession,
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    auth: {
      refreshSession: investmentMocks.refreshSession,
    },
  },
}));

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json",
    },
  });
}

describe("confirmInvestment", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.resetModules();
    vi.stubEnv("VITE_SUPABASE_URL", "https://example.supabase.co");
    vi.stubEnv("VITE_SUPABASE_PUBLISHABLE_KEY", "test-publishable-key");
    vi.stubGlobal("fetch", vi.fn());
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("retries the investment confirmation with a refreshed token after a 401", async () => {
    investmentMocks.requireValidSession.mockResolvedValue({
      session: { access_token: "expired-token" },
      user: { id: "user-1" },
    });
    investmentMocks.refreshSession.mockResolvedValue({
      data: { session: { access_token: "fresh-token" } },
    });

    const fetchMock = vi.mocked(fetch);
    fetchMock
      .mockResolvedValueOnce(jsonResponse({ error: "Usuario nao autenticado" }, 401))
      .mockResolvedValueOnce(jsonResponse({ investmentId: "inv_123" }));

    const { confirmInvestment } = await import("@/services/investments");

    const result = await confirmInvestment("company-1", 250);

    expect(result).toBe("inv_123");
    expect(investmentMocks.refreshSession).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock.mock.calls[1]?.[0]).toBe(
      "https://example.supabase.co/functions/v1/safe-invest"
    );
    expect(fetchMock.mock.calls[1]?.[1]).toMatchObject({
      headers: expect.objectContaining({
        Authorization: "Bearer fresh-token",
      }),
    });
  });

  it("propagates the backend error message when the investment fails", async () => {
    investmentMocks.requireValidSession.mockResolvedValue({
      session: { access_token: "valid-token" },
      user: { id: "user-1" },
    });

    vi.mocked(fetch).mockResolvedValueOnce(
      jsonResponse({ message: "Saldo insuficiente para investir" }, 400)
    );

    const { confirmInvestment } = await import("@/services/investments");

    await expect(confirmInvestment("company-1", 250)).rejects.toThrow(
      "Saldo insuficiente para investir"
    );
  });
});
