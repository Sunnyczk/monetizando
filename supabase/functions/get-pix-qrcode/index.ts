import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { asaasRequest } from "../_shared/asaas.ts";
import { HttpError, corsHeaders, jsonResponse } from "../_shared/http.ts";
import { readJsonBody } from "../_shared/pix.ts";
import { requireAuthenticatedContext } from "../_shared/supabase.ts";

type DepositPixRow = {
  id: string;
  status: string;
  pix_qr_code: string | null;
  pix_payload: string | null;
  pix_expiry_date: string | null;
};

type PixQRCodeResponse = {
  encodedImage: string;
  payload: string;
  expirationDate: string;
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return jsonResponse({ error: "Method not allowed" }, 405);
  }

  try {
    const { authClient, serviceRoleClient, user } =
      await requireAuthenticatedContext(req, "get-pix-qrcode");

    const { paymentId } = await readJsonBody<{ paymentId?: string }>(req);
    const normalizedPaymentId = paymentId?.trim();

    if (!paymentId || typeof paymentId !== "string" || !normalizedPaymentId) {
      return jsonResponse({ error: "paymentId is required" }, 400);
    }

    const { data: depositData, error: depositError } = await authClient
      .from("deposit_requests")
      .select("id, status, pix_qr_code, pix_payload, pix_expiry_date")
      .eq("asaas_payment_id", normalizedPaymentId)
      .maybeSingle();

    if (depositError) {
      console.error("[get-pix-qrcode] Deposit validation error:", depositError);
      throw new HttpError(500, "Erro ao validar pagamento PIX");
    }

    const deposit = depositData as DepositPixRow | null;

    if (!deposit) {
      throw new HttpError(404, "Pagamento PIX nao encontrado");
    }

    if (deposit.status === "rejected") {
      throw new HttpError(409, "Pagamento PIX indisponivel");
    }

    if (deposit.status === "confirmed") {
      if (deposit.pix_qr_code && deposit.pix_payload && deposit.pix_expiry_date) {
        return jsonResponse(
          {
            encodedImage: deposit.pix_qr_code,
            payload: deposit.pix_payload,
            expirationDate: deposit.pix_expiry_date,
          },
          200
        );
      }

      throw new HttpError(409, "Pagamento PIX ja foi confirmado");
    }

    console.log("[get-pix-qrcode] Fetching QR code", {
      userId: user.id,
      paymentId: normalizedPaymentId,
    });

    if (
      deposit.status === "pending" &&
      deposit.pix_qr_code &&
      deposit.pix_payload &&
      deposit.pix_expiry_date
    ) {
      return jsonResponse(
        {
          encodedImage: deposit.pix_qr_code,
          payload: deposit.pix_payload,
          expirationDate: deposit.pix_expiry_date,
        },
        200
      );
    }

    const qrCodeData = await asaasRequest<PixQRCodeResponse>(
      `/payments/${normalizedPaymentId}/pixQrCode`,
      { method: "GET" },
      "Erro ao gerar QR Code"
    );

    const { error: updateError } = await serviceRoleClient
      .from("deposit_requests")
      .update({
        pix_qr_code: qrCodeData.encodedImage,
        pix_payload: qrCodeData.payload,
        pix_expiry_date: qrCodeData.expirationDate,
      })
      .eq("id", deposit.id)
      .eq("user_id", user.id);

    if (updateError) {
      console.error("[get-pix-qrcode] Deposit cache update error:", updateError);
      throw new HttpError(500, "Erro ao armazenar QR Code");
    }

    return jsonResponse(qrCodeData, 200);
  } catch (error) {
    if (error instanceof HttpError) {
      return jsonResponse(
        error.details
          ? { error: error.message, details: error.details }
          : { error: error.message },
        error.status
      );
    }

    console.error("[get-pix-qrcode] Unexpected error:", error);
    return jsonResponse(
      {
        error: error instanceof Error ? error.message : "Unknown error",
      },
      500
    );
  }
});
