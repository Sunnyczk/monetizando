import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowUpToLine,
  DollarSign,
  MessageSquare,
  Lock,
  ShieldCheck,
  TrendingUp,
  Users,
} from "lucide-react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import {
  fetchAdminClients,
  fetchAdminDeposits,
  fetchAdminWithdrawals,
} from "@/lib/adminData";
import { fetchAdminSupportUnreadCount } from "@/lib/supportChat";
import WithdrawalsTab from "@/components/admin/WithdrawalsTab";
import DepositsTab from "@/components/admin/DepositsTab";
import CompaniesTab from "@/components/admin/CompaniesTab";
import ClientsTab from "@/components/admin/ClientsTab";
import SupportTab from "@/components/admin/SupportTab";
import YieldsTab from "@/components/admin/YieldsTab";

const fmt = (value: number) =>
  value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

type AdminTab =
  | "overview"
  | "companies"
  | "yields"
  | "clients"
  | "support"
  | "deposits"
  | "withdrawals";

const tabs: { key: AdminTab; label: string }[] = [
  { key: "overview", label: "Visao Geral" },
  { key: "companies", label: "Investimentos" },
  { key: "yields", label: "Rendimentos" },
  { key: "clients", label: "Clientes" },
  { key: "support", label: "Suporte" },
  { key: "deposits", label: "Depositos" },
  { key: "withdrawals", label: "Saques" },
];

const isAdminTab = (value: string | null): value is AdminTab =>
  tabs.some((tab) => tab.key === value);

const Admin = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { isAdmin, loading: authLoading } = useAuth();
  const [activeTab, setActiveTab] = useState<AdminTab>("overview");
  const [unreadSupportCount, setUnreadSupportCount] = useState(0);
  const [stats, setStats] = useState({
    totalInvested: 0,
    totalInvestors: 0,
    pendingWithdrawals: 0,
    pendingCount: 0,
    pendingDeposits: 0,
    pendingDepositCount: 0,
  });

  useEffect(() => {
    const requestedTab = searchParams.get("tab");

    if (isAdminTab(requestedTab)) {
      setActiveTab(requestedTab);
    }
  }, [searchParams]);

  const handleTabChange = (tab: AdminTab) => {
    setActiveTab(tab);
    setSearchParams(tab === "overview" ? {} : { tab });
  };

  useEffect(() => {
    if (!authLoading && !isAdmin) {
      navigate("/dashboard");
    }
  }, [authLoading, isAdmin, navigate]);

  useEffect(() => {
    const fetchStats = async () => {
      try {
        const [
          investmentsRes,
          clientsRes,
          withdrawalsRes,
          depositsRes,
          supportCount,
        ] =
          await Promise.all([
            supabase.from("investments").select("amount"),
            fetchAdminClients(),
            fetchAdminWithdrawals(),
            fetchAdminDeposits(),
            fetchAdminSupportUnreadCount().catch(() => 0),
          ]);

        const pendingWithdrawals = withdrawalsRes.data.filter((item) =>
          ["pending", "processing"].includes(item.status)
        );
        const pendingDeposits = depositsRes.data.filter(
          (item) => item.status === "pending"
        );

        setStats({
          totalInvested: (investmentsRes.data || []).reduce(
            (sum, item) => sum + Number(item.amount),
            0
          ),
          totalInvestors: clientsRes.data.length,
          pendingWithdrawals: pendingWithdrawals.reduce(
            (sum, item) => sum + Number(item.amount),
            0
          ),
          pendingCount: pendingWithdrawals.length,
          pendingDeposits: pendingDeposits.reduce(
            (sum, item) => sum + Number(item.amount),
            0
          ),
          pendingDepositCount: pendingDeposits.length,
        });
        setUnreadSupportCount(supportCount);
      } catch (error) {
        if (error instanceof Error) {
          toast.error(error.message || "Erro ao carregar painel admin.");
        }
      }
    };

    if (!isAdmin) {
      return;
    }

    void fetchStats();

    const intervalId = window.setInterval(() => {
      void fetchStats();
    }, 10000);

    return () => window.clearInterval(intervalId);
  }, [isAdmin]);

  if (authLoading || !isAdmin) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="h-8 w-8 rounded-full border-2 border-primary border-t-transparent animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border glass-card sticky top-0 z-40">
        <div className="container mx-auto flex h-16 items-center justify-between px-6">
          <div className="flex items-center gap-3">
            <button
              onClick={() => navigate("/dashboard")}
              className="text-muted-foreground hover:text-foreground transition-colors"
            >
              <ArrowLeft className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-2">
              <div className="h-8 w-8 rounded-lg bg-primary/20 flex items-center justify-center">
                <TrendingUp className="h-4 w-4 text-primary" />
              </div>
              <span className="font-display text-lg font-bold gradient-text">
                MONETIZE
              </span>
            </div>
            <span className="rounded-full border border-primary/20 bg-primary/5 px-3 py-1 text-xs font-semibold text-primary uppercase tracking-wider">
              Admin
            </span>
          </div>
        </div>
      </header>

      <main className="container mx-auto max-w-6xl px-6 py-8">
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
          <h2 className="font-display text-2xl font-bold sm:text-3xl">
            Centro de Controle
          </h2>
          <p className="mt-1 text-muted-foreground">
            Gerencie investimentos, clientes, suporte, depositos, saques e
            distribuicoes de rendimento.
          </p>
        </motion.div>

        <div className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
          <motion.div
            className="stat-card-primary rounded-2xl p-5"
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
          >
            <div className="mb-2 flex items-center gap-3">
              <div className="h-9 w-9 rounded-xl bg-primary/15 flex items-center justify-center">
                <DollarSign className="h-4 w-4 text-primary" />
              </div>
            </div>
            <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              Capital sob gestao
            </p>
            <p className="mt-1 font-display text-xl font-bold">
              {fmt(stats.totalInvested)}
            </p>
          </motion.div>

          <motion.div
            className="glass-card rounded-2xl p-5"
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.05 }}
          >
            <div className="mb-2 flex items-center gap-3">
              <div className="h-9 w-9 rounded-xl bg-secondary flex items-center justify-center">
                <Users className="h-4 w-4 text-muted-foreground" />
              </div>
            </div>
            <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              Investidores
            </p>
            <p className="mt-1 font-display text-xl font-bold">
              {stats.totalInvestors}
            </p>
          </motion.div>

          <motion.div
            className="stat-card-warning rounded-2xl p-5"
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
          >
            <div className="mb-2 flex items-center gap-3">
              <div className="h-9 w-9 rounded-xl bg-warning/15 flex items-center justify-center">
                <ArrowUpToLine className="h-4 w-4 text-warning" />
              </div>
            </div>
            <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              Depositos pendentes
            </p>
            <p className="mt-1 font-display text-xl font-bold">
              {stats.pendingDepositCount}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              {fmt(stats.pendingDeposits)}
            </p>
          </motion.div>

          <motion.div
            className="stat-card-warning rounded-2xl p-5"
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.15 }}
          >
            <div className="mb-2 flex items-center gap-3">
              <div className="h-9 w-9 rounded-xl bg-warning/15 flex items-center justify-center">
                <AlertTriangle className="h-4 w-4 text-warning" />
              </div>
            </div>
            <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              Saques pendentes
            </p>
            <p className="mt-1 font-display text-xl font-bold">
              {stats.pendingCount}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              {fmt(stats.pendingWithdrawals)}
            </p>
          </motion.div>
        </div>

        {unreadSupportCount > 0 && (
          <div className="mt-4 flex items-start gap-3 rounded-2xl border border-blue-200 bg-blue-50/80 p-4 text-blue-900">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-blue-100">
              <MessageSquare className="h-5 w-5" />
            </div>
            <div>
              <p className="font-medium">
                {unreadSupportCount} atendimento(s) aguardando resposta
              </p>
              <p className="mt-1 text-sm text-blue-800/80">
                Abra a aba Suporte para conversar com os clientes no bate-papo.
              </p>
            </div>
          </div>
        )}

        <div className="mt-10 flex gap-1 overflow-x-auto rounded-xl border border-border bg-secondary/50 p-1.5">
          {tabs.map(({ key, label }) => (
            <button
              key={key}
              onClick={() => handleTabChange(key)}
              className={`flex-1 whitespace-nowrap rounded-lg px-4 py-2.5 text-sm font-medium transition-all duration-200 ${
                activeTab === key
                  ? "bg-primary text-primary-foreground shadow-md"
                  : "text-muted-foreground hover:bg-secondary hover:text-foreground"
              }`}
            >
              <span className="inline-flex items-center gap-2">
                {label}
                {key === "support" && unreadSupportCount > 0 && (
                  <span className="rounded-full bg-white/20 px-2 py-0.5 text-[11px] font-semibold">
                    {unreadSupportCount}
                  </span>
                )}
              </span>
            </button>
          ))}
        </div>

        <div className="mt-6">
          {activeTab === "overview" && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="space-y-6"
            >
              <div className="glass-card rounded-2xl p-6 sm:p-8">
                <div className="mb-6 flex items-center gap-3">
                  <div className="h-10 w-10 rounded-xl bg-primary/10 flex items-center justify-center">
                    <ShieldCheck className="h-5 w-5 text-primary" />
                  </div>
                  <div>
                    <h3 className="font-display text-lg font-semibold">
                      Resumo da plataforma
                    </h3>
                    <p className="text-xs text-muted-foreground">
                      Dados em tempo real com operacoes protegidas por RPC
                    </p>
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="rounded-xl bg-secondary/30 p-4">
                    <p className="mb-1 text-sm text-muted-foreground">
                      Capital total investido
                    </p>
                    <p className="font-display text-2xl font-bold text-primary">
                      {fmt(stats.totalInvested)}
                    </p>
                  </div>

                  <div className="rounded-xl bg-secondary/30 p-4">
                    <p className="mb-1 text-sm text-muted-foreground">
                      Investidores cadastrados
                    </p>
                    <p className="font-display text-2xl font-bold">
                      {stats.totalInvestors}
                    </p>
                  </div>

                  <div className="rounded-xl border border-warning/15 bg-warning/5 p-4">
                    <p className="mb-1 text-sm text-muted-foreground">
                      Depositos pendentes
                    </p>
                    <p className="font-display text-2xl font-bold text-warning">
                      {fmt(stats.pendingDeposits)}
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {stats.pendingDepositCount} solicitacao(oes)
                    </p>
                  </div>

                  <div className="rounded-xl border border-warning/15 bg-warning/5 p-4">
                    <p className="mb-1 text-sm text-muted-foreground">
                      Saques pendentes
                    </p>
                    <p className="font-display text-2xl font-bold text-warning">
                      {fmt(stats.pendingWithdrawals)}
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {stats.pendingCount} solicitacao(oes)
                    </p>
                  </div>
                </div>
              </div>

              <div className="flex items-start gap-4 rounded-2xl border border-primary/20 bg-primary/5 p-6">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10">
                  <Lock className="h-5 w-5 text-primary" />
                </div>
                <div>
                  <h4 className="font-display font-semibold">
                    Camada operacional protegida
                  </h4>
                  <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                    Investimentos, saques, distribuicoes de rendimento e creditos
                    manuais passam por funcoes server-side. Isso evita insert
                    direto nas tabelas sensiveis e deixa o fluxo mais auditavel.
                  </p>
                </div>
              </div>
            </motion.div>
          )}

          {activeTab === "companies" && <CompaniesTab />}
          {activeTab === "yields" && <YieldsTab />}
          {activeTab === "clients" && <ClientsTab />}
          {activeTab === "support" && <SupportTab />}
          {activeTab === "deposits" && <DepositsTab />}
          {activeTab === "withdrawals" && <WithdrawalsTab />}
        </div>
      </main>
    </div>
  );
};

export default Admin;
