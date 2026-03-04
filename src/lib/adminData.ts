import { supabase } from "@/integrations/supabase/client";
import {
  adminProfileBaseSelect,
  adminProfileOnboardingSelect,
} from "@/lib/profileOnboardingSchema";

export interface AdminWithdrawal {
  id: string;
  user_id: string;
  amount: number;
  pix_key: string | null;
  status: string;
  requested_at: string | null;
  created_at: string | null;
  processed_at: string | null;
  full_name: string | null;
}

export interface AdminDeposit {
  id: string;
  user_id: string;
  amount: number;
  reference_code: string;
  status: string;
  method: string;
  created_at: string | null;
  confirmed_at: string | null;
  full_name: string | null;
}

export interface UserInvestmentEarning {
  amount: number;
  company_id: string;
  created_at: string;
}

export interface AdminClient {
  user_id: string;
  email: string | null;
  phone: string | null;
  created_at: string | null;
  last_sign_in_at: string | null;
  full_name: string | null;
  profession: string | null;
  monthly_income_range: string | null;
  investment_experience: string | null;
  investment_goal: string | null;
  investment_horizon: string | null;
  risk_appetite: string | null;
  preferred_sector: string | null;
  planned_ticket_range: string | null;
  onboarding_completed_at: string | null;
  pending_withdrawals: number;
  pending_withdrawal_count: number;
  pending_deposits: number;
  pending_deposit_count: number;
}

interface AdminDataResult<T> {
  data: T[];
  unavailable: boolean;
}

type SupabaseErrorLike = {
  code?: string | null;
  message?: string | null;
};

const getCapabilityKey = (capability: string) =>
  `monetize:${capability}:missing`;

const isCapabilityMarkedMissing = (capability: string) => {
  if (typeof window === "undefined") {
    return false;
  }

  return window.sessionStorage.getItem(getCapabilityKey(capability)) === "1";
};

const markCapabilityMissing = (capability: string) => {
  if (typeof window === "undefined") {
    return;
  }

  window.sessionStorage.setItem(getCapabilityKey(capability), "1");
};

const clearCapabilityMissing = (capability: string) => {
  if (typeof window === "undefined") {
    return;
  }

  window.sessionStorage.removeItem(getCapabilityKey(capability));
};

export const isMissingSchemaError = (error: SupabaseErrorLike | null | undefined) => {
  const message = error?.message?.toLowerCase() ?? "";

  return (
    error?.code === "PGRST202" ||
    error?.code === "PGRST205" ||
    error?.code === "PGRST200" ||
    message.includes("could not find the function") ||
    message.includes("could not find the table") ||
    message.includes("could not find a relationship") ||
    message.includes("schema cache") ||
    message.includes("column")
  );
};

const emptyAdminClient = (userId: string): AdminClient => ({
  user_id: userId,
  email: null,
  phone: null,
  created_at: null,
  last_sign_in_at: null,
  full_name: null,
  profession: null,
  monthly_income_range: null,
  investment_experience: null,
  investment_goal: null,
  investment_horizon: null,
  risk_appetite: null,
  preferred_sector: null,
  planned_ticket_range: null,
  onboarding_completed_at: null,
  pending_withdrawals: 0,
  pending_withdrawal_count: 0,
  pending_deposits: 0,
  pending_deposit_count: 0,
});

const normalizeAdminClient = (
  client: Partial<AdminClient> & { user_id: string }
): AdminClient => ({
  ...emptyAdminClient(client.user_id),
  ...client,
  email: client.email ?? null,
  phone: client.phone ?? null,
  created_at: client.created_at ?? null,
  last_sign_in_at: client.last_sign_in_at ?? null,
  full_name: client.full_name ?? null,
  profession: client.profession ?? null,
  monthly_income_range: client.monthly_income_range ?? null,
  investment_experience: client.investment_experience ?? null,
  investment_goal: client.investment_goal ?? null,
  investment_horizon: client.investment_horizon ?? null,
  risk_appetite: client.risk_appetite ?? null,
  preferred_sector: client.preferred_sector ?? null,
  planned_ticket_range: client.planned_ticket_range ?? null,
  onboarding_completed_at: client.onboarding_completed_at ?? null,
  pending_withdrawals: Number(client.pending_withdrawals || 0),
  pending_withdrawal_count: Number(client.pending_withdrawal_count || 0),
  pending_deposits: Number(client.pending_deposits || 0),
  pending_deposit_count: Number(client.pending_deposit_count || 0),
});

const loadProfilesMap = async (userIds: string[]) => {
  if (userIds.length === 0) {
    return new Map<string, string | null>();
  }

  const { data, error } = await supabase
    .from("profiles")
    .select("user_id, full_name")
    .in("user_id", userIds);

  if (error && isMissingSchemaError(error)) {
    markCapabilityMissing("profiles_table");
    return new Map<string, string | null>();
  }

  return new Map<string, string | null>(
    (data || []).map((profile) => [profile.user_id, profile.full_name])
  );
};

const fetchAdminClientProfiles = async () => {
  const { data, error } = await supabase
    .from("profiles")
    .select(adminProfileOnboardingSelect)
    .order("created_at", { ascending: false });

  if (error && isMissingSchemaError(error)) {
    const fallback = await supabase
      .from("profiles")
      .select(adminProfileBaseSelect)
      .order("created_at", { ascending: false });

    if (fallback.error) {
      return { data: [], error: fallback.error };
    }

    return {
      data: (fallback.data || []) as Array<
        Pick<AdminClient, "user_id" | "full_name" | "created_at">
      >,
      error: null,
    };
  }

  return {
    data: (data || []) as Array<
      Pick<
        AdminClient,
        | "user_id"
        | "full_name"
        | "created_at"
        | "profession"
        | "monthly_income_range"
        | "investment_experience"
        | "investment_goal"
        | "investment_horizon"
        | "risk_appetite"
        | "preferred_sector"
        | "planned_ticket_range"
        | "onboarding_completed_at"
      >
    >,
    error,
  };
};

export const fetchAdminClients = async (): Promise<AdminDataResult<AdminClient>> => {
  if (!isCapabilityMarkedMissing("list_admin_clients_rpc")) {
    const { data, error } = await supabase.rpc("list_admin_clients");

    if (!error) {
      clearCapabilityMissing("list_admin_clients_rpc");
      return {
        data: ((data || []) as AdminClient[]).map((client) =>
          normalizeAdminClient(client)
        ),
        unavailable: false,
      };
    }

    if (isMissingSchemaError(error)) {
      markCapabilityMissing("list_admin_clients_rpc");
    } else {
      throw error;
    }
  }

  const [profilesRes, investmentsRes, withdrawalsRes, depositsRes] =
    await Promise.all([
      fetchAdminClientProfiles(),
      supabase.from("investments").select("user_id"),
      fetchAdminWithdrawals(),
      fetchAdminDeposits(),
    ]);

  if (profilesRes.error) {
    throw profilesRes.error;
  }

  if (investmentsRes.error) {
    throw investmentsRes.error;
  }

  const profiles = (profilesRes.data || []) as Array<Partial<AdminClient> & {
    user_id: string;
  }>;
  const clientMap = new Map<string, AdminClient>();

  for (const profile of profiles) {
    clientMap.set(profile.user_id, normalizeAdminClient(profile));
  }

  const ensureClient = (userId: string) => {
    const existing = clientMap.get(userId);
    if (existing) {
      return existing;
    }

    const next = emptyAdminClient(userId);
    clientMap.set(userId, next);
    return next;
  };

  for (const investment of investmentsRes.data || []) {
    ensureClient(investment.user_id);
  }

  for (const withdrawal of withdrawalsRes.data) {
    const client = ensureClient(withdrawal.user_id);
    if (!client.full_name && withdrawal.full_name) {
      client.full_name = withdrawal.full_name;
    }

    if (["pending", "processing"].includes(withdrawal.status)) {
      client.pending_withdrawals += Number(withdrawal.amount);
      client.pending_withdrawal_count += 1;
    }
  }

  for (const deposit of depositsRes.data) {
    const client = ensureClient(deposit.user_id);
    if (!client.full_name && deposit.full_name) {
      client.full_name = deposit.full_name;
    }

    if (deposit.status === "pending") {
      client.pending_deposits += Number(deposit.amount);
      client.pending_deposit_count += 1;
    }
  }

  return {
    data: Array.from(clientMap.values()).sort((left, right) => {
      const leftTime = Date.parse(left.created_at || "");
      const rightTime = Date.parse(right.created_at || "");
      const safeLeft = Number.isFinite(leftTime) ? leftTime : 0;
      const safeRight = Number.isFinite(rightTime) ? rightTime : 0;
      return safeRight - safeLeft;
    }),
    unavailable: false,
  };
};

export const fetchAdminWithdrawals = async (): Promise<
  AdminDataResult<AdminWithdrawal>
> => {
  if (!isCapabilityMarkedMissing("list_withdrawal_requests_rpc")) {
    const { data, error } = await supabase.rpc("list_withdrawal_requests");

    if (!error) {
      clearCapabilityMissing("list_withdrawal_requests_rpc");
      return {
        data: (data || []) as AdminWithdrawal[],
        unavailable: false,
      };
    }

    if (isMissingSchemaError(error)) {
      markCapabilityMissing("list_withdrawal_requests_rpc");
    } else {
      throw error;
    }
  }

  if (isCapabilityMarkedMissing("withdrawal_requests_table")) {
    return { data: [], unavailable: true };
  }

  const { data, error } = await supabase
    .from("withdrawal_requests")
    .select("id, user_id, amount, pix_key, status, requested_at, created_at, processed_at")
    .order("requested_at", { ascending: false });

  if (error) {
    if (isMissingSchemaError(error)) {
      markCapabilityMissing("withdrawal_requests_table");
      return { data: [], unavailable: true };
    }

    throw error;
  }

  clearCapabilityMissing("withdrawal_requests_table");

  const userIds = [...new Set((data || []).map((row) => row.user_id))];
  const profilesMap = await loadProfilesMap(userIds);

  return {
    data: (data || []).map((row) => ({
      ...row,
      full_name: profilesMap.get(row.user_id) ?? null,
    })) as AdminWithdrawal[],
    unavailable: false,
  };
};

export const fetchAdminDeposits = async (): Promise<
  AdminDataResult<AdminDeposit>
> => {
  if (!isCapabilityMarkedMissing("list_deposit_requests_rpc")) {
    const { data, error } = await supabase.rpc("list_deposit_requests");

    if (!error) {
      clearCapabilityMissing("list_deposit_requests_rpc");
      return {
        data: (data || []) as AdminDeposit[],
        unavailable: false,
      };
    }

    if (isMissingSchemaError(error)) {
      markCapabilityMissing("list_deposit_requests_rpc");
    } else {
      throw error;
    }
  }

  if (isCapabilityMarkedMissing("deposit_requests_table")) {
    return { data: [], unavailable: true };
  }

  const { data, error } = await supabase
    .from("deposit_requests")
    .select(
      "id, user_id, amount, reference_code, status, method, created_at, confirmed_at"
    )
    .order("created_at", { ascending: false });

  if (error) {
    if (isMissingSchemaError(error)) {
      markCapabilityMissing("deposit_requests_table");
      return { data: [], unavailable: true };
    }

    throw error;
  }

  clearCapabilityMissing("deposit_requests_table");

  const userIds = [...new Set((data || []).map((row) => row.user_id))];
  const profilesMap = await loadProfilesMap(userIds);

  return {
    data: (data || []).map((row) => ({
      ...row,
      full_name: profilesMap.get(row.user_id) ?? null,
    })) as AdminDeposit[],
    unavailable: false,
  };
};

export const fetchUserWithdrawalSummary = async (userId: string) => {
  if (
    !userId ||
    isCapabilityMarkedMissing("withdrawal_requests_table") ||
    isCapabilityMarkedMissing("user_withdrawal_summary")
  ) {
    return [];
  }

  const { data, error } = await supabase
    .from("withdrawal_requests")
    .select("amount, status")
    .eq("user_id", userId);

  if (error) {
    if (isMissingSchemaError(error)) {
      markCapabilityMissing("user_withdrawal_summary");
      markCapabilityMissing("withdrawal_requests_table");
      return [];
    }

    throw error;
  }

  clearCapabilityMissing("user_withdrawal_summary");

  return (data || []) as { amount: number; status: string }[];
};

export const fetchAvailableBalance = async (userId: string) => {
  if (!userId) {
    return 0;
  }

  if (!isCapabilityMarkedMissing("get_available_balance_rpc")) {
    const { data, error } = await supabase.rpc("get_available_balance", {
      _user_id: userId,
    });

    if (!error) {
      clearCapabilityMissing("get_available_balance_rpc");
      return Number(data || 0);
    }

    if (isMissingSchemaError(error)) {
      markCapabilityMissing("get_available_balance_rpc");
    } else {
      throw error;
    }
  }

  const [{ data: transactions, error: transactionsError }, withdrawals] =
    await Promise.all([
      supabase
        .from("transactions")
        .select("amount, status")
        .eq("user_id", userId),
      fetchUserWithdrawalSummary(userId),
    ]);

  if (transactionsError) {
    if (isMissingSchemaError(transactionsError)) {
      markCapabilityMissing("transactions_table");
      return 0;
    }

    throw transactionsError;
  }

  clearCapabilityMissing("transactions_table");

  const transactionBalance = (transactions || []).reduce((sum, item) => {
    if (item.status && item.status !== "completed") {
      return sum;
    }

    return sum + Number(item.amount);
  }, 0);

  const pendingWithdrawals = (withdrawals || [])
    .filter((item) => ["pending", "processing"].includes(item.status))
    .reduce((sum, item) => sum + Math.abs(Number(item.amount)), 0);

  return Math.max(transactionBalance - pendingWithdrawals, 0);
};

export const fetchUserInvestmentEarnings = async (userId: string) => {
  if (!userId || isCapabilityMarkedMissing("investment_earnings_table")) {
    return [];
  }

  const { data, error } = await supabase
    .from("investment_earnings")
    .select("company_id, amount, created_at")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(200);

  if (error) {
    if (isMissingSchemaError(error)) {
      markCapabilityMissing("investment_earnings_table");
      return [];
    }

    throw error;
  }

  clearCapabilityMissing("investment_earnings_table");

  return (data || []) as UserInvestmentEarning[];
};
