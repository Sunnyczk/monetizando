type SupabaseErrorLike = {
  code?: string | null;
  message?: string | null;
};

const capabilityKey = "monetize:profile_onboarding_schema:missing";

export const profileBaseSelect = "full_name";

export const profileOnboardingSelect =
  "full_name, profession, monthly_income_range, investment_experience, investment_goal, investment_horizon, risk_appetite, preferred_sector, planned_ticket_range, onboarding_completed_at";

export const adminProfileBaseSelect = "user_id, full_name, created_at";

export const adminProfileOnboardingSelect =
  "user_id, full_name, created_at, profession, monthly_income_range, investment_experience, investment_goal, investment_horizon, risk_appetite, preferred_sector, planned_ticket_range, onboarding_completed_at";

export const isMissingSchemaError = (
  error: SupabaseErrorLike | null | undefined
) => {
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

export const isProfileOnboardingSchemaMissing = () => {
  if (typeof window === "undefined") {
    return false;
  }

  return window.localStorage.getItem(capabilityKey) === "1";
};

export const markProfileOnboardingSchemaMissing = () => {
  if (typeof window === "undefined") {
    return;
  }

  window.localStorage.setItem(capabilityKey, "1");
};

export const clearProfileOnboardingSchemaMissing = () => {
  if (typeof window === "undefined") {
    return;
  }

  window.localStorage.removeItem(capabilityKey);
};

export const getProfileOnboardingSchemaMessage = () =>
  "O banco ainda nao recebeu a migration do perfil investidor. Aplique as migrations do Supabase e tente novamente.";
