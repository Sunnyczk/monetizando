import { FormEvent, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Bot,
  ChevronRight,
  MessageSquare,
  RotateCcw,
  Send,
  Sparkles,
} from "lucide-react";
import { useLocation, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { useAuth } from "@/hooks/useAuth";
import { useIsMobile } from "@/hooks/use-mobile";
import {
  buildVirtualAssistantReply,
  getVirtualAssistantQuickReplies,
  getVirtualAssistantWelcome,
  type VirtualAssistantAction,
} from "@/lib/virtualAssistant";

type Message = {
  id: string;
  role: "assistant" | "user";
  content: string;
  actions?: VirtualAssistantAction[];
};

const createMessage = (
  role: Message["role"],
  content: string,
  actions?: VirtualAssistantAction[]
): Message => ({
  id: `${role}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
  role,
  content,
  actions,
});

const VirtualAssistant = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const isMobile = useIsMobile();
  const { user, isAdmin, profile } = useAuth();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const [isReplying, setIsReplying] = useState(false);
  const isAuthenticated = Boolean(user);
  const firstName = profile?.full_name || user?.email?.split("@")[0] || null;
  const [messages, setMessages] = useState<Message[]>(() => {
    const welcome = getVirtualAssistantWelcome({
      pathname: window.location.pathname,
      isAuthenticated: false,
      isAdmin: false,
      firstName: null,
    });

    return [createMessage("assistant", welcome.content, welcome.actions)];
  });
  const conversationEndRef = useRef<HTMLDivElement | null>(null);
  const replyTimerRef = useRef<number | null>(null);

  const assistantContext = {
    pathname: location.pathname,
    isAuthenticated,
    isAdmin,
    firstName,
    profile,
  };

  const quickReplies = getVirtualAssistantQuickReplies(assistantContext);

  useEffect(() => {
    setMessages((current) => {
      if (current.length > 1) {
        return current;
      }

      const welcome = getVirtualAssistantWelcome({
        pathname: location.pathname,
        isAuthenticated,
        isAdmin,
        firstName,
        profile,
      });

      return [createMessage("assistant", welcome.content, welcome.actions)];
    });
  }, [
    firstName,
    isAdmin,
    isAuthenticated,
    location.pathname,
    profile,
  ]);

  useEffect(() => {
    conversationEndRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "end",
    });
  }, [messages, open]);

  useEffect(() => {
    return () => {
      if (replyTimerRef.current !== null) {
        window.clearTimeout(replyTimerRef.current);
      }
    };
  }, []);

  const submitPrompt = (prompt: string) => {
    const trimmedPrompt = prompt.trim();

    if (!trimmedPrompt || isReplying) {
      return;
    }

    const userMessage = createMessage("user", trimmedPrompt);
    const reply = buildVirtualAssistantReply(trimmedPrompt, assistantContext);

    setMessages((current) => [
      ...current,
      userMessage,
    ]);
    setDraft("");
    setIsReplying(true);

    if (replyTimerRef.current !== null) {
      window.clearTimeout(replyTimerRef.current);
    }

    replyTimerRef.current = window.setTimeout(() => {
      setMessages((current) => [
        ...current,
        createMessage("assistant", reply.content, reply.actions),
      ]);
      setIsReplying(false);
      replyTimerRef.current = null;
    }, 350);
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    submitPrompt(draft);
  };

  const handleAction = (action: VirtualAssistantAction) => {
    if (action.kind === "navigate") {
      navigate(action.value);
      setOpen(false);
      return;
    }

    submitPrompt(action.value);
  };

  const handleReset = () => {
    const welcome = getVirtualAssistantWelcome(assistantContext);
    setMessages([createMessage("assistant", welcome.content, welcome.actions)]);
    setDraft("");
    setIsReplying(false);

    if (replyTimerRef.current !== null) {
      window.clearTimeout(replyTimerRef.current);
      replyTimerRef.current = null;
    }
  };

  return (
    <>
      <AnimatePresence>
        {!open && (
          <motion.button
            type="button"
            initial={{ opacity: 0, y: 16, scale: 0.92 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.96 }}
            transition={{ duration: 0.24 }}
            onClick={() => setOpen(true)}
            className="fixed bottom-24 right-4 z-50 flex items-center gap-3 rounded-full border border-white/70 bg-[linear-gradient(135deg,#0f172a,#2563eb)] px-4 py-3 text-left text-white shadow-[0_20px_50px_rgba(37,99,235,0.28)] backdrop-blur-xl sm:bottom-6 sm:right-6"
          >
            <span className="flex h-11 w-11 items-center justify-center rounded-full bg-white/14">
              <Bot className="h-5 w-5" />
            </span>
            <span className="hidden sm:block">
              <span className="block text-xs uppercase tracking-[0.18em] text-white/70">
                Assistente virtual
              </span>
              <span className="block text-sm font-semibold">
                Tire duvidas e navegue rapido
              </span>
            </span>
          </motion.button>
        )}
      </AnimatePresence>

      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent
          side={isMobile ? "bottom" : "right"}
          className={`border-white/70 bg-[linear-gradient(180deg,rgba(255,255,255,0.98),rgba(239,246,255,0.96))] p-0 shadow-[0_28px_80px_rgba(15,23,42,0.18)] ${
            isMobile
              ? "h-[85vh] rounded-t-[32px] border-x-0 border-b-0"
              : "w-full sm:max-w-[430px]"
          }`}
        >
          <div className="flex h-full flex-col">
            <SheetHeader className="border-b border-slate-200/80 px-6 pb-4 pt-6 text-left">
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-start gap-3">
                  <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[linear-gradient(135deg,#0f172a,#2563eb)] text-white shadow-[0_16px_36px_rgba(37,99,235,0.22)]">
                    <Sparkles className="h-5 w-5" />
                  </div>
                  <div>
                    <SheetTitle className="font-display text-xl text-slate-950">
                      Assistente virtual
                    </SheetTitle>
                    <SheetDescription className="mt-1 text-sm text-slate-500">
                      Respostas rapidas sobre conta, carteira, investimentos e acesso.
                    </SheetDescription>
                  </div>
                </div>

                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="rounded-2xl text-slate-500 hover:text-slate-950"
                  onClick={handleReset}
                >
                  <RotateCcw className="h-4 w-4" />
                </Button>
              </div>
            </SheetHeader>

            <div className="border-b border-slate-200/70 px-6 py-4">
              <div className="flex flex-wrap gap-2">
                {quickReplies.map((reply) => (
                  <button
                    key={reply.label}
                    type="button"
                    onClick={() => submitPrompt(reply.prompt)}
                    disabled={isReplying}
                    className="rounded-full border border-blue-200 bg-white px-3 py-2 text-xs font-medium text-slate-600 transition-all hover:border-blue-300 hover:text-slate-950 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {reply.label}
                  </button>
                ))}
              </div>
            </div>

            <ScrollArea className="flex-1 px-4 py-4">
              <div className="space-y-4 px-2 pb-2">
                {messages.map((message) => (
                  <div
                    key={message.id}
                    className={`flex ${message.role === "assistant" ? "justify-start" : "justify-end"}`}
                  >
                    <div
                      className={`max-w-[88%] rounded-[26px] px-4 py-3 shadow-sm ${
                        message.role === "assistant"
                          ? "border border-blue-100 bg-white text-slate-700"
                          : "bg-[linear-gradient(135deg,#0f172a,#2563eb)] text-white"
                      }`}
                    >
                      <div className="mb-2 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.18em]">
                        {message.role === "assistant" ? (
                          <>
                            <MessageSquare className="h-3.5 w-3.5" />
                            Assistente
                          </>
                        ) : (
                          "Voce"
                        )}
                      </div>
                      <p className="text-sm leading-relaxed">{message.content}</p>

                      {message.actions && message.actions.length > 0 && (
                        <div className="mt-3 flex flex-wrap gap-2">
                          {message.actions.map((action) => (
                            <button
                              key={`${message.id}-${action.label}`}
                              type="button"
                              onClick={() => handleAction(action)}
                              className={`inline-flex items-center gap-2 rounded-full px-3 py-2 text-xs font-medium transition-all ${
                                message.role === "assistant"
                                  ? "border border-slate-200 bg-slate-50 text-slate-700 hover:border-blue-200 hover:text-slate-950"
                                  : "bg-white/12 text-white hover:bg-white/18"
                              }`}
                            >
                              {action.label}
                              <ChevronRight className="h-3.5 w-3.5" />
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                ))}

                {isReplying && (
                  <div className="flex justify-start">
                    <div className="rounded-[26px] border border-blue-100 bg-white px-4 py-3 text-sm text-slate-500 shadow-sm">
                      <div className="flex items-center gap-1.5">
                        <span className="h-2 w-2 animate-pulse rounded-full bg-blue-400" />
                        <span className="h-2 w-2 animate-pulse rounded-full bg-blue-300 [animation-delay:120ms]" />
                        <span className="h-2 w-2 animate-pulse rounded-full bg-blue-200 [animation-delay:240ms]" />
                      </div>
                    </div>
                  </div>
                )}
                <div ref={conversationEndRef} />
              </div>
            </ScrollArea>

            <form onSubmit={handleSubmit} className="border-t border-slate-200/80 px-4 py-4">
              <div className="rounded-[28px] border border-slate-200 bg-white/90 p-2 shadow-[0_10px_24px_rgba(15,23,42,0.05)]">
                <div className="flex items-center gap-2">
                  <Input
                    value={draft}
                    onChange={(event) => setDraft(event.target.value)}
                    placeholder="Ex.: Como deposito saldo com PIX?"
                    className="h-11 flex-1 rounded-2xl border-0 bg-transparent shadow-none focus-visible:ring-0 focus-visible:ring-offset-0"
                    disabled={isReplying}
                  />
                  <Button
                    type="submit"
                    variant="hero"
                    size="icon"
                    className="h-11 w-11 rounded-2xl bg-[linear-gradient(135deg,#0f172a,#2563eb)]"
                    disabled={isReplying || !draft.trim()}
                  >
                    <Send className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            </form>
          </div>
        </SheetContent>
      </Sheet>
    </>
  );
};

export default VirtualAssistant;
