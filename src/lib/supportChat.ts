import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";

export type SupportConversation = Tables<"support_conversations">;
export type SupportMessage = Tables<"support_messages">;
type SupportErrorLike = {
  code?: string | null;
  message?: string | null;
};

export const SUPPORT_MESSAGE_MAX_LENGTH = 2000;
export const SUPPORT_SCHEMA_MISSING_MESSAGE =
  "O suporte ainda nao foi habilitado no banco. Aplique a migration antes de testar o chat.";

let supportSchemaStatus: "unknown" | "available" | "missing" = "unknown";

export type SupportConversationSummary = SupportConversation & {
  email: string | null;
  full_name: string | null;
};

export const normalizeSupportMessageContent = (content: string) =>
  content.replace(/\r\n/g, "\n").trim();

const isSupportSchemaError = (error: SupportErrorLike | null | undefined) => {
  const message = error?.message?.toLowerCase() ?? "";

  return (
    error?.code === "42P01" ||
    error?.code === "42883" ||
    error?.code === "PGRST202" ||
    error?.code === "PGRST205" ||
    message.includes("support_conversations") ||
    message.includes("support_messages") ||
    message.includes("list_support_conversations") ||
    message.includes("get_or_create_support_conversation") ||
    message.includes("mark_support_conversation_read")
  );
};

const asSupportErrorLike = (error: unknown) => {
  if (typeof error !== "object" || error === null) {
    return null;
  }

  return error as SupportErrorLike;
};

const createSupportSchemaMissingError = () =>
  new Error(SUPPORT_SCHEMA_MISSING_MESSAGE);

const runSupportOperation = async <T>(operation: () => Promise<T>) => {
  if (supportSchemaStatus === "missing") {
    throw createSupportSchemaMissingError();
  }

  try {
    const result = await operation();
    supportSchemaStatus = "available";
    return result;
  } catch (error) {
    if (isSupportSchemaError(asSupportErrorLike(error))) {
      supportSchemaStatus = "missing";
    }

    throw error;
  }
};

export const getSupportErrorMessage = (
  error: unknown,
  fallbackMessage: string
) => {
  if (error instanceof TypeError && error.message.includes("Failed to fetch")) {
    return "Erro de conexao com o suporte. Verifique sua internet e tente novamente.";
  }

  if (
    (error instanceof Error &&
      error.message === SUPPORT_SCHEMA_MISSING_MESSAGE) ||
    isSupportSchemaError(asSupportErrorLike(error))
  ) {
    return SUPPORT_SCHEMA_MISSING_MESSAGE;
  }

  if (
    error instanceof Error &&
    (error.message.includes("Invalid JWT") ||
      error.message.includes("JWT") ||
      error.message.includes("Sessao"))
  ) {
    return "Sua sessao expirou. Entre novamente para continuar no suporte.";
  }

  if (error instanceof Error && error.message.trim()) {
    return error.message;
  }

  return fallbackMessage;
};

export async function fetchCurrentUserSupportConversation() {
  const openConversation = await runSupportOperation(() =>
    supabase
      .from("support_conversations")
      .select("*")
      .eq("status", "open")
      .limit(1)
      .maybeSingle()
  );

  if (openConversation.error) {
    throw openConversation.error;
  }

  if (openConversation.data) {
    return openConversation.data;
  }

  const { data, error } = await runSupportOperation(() =>
    supabase
      .from("support_conversations")
      .select("*")
      .order("last_message_at", { ascending: false, nullsFirst: false })
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle()
  );

  if (error) {
    throw error;
  }

  return data;
}

export async function getOrCreateSupportConversation() {
  const { data: conversationId, error } = await runSupportOperation(() =>
    supabase.rpc("get_or_create_support_conversation")
  );

  if (error) {
    throw error;
  }

  const { data, error: conversationError } = await runSupportOperation(() =>
    supabase
      .from("support_conversations")
      .select("*")
      .eq("id", conversationId)
      .maybeSingle()
  );

  if (conversationError) {
    throw conversationError;
  }

  if (!data) {
    throw new Error("Conversa de suporte nao encontrada.");
  }

  return data;
}

export async function fetchSupportMessages(conversationId: string) {
  const { data, error } = await runSupportOperation(() =>
    supabase
      .from("support_messages")
      .select("*")
      .eq("conversation_id", conversationId)
      .order("created_at", { ascending: true })
  );

  if (error) {
    throw error;
  }

  return data || [];
}

export async function sendSupportMessage(
  conversationId: string,
  senderId: string,
  senderRole: "user" | "admin",
  content: string
) {
  const message = normalizeSupportMessageContent(content);

  if (!message) {
    throw new Error("Digite uma mensagem antes de enviar.");
  }

  if (message.length > SUPPORT_MESSAGE_MAX_LENGTH) {
    throw new Error(
      `A mensagem pode ter no maximo ${SUPPORT_MESSAGE_MAX_LENGTH} caracteres.`
    );
  }

  const { error } = await runSupportOperation(() =>
    supabase.from("support_messages").insert({
      conversation_id: conversationId,
      sender_id: senderId,
      sender_role: senderRole,
      content: message,
    })
  );

  if (error) {
    throw error;
  }
}

export async function markSupportConversationRead(conversationId: string) {
  const { error } = await runSupportOperation(() =>
    supabase.rpc("mark_support_conversation_read", {
      _conversation_id: conversationId,
    })
  );

  if (error) {
    throw error;
  }
}

export async function fetchAdminSupportConversations() {
  const { data, error } = await runSupportOperation(() =>
    supabase.rpc("list_support_conversations")
  );

  if (error) {
    throw error;
  }

  return (data || []) as SupportConversationSummary[];
}

export async function fetchAdminSupportUnreadCount() {
  const { count, error } = await runSupportOperation(() =>
    supabase
      .from("support_conversations")
      .select("id", { count: "exact", head: true })
      .gt("unread_for_admin", 0)
  );

  if (error) {
    throw error;
  }

  return count || 0;
}
