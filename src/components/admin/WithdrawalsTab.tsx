import { useCallback, useEffect, useState } from "react";
import { motion } from "framer-motion";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { fetchAdminWithdrawals, type AdminWithdrawal } from "@/lib/adminData";
import {
  CheckCircle2,
  Clock,
  DollarSign,
  Loader2,
  User,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";

const fmt = (value: number) =>
  value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

const statusMap: Record<
  string,
  { label: string; color: string; icon: React.ReactNode }
> = {
  pending: {
    label: "Em processamento",
    color: "bg-warning/10 text-warning ring-warning/20",
    icon: <Clock className="h-3.5 w-3.5" />,
  },
  processing: {
    label: "Em processamento",
    color: "bg-warning/10 text-warning ring-warning/20",
    icon: <Clock className="h-3.5 w-3.5" />,
  },
  approved: {
    label: "Aprovado",
    color: "bg-primary/10 text-primary ring-primary/20",
    icon: <CheckCircle2 className="h-3.5 w-3.5" />,
  },
  rejected: {
    label: "Recusado",
    color: "bg-destructive/10 text-destructive ring-destructive/20",
    icon: <XCircle className="h-3.5 w-3.5" />,
  },
};

const WithdrawalsTab = () => {
  const [withdrawals, setWithdrawals] = useState<AdminWithdrawal[]>([]);
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState<string | null>(null);
  const [unavailable, setUnavailable] = useState(false);
  const [filter, setFilter] = useState<
    "all" | "pending" | "approved" | "rejected"
  >("all");

  const fetchWithdrawals = useCallback(async (silent = false) => {
    if (unavailable) {
      return;
    }

    if (!silent) {
      setLoading(true);
    }

    try {
      const result = await fetchAdminWithdrawals();
      setWithdrawals(result.data);
      setUnavailable(result.unavailable);
    } catch (error) {
      if (!silent && error instanceof Error) {
        toast.error(error.message || "Erro ao carregar saques");
      }
    } finally {
      setLoading(false);
    }
  }, [unavailable]);

  useEffect(() => {
    void fetchWithdrawals();

    if (unavailable) {
      return;
    }

    const intervalId = window.setInterval(() => {
      void fetchWithdrawals(true);
    }, 10000);

    return () => window.clearInterval(intervalId);
  }, [fetchWithdrawals, unavailable]);

  const handleAction = async (id: string, action: "approved" | "rejected") => {
    setProcessing(id);

    const rpcName =
      action === "approved" ? "approve_withdraw" : "reject_withdraw";
    const { error } = await supabase.rpc(rpcName, { _request_id: id });

    if (error) {
      toast.error(error.message || "Erro ao processar saque");
    } else {
      toast.success(
        action === "approved"
          ? "Saque aprovado com sucesso"
          : "Saque recusado"
      );
      void fetchWithdrawals(true);
    }

    setProcessing(null);
  };

  const filtered = withdrawals.filter((withdrawal) => {
    if (filter === "all") {
      return true;
    }

    if (filter === "pending") {
      return ["pending", "processing"].includes(withdrawal.status);
    }

    return withdrawal.status === filter;
  });

  const pendingWithdrawals = withdrawals.filter((withdrawal) =>
    ["pending", "processing"].includes(withdrawal.status)
  );
  const pendingCount = pendingWithdrawals.length;
  const pendingTotal = pendingWithdrawals.reduce(
    (sum, withdrawal) => sum + Number(withdrawal.amount),
    0
  );

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="space-y-6"
    >
      <div className="grid grid-cols-2 gap-4">
        <div className="stat-card-warning rounded-2xl p-5">
          <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
            Em processamento
          </p>
          <p className="mt-1 font-display text-2xl font-bold">
            {pendingCount}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            solicitacoes aguardando
          </p>
        </div>

        <div className="stat-card-primary rounded-2xl p-5">
          <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
            Total em processamento
          </p>
          <p className="mt-1 font-display text-2xl font-bold">
            {fmt(pendingTotal)}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            aguardando conclusao
          </p>
        </div>
      </div>

      <div className="flex gap-1 rounded-xl border border-border/50 bg-secondary/50 p-1.5">
        {[
          { key: "all" as const, label: "Todos" },
          { key: "pending" as const, label: "Em processamento" },
          { key: "approved" as const, label: "Aprovados" },
          { key: "rejected" as const, label: "Recusados" },
        ].map(({ key, label }) => (
          <button
            key={key}
            onClick={() => setFilter(key)}
            className={`flex-1 rounded-lg px-3 py-2 text-sm font-medium transition-all duration-200 ${
              filter === key
                ? "bg-primary text-primary-foreground shadow-md"
                : "text-muted-foreground hover:bg-secondary/50 hover:text-foreground"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-16">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      ) : unavailable ? (
        <div className="glass-card rounded-2xl p-10 text-center">
          <DollarSign className="mx-auto mb-3 h-10 w-10 text-muted-foreground/40" />
          <p className="text-muted-foreground">
            A fila de saques ainda nao esta disponivel neste ambiente.
          </p>
        </div>
      ) : filtered.length === 0 ? (
        <div className="glass-card rounded-2xl p-10 text-center">
          <DollarSign className="mx-auto mb-3 h-10 w-10 text-muted-foreground/40" />
          <p className="text-muted-foreground">
            Nenhuma solicitacao de saque encontrada.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((withdrawal) => {
            const status = statusMap[withdrawal.status] || statusMap.pending;
            const requestDate =
              withdrawal.requested_at || withdrawal.created_at || null;

            return (
              <div
                key={withdrawal.id}
                className="glass-card-hover rounded-2xl p-5"
              >
                <div className="flex items-center justify-between gap-4">
                  <div className="flex min-w-0 items-center gap-4">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-secondary">
                      <User className="h-5 w-5 text-muted-foreground" />
                    </div>

                    <div className="min-w-0">
                      <p className="truncate font-display font-semibold">
                        {withdrawal.full_name || "Usuario"}
                      </p>

                      <p className="mt-0.5 text-xs text-muted-foreground">
                        {requestDate
                          ? new Date(requestDate).toLocaleDateString("pt-BR", {
                              day: "2-digit",
                              month: "short",
                              year: "numeric",
                              hour: "2-digit",
                              minute: "2-digit",
                            })
                          : "Data indisponivel"}
                      </p>

                      {withdrawal.pix_key && (
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          PIX:{" "}
                          <span className="font-mono">{withdrawal.pix_key}</span>
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-3">
                    <div className="text-right">
                      <p className="font-display text-lg font-bold">
                        {fmt(Number(withdrawal.amount))}
                      </p>
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ring-1 ${status.color}`}
                      >
                        {status.icon} {status.label}
                      </span>
                    </div>

                    {["pending", "processing"].includes(withdrawal.status) && (
                      <div className="ml-2 flex gap-2">
                        <Button
                          size="sm"
                          variant="hero"
                          disabled={processing === withdrawal.id}
                          onClick={() =>
                            handleAction(withdrawal.id, "approved")
                          }
                        >
                          {processing === withdrawal.id ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <CheckCircle2 className="h-4 w-4" />
                          )}
                        </Button>

                        <Button
                          size="sm"
                          variant="outline"
                          disabled={processing === withdrawal.id}
                          onClick={() =>
                            handleAction(withdrawal.id, "rejected")
                          }
                        >
                          <XCircle className="h-4 w-4" />
                        </Button>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </motion.div>
  );
};

export default WithdrawalsTab;
