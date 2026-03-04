import { supabase } from "@/integrations/supabase/client";
import { requireValidSession } from "@/lib/authSession";

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL?.trim();
const SUPABASE_PUBLISHABLE_KEY =
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim();

if (!SUPABASE_URL) {
  throw new Error("Missing VITE_SUPABASE_URL");
}

if (!SUPABASE_PUBLISHABLE_KEY) {
  throw new Error("Missing VITE_SUPABASE_PUBLISHABLE_KEY");
}

type EdgeFunctionResult<T> = {
  data: T | null;
  status: number;
  errorMessage: string | null;
};

type InvokeAuthenticatedEdgeFunctionOptions<T> = {
  functionName: string;
  body: Record<string, unknown>;
  fallbackMessage: string;
  invalidSessionMessage: string;
  emptyResponseMessage?: string;
  isData?: (value: unknown) => value is T;
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null;

const getResponseErrorMessage = (value: unknown) => {
  if (!isRecord(value)) {
    return null;
  }

  if (typeof value.error === "string") {
    return value.error;
  }

  if (typeof value.message === "string") {
    return value.message;
  }

  return null;
};

async function parseEdgeFunctionResponse<T>(
  response: Response,
  isData?: (value: unknown) => value is T
) {
  try {
    const json: unknown = await response.clone().json();

    return {
      data: isData ? (isData(json) ? json : null) : isRecord(json) ? (json as T) : null,
      errorMessage: getResponseErrorMessage(json),
    };
  } catch {
    const text = await response.clone().text();

    return {
      data: null,
      errorMessage: text || null,
    };
  }
}

async function executeEdgeFunction<T>(
  functionName: string,
  accessToken: string,
  body: Record<string, unknown>,
  isData?: (value: unknown) => value is T
): Promise<EdgeFunctionResult<T>> {
  const response = await fetch(`${SUPABASE_URL}/functions/v1/${functionName}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      apikey: SUPABASE_PUBLISHABLE_KEY,
      Authorization: `Bearer ${accessToken}`,
    },
    body: JSON.stringify(body),
  });

  const parsed = await parseEdgeFunctionResponse<T>(response, isData);

  return {
    data: parsed.data,
    status: response.status,
    errorMessage: parsed.errorMessage,
  };
}

export async function invokeAuthenticatedEdgeFunction<T>({
  functionName,
  body,
  fallbackMessage,
  invalidSessionMessage,
  emptyResponseMessage,
  isData,
}: InvokeAuthenticatedEdgeFunctionOptions<T>): Promise<T> {
  const { session } = await requireValidSession();

  let accessToken = session.access_token;
  let result = await executeEdgeFunction(functionName, accessToken, body, isData);

  if (result.status === 401) {
    const {
      data: { session: refreshedSession },
    } = await supabase.auth.refreshSession();

    if (refreshedSession?.access_token) {
      accessToken = refreshedSession.access_token;
      result = await executeEdgeFunction(functionName, accessToken, body, isData);
    }
  }

  if (result.status === 401) {
    throw new Error(invalidSessionMessage);
  }

  if (result.status < 200 || result.status >= 300) {
    throw new Error(result.errorMessage || fallbackMessage);
  }

  if (!result.data) {
    throw new Error(emptyResponseMessage || `Resposta vazia ao chamar ${functionName}`);
  }

  return result.data;
}
