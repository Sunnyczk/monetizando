import { HttpError } from "./http.ts";

type AsaasErrorPayload = {
  errors?: Array<{ description?: string; detail?: string }>;
  message?: string;
};

function requireAsaasConfig() {
  const apiKey = Deno.env.get("ASAAS_API_KEY")?.trim();

  if (!apiKey) {
    throw new HttpError(
      500,
      "Asaas nao esta configurado. Contate o administrador."
    );
  }

  const baseUrl =
    Deno.env.get("ASAAS_API_BASE_URL")?.trim() || "https://api.asaas.com/v3";

  return {
    apiKey,
    baseUrl: baseUrl.replace(/\/+$/, ""),
  };
}

function getErrorMessage(
  payload: AsaasErrorPayload | null,
  fallback: string
) {
  return (
    payload?.errors?.[0]?.description ||
    payload?.errors?.[0]?.detail ||
    payload?.message ||
    fallback
  );
}

export async function asaasRequest<T>(
  path: string,
  init: RequestInit,
  fallbackMessage: string
): Promise<T> {
  const { apiKey, baseUrl } = requireAsaasConfig();
  let response: Response;

  try {
    response = await fetch(`${baseUrl}${path}`, {
      ...init,
      signal: init.signal ?? AbortSignal.timeout(15_000),
      headers: {
        "Content-Type": "application/json",
        access_token: apiKey,
        ...(init.headers || {}),
      },
    });
  } catch (error) {
    console.error("[asaas] Request failed:", { path, error });
    throw new HttpError(502, fallbackMessage);
  }

  const payload = (await response.json().catch(() => null)) as
    | AsaasErrorPayload
    | null;

  if (!response.ok) {
    throw new HttpError(
      response.status,
      getErrorMessage(payload, fallbackMessage),
      payload
    );
  }

  return payload as T;
}
