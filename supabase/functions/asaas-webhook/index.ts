import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { HttpError, corsHeaders, jsonResponse } from "../_shared/http.ts";
import { readJsonBody } from "../_shared/pix.ts";
import { createServiceRoleClient } from "../_shared/supabase.ts";

type AsaasWebhookPayload = {
  event?: string;
  payment?: {
    billingType?: string | null;
    id?: string;
    status?: string;
    value?: number;
    externalReference?: string | null;
  };
};

function validateWebhookToken(req: Request) {
  const expectedToken = Deno.env.get("ASAAS_WEBHOOK_TOKEN")?.trim();

  if (!expectedToken) {
    console.warn(
      "[asaas-webhook] ASAAS_WEBHOOK_TOKEN not configured. Skipping token validation."
    );
    return;
  }

  const receivedToken = req.headers.get("asaas-access-token")?.trim();

  if (!receivedToken || receivedToken !== expectedToken) {
    throw new HttpError(401, "Webhook nao autorizado");
  }
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return jsonResponse({ error: "Method not allowed" }, 405);
  }

  try {
    validateWebhookToken(req);
    const supabaseClient = createServiceRoleClient();
    const body = await readJsonBody<AsaasWebhookPayload>(req);
    const event = body.event;
    const payment = body.payment;
    const asaasPaymentId = payment?.id;
    const asaasStatus = payment?.status;
    const paymentValue = payment?.value;
    const externalReference = payment?.externalReference;
    const paymentMethod = payment?.billingType;

    console.log(`Processing webhook: ${event} for payment ${asaasPaymentId}`);

    if (event && !event.startsWith("PAYMENT_")) {
      return jsonResponse({ success: true, message: "Evento ignorado" }, 202);
    }

    if (
      !asaasPaymentId ||
      !asaasStatus ||
      typeof paymentValue !== "number"
    ) {
      throw new HttpError(400, "Invalid webhook data");
    }

    const { error } = await supabaseClient.rpc("handle_asaas_webhook", {
      _payment_id: asaasPaymentId,
      _payment_status: asaasStatus,
      _amount: paymentValue,
      _external_reference: externalReference || asaasPaymentId,
      _payment_method: paymentMethod || null,
    });

    if (error) {
      console.error("Error handling webhook:", error);
      throw new HttpError(500, "Erro ao processar webhook", error);
    }

    return jsonResponse(
      {
        success: true,
        message: "Webhook processed successfully",
      },
      200
    );
  } catch (error) {
    if (error instanceof HttpError) {
      return jsonResponse(
        error.details
          ? { error: error.message, details: error.details }
          : { error: error.message },
        error.status
      );
    }

    console.error("Webhook error:", error);
    return jsonResponse(
      {
        error: error instanceof Error ? error.message : "Unknown error",
      },
      500
    );
  }
});
