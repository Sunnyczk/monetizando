/**
 * Asaas payment service.
 * Calls Supabase Edge Functions with the authenticated user's JWT.
 */

import { invokeAuthenticatedEdgeFunction } from "@/lib/edgeFunctions";

interface PixQRCodeResponse {
  encodedImage: string;
  payload: string;
  expirationDate: string;
}

interface PaymentResponse {
  id: string;
  object?: string;
  dateCreated?: string;
  customer?: string;
  invoiceUrl?: string;
  paymentLink?: string;
  value?: number;
  netValue?: number;
  status?: string;
  billingType?: string;
  pixQrCode?: PixQRCodeResponse | null;
  depositId: string;
  referenceCode: string;
  reusedExistingPayment: boolean;
}

interface WebhookPayment {
  id: string;
  customer: string;
  value: number;
  netValue: number;
  status: string;
  billingType: string;
  pixQrCode: PixQRCodeResponse | null;
}

type PaymentFunctionPayload = {
  email: string;
  cpfCnpj: string;
  amount: number;
  description: string;
  depositId: string;
};

const buildPaymentPayload = ({
  email,
  cpfCnpj,
  amount,
  description,
  depositId,
}: PaymentFunctionPayload) => ({
  email,
  cpfCnpj,
  amount,
  description,
  depositId,
});

async function invokePaymentFunction<T>(
  functionName: string,
  body: Record<string, unknown>,
  fallbackMessage: string,
  invalidSessionMessage: string
) {
  return invokeAuthenticatedEdgeFunction<T>({
    functionName,
    body,
    fallbackMessage,
    invalidSessionMessage,
  });
}

export const asaasService = {
  async createPixPayment(
    email: string,
    cpfCnpj: string,
    amount: number,
    description: string,
    depositId: string
  ): Promise<PaymentResponse> {
    console.log("[Asaas] Creating payment for:", email);

    const data = await invokePaymentFunction<PaymentResponse>(
      "create-pix-payment",
      buildPaymentPayload({
        email,
        cpfCnpj,
        amount,
        description,
        depositId,
      }),
      "Erro ao criar pagamento PIX",
      "Sua sessao expirou. Entre novamente para gerar o PIX."
    );

    console.log("[Asaas] Payment created:", data.id);
    return data;
  },

  async getPixQRCode(paymentId: string): Promise<PixQRCodeResponse> {
    console.log("[Asaas] Fetching QR code for payment:", paymentId);

    const data = await invokePaymentFunction<PixQRCodeResponse>(
      "get-pix-qrcode",
      { paymentId },
      "Erro ao gerar QR Code",
      "Sua sessao expirou. Entre novamente para carregar o QR Code do PIX."
    );

    console.log("[Asaas] QR code fetched successfully");
    return data;
  },

  async createCreditCardPayment(
    email: string,
    cpfCnpj: string,
    amount: number,
    description: string,
    depositId: string
  ): Promise<PaymentResponse> {
    console.log("[Asaas] Creating credit card checkout for:", email);

    const data = await invokePaymentFunction<PaymentResponse>(
      "create-credit-card-payment",
      buildPaymentPayload({
        email,
        cpfCnpj,
        amount,
        description,
        depositId,
      }),
      "Erro ao criar checkout com cartao de credito",
      "Sua sessao expirou. Entre novamente para abrir o checkout do cartao."
    );

    if (!data.invoiceUrl) {
      throw new Error("A URL do checkout com cartao nao foi retornada");
    }

    console.log("[Asaas] Credit card checkout created:", data.id);
    return data;
  },

  async getPaymentStatus(_paymentId: string): Promise<PaymentResponse> {
    throw new Error(
      "Method not implemented yet. Use webhook for payment confirmation."
    );
  },

  verifyWebhookSignature(_body: string, _signature: string): boolean {
    return true;
  },

  mapPaymentStatus(asaasStatus: string): "pending" | "confirmed" | "failed" {
    switch (asaasStatus) {
      case "PENDING":
      case "AWAITING_RISK_ANALYSIS":
        return "pending";
      case "CONFIRMED":
      case "RECEIVED":
        return "confirmed";
      case "REFUNDED":
      case "DELETED":
      case "DUNNING":
      case "PENDING_REFUND":
        return "failed";
      default:
        return "pending";
    }
  },
};

export type { PaymentResponse, PixQRCodeResponse, WebhookPayment };
