import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Headset,
  Loader2,
  Search,
  Send,
  Sparkles,
  UserRound,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/hooks/useAuth";
import {
  fetchAdminSupportConversations,
  fetchSupportMessages,
  getSupportErrorMessage,
  markSupportConversationRead,
  sendSupportMessage,
  SUPPORT_MESSAGE_MAX_LENGTH,
  type SupportConversationSummary,
  type SupportMessage,
} from "@/lib/supportChat";

const formatDateTime = (value?: string | null) =>
  value
    ? new Date(value).toLocaleString("pt-BR", {
        day: "2-digit",
        month: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
      })
    : "Sem mensagens";

const SupportTab = () => {
  const { user } = useAuth();
  const [conversations, setConversations] = useState<SupportConversationSummary[]>([]);
  const [selectedConversationId, setSelectedConversationId] = useState<string | null>(
    null
  );
  const [messages, setMessages] = useState<SupportMessage[]>([]);
  const [search, setSearch] = useState("");
  const [draft, setDraft] = useState("");
  const [loadingConversations, setLoadingConversations] = useState(true);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [sending, setSending] = useState(false);
  const [connectionIssue, setConnectionIssue] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);

  const selectedConversation = conversations.find(
    (conversation) => conversation.id === selectedConversationId
  );

  const loadConversations = useCallback(
    async (options?: { silent?: boolean }) => {
      if (!options?.silent) {
        setLoadingConversations(true);
      }

      try {
        const nextConversations = await fetchAdminSupportConversations();
        setConversations(nextConversations);
        setConnectionIssue(null);

        if (nextConversations.length === 0) {
          setSelectedConversationId(null);
          setMessages([]);
          return;
        }

        setSelectedConversationId((current) =>
          current && nextConversations.some((item) => item.id === current)
            ? current
            : nextConversations[0].id
        );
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
          setLoadingConversations(false);
        }
      }
    },
    []
  );

  const loadMessages = useCallback(
    async (conversationId: string, options?: { silent?: boolean }) => {
      if (!options?.silent) {
        setLoadingMessages(true);
      }

      try {
        const nextMessages = await fetchSupportMessages(conversationId);
        setMessages(nextMessages);
        setConnectionIssue(null);
        await markSupportConversationRead(conversationId);
        setConversations((current) =>
          current.map((conversation) =>
            conversation.id === conversationId
              ? { ...conversation, unread_for_admin: 0 }
              : conversation
          )
        );
      } catch (error) {
        const message = getSupportErrorMessage(
          error,
          "Nao foi possivel carregar a conversa."
        );
        setConnectionIssue(message);

        if (!options?.silent) {
          toast.error(message);
        }
      } finally {
        if (!options?.silent) {
          setLoadingMessages(false);
        }
      }
    },
    []
  );

  useEffect(() => {
    void loadConversations();

    const intervalId = window.setInterval(() => {
      void loadConversations({ silent: true });
    }, 8000);

    return () => window.clearInterval(intervalId);
  }, [loadConversations]);

  useEffect(() => {
    if (!selectedConversationId) {
      setMessages([]);
      return;
    }

    void loadMessages(selectedConversationId);
  }, [loadMessages, selectedConversationId]);

  useEffect(() => {
    if (!selectedConversationId) {
      return;
    }

    const intervalId = window.setInterval(() => {
      void loadMessages(selectedConversationId, { silent: true });
    }, 5000);

    return () => window.clearInterval(intervalId);
  }, [loadMessages, selectedConversationId]);

  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        void loadConversations({ silent: true });

        if (selectedConversationId) {
          void loadMessages(selectedConversationId, { silent: true });
        }
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () =>
      document.removeEventListener("visibilitychange", handleVisibilityChange);
  }, [loadConversations, loadMessages, selectedConversationId]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages]);

  const filteredConversations = useMemo(() => {
    const query = search.trim().toLowerCase();

    if (!query) {
      return conversations;
    }

    return conversations.filter((conversation) => {
      const haystack = [
        conversation.full_name,
        conversation.email,
        conversation.last_message_preview,
      ]
        .join(" ")
        .toLowerCase();

      return haystack.includes(query);
    });
  }, [conversations, search]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!user || !selectedConversationId || sending) {
      return;
    }

    const content = draft.trim();

    if (!content) {
      toast.error("Digite a resposta antes de enviar.");
      return;
    }

    setSending(true);

    try {
      await sendSupportMessage(selectedConversationId, user.id, "admin", content);
      setDraft("");
      await Promise.all([
        loadMessages(selectedConversationId),
        loadConversations({ silent: true }),
      ]);
      setConnectionIssue(null);
      toast.success("Resposta enviada ao cliente.");
    } catch (error) {
      const message = getSupportErrorMessage(
        error,
        "Nao foi possivel responder o cliente."
      );
      toast.error(message);
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="grid gap-6 xl:grid-cols-[360px_1fr]">
      <div className="glass-card rounded-2xl p-5">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">
              Atendimento
            </p>
            <h3 className="mt-2 font-display text-xl font-bold">
              Conversas de suporte
            </h3>
          </div>
          <Badge variant="secondary" className="rounded-full px-3 py-1">
            {conversations.filter((item) => item.unread_for_admin > 0).length} nova(s)
          </Badge>
        </div>

        <div className="relative mt-4">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Buscar cliente..."
            className="rounded-xl pl-10"
          />
        </div>

        <div className="mt-4">
          {loadingConversations ? (
            <div className="flex h-40 items-center justify-center">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : filteredConversations.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-border p-5 text-sm text-muted-foreground">
              Nenhum atendimento encontrado.
            </div>
          ) : (
            <div className="space-y-3">
              {filteredConversations.map((conversation) => {
                const isSelected = conversation.id === selectedConversationId;

                return (
                  <button
                    key={conversation.id}
                    type="button"
                    onClick={() => setSelectedConversationId(conversation.id)}
                    className={`w-full rounded-2xl border p-4 text-left transition-all ${
                      isSelected
                        ? "border-primary bg-primary/5 shadow-sm"
                        : "border-border bg-background hover:border-primary/25"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="truncate font-medium text-foreground">
                          {conversation.full_name || "Cliente sem nome"}
                        </p>
                        <p className="truncate text-xs text-muted-foreground">
                          {conversation.email || "Email nao informado"}
                        </p>
                      </div>
                      {conversation.unread_for_admin > 0 && (
                        <span className="rounded-full bg-primary px-2.5 py-1 text-[11px] font-semibold text-primary-foreground">
                          {conversation.unread_for_admin}
                        </span>
                      )}
                    </div>
                    <p className="mt-3 line-clamp-2 text-sm text-muted-foreground">
                      {conversation.last_message_preview || "Sem mensagens ainda."}
                    </p>
                    <p className="mt-3 text-[11px] uppercase tracking-[0.16em] text-muted-foreground">
                      {formatDateTime(conversation.last_message_at || conversation.created_at)}
                    </p>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      <div className="glass-card rounded-2xl p-5">
        {connectionIssue && (
          <div className="mb-4 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
            {connectionIssue}
          </div>
        )}

        {!selectedConversation ? (
          <div className="flex min-h-[520px] items-center justify-center rounded-2xl border border-dashed border-border bg-secondary/20 p-8 text-center">
            <div>
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                <Headset className="h-6 w-6" />
              </div>
              <p className="mt-4 font-display text-xl font-bold">
                Selecione um atendimento
              </p>
              <p className="mt-2 text-sm text-muted-foreground">
                As conversas abertas pelos clientes aparecem aqui para resposta.
              </p>
            </div>
          </div>
        ) : (
          <>
            <div className="flex flex-col gap-4 border-b border-border pb-4 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <p className="font-display text-2xl font-bold text-foreground">
                  {selectedConversation.full_name || "Cliente sem nome"}
                </p>
                <p className="mt-1 text-sm text-muted-foreground">
                  {selectedConversation.email || "Email nao informado"}
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Badge variant="secondary" className="rounded-full px-3 py-1">
                    {selectedConversation.status === "open"
                      ? "Atendimento aberto"
                      : "Atendimento encerrado"}
                  </Badge>
                  <Badge variant="secondary" className="rounded-full px-3 py-1">
                    Criado em {formatDateTime(selectedConversation.created_at)}
                  </Badge>
                </div>
              </div>
            </div>

            <div className="mt-4 rounded-2xl border border-border bg-secondary/20 p-3">
              {loadingMessages ? (
                <div className="flex h-[360px] items-center justify-center">
                  <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                </div>
              ) : (
                <ScrollArea className="h-[360px] pr-2">
                  <div className="space-y-4 p-2">
                    {messages.length === 0 ? (
                      <div className="rounded-2xl bg-background p-5 text-sm text-muted-foreground">
                        Nenhuma mensagem nessa conversa ainda.
                      </div>
                    ) : (
                      messages.map((message) => {
                        const isAdminMessage = message.sender_role === "admin";

                        return (
                          <div
                            key={message.id}
                            className={`flex ${
                              isAdminMessage ? "justify-end" : "justify-start"
                            }`}
                          >
                            <div
                              className={`max-w-[85%] rounded-[26px] px-4 py-3 shadow-sm ${
                                isAdminMessage
                                  ? "bg-[linear-gradient(135deg,#0f172a,#2563eb)] text-white"
                                  : "border border-blue-100 bg-white text-slate-700"
                              }`}
                            >
                              <div className="mb-2 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.18em]">
                                {isAdminMessage ? (
                                  <>
                                    <Sparkles className="h-3.5 w-3.5" />
                                    Admin
                                  </>
                                ) : (
                                  <>
                                    <UserRound className="h-3.5 w-3.5" />
                                    Cliente
                                  </>
                                )}
                              </div>
                              <p className="text-sm leading-relaxed">{message.content}</p>
                              <p
                                className={`mt-2 text-[11px] ${
                                  isAdminMessage ? "text-white/70" : "text-slate-400"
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
                placeholder="Escreva sua resposta para o cliente..."
                className="min-h-[120px] rounded-2xl"
                maxLength={SUPPORT_MESSAGE_MAX_LENGTH}
                disabled={sending}
              />
              <div className="flex justify-end">
                <Button
                  type="submit"
                  variant="hero"
                  className="rounded-full"
                  disabled={sending || !draft.trim()}
                >
                  {sending ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <>
                      <Send className="h-4 w-4" />
                      Responder cliente
                    </>
                  )}
                </Button>
              </div>
            </form>
          </>
        )}
      </div>
    </div>
  );
};

export default SupportTab;
