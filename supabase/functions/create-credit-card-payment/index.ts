import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { asaasRequest } from "../_shared/asaas.ts";
import { HttpError, corsHeaders, jsonResponse } from "../_shared/http.ts";
import {
  cancelPaymentReservation,
  finalizePaymentReservationFallback,
  formatDueDate,
  getOrCreateAsaasCustomer,
  mapReservationRpcError,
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

type CreateCreditCardPaymentRequest = {
  email?: string;
  cpfCnpj?: string;
  amount?: number;
  description?: string;
  depositId?: string;
};

type LegacyDepositRow = {
  amount: number;
  asaas_payment_id: string | null;
  id: string;
  reference_code: string;
  status: string;
  user_id: string;
};

type AsaasPaymentResponse = {
  id: string;
  billingType?: string;
  invoiceUrl?: string;
  status?: string;
  [key: string]: unknown;
};

type CreateCreditCardPaymentResponse = AsaasPaymentResponse & {
  depositId: string;
  referenceCode: string;
  reusedExistingPayment: boolean;
  invoiceUrl: string;
};

const creditCardDueDateOffsetMs = 24 * 60 * 60 * 1000;

function isMissingRpcError(error: { code?: string | null; message?: string | null } | null) {
  const message = error?.message?.toLowerCase() ?? "";
  return (
    error?.code === "PGRST202" ||
    message.includes("could not find the function") ||
    message.includes("schema cache")
  );
}

async function getPaymentDetails(paymentId: string) {
  return asaasRequest<AsaasPaymentResponse>(
    `/payments/${paymentId}`,
    { method: "GET" },
    "Erro ao consultar checkout de cartao"
  );
}

async function ensureInvoiceUrl(paymentData: AsaasPaymentResponse) {
  const directInvoiceUrl = paymentData.invoiceUrl?.trim();

  if (directInvoiceUrl) {
    return {
      ...paymentData,
      invoiceUrl: directInvoiceUrl,
    };
  }

  const detailedPayment = await getPaymentDetails(paymentData.id);
  const detailedInvoiceUrl = detailedPayment.invoiceUrl?.trim();

  if (!detailedInvoiceUrl) {
    throw new HttpError(
      502,
      "A Asaas nao retornou a URL do checkout de cartao"
    );
  }

  return {
    ...paymentData,
    ...detailedPayment,
    invoiceUrl: detailedInvoiceUrl,
  } satisfies AsaasPaymentResponse & { invoiceUrl: string };
}

async function ensureCreditCardMetadata(
  serviceRoleClient: Awaited<
    ReturnType<typeof requireAuthenticatedContext>
  >["serviceRoleClient"],
  userId: string,
  depositId: string,
  paymentId: string
) {
  const { error } = await serviceRoleClient
    .from("deposit_requests")
    .update({
      method: "credit_card",
    })
    .eq("id", depositId)
    .eq("user_id", userId)
    .eq("asaas_payment_id", paymentId);

  if (error) {
    console.error(
      "[create-credit-card-payment] Failed to persist payment metadata:",
      error
    );
  }
}

async function reserveLegacyDeposit(
  serviceRoleClient: Awaited<
    ReturnType<typeof requireAuthenticatedContext>
  >["serviceRoleClient"],
  userId: string,
  depositId: string,
  amount: number
) {
  const { data, error } = await serviceRoleClient
    .from("deposit_requests")
    .select("id, user_id, amount, status, reference_code, asaas_payment_id")
    .eq("id", depositId)
    .eq("user_id", userId)
    .maybeSingle();

  if (error) {
    console.error(
      "[create-credit-card-payment] Legacy deposit lookup error:",
      error
    );
    throw new HttpError(500, "Erro ao carregar deposito para gerar checkout");
  }

  const deposit = data as LegacyDepositRow | null;

  if (!deposit) {
    throw new HttpError(404, "Deposito nao encontrado");
  }

  if (deposit.status !== "pending") {
    throw new HttpError(409, "Deposito ja processado");
  }

  if (Math.round(Number(deposit.amount) * 100) !== Math.round(amount * 100)) {
    throw new HttpError(400, "Valor do pagamento nao corresponde ao deposito");
  }

  return {
    deposit_id: deposit.id,
    amount: Number(deposit.amount),
    reference_code: deposit.reference_code,
    asaas_payment_id: deposit.asaas_payment_id,
    pix_generation_lock_id: null,
  } satisfies ReservePaymentRow;
}

async function finalizeLegacyDeposit(
  serviceRoleClient: Awaited<
    ReturnType<typeof requireAuthenticatedContext>
  >["serviceRoleClient"],
  userId: string,
  depositId: string,
  paymentId: string
) {
  const { data, error } = await serviceRoleClient
    .from("deposit_requests")
    .update({
      asaas_payment_id: paymentId,
      method: "credit_card",
    })
    .eq("id", depositId)
    .eq("user_id", userId)
    .eq("status", "pending")
    .is("asaas_payment_id", null)
    .select("id, reference_code, asaas_payment_id")
    .maybeSingle();

  if (error) {
    console.error(
      "[create-credit-card-payment] Legacy deposit finalize error:",
      error
    );
    throw new HttpError(
      500,
      "Pagamento criado, mas nao foi possivel registrar o checkout de cartao"
    );
  }

  if (!data) {
    const { data: existingData, error: existingError } = await serviceRoleClient
      .from("deposit_requests")
      .select("id, reference_code, asaas_payment_id")
      .eq("id", depositId)
      .eq("user_id", userId)
      .eq("asaas_payment_id", paymentId)
      .maybeSingle();

    if (existingError) {
      console.error(
        "[create-credit-card-payment] Legacy finalize lookup error:",
        existingError
      );
      throw new HttpError(
        500,
        "Pagamento criado, mas nao foi possivel registrar o checkout de cartao"
      );
    }

    if (!existingData) {
      throw new HttpError(
        500,
        "Pagamento criado, mas nao foi possivel registrar o checkout de cartao"
      );
    }

    return {
      deposit_id: existingData.id as string,
      reference_code: existingData.reference_code as string,
      asaas_payment_id: existingData.asaas_payment_id as string,
    } satisfies FinalizePaymentRow;
  }

  return {
    deposit_id: data.id as string,
    reference_code: data.reference_code as string,
    asaas_payment_id: data.asaas_payment_id as string,
  } satisfies FinalizePaymentRow;
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return jsonResponse({ error: "Method not allowed" }, 405);
  }

  try {
    const { authClient, serviceRoleClient, user } =
      await requireAuthenticatedContext(req, "create-credit-card-payment");

    const body = await readJsonBody<CreateCreditCardPaymentRequest>(req);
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

    if (reserveError && !isMissingRpcError(reserveError)) {
      console.error(
        "[create-credit-card-payment] Deposit reservation error:",
        reserveError
      );
      throw mapReservationRpcError(
        reserveError,
        new HttpError(500, "Erro ao reservar deposito para gerar checkout")
      );
    }

    if (reserveError && isMissingRpcError(reserveError)) {
      reservation = await reserveLegacyDeposit(
        serviceRoleClient,
        user.id,
        depositId,
        amount
      );
    } else {
      reservation = reservedData as ReservePaymentRow | null;
    }

    if (!reservation) {
      throw new HttpError(500, "Reserva de deposito nao retornou dados");
    }

    if (reservation.asaas_payment_id) {
      const existingPayment = await ensureInvoiceUrl(
        await getPaymentDetails(reservation.asaas_payment_id)
      );

      await ensureCreditCardMetadata(
        serviceRoleClient,
        user.id,
        reservation.deposit_id,
        existingPayment.id
      );

      const reusedResponse: CreateCreditCardPaymentResponse = {
        ...existingPayment,
        id: existingPayment.id,
        depositId: reservation.deposit_id,
        referenceCode: reservation.reference_code,
        reusedExistingPayment: true,
        invoiceUrl: existingPayment.invoiceUrl,
      };

      return jsonResponse(reusedResponse, 200);
    }

    let paymentData: (AsaasPaymentResponse & { invoiceUrl: string }) | null =
      null;

    try {
      const customerId = await getOrCreateAsaasCustomer(
        authClient,
        serviceRoleClient,
        user,
        email,
        cpfCnpj
      );

      paymentData = await ensureInvoiceUrl(
        await asaasRequest<AsaasPaymentResponse>(
          "/payments",
          {
            method: "POST",
            body: JSON.stringify({
              customer: customerId,
              billingType: "CREDIT_CARD",
              value: amount,
              dueDate: formatDueDate(
                new Date(Date.now() + creditCardDueDateOffsetMs)
              ),
              description,
              externalReference: reservation.reference_code,
            }),
          },
          "Erro ao criar checkout de cartao"
        )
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
          console.error(
            "[create-credit-card-payment] Deposit finalize error:",
            finalizeError
          );
          finalizedDeposit = await finalizePaymentReservationFallback(
            serviceRoleClient,
            user.id,
            reservation.deposit_id,
            reservation.pix_generation_lock_id,
            paymentData.id,
            "credit_card",
            paymentData.status || "PENDING",
            "Pagamento criado, mas nao foi possivel registrar o checkout de cartao"
          );
        } else if (finalizeError && isMissingRpcError(finalizeError)) {
          finalizedDeposit = await finalizeLegacyDeposit(
            serviceRoleClient,
            user.id,
            reservation.deposit_id,
            paymentData.id
          );
        } else {
          finalizedDeposit = finalizedData as FinalizePaymentRow | null;
        }
      } else {
        finalizedDeposit = await finalizeLegacyDeposit(
          serviceRoleClient,
          user.id,
          reservation.deposit_id,
          paymentData.id
        );
      }

      if (!finalizedDeposit) {
        throw new HttpError(500, "Finalizacao do checkout nao retornou dados");
      }

      await ensureCreditCardMetadata(
        serviceRoleClient,
        user.id,
        finalizedDeposit.deposit_id,
        finalizedDeposit.asaas_payment_id
      );

      const response: CreateCreditCardPaymentResponse = {
        ...paymentData,
        id: finalizedDeposit.asaas_payment_id,
        depositId: finalizedDeposit.deposit_id,
        referenceCode: finalizedDeposit.reference_code,
        reusedExistingPayment: false,
        invoiceUrl: paymentData.invoiceUrl,
      };

      return jsonResponse(response, 200);
    } catch (error) {
      if (!paymentData && reservation.pix_generation_lock_id) {
        await cancelPaymentReservation(
          authClient,
          reservation.deposit_id,
          reservation.pix_generation_lock_id,
          error instanceof Error
            ? error.message
            : "Erro ao gerar checkout de cartao"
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

    console.error("[create-credit-card-payment] Unexpected error:", error);
    return jsonResponse(
      {
        error: error instanceof Error ? error.message : "Unknown error",
      },
      500
    );
  }
});
