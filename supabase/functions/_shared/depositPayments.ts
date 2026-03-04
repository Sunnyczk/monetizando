import type {
  SupabaseClient,
  User,
} from "https://esm.sh/@supabase/supabase-js@2.96.0";
import { asaasRequest } from "./asaas.ts";
import { HttpError } from "./http.ts";

export type ReservePaymentRow = {
  deposit_id: string;
  amount: number;
  reference_code: string;
  asaas_payment_id: string | null;
  pix_generation_lock_id: string | null;
};

export type FinalizePaymentRow = {
  deposit_id: string;
  reference_code: string;
  asaas_payment_id: string;
};

type LegacyDepositRow = {
  amount: number;
  asaas_payment_id: string | null;
  id: string;
  reference_code: string;
  status: string;
  user_id: string;
};

type ProfileRow = {
  full_name: string | null;
  asaas_customer_id: string | null;
};

type AsaasCustomerResponse = {
  id: string;
};

function isMissingColumnError(
  error: { code?: string | null; message?: string | null } | null,
  column: string
) {
  const message = error?.message?.toLowerCase() ?? "";
  const normalizedColumn = column.toLowerCase();

  return (
    error?.code === "PGRST204" ||
    error?.code === "42703" ||
    message.includes(normalizedColumn)
  );
}

export function formatDueDate(date: Date) {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  const day = String(date.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function sanitizeDescription(value: string | undefined) {
  if (typeof value !== "string") {
    return null;
  }

  const trimmed = value.trim();

  if (!trimmed || trimmed.length > 255) {
    return null;
  }

  return trimmed;
}

export function mapReservationRpcError(
  error: { message?: string } | null,
  fallback: HttpError
) {
  const message = error?.message?.trim();

  switch (message) {
    case "Usuario nao autenticado":
      return new HttpError(401, message);
    case "Deposito invalido":
    case "Valor invalido":
    case "Valor do pagamento nao corresponde ao deposito":
      return new HttpError(400, message);
    case "Deposito nao encontrado":
      return new HttpError(404, message);
    case "Deposito ja processado":
    case "PIX ja esta sendo gerado para este deposito":
    case "Deposito nao disponivel para registrar PIX":
      return new HttpError(409, message);
    default:
      return fallback;
  }
}

export function isMissingRpcError(
  error: { code?: string | null; message?: string | null } | null
) {
  const message = error?.message?.toLowerCase() ?? "";

  return (
    error?.code === "PGRST202" ||
    message.includes("could not find the function") ||
    message.includes("schema cache")
  );
}

export async function cancelPaymentReservation(
  authClient: SupabaseClient,
  depositId: string,
  lockId: string,
  errorMessage: string
) {
  const { error } = await authClient.rpc("cancel_pix_payment_reservation", {
    _deposit_id: depositId,
    _lock_id: lockId,
    _error: errorMessage,
  });

  if (error) {
    console.error("[deposit-payments] Failed to cancel reservation:", error);
  }
}

export async function reserveLegacyDeposit(
  serviceRoleClient: SupabaseClient,
  userId: string,
  depositId: string,
  amount: number,
  failureMessage = "Erro ao carregar deposito para gerar pagamento"
) {
  const { data, error } = await serviceRoleClient
    .from("deposit_requests")
    .select("id, user_id, amount, status, reference_code, asaas_payment_id")
    .eq("id", depositId)
    .eq("user_id", userId)
    .maybeSingle();

  if (error) {
    console.error("[deposit-payments] Legacy deposit lookup error:", error);
    throw new HttpError(500, failureMessage);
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

export async function finalizePaymentReservationFallback(
  serviceRoleClient: SupabaseClient,
  userId: string,
  depositId: string,
  lockId: string,
  paymentId: string,
  method: string,
  paymentStatus = "PENDING",
  failureMessage = "Pagamento criado, mas nao foi possivel registrar a cobranca"
) {
  const { data, error } = await serviceRoleClient
    .from("deposit_requests")
    .update({
      asaas_payment_id: paymentId,
      asaas_payment_status: paymentStatus,
      method,
      pix_generation_lock_id: null,
      pix_generation_started_at: null,
      pix_generation_error: null,
    })
    .eq("id", depositId)
    .eq("user_id", userId)
    .eq("pix_generation_lock_id", lockId)
    .is("asaas_payment_id", null)
    .select("id, reference_code, asaas_payment_id")
    .maybeSingle();

  if (error) {
    console.error(
      "[deposit-payments] Fallback finalize update error:",
      error
    );
    throw new HttpError(500, failureMessage);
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
        "[deposit-payments] Fallback finalize lookup error:",
        existingError
      );
      throw new HttpError(500, failureMessage);
    }

    if (!existingData) {
      throw new HttpError(500, failureMessage);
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

export async function finalizeLegacyDeposit(
  serviceRoleClient: SupabaseClient,
  userId: string,
  depositId: string,
  paymentId: string,
  method: "pix" | "credit_card",
  failureMessage = "Pagamento criado, mas nao foi possivel registrar a cobranca"
) {
  const { data, error } = await serviceRoleClient
    .from("deposit_requests")
    .update({
      asaas_payment_id: paymentId,
      method,
    })
    .eq("id", depositId)
    .eq("user_id", userId)
    .eq("status", "pending")
    .is("asaas_payment_id", null)
    .select("id, reference_code, asaas_payment_id")
    .maybeSingle();

  if (error) {
    console.error("[deposit-payments] Legacy deposit finalize error:", error);
    throw new HttpError(500, failureMessage);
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
        "[deposit-payments] Legacy finalize lookup error:",
        existingError
      );
      throw new HttpError(500, failureMessage);
    }

    if (!existingData) {
      throw new HttpError(500, failureMessage);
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

export async function getOrCreateAsaasCustomer(
  authClient: SupabaseClient,
  serviceRoleClient: SupabaseClient,
  user: User,
  email: string,
  cpfCnpj: string
) {
  const { data: profileData, error: profileError } = await authClient
    .from("profiles")
    .select("full_name, asaas_customer_id")
    .eq("user_id", user.id)
    .maybeSingle();

  let profile = profileData as ProfileRow | null;
  let canPersistAsaasCustomerId = true;

  if (profileError && isMissingColumnError(profileError, "asaas_customer_id")) {
    const { data: fallbackProfileData, error: fallbackProfileError } =
      await authClient
        .from("profiles")
        .select("full_name")
        .eq("user_id", user.id)
        .maybeSingle();

    if (fallbackProfileError) {
      console.error(
        "[deposit-payments] Fallback profile lookup error:",
        fallbackProfileError
      );
      throw new HttpError(500, "Erro ao carregar perfil do usuario");
    }

    profile = {
      full_name: (fallbackProfileData as { full_name?: string | null } | null)
        ?.full_name ?? null,
      asaas_customer_id: null,
    };
    canPersistAsaasCustomerId = false;
  } else if (profileError) {
    console.error("[deposit-payments] Profile lookup error:", profileError);
    throw new HttpError(500, "Erro ao carregar perfil do usuario");
  }

  if (profile?.asaas_customer_id) {
    return profile.asaas_customer_id;
  }

  const customerData = await asaasRequest<AsaasCustomerResponse>(
    "/customers",
    {
      method: "POST",
      body: JSON.stringify({
        name: profile?.full_name?.trim() || user.email || email,
        email,
        cpfCnpj,
        externalReference: user.id,
        notificationDisabled: true,
      }),
    },
    "Erro ao criar cliente Asaas"
  );

  if (canPersistAsaasCustomerId) {
    const { error: updateProfileError } = await serviceRoleClient
      .from("profiles")
      .upsert(
        {
          user_id: user.id,
          full_name: profile?.full_name ?? "",
          asaas_customer_id: customerData.id,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "user_id" }
      );

    if (updateProfileError) {
      if (isMissingColumnError(updateProfileError, "asaas_customer_id")) {
        console.warn(
          "[deposit-payments] profiles.asaas_customer_id is not available in this environment. Skipping persistence."
        );
      } else {
        console.error(
          "[deposit-payments] Failed to persist Asaas customer:",
          updateProfileError
        );
      }
    }
  }

  return customerData.id;
}
