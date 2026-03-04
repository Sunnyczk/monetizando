import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const paymentMocks = vi.hoisted(() => ({
  requireValidSession: vi.fn(),
  refreshSession: vi.fn(),
}));

vi.mock("@/lib/authSession", () => ({
  requireValidSession: paymentMocks.requireValidSession,
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    auth: {
      refreshSession: paymentMocks.refreshSession,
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

describe("asaasService", () => {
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

  it("retries PIX creation with a refreshed token after a 401", async () => {
    paymentMocks.requireValidSession.mockResolvedValue({
      session: { access_token: "expired-token" },
      user: { id: "user-1" },
    });
    paymentMocks.refreshSession.mockResolvedValue({
      data: { session: { access_token: "fresh-token" } },
    });

    const fetchMock = vi.mocked(fetch);
    fetchMock
      .mockResolvedValueOnce(jsonResponse({ error: "Usuario nao autenticado" }, 401))
      .mockResolvedValueOnce(
        jsonResponse({
          id: "pay_123",
          depositId: "dep_1",
          referenceCode: "ref_1",
          reusedExistingPayment: false,
        })
      );

    const { asaasService } = await import("@/services/asaas");

    const result = await asaasService.createPixPayment(
      "user@example.com",
      "12345678901",
      100,
      "Deposito",
      "dep_1"
    );

    expect(result.id).toBe("pay_123");
    expect(paymentMocks.refreshSession).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock.mock.calls[1]?.[0]).toBe(
      "https://example.supabase.co/functions/v1/create-pix-payment"
    );
    expect(fetchMock.mock.calls[1]?.[1]).toMatchObject({
      headers: expect.objectContaining({
        Authorization: "Bearer fresh-token",
      }),
    });
  });

  it("propagates the backend QR code error message", async () => {
    paymentMocks.requireValidSession.mockResolvedValue({
      session: { access_token: "valid-token" },
      user: { id: "user-1" },
    });

    vi.mocked(fetch).mockResolvedValueOnce(
      jsonResponse({ error: "Erro ao gerar QR Code no provedor" }, 500)
    );

    const { asaasService } = await import("@/services/asaas");

    await expect(asaasService.getPixQRCode("pay_123")).rejects.toThrow(
      "Erro ao gerar QR Code no provedor"
    );
  });

  it("fails when the credit card checkout does not return invoiceUrl", async () => {
    paymentMocks.requireValidSession.mockResolvedValue({
      session: { access_token: "valid-token" },
      user: { id: "user-1" },
    });

    vi.mocked(fetch).mockResolvedValueOnce(
      jsonResponse({
        id: "pay_456",
        depositId: "dep_2",
        referenceCode: "ref_2",
        reusedExistingPayment: false,
      })
    );

    const { asaasService } = await import("@/services/asaas");

    await expect(
      asaasService.createCreditCardPayment(
        "user@example.com",
        "12345678901",
        100,
        "Deposito",
        "dep_2"
      )
    ).rejects.toThrow("A URL do checkout com cartao nao foi retornada");
  });
});
