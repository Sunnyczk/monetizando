import { useCallback, useEffect, useState } from "react";
import { motion } from "framer-motion";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { fetchAdminDeposits, type AdminDeposit } from "@/lib/adminData";
import {
  ArrowUpToLine,
  CheckCircle2,
  Clock,
  Copy,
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
    label: "Pendente",
    color: "bg-warning/10 text-warning ring-warning/20",
    icon: <Clock className="h-3.5 w-3.5" />,
  },
  confirmed: {
    label: "Confirmado",
    color: "bg-primary/10 text-primary ring-primary/20",
    icon: <CheckCircle2 className="h-3.5 w-3.5" />,
  },
  rejected: {
    label: "Recusado",
    color: "bg-destructive/10 text-destructive ring-destructive/20",
    icon: <XCircle className="h-3.5 w-3.5" />,
  },
};

const methodMap: Record<string, string> = {
  pix: "PIX",
  credit_card: "Cartao",
  boleto: "Boleto",
};

const DepositsTab = () => {
  const [deposits, setDeposits] = useState<AdminDeposit[]>([]);
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState<string | null>(null);
  const [unavailable, setUnavailable] = useState(false);
  const [filter, setFilter] = useState<
    "all" | "pending" | "confirmed" | "rejected"
  >("all");

  const fetchDeposits = useCallback(async (silent = false) => {
    if (unavailable) {
      return;
    }

    if (!silent) {
      setLoading(true);
    }

    try {
      const result = await fetchAdminDeposits();
      setDeposits(result.data);
      setUnavailable(result.unavailable);
    } catch (error) {
      if (!silent && error instanceof Error) {
        toast.error(error.message || "Erro ao carregar depositos");
      }
    } finally {
      setLoading(false);
    }
  }, [unavailable]);

  useEffect(() => {
    void fetchDeposits();

    if (unavailable) {
      return;
    }

    const intervalId = window.setInterval(() => {
      void fetchDeposits(true);
    }, 10000);

    return () => window.clearInterval(intervalId);
  }, [fetchDeposits, unavailable]);

  const handleAction = async (
    id: string,
    action: "confirmed" | "rejected"
  ) => {
    setProcessing(id);

    const rpcName =
      action === "confirmed" ? "approve_deposit" : "reject_deposit";
    const { error } = await supabase.rpc(rpcName, { _request_id: id });

    if (error) {
      toast.error(error.message || "Erro ao processar deposito");
    } else {
      toast.success(
        action === "confirmed"
          ? "Deposito confirmado com sucesso"
          : "Deposito recusado"
      );
      void fetchDeposits(true);
    }

    setProcessing(null);
  };

  const filtered = deposits.filter((deposit) =>
    filter === "all" ? true : deposit.status === filter
  );

  const pendingDeposits = deposits.filter((deposit) => deposit.status === "pending");
  const pendingCount = pendingDeposits.length;
  const pendingTotal = pendingDeposits.reduce(
    (sum, deposit) => sum + Number(deposit.amount),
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
            Pendentes
          </p>
          <p className="mt-1 font-display text-2xl font-bold">
            {pendingCount}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            aguardando confirmacao
          </p>
        </div>

        <div className="stat-card-primary rounded-2xl p-5">
          <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
            Total pendente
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
          { key: "pending" as const, label: "Pendentes" },
          { key: "confirmed" as const, label: "Confirmados" },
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
          <ArrowUpToLine className="mx-auto mb-3 h-10 w-10 text-muted-foreground/40" />
          <p className="text-muted-foreground">
            A fila de depositos ainda nao esta disponivel neste ambiente.
          </p>
        </div>
      ) : filtered.length === 0 ? (
        <div className="glass-card rounded-2xl p-10 text-center">
          <ArrowUpToLine className="mx-auto mb-3 h-10 w-10 text-muted-foreground/40" />
          <p className="text-muted-foreground">
            Nenhum deposito encontrado.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((deposit) => {
            const status = statusMap[deposit.status] || statusMap.pending;

            return (
              <div
                key={deposit.id}
                className="glass-card-hover rounded-2xl p-5"
              >
                <div className="flex items-center justify-between gap-4">
                  <div className="flex min-w-0 items-center gap-4">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-secondary">
                      <User className="h-5 w-5 text-muted-foreground" />
                    </div>

                    <div className="min-w-0">
                      <p className="truncate font-display font-semibold">
                        {deposit.full_name || "Usuario"}
                      </p>

                      <p className="mt-0.5 text-xs text-muted-foreground">
                        {deposit.created_at
                          ? new Date(deposit.created_at).toLocaleDateString(
                              "pt-BR",
                              {
                                day: "2-digit",
                                month: "short",
                                year: "numeric",
                                hour: "2-digit",
                                minute: "2-digit",
                              }
                            )
                          : "Data indisponivel"}
                      </p>

                      <p className="mt-0.5 flex items-center gap-1 text-xs text-muted-foreground">
                        Ref:{" "}
                        <code className="font-mono font-bold text-primary">
                          {deposit.reference_code}
                        </code>
                        <button
                          type="button"
                          onClick={() => {
                            void navigator.clipboard.writeText(
                              deposit.reference_code
                            );
                            toast.success("Codigo copiado");
                          }}
                          className="text-muted-foreground hover:text-foreground"
                        >
                          <Copy className="h-3 w-3" />
                        </button>
                      </p>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-3">
                    <div className="text-right">
                      <p className="font-display text-lg font-bold">
                        {fmt(Number(deposit.amount))}
                      </p>
                      <p className="mt-0.5 text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
                        {methodMap[deposit.method] || deposit.method}
                      </p>
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ring-1 ${status.color}`}
                      >
                        {status.icon} {status.label}
                      </span>
                    </div>

                    {deposit.status === "pending" && (
                      <div className="ml-2 flex gap-2">
                        <Button
                          size="sm"
                          variant="hero"
                          disabled={processing === deposit.id}
                          onClick={() =>
                            handleAction(deposit.id, "confirmed")
                          }
                        >
                          {processing === deposit.id ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <CheckCircle2 className="h-4 w-4" />
                          )}
                        </Button>

                        <Button
                          size="sm"
                          variant="outline"
                          disabled={processing === deposit.id}
                          onClick={() => handleAction(deposit.id, "rejected")}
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

export default DepositsTab;
