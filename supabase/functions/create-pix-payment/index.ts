import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { asaasRequest } from "../_shared/asaas.ts";
import { HttpError, corsHeaders, jsonResponse } from "../_shared/http.ts";
import {
  cancelPaymentReservation,
  finalizeLegacyDeposit,
  finalizePaymentReservationFallback,
  formatDueDate,
  getOrCreateAsaasCustomer,
  isMissingRpcError,
  mapReservationRpcError,
  reserveLegacyDeposit,
  type FinalizePaymentRow,
  type ReservePaymentRow,
  sanitizeDescription,
} from "../_shared/depositPayments.ts";
import {
  normalizeCpfCnpj,
  readJsonBody,
  validatePixAmount,
} from "../_shared/pix.ts";
import { requireAuthenticatedContext } from "../_shared/supabase.ts";

type CreatePixPaymentRequest = {
  email?: string;
  cpfCnpj?: string;
  amount?: number;
  description?: string;
  depositId?: string;
};

type AsaasPaymentResponse = {
  id: string;
  [key: string]: unknown;
};

type CreatePixPaymentResponse = AsaasPaymentResponse & {
  depositId: string;
  referenceCode: string;
  reusedExistingPayment: boolean;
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
      await requireAuthenticatedContext(
      req,
      "create-pix-payment"
      );

    const body = await readJsonBody<CreatePixPaymentRequest>(req);
    const email = user.email?.trim() || body.email?.trim();
    const cpfCnpj = normalizeCpfCnpj(body.cpfCnpj);
    const amount = validatePixAmount(body.amount);
    const description = sanitizeDescription(body.description);
    const depositId = body.depositId?.trim();

    if (!email) {
      return jsonResponse({ error: "email is required" }, 400);
    }

    if (!cpfCnpj) {
      return jsonResponse({ error: "cpfCnpj is invalid" }, 400);
    }

    if (amount === null) {
      return jsonResponse(
        { error: "amount must be between 100 and 1000000" },
        400
      );
    }

    if (!description) {
      return jsonResponse({ error: "description is invalid" }, 400);
    }

    if (!depositId) {
      return jsonResponse({ error: "depositId is required" }, 400);
    }

    const { data: reservedData, error: reserveError } = await authClient
      .rpc("reserve_pix_payment", {
        _deposit_id: depositId,
        _amount: amount,
      })
      .single();

    let reservation: ReservePaymentRow | null = null;
    let usedLegacyReservation = false;

    if (reserveError && !isMissingRpcError(reserveError)) {
      console.error("[create-pix-payment] Deposit reservation error:", reserveError);
      throw mapReservationRpcError(
        reserveError,
        new HttpError(500, "Erro ao reservar deposito para gerar PIX")
      );
    }

    if (reserveError && isMissingRpcError(reserveError)) {
      reservation = await reserveLegacyDeposit(
        serviceRoleClient,
        user.id,
        depositId,
        amount,
        "Erro ao carregar deposito para gerar PIX"
      );
      usedLegacyReservation = true;
    } else {
      reservation = reservedData as ReservePaymentRow | null;
    }

    if (!reservation) {
      throw new HttpError(500, "Reserva de deposito nao retornou dados");
    }

    if (reservation.asaas_payment_id) {
      const reusedResponse: CreatePixPaymentResponse = {
        id: reservation.asaas_payment_id,
        depositId: reservation.deposit_id,
        referenceCode: reservation.reference_code,
        reusedExistingPayment: true,
      };

      return jsonResponse(reusedResponse, 200);
    }

    if (!usedLegacyReservation && !reservation.pix_generation_lock_id) {
      throw new HttpError(500, "Reserva de PIX sem lock de geracao");
    }

    let paymentData: AsaasPaymentResponse | null = null;

    try {
      const customerId = await getOrCreateAsaasCustomer(
        authClient,
        serviceRoleClient,
        user,
        email,
        cpfCnpj
      );

      paymentData = await asaasRequest<AsaasPaymentResponse>(
        "/payments",
        {
          method: "POST",
          body: JSON.stringify({
            customer: customerId,
            billingType: "PIX",
            value: amount,
            dueDate: formatDueDate(new Date()),
            description,
            externalReference: reservation.reference_code,
          }),
        },
        "Erro ao criar pagamento PIX"
      );

      let finalizedDeposit: FinalizePaymentRow | null = null;

      if (reservation.pix_generation_lock_id) {
        const { data: finalizedData, error: finalizeError } = await authClient
          .rpc("finalize_pix_payment", {
            _deposit_id: reservation.deposit_id,
            _lock_id: reservation.pix_generation_lock_id,
            _payment_id: paymentData.id,
          })
          .single();

        if (finalizeError && !isMissingRpcError(finalizeError)) {
          console.error("[create-pix-payment] Deposit finalize error:", finalizeError);
          finalizedDeposit = await finalizePaymentReservationFallback(
            serviceRoleClient,
            user.id,
            reservation.deposit_id,
            reservation.pix_generation_lock_id,
            paymentData.id,
            "pix",
            "PENDING",
            "Pagamento criado, mas nao foi possivel registrar o PIX"
          );
        } else if (finalizeError && isMissingRpcError(finalizeError)) {
          finalizedDeposit = await finalizeLegacyDeposit(
            serviceRoleClient,
            user.id,
            reservation.deposit_id,
            paymentData.id,
            "pix",
            "Pagamento criado, mas nao foi possivel registrar o PIX"
          );
        } else {
          finalizedDeposit = finalizedData as FinalizePaymentRow | null;
        }
      } else {
        finalizedDeposit = await finalizeLegacyDeposit(
          serviceRoleClient,
          user.id,
          reservation.deposit_id,
          paymentData.id,
          "pix",
          "Pagamento criado, mas nao foi possivel registrar o PIX"
        );
      }

      if (!finalizedDeposit) {
        throw new HttpError(500, "Finalizacao do PIX nao retornou dados");
      }

      const response: CreatePixPaymentResponse = {
        ...paymentData,
        id: finalizedDeposit.asaas_payment_id,
        depositId: finalizedDeposit.deposit_id,
        referenceCode: finalizedDeposit.reference_code,
        reusedExistingPayment: false,
      };

      return jsonResponse(response, 200);
    } catch (error) {
      if (!paymentData && reservation.pix_generation_lock_id) {
        await cancelPaymentReservation(
          authClient,
          reservation.deposit_id,
          reservation.pix_generation_lock_id,
          error instanceof Error ? error.message : "Erro ao gerar PIX"
        );
      }

      throw error;
    }
  } catch (error) {
    if (error instanceof HttpError) {
      return jsonResponse(
        error.details
          ? { error: error.message, details: error.details }
          : { error: error.message },
        error.status
      );
    }

    console.error("[create-pix-payment] Unexpected error:", error);
    return jsonResponse(
      {
        error: error instanceof Error ? error.message : "Unknown error",
      },
      500
    );
  }
});
