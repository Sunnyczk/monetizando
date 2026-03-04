import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { HttpError, corsHeaders, jsonResponse } from "../_shared/http.ts";
import { requireAuthenticatedContext } from "../_shared/supabase.ts";

const DEFAULT_MIN_INVESTMENT = 50;

type SafeInvestRequest = {
  companyId?: string;
  amount?: number;
};

type CompanyRow = {
  id: string;
  name: string;
  status: string | null;
  min_investment?: number | null;
  target_amount?: number | null;
  total_raised?: number | null;
};

type TransactionBalanceRow = {
  amount: number | null;
};

type ServiceRoleClient =
  Awaited<ReturnType<typeof requireAuthenticatedContext>>["serviceRoleClient"];

function isMissingColumnError(error: { message?: string } | null) {
  return typeof error?.message === "string" && error.message.includes("column");
}

async function fetchCompany(serviceRoleClient: ServiceRoleClient, companyId: string) {
  const fullQuery = await serviceRoleClient
    .from("companies")
    .select("id, name, status, min_investment, target_amount, total_raised")
    .eq("id", companyId)
    .maybeSingle();

  if (!fullQuery.error) {
    return fullQuery.data as CompanyRow | null;
  }

  if (!isMissingColumnError(fullQuery.error)) {
    throw new HttpError(500, "Erro ao carregar investimento", fullQuery.error);
  }

  const legacyQuery = await serviceRoleClient
    .from("companies")
    .select("id, name, status")
    .eq("id", companyId)
    .maybeSingle();

  if (legacyQuery.error) {
    throw new HttpError(500, "Erro ao carregar investimento", legacyQuery.error);
  }

  return legacyQuery.data as CompanyRow | null;
}

async function getAvailableBalance(
  serviceRoleClient: ServiceRoleClient,
  userId: string
) {
  const [transactionsRes, withdrawalsRes] = await Promise.all([
    serviceRoleClient
      .from("transactions")
      .select("amount")
      .eq("user_id", userId)
      .eq("status", "completed"),
    serviceRoleClient
      .from("withdrawal_requests")
      .select("amount")
      .eq("user_id", userId)
      .in("status", ["pending", "processing"]),
  ]);

  if (transactionsRes.error) {
    throw new HttpError(
      500,
      "Erro ao consultar saldo disponivel",
      transactionsRes.error
    );
  }

  if (withdrawalsRes.error) {
    throw new HttpError(
      500,
      "Erro ao consultar saques pendentes",
      withdrawalsRes.error
    );
  }

  const balance = ((transactionsRes.data || []) as TransactionBalanceRow[]).reduce(
    (sum, item) => sum + Number(item.amount || 0),
    0
  );
  const pendingWithdrawals = (
    (withdrawalsRes.data || []) as TransactionBalanceRow[]
  ).reduce((sum, item) => sum + Math.abs(Number(item.amount || 0)), 0);

  return Math.max(balance - pendingWithdrawals, 0);
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return jsonResponse({ error: "Method not allowed" }, 405);
  }

  try {
    const { serviceRoleClient, user } = await requireAuthenticatedContext(
      req,
      "safe-invest"
    );
    const body = (await req.json()) as SafeInvestRequest;
    const { companyId, amount } = body;

    if (!companyId || typeof companyId !== "string") {
      throw new HttpError(400, "Investimento invalido");
    }

    if (typeof amount !== "number" || !Number.isFinite(amount) || amount <= 0) {
      throw new HttpError(400, "Valor do investimento invalido");
    }

    const company = await fetchCompany(serviceRoleClient, companyId);

    if (!company) {
      throw new HttpError(404, "Investimento nao encontrado");
    }

    if (!["open", "active"].includes(company.status || "")) {
      throw new HttpError(409, "Este investimento nao esta disponivel no momento");
    }

    const minimumInvestment = Math.max(
      Number(company.min_investment ?? DEFAULT_MIN_INVESTMENT),
      DEFAULT_MIN_INVESTMENT
    );

    if (amount < minimumInvestment) {
      throw new HttpError(
        400,
        `Investimento minimo atual: ${minimumInvestment.toFixed(2)}`
      );
    }

    const availableBalance = await getAvailableBalance(serviceRoleClient, user.id);

    if (amount > availableBalance) {
      throw new HttpError(400, "Saldo insuficiente para investir");
    }

    const targetAmount = Number(company.target_amount ?? 0);
    const totalRaised = Number(company.total_raised ?? 0);

    if (targetAmount > 0) {
      const remainingCapacity = Math.max(targetAmount - totalRaised, 0);

      if (amount > remainingCapacity) {
        throw new HttpError(
          409,
          `Este investimento possui apenas ${remainingCapacity.toFixed(
            2
          )} disponivel para captar neste momento`
        );
      }
    }

    const { data: investment, error: investmentError } = await serviceRoleClient
      .from("investments")
      .insert({
        user_id: user.id,
        company_id: company.id,
        amount,
        status: "active",
      })
      .select("id")
      .maybeSingle();

    if (investmentError || !investment) {
      throw new HttpError(
        500,
        "Erro ao registrar investimento",
        investmentError
      );
    }

    const rollbackInvestment = async () => {
      await serviceRoleClient.from("investments").delete().eq("id", investment.id);
    };

    const companyUpdate = await serviceRoleClient
      .from("companies")
      .update({
        total_raised: totalRaised + amount,
        status: company.status === "open" ? "active" : company.status,
      })
      .eq("id", company.id);

    if (companyUpdate.error && !isMissingColumnError(companyUpdate.error)) {
      await rollbackInvestment();
      throw new HttpError(
        500,
        "Erro ao atualizar status do investimento",
        companyUpdate.error
      );
    }

    if (companyUpdate.error && isMissingColumnError(companyUpdate.error)) {
      const legacyCompanyUpdate = await serviceRoleClient
        .from("companies")
        .update({
          status: company.status === "open" ? "active" : company.status,
        })
        .eq("id", company.id);

      if (legacyCompanyUpdate.error) {
        await rollbackInvestment();
        throw new HttpError(
          500,
          "Erro ao atualizar status do investimento",
          legacyCompanyUpdate.error
        );
      }
    }

    const { error: transactionError } = await serviceRoleClient
      .from("transactions")
      .insert({
        user_id: user.id,
        type: "investment",
        amount: -Math.abs(amount),
        description: `Investimento em ${company.name}`,
        status: "completed",
        company_id: company.id,
      });

    if (transactionError) {
      await rollbackInvestment();

      if (!isMissingColumnError(companyUpdate.error ?? null)) {
        await serviceRoleClient
          .from("companies")
          .update({
            total_raised: totalRaised,
            status: company.status,
          })
          .eq("id", company.id);
      } else {
        await serviceRoleClient
          .from("companies")
          .update({ status: company.status })
          .eq("id", company.id);
      }

      throw new HttpError(
        500,
        "Erro ao registrar movimentacao do investimento",
        transactionError
      );
    }

    return jsonResponse({ investmentId: investment.id }, 200);
  } catch (error) {
    if (error instanceof HttpError) {
      return jsonResponse(
        error.details
          ? { error: error.message, details: error.details }
          : { error: error.message },
        error.status
      );
    }

    console.error("[safe-invest] Unexpected error:", error);
    return jsonResponse(
      {
        error: error instanceof Error ? error.message : "Unknown error",
      },
      500
    );
  }
});
