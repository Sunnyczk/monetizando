import type { Session, User } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";

type ResolvedAuthSession = {
  session: Session;
  user: User;
};

function isSessionExpiring(session: Session, bufferSeconds = 60) {
  if (!session.expires_at) {
    return false;
  }

  const nowInSeconds = Math.floor(Date.now() / 1000);
  return session.expires_at <= nowInSeconds + bufferSeconds;
}

async function refreshAndValidateSession() {
  const {
    data: { session },
    error,
  } = await supabase.auth.refreshSession();

  if (error || !session) {
    return null;
  }

  return { session, user: session.user };
}

export async function requireValidSession() {
  const {
    data: { session },
    error,
  } = await supabase.auth.getSession();

  if (error) {
    throw new Error("Falha ao obter sessao do usuario");
  }

  if (session && !isSessionExpiring(session)) {
    return { session, user: session.user };
  }

  const refreshed = await refreshAndValidateSession();

  if (refreshed) {
    return refreshed;
  }

  throw new Error("Sessao indisponivel no momento. Atualize a pagina e tente novamente.");
}

export async function getValidSessionOrNull(): Promise<ResolvedAuthSession | null> {
  try {
    return await requireValidSession();
  } catch {
    return null;
  }
}
