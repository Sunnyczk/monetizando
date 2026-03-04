import {
  createClient,
  type SupabaseClient,
  type User,
} from "https://esm.sh/@supabase/supabase-js@2.96.0";
import { HttpError } from "./http.ts";

function requireEnv(name: string) {
  const value = Deno.env.get(name)?.trim();

  if (!value) {
    throw new HttpError(500, `Missing required env var: ${name}`);
  }

  return value;
}

export function createAuthenticatedClient(req: Request) {
  const authHeader = req.headers.get("Authorization");

  if (!authHeader) {
    throw new HttpError(401, "Authorization header is required");
  }

  return createClient(requireEnv("SUPABASE_URL"), requireEnv("SUPABASE_ANON_KEY"), {
    global: {
      headers: {
        Authorization: authHeader,
      },
    },
  });
}

export function createServiceRoleClient() {
  return createClient(
    requireEnv("SUPABASE_URL"),
    requireEnv("SUPABASE_SERVICE_ROLE_KEY")
  );
}

export async function requireAuthenticatedContext(
  req: Request,
  logPrefix: string
): Promise<{
  authClient: SupabaseClient;
  serviceRoleClient: SupabaseClient;
  user: User;
}> {
  const authClient = createAuthenticatedClient(req);
  const serviceRoleClient = createServiceRoleClient();
  const {
    data: { user },
    error,
  } = await authClient.auth.getUser();

  if (error || !user) {
    console.error(`[${logPrefix}] Auth error:`, error);
    throw new HttpError(401, "Usuario nao autenticado");
  }

  return { authClient, serviceRoleClient, user };
}
