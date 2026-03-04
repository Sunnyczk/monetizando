import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Headset, Loader2, Send, Sparkles, UserRound } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/hooks/useAuth";
import {
  fetchCurrentUserSupportConversation,
  fetchSupportMessages,
  getSupportErrorMessage,
  getOrCreateSupportConversation,
  markSupportConversationRead,
  sendSupportMessage,
  SUPPORT_MESSAGE_MAX_LENGTH,
  type SupportConversation,
  type SupportMessage,
} from "@/lib/supportChat";

const formatDateTime = (value: string) =>
  new Date(value).toLocaleString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });

const SupportChat = () => {
  const { user } = useAuth();
  const [conversation, setConversation] = useState<SupportConversation | null>(null);
  const [messages, setMessages] = useState<SupportMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [connectionIssue, setConnectionIssue] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);

  const unreadCount = conversation?.unread_for_user || 0;

  const loadConversation = useCallback(
    async (options?: { silent?: boolean }) => {
      if (!user) {
        setConversation(null);
        setMessages([]);
        setLoading(false);
        return;
      }

      if (!options?.silent) {
        setLoading(true);
      }

      try {
        const nextConversation = await fetchCurrentUserSupportConversation();
        setConversation(nextConversation);
        setConnectionIssue(null);

        if (!nextConversation) {
          setMessages([]);
          return;
        }

        const nextMessages = await fetchSupportMessages(nextConversation.id);
        setMessages(nextMessages);

        if (nextConversation.unread_for_user > 0) {
          await markSupportConversationRead(nextConversation.id);
          setConversation((current) =>
            current && current.id === nextConversation.id
              ? { ...current, unread_for_user: 0 }
              : current
          );
        }
      } catch (error) {
        const message = getSupportErrorMessage(
          error,
          "Nao foi possivel carregar o suporte."
        );
        setConnectionIssue(message);

        if (!options?.silent) {
          toast.error(message);
        }
      } finally {
        if (!options?.silent) {
          setLoading(false);
        }
      }
    },
    [user]
  );

  useEffect(() => {
    void loadConversation();

    const intervalId = window.setInterval(() => {
      void loadConversation({ silent: true });
    }, 8000);

    return () => window.clearInterval(intervalId);
  }, [loadConversation]);

  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        void loadConversation({ silent: true });
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () =>
      document.removeEventListener("visibilitychange", handleVisibilityChange);
  }, [loadConversation]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages]);

  const statusLabel = useMemo(() => {
    if (!conversation) {
      return "Nenhuma conversa iniciada";
    }

    if (conversation.status === "closed") {
      return "Conversa encerrada";
    }

    return "Atendimento em aberto";
  }, [conversation]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!user || sending) {
      return;
    }

    const content = draft.trim();

    if (!content) {
      toast.error("Digite sua mensagem antes de enviar.");
      return;
    }

    setSending(true);

    try {
      let targetConversation = conversation;

      if (!targetConversation || targetConversation.status !== "open") {
        targetConversation = await getOrCreateSupportConversation();
        setConversation(targetConversation);
      }

      await sendSupportMessage(targetConversation.id, user.id, "user", content);
      setDraft("");
      await loadConversation({ silent: true });
      setConnectionIssue(null);
      toast.success("Mensagem enviada. O admin foi notificado.");
    } catch (error) {
      const message = getSupportErrorMessage(
        error,
        "Nao foi possivel enviar sua mensagem."
      );
      toast.error(message);
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="rounded-[32px] border border-white/70 bg-white/80 p-8 shadow-[0_24px_60px_rgba(15,23,42,0.08)] backdrop-blur-xl">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="text-xs uppercase tracking-[0.2em] text-slate-500">
            Suporte humano
          </p>
          <h3 className="mt-2 font-display text-2xl font-bold text-slate-950">
            Fale com a equipe
          </h3>
          <p className="mt-3 text-sm text-slate-500">
            Assim que voce enviar uma mensagem, o administrador recebe uma
            notificacao para continuar o atendimento por chat.
          </p>
        </div>
        <div className="rounded-full border border-blue-100 bg-blue-50 px-4 py-2 text-xs font-medium text-blue-700">
          {statusLabel}
          {unreadCount > 0 ? ` - ${unreadCount} nova(s)` : ""}
        </div>
      </div>

      {connectionIssue && (
        <div className="mt-4 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          {connectionIssue}
        </div>
      )}

      <div className="mt-6 rounded-[28px] border border-slate-200 bg-slate-50/80 p-4">
        {loading ? (
          <div className="flex min-h-[280px] items-center justify-center">
            <Loader2 className="h-6 w-6 animate-spin text-slate-400" />
          </div>
        ) : (
          <ScrollArea className="h-[320px] pr-2">
            <div className="space-y-4">
              {messages.length === 0 ? (
                <div className="rounded-[24px] border border-dashed border-slate-200 bg-white/90 p-6 text-sm text-slate-500">
                  <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-50 text-blue-700">
                    <Headset className="h-5 w-5" />
                  </div>
                  <p className="font-medium text-slate-900">
                    Nenhuma mensagem por enquanto
                  </p>
                  <p className="mt-2 leading-relaxed">
                    Descreva sua duvida, problema ou pedido. O atendimento vai
                    aparecer aqui quando o admin responder.
                  </p>
                </div>
              ) : (
                messages.map((message) => {
                  const isOwnMessage = message.sender_role === "user";

                  return (
                    <div
                      key={message.id}
                      className={`flex ${isOwnMessage ? "justify-end" : "justify-start"}`}
                    >
                      <div
                        className={`max-w-[85%] rounded-[26px] px-4 py-3 shadow-sm ${
                          isOwnMessage
                            ? "bg-[linear-gradient(135deg,#0f172a,#2563eb)] text-white"
                            : "border border-blue-100 bg-white text-slate-700"
                        }`}
                      >
                        <div className="mb-2 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.18em]">
                          {isOwnMessage ? (
                            <>
                              <UserRound className="h-3.5 w-3.5" />
                              Voce
                            </>
                          ) : (
                            <>
                              <Sparkles className="h-3.5 w-3.5" />
                              Suporte
                            </>
                          )}
                        </div>
                        <p className="text-sm leading-relaxed">{message.content}</p>
                        <p
                          className={`mt-2 text-[11px] ${
                            isOwnMessage ? "text-white/70" : "text-slate-400"
                          }`}
                        >
                          {formatDateTime(message.created_at)}
                        </p>
                      </div>
                    </div>
                  );
                })
              )}
              <div ref={endRef} />
            </div>
          </ScrollArea>
        )}
      </div>

      <form onSubmit={handleSubmit} className="mt-4 space-y-3">
        <Textarea
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          placeholder="Escreva sua mensagem para o suporte..."
          className="min-h-[110px] rounded-[24px] border-slate-200 bg-white"
          maxLength={SUPPORT_MESSAGE_MAX_LENGTH}
          disabled={sending}
        />
        <div className="flex justify-end">
          <Button
            type="submit"
            variant="hero"
            className="rounded-full bg-[linear-gradient(135deg,#0f172a,#2563eb)]"
            disabled={sending || !draft.trim()}
          >
            {sending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <>
                <Send className="h-4 w-4" />
                Enviar ao suporte
              </>
            )}
          </Button>
        </div>
      </form>
    </div>
  );
};

export default SupportChat;
