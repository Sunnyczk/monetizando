import { useCallback, useEffect, useState, type ElementType } from "react";
import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  ArrowDownRight,
  ArrowDownToLine,
  ArrowUpRight,
  ArrowUpToLine,
  BarChart3,
  Bell,
  Building2,
  Landmark,
  LogOut,
  Plus,
  Shield,
  Sparkles,
  TrendingUp,
  User,
  Wallet,
} from "lucide-react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import NewInvestorTour from "@/components/onboarding/NewInvestorTour";
import {
  fetchUserInvestmentEarnings,
  fetchUserWithdrawalSummary,
} from "@/lib/adminData";
import { getProjectedDailyYield } from "@/lib/companyMetrics";
import {
  buildDemoCatalog,
  fetchPublishedCompanies,
  normalizeCompany,
  type CompanyOpportunity,
  type CompanyRow,
} from "@/lib/companies";
import {
  getAnswerLabel,
  getInvestmentRecommendation,
  isAutoOnboardingEligible,
  isOnboardingComplete,
} from "@/lib/onboarding";
import { getProfileOnboardingSchemaMessage } from "@/lib/profileOnboardingSchema";
import WithdrawSection from "@/components/dashboard/WithdrawSection";
import DepositSection from "@/components/dashboard/DepositSection";
import BottomNav from "@/components/dashboard/BottomNav";
import SupportChat from "@/components/support/SupportChat";

const fmt = (value: number) =>
  value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

type TabKey = "overview" | "companies" | "wallet" | "history" | "profile";

interface Transaction {
  id: string;
  type: string;
  description: string;
  detail: string | null;
  amount: number;
  status?: string | null;
  created_at: string;
}

interface Investment {
  id: string;
  amount: number;
  status: string;
  invested_at: string;
  company_id?: string;
  companies: CompanyOpportunity | null;
}

interface WithdrawalRequest {
  amount: number;
  status: string;
}

interface InvestmentEarning {
  company_id: string;
  amount: number;
  created_at: string;
}

const tabs: { key: TabKey; label: string }[] = [
  { key: "overview", label: "Painel" },
  { key: "companies", label: "Investimentos" },
  { key: "wallet", label: "Carteira" },
  { key: "history", label: "Extrato" },
  { key: "profile", label: "Conta" },
];

const isTabKey = (value: string | null): value is TabKey =>
  tabs.some((tab) => tab.key === value);

const MetricCard = ({
  icon: Icon,
  label,
  value,
  tone = "slate",
}: {
  icon: ElementType;
  label: string;
  value: string;
  tone?: "slate" | "blue" | "green" | "amber";
}) => {
  const tones = {
    slate: "bg-slate-100 text-slate-700",
    blue: "bg-blue-100 text-blue-700",
    green: "bg-emerald-100 text-emerald-700",
    amber: "bg-amber-100 text-amber-700",
  };

  return (
    <div className="rounded-[28px] border border-white/70 bg-white/80 p-5 shadow-[0_18px_50px_rgba(15,23,42,0.06)] backdrop-blur-xl">
      <div
        className={`mb-4 flex h-11 w-11 items-center justify-center rounded-2xl ${tones[tone]}`}
      >
        <Icon className="h-5 w-5" />
      </div>
      <p className="text-[11px] uppercase tracking-[0.18em] text-slate-500">
        {label}
      </p>
      <p className="mt-2 font-display text-2xl font-bold text-slate-950">
        {value}
      </p>
    </div>
  );
};

const Dashboard = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const {
    user,
    profile,
    isAdmin,
    canUseInvestorProfile,
    refreshProfile,
    signOut,
  } = useAuth();
  const [activeTab, setActiveTab] = useState<TabKey>("overview");
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [investments, setInvestments] = useState<Investment[]>([]);
  const [investmentEarnings, setInvestmentEarnings] = useState<
    InvestmentEarning[]
  >([]);
  const [withdrawalRequests, setWithdrawalRequests] = useState<
    WithdrawalRequest[]
  >([]);
  const [availableCompanies, setAvailableCompanies] = useState<CompanyOpportunity[]>(
    []
  );
  const [tourOpen, setTourOpen] = useState(false);
  const [hasSeenAutoOnboarding, setHasSeenAutoOnboarding] = useState(false);
  const [retryingInvestorProfile, setRetryingInvestorProfile] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const requestedTab = searchParams.get("tab");

    if (isTabKey(requestedTab)) {
      setActiveTab(requestedTab);
    }
  }, [searchParams]);

  const fetchData = useCallback(async () => {
    if (!user) {
      setLoading(false);
      return;
    }

    try {
      const [
        txRes,
        invRes,
        earningsRes,
        withdrawRes,
        publishedCompanies,
      ] = await Promise.all([
        supabase
          .from("transactions")
          .select("*")
          .eq("user_id", user.id)
          .order("created_at", { ascending: false })
          .limit(50),
        supabase
          .from("investments")
          .select("id, amount, status, invested_at, company_id")
          .eq("user_id", user.id)
          .eq("status", "active"),
        fetchUserInvestmentEarnings(user.id),
        fetchUserWithdrawalSummary(user.id),
        fetchPublishedCompanies().catch(() => []),
      ]);

      if (txRes.data) {
        setTransactions(txRes.data as Transaction[]);
      }

      setInvestmentEarnings(earningsRes as InvestmentEarning[]);
      setAvailableCompanies(
        publishedCompanies.length > 0 ? publishedCompanies : buildDemoCatalog()
      );

      if (invRes.data) {
        const investmentRows = invRes.data as Array<{
          id: string;
          amount: number;
          status: string;
          invested_at: string;
          company_id: string | null;
        }>;

        const companyIds = [
          ...new Set(
            investmentRows
              .map((investment) => investment.company_id)
              .filter((companyId): companyId is string => Boolean(companyId))
          ),
        ];

        let companyMap = new Map<string, CompanyOpportunity>();

        if (companyIds.length > 0) {
          const { data: companies, error: companiesError } = await supabase
            .from("companies")
            .select("*")
            .in("id", companyIds);

          if (companiesError) {
            throw companiesError;
          }

          companyMap = new Map(
            ((companies || []) as CompanyRow[]).map((company) => [
              company.id,
              normalizeCompany(company),
            ])
          );
        }

        setInvestments(
          investmentRows.map((investment) => ({
            ...investment,
            companies: investment.company_id
              ? companyMap.get(investment.company_id) || null
              : null,
          })) as Investment[]
        );
      } else {
        setInvestments([]);
      }

      setWithdrawalRequests(withdrawRes as WithdrawalRequest[]);
    } catch {
      setTransactions([]);
      setInvestments([]);
      setInvestmentEarnings([]);
      setWithdrawalRequests([]);
      setAvailableCompanies(buildDemoCatalog());
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    void fetchData();
  }, [fetchData]);

  const totalInvested = investments.reduce(
    (sum, item) => sum + Number(item.amount),
    0
  );
  const getCompanyDailyYieldPercent = (investment: Investment) =>
    Number(investment.companies?.daily_yield_percent ?? 0);
  const getPositionDailyEstimate = (investment: Investment) =>
    getProjectedDailyYield(
      Number(investment.amount),
      getCompanyDailyYieldPercent(investment)
    );
  const totalEarnings = transactions
    .filter((item) => item.type === "earning")
    .reduce((sum, item) => sum + Number(item.amount), 0);
  const walletBalance = transactions
    .filter((item) => !item.status || item.status === "completed")
    .reduce((sum, item) => sum + Number(item.amount), 0);
  const pendingWithdrawals = withdrawalRequests
    .filter((item) => ["pending", "processing"].includes(item.status))
    .reduce((sum, item) => sum + Math.abs(Number(item.amount)), 0);
  const available = Math.max(walletBalance - pendingWithdrawals, 0);
  const totalReturn =
    totalInvested > 0 ? ((totalEarnings / totalInvested) * 100).toFixed(1) : "0.0";
  const estimatedDailyPortfolio = investments.reduce(
    (sum, item) => sum + getPositionDailyEstimate(item),
    0
  );
  const estimatedMonthlyPortfolio = estimatedDailyPortfolio * 30;
  const earningsByCompany = investmentEarnings.reduce(
    (map, earning) => {
      const current = map.get(earning.company_id) || 0;

      map.set(earning.company_id, current + Number(earning.amount));
      return map;
    },
    new Map<string, number>()
  );
  const topInvestments = [...investments]
    .sort(
      (left, right) =>
        getPositionDailyEstimate(right) - getPositionDailyEstimate(left)
    )
    .slice(0, 3);
  const displayName =
    profile?.full_name || user?.email?.split("@")[0] || "investidor";
  const hasInvestorProfile = isOnboardingComplete(profile);
  const recommendation = getInvestmentRecommendation(availableCompanies, profile);
  const autoOnboardingStorageKey = user
    ? `monetize:onboarding:auto-shown:${user.id}`
    : null;
  const canAutoOpenOnboarding = isAutoOnboardingEligible(user);
  const shouldShowNewUserOnboardingCallout =
    !hasInvestorProfile &&
    canAutoOpenOnboarding &&
    !hasSeenAutoOnboarding &&
    canUseInvestorProfile;
  const formatDate = (date: string) =>
    new Date(date).toLocaleDateString("pt-BR", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  const getRealizedCompanyEarnings = (companyId?: string) =>
    companyId ? earningsByCompany.get(companyId) || 0 : 0;
  const handleLogout = async () => {
    await signOut();
    navigate("/");
  };

  const handleTourOpenChange = (nextOpen: boolean) => setTourOpen(nextOpen);

  const handleTourCompleted = async () => refreshProfile();

  const retryInvestorProfile = async () => {
    setRetryingInvestorProfile(true);
    await refreshProfile({ forceRetry: true });
    setRetryingInvestorProfile(false);
  };

  useEffect(() => {
    if (!autoOnboardingStorageKey) {
      setHasSeenAutoOnboarding(false);
      return;
    }

    setHasSeenAutoOnboarding(
      window.localStorage.getItem(autoOnboardingStorageKey) === "1"
    );
  }, [autoOnboardingStorageKey]);

  useEffect(() => {
    if (
      !user ||
      loading ||
      hasInvestorProfile ||
      !autoOnboardingStorageKey ||
      !canUseInvestorProfile ||
      !canAutoOpenOnboarding
    ) {
      return;
    }

    if (window.localStorage.getItem(autoOnboardingStorageKey)) {
      setHasSeenAutoOnboarding(true);
      return;
    }

    window.localStorage.setItem(autoOnboardingStorageKey, "1");
    setHasSeenAutoOnboarding(true);
    setTourOpen(true);
  }, [
    autoOnboardingStorageKey,
    canAutoOpenOnboarding,
    canUseInvestorProfile,
    hasInvestorProfile,
    loading,
    user,
  ]);

  if (loading) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-5 bg-[radial-gradient(circle_at_top,#dbeafe_0%,#f8fafc_45%,#eef2ff_100%)]">
        <motion.div
          animate={{ rotate: 360 }}
          transition={{ duration: 1.5, repeat: Infinity, ease: "linear" }}
          className="h-14 w-14 rounded-full border-[3px] border-slate-200 border-t-blue-600"
        />
        <div className="text-center">
          <p className="font-medium text-slate-950">
            Montando sua central financeira
          </p>
          <p className="text-sm text-slate-500">
            Sincronizando carteira e extrato
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[radial-gradient(circle_at_top,#dbeafe_0%,#f8fafc_40%,#eef2ff_100%)] pb-28 sm:pb-0">
      <header className="sticky top-0 z-40 border-b border-white/70 bg-white/70 backdrop-blur-xl">
        <div className="mx-auto flex h-20 max-w-7xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[linear-gradient(135deg,#0f172a,#2563eb)] text-white shadow-[0_18px_40px_rgba(37,99,235,0.25)]">
              <Landmark className="h-6 w-6" />
            </div>
            <div>
              <p className="font-display text-xl font-bold text-slate-950">
                MONETIZE
              </p>
              <p className="text-xs uppercase tracking-[0.22em] text-slate-500">
                Conta Patrimonial
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="hero"
              size="sm"
              className="hidden rounded-full bg-[linear-gradient(135deg,#0f172a,#2563eb)] sm:inline-flex"
              onClick={() => navigate("/invest")}
            >
              <Plus className="mr-1.5 h-4 w-4" />
              Investir
            </Button>

            {isAdmin && (
              <Button
                variant="outline"
                size="sm"
                className="hidden rounded-full sm:inline-flex"
                onClick={() => navigate("/admin")}
              >
                <BarChart3 className="mr-1.5 h-4 w-4" />
                Admin
              </Button>
            )}

            <div className="hidden h-11 w-11 items-center justify-center rounded-2xl border border-slate-200 bg-white text-slate-500 sm:flex">
              <Bell className="h-4 w-4" />
            </div>

            <button
              type="button"
              onClick={handleLogout}
              className="flex h-11 w-11 items-center justify-center rounded-2xl border border-slate-200 bg-white text-slate-500 transition hover:text-slate-950"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-8">
        <section className="grid gap-5 lg:grid-cols-[1.35fr_0.65fr]">
          <div className="rounded-[32px] border border-white/70 bg-[linear-gradient(135deg,#ffffff,#f8fbff)] p-6 shadow-[0_24px_60px_rgba(15,23,42,0.08)] sm:p-8">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <p className="text-xs uppercase tracking-[0.28em] text-slate-500">
                  Visao de hoje
                </p>
                <h1 className="mt-3 font-display text-3xl font-bold text-slate-950 sm:text-4xl">
                  Ola, {displayName}
                </h1>
                <p className="mt-3 max-w-xl text-sm text-slate-500 sm:text-base">
                  Um resumo mais direto da carteira, com foco no que voce tem
                  aplicado, no que esta gerando e no que esta disponivel hoje.
                </p>
              </div>

              <div className="rounded-[24px] border border-slate-200 bg-[linear-gradient(135deg,#0f172a,#2563eb)] px-5 py-4 text-white shadow-[0_18px_40px_rgba(37,99,235,0.22)]">
                <p className="text-[11px] uppercase tracking-[0.18em] text-blue-100/80">
                  Estimativa diaria
                </p>
                <p className="mt-2 font-display text-3xl font-bold">
                  {fmt(estimatedDailyPortfolio)}
                </p>
                <p className="mt-1 text-xs text-blue-100/75">
                  Baseada na taxa diaria configurada em cada investimento
                </p>
              </div>
            </div>

            <div className="mt-8 grid gap-4 md:grid-cols-3">
              <div className="rounded-[24px] border border-slate-200 bg-white p-5">
                <p className="text-[11px] uppercase tracking-[0.18em] text-slate-500">
                  Patrimonio investido
                </p>
                <p className="mt-2 font-display text-3xl font-bold text-slate-950">
                  {fmt(totalInvested)}
                </p>
              </div>
              <div className="rounded-[24px] border border-slate-200 bg-white p-5">
                <p className="text-[11px] uppercase tracking-[0.18em] text-slate-500">
                  Investimentos ativos
                </p>
                <p className="mt-2 font-display text-3xl font-bold text-slate-950">
                  {String(investments.length).padStart(2, "0")}
                </p>
              </div>
              <div className="rounded-[24px] border border-slate-200 bg-white p-5">
                <p className="text-[11px] uppercase tracking-[0.18em] text-slate-500">
                  Estimativa no mes
                </p>
                <p className="mt-2 font-display text-3xl font-bold text-slate-950">
                  {fmt(estimatedMonthlyPortfolio)}
                </p>
              </div>
            </div>

            <div className="mt-8 rounded-[28px] border border-slate-200 bg-white p-5 shadow-[0_18px_50px_rgba(15,23,42,0.06)]">
              {!canUseInvestorProfile ? (
                <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                  <div>
                    <p className="text-[11px] uppercase tracking-[0.18em] text-amber-600">
                      Tour indisponivel temporariamente
                    </p>
                    <h2 className="mt-2 font-display text-2xl font-bold text-slate-950">
                      Falta aplicar a migration do perfil investidor
                    </h2>
                    <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-500">
                      {getProfileOnboardingSchemaMessage()}
                    </p>
                  </div>
                  <Button
                    variant="hero"
                    size="lg"
                    className="rounded-full bg-[linear-gradient(135deg,#0f172a,#2563eb)]"
                    onClick={() => void retryInvestorProfile()}
                    disabled={retryingInvestorProfile}
                  >
                    {retryingInvestorProfile ? "Validando..." : "Tentar novamente"}
                  </Button>
                </div>
              ) : shouldShowNewUserOnboardingCallout ? (
                <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                  <div>
                    <p className="text-[11px] uppercase tracking-[0.18em] text-slate-500">
                      Tour para novos clientes
                    </p>
                    <h2 className="mt-2 font-display text-2xl font-bold text-slate-950">
                      Descubra o perfil do cliente antes da primeira indicacao
                    </h2>
                    <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-500">
                      Um questionario rapido ajuda a entender objetivo, prazo,
                      tolerancia a risco e faixa de aporte para recomendar o
                      investimento mais aderente.
                    </p>
                  </div>
                  <Button
                    variant="hero"
                    size="lg"
                    className="rounded-full bg-[linear-gradient(135deg,#0f172a,#2563eb)]"
                    onClick={() => setTourOpen(true)}
                  >
                    <Sparkles className="mr-2 h-5 w-5" />
                    Iniciar tour
                  </Button>
                </div>
              ) : hasInvestorProfile && recommendation ? (
                <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                  <div>
                    <div className="inline-flex items-center gap-2 rounded-full bg-blue-100 px-3 py-1 text-[11px] font-medium uppercase tracking-[0.18em] text-blue-700">
                      <Sparkles className="h-3.5 w-3.5" />
                      Recomendacao do seu perfil
                    </div>
                    <h2 className="mt-3 font-display text-2xl font-bold text-slate-950">
                      {recommendation.company.name}
                    </h2>
                    <p className="mt-1 text-sm text-slate-500">
                      {recommendation.company.sector}
                    </p>
                    <p className="mt-3 max-w-2xl text-sm leading-relaxed text-slate-600">
                      {recommendation.reason}
                    </p>
                  </div>
                  <div className="flex flex-col gap-3 sm:min-w-[240px]">
                    <div className="rounded-2xl bg-slate-50 p-4">
                      <p className="text-xs uppercase tracking-[0.16em] text-slate-500">
                        Entrada minima
                      </p>
                      <p className="mt-2 font-display text-2xl font-bold text-slate-950">
                        {fmt(Number(recommendation.company.min_investment))}
                      </p>
                    </div>
                    <Button
                      variant="outline"
                      className="rounded-full"
                      onClick={() => navigate("/invest")}
                    >
                      Ver investimento indicado
                    </Button>
                  </div>
                </div>
              ) : hasInvestorProfile ? (
                <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                  <div>
                    <p className="text-[11px] uppercase tracking-[0.18em] text-slate-500">
                      Perfil investidor ativo
                    </p>
                    <h2 className="mt-2 font-display text-2xl font-bold text-slate-950">
                      Seu perfil ja foi salvo
                    </h2>
                    <p className="mt-2 text-sm text-slate-500">
                      Assim que novas oportunidades estiverem disponiveis, a
                      recomendacao aparece aqui automaticamente.
                    </p>
                  </div>
                  <Button
                    variant="outline"
                    className="rounded-full"
                    onClick={() => setTourOpen(true)}
                  >
                    Atualizar respostas
                  </Button>
                </div>
              ) : (
                <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                  <div>
                    <p className="text-[11px] uppercase tracking-[0.18em] text-slate-500">
                      Painel do investidor
                    </p>
                    <h2 className="mt-2 font-display text-2xl font-bold text-slate-950">
                      Sua carteira continua disponivel aqui
                    </h2>
                    <p className="mt-2 text-sm text-slate-500">
                      Quando quiser, voce pode completar ou revisar seu perfil na
                      aba Conta.
                    </p>
                  </div>
                  <Button
                    variant="outline"
                    className="rounded-full"
                    onClick={() => setActiveTab("profile")}
                  >
                    Ir para conta
                  </Button>
                </div>
              )}
            </div>

            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Button
                variant="hero"
                size="lg"
                className="rounded-full bg-[linear-gradient(135deg,#0f172a,#2563eb)]"
                onClick={() => setActiveTab("wallet")}
              >
                <ArrowUpToLine className="mr-2 h-5 w-5" />
                Depositar
              </Button>
              <Button
                variant="outline"
                size="lg"
                className="rounded-full"
                onClick={() => navigate("/invest")}
              >
                <Sparkles className="mr-2 h-5 w-5" />
                Ver investimentos
              </Button>
            </div>

            <p className="mt-5 text-xs leading-relaxed text-slate-500">
              As metricas de rendimento diario sao estimativas de leitura,
              calculadas a partir da taxa diaria cadastrada em cada investimento.
              Nao representam retorno garantido.
            </p>
          </div>

          <div className="space-y-5">
            <MetricCard
              icon={ArrowDownToLine}
              label="Saldo em carteira"
              value={fmt(Math.max(available, 0))}
              tone="green"
            />
            <MetricCard
              icon={TrendingUp}
              label="Estimativa mensal"
              value={fmt(estimatedMonthlyPortfolio)}
              tone="blue"
            />
            <div className="rounded-[28px] border border-white/70 bg-white/80 p-5 shadow-[0_18px_50px_rgba(15,23,42,0.06)]">
              <p className="text-[11px] uppercase tracking-[0.18em] text-slate-500">
                Rendimentos realizados
              </p>
              <p className="mt-2 font-display text-2xl font-bold text-slate-950">
                {fmt(totalEarnings)}
              </p>
              <p className="mt-4 text-xs text-slate-500">
                {pendingWithdrawals > 0
                  ? `${fmt(pendingWithdrawals)} em retirada pendente.`
                  : "Nenhuma retirada em processamento no momento."}
              </p>
            </div>
          </div>
        </section>

        <div className="mt-6 grid gap-4 md:grid-cols-3">
          <MetricCard
            icon={Wallet}
            label="Capital investido"
            value={fmt(totalInvested)}
            tone="blue"
          />
          <MetricCard
            icon={TrendingUp}
            label="Rentabilidade"
            value={`${totalReturn}%`}
            tone="green"
          />
          <MetricCard
            icon={Building2}
            label="Rendimentos liquidos"
            value={fmt(totalEarnings)}
          />
        </div>

        <div className="mt-8 hidden gap-3 rounded-[24px] border border-white/70 bg-white/70 p-2 shadow-[0_18px_50px_rgba(15,23,42,0.06)] backdrop-blur-xl sm:flex">
          {tabs.map(({ key, label }) => (
            <button
              key={key}
              type="button"
              onClick={() => setActiveTab(key)}
              className={`flex-1 rounded-[18px] px-4 py-3 text-sm font-medium transition ${
                activeTab === key
                  ? "bg-[linear-gradient(135deg,#0f172a,#2563eb)] text-white shadow-[0_14px_28px_rgba(37,99,235,0.24)]"
                  : "text-slate-500 hover:bg-slate-100/80 hover:text-slate-950"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="mt-8">
          {activeTab === "overview" && (
            <div className="space-y-6">
              <div className="grid gap-6 xl:grid-cols-[0.9fr_1.1fr]">
                <div className="rounded-[32px] border border-white/70 bg-white/80 p-6 shadow-[0_24px_60px_rgba(15,23,42,0.08)] backdrop-blur-xl sm:p-8">
                  <p className="text-xs uppercase tracking-[0.2em] text-slate-500">
                    Resumo diario
                  </p>
                  <h3 className="mt-2 font-display text-2xl font-bold text-slate-950">
                    O que acompanhar agora
                  </h3>

                  <div className="mt-6 space-y-4">
                    <div className="flex items-center justify-between rounded-2xl border border-slate-200 bg-slate-50/80 px-4 py-4">
                      <div>
                        <p className="text-sm font-semibold text-slate-900">
                          Rendimento diario estimado
                        </p>
                        <p className="text-xs text-slate-500">
                          Sua leitura diaria projetada
                        </p>
                      </div>
                      <p className="font-display text-xl font-bold text-emerald-600">
                        {fmt(estimatedDailyPortfolio)}
                      </p>
                    </div>

                    <div className="flex items-center justify-between rounded-2xl border border-slate-200 bg-slate-50/80 px-4 py-4">
                      <div>
                        <p className="text-sm font-semibold text-slate-900">
                          Rendimentos realizados
                        </p>
                        <p className="text-xs text-slate-500">
                          Total ja creditado na carteira
                        </p>
                      </div>
                      <p className="font-display text-xl font-bold text-primary">
                        {fmt(totalEarnings)}
                      </p>
                    </div>

                    <div className="flex items-center justify-between rounded-2xl border border-slate-200 bg-slate-50/80 px-4 py-4">
                      <div>
                        <p className="text-sm font-semibold text-slate-900">
                          Liquidez imediata
                        </p>
                        <p className="text-xs text-slate-500">
                          Valor ja livre para movimentacao
                        </p>
                      </div>
                      <p className="font-display text-xl font-bold text-blue-700">
                        {fmt(Math.max(available, 0))}
                      </p>
                    </div>

                    <div className="flex items-center justify-between rounded-2xl border border-slate-200 bg-slate-50/80 px-4 py-4">
                      <div>
                        <p className="text-sm font-semibold text-slate-900">
                          Retiradas em processamento
                        </p>
                        <p className="text-xs text-slate-500">
                          Pedidos ainda na fila operacional
                        </p>
                      </div>
                      <p className="font-display text-xl font-bold text-amber-600">
                        {fmt(pendingWithdrawals)}
                      </p>
                    </div>
                  </div>

                  <div className="mt-6 flex gap-3">
                    <Button
                      variant="hero"
                      className="flex-1 rounded-full bg-[linear-gradient(135deg,#0f172a,#2563eb)]"
                      onClick={() => setActiveTab("wallet")}
                    >
                      Depositar
                    </Button>
                    <Button
                      variant="outline"
                      className="flex-1 rounded-full"
                      onClick={() => setActiveTab("companies")}
                    >
                      Ver investimentos
                    </Button>
                  </div>
                </div>

                <div className="rounded-[32px] border border-white/70 bg-white/80 p-6 shadow-[0_24px_60px_rgba(15,23,42,0.08)] backdrop-blur-xl sm:p-8">
                  <p className="text-xs uppercase tracking-[0.2em] text-slate-500">
                    Extrato condensado
                  </p>
                  <h3 className="mt-2 font-display text-2xl font-bold text-slate-950">
                    Ultimas movimentacoes
                  </h3>

                  <div className="mt-6 space-y-3">
                    {transactions.length === 0 ? (
                      <div className="rounded-3xl bg-slate-50 p-8 text-center text-sm text-slate-500">
                        Seus investimentos e rendimentos vao aparecer aqui.
                      </div>
                    ) : (
                      transactions.slice(0, 5).map((item) => {
                        const positive = Number(item.amount) > 0;
                        return (
                          <motion.div
                            key={item.id}
                            whileHover={{ x: 4 }}
                            className="flex items-center justify-between rounded-2xl border border-slate-200/70 bg-white px-4 py-4"
                          >
                            <div className="flex items-center gap-4">
                              <div
                                className={`flex h-11 w-11 items-center justify-center rounded-2xl ${
                                  positive
                                    ? "bg-emerald-100 text-emerald-600"
                                    : "bg-blue-100 text-blue-700"
                                }`}
                              >
                                {positive ? (
                                  <ArrowUpRight className="h-5 w-5" />
                                ) : (
                                  <ArrowDownRight className="h-5 w-5" />
                                )}
                              </div>
                              <div>
                                <p className="text-sm font-semibold text-slate-900">
                                  {item.description}
                                </p>
                                <p className="text-xs text-slate-500">
                                  {formatDate(item.created_at)}
                                </p>
                              </div>
                            </div>
                            <p
                              className={`font-display text-base font-bold ${
                                positive ? "text-emerald-600" : "text-blue-700"
                              }`}
                            >
                              {positive ? "+" : ""}
                              {fmt(Number(item.amount))}
                            </p>
                          </motion.div>
                        );
                      })
                    )}
                  </div>
                </div>
              </div>

              <div className="rounded-[32px] border border-white/70 bg-white/80 p-6 shadow-[0_24px_60px_rgba(15,23,42,0.08)] backdrop-blur-xl sm:p-8">
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <p className="text-xs uppercase tracking-[0.2em] text-slate-500">
                      Investimentos da carteira
                    </p>
                    <h3 className="mt-2 font-display text-2xl font-bold text-slate-950">
                      Suas principais posicoes
                    </h3>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    className="rounded-full"
                    onClick={() => setActiveTab("companies")}
                  >
                    Abrir lista
                  </Button>
                </div>

                <div className="mt-6 grid gap-4 lg:grid-cols-3">
                  {topInvestments.length === 0 ? (
                    <div className="rounded-3xl bg-slate-50 p-8 text-center text-sm text-slate-500 lg:col-span-3">
                      Assim que voce fizer seu primeiro investimento, ele aparece
                      aqui com a leitura diaria.
                    </div>
                  ) : (
                    topInvestments.map((investment) => {
                      const expectedDaily = getPositionDailyEstimate(investment);
                      const expectedMonthly = expectedDaily * 30;
                      const realizedEarnings = getRealizedCompanyEarnings(
                        investment.company_id
                      );

                      return (
                        <div
                          key={investment.id}
                          className="rounded-[24px] border border-slate-200 bg-[linear-gradient(180deg,#ffffff,#f8fafc)] p-5"
                        >
                          <p className="font-display text-xl font-bold text-slate-950">
                            {investment.companies?.name || "Investimento"}
                          </p>
                          <p className="mt-1 text-sm text-slate-500">
                            {investment.companies?.sector || "Setor nao informado"}
                          </p>

                          <div className="mt-5 rounded-2xl border border-emerald-100 bg-emerald-50/70 p-4">
                            <p className="text-xs uppercase tracking-[0.16em] text-emerald-700/80">
                              Esperado ao dia
                            </p>
                            <p className="mt-2 font-display text-2xl font-bold text-emerald-600">
                              {fmt(expectedDaily)}
                            </p>
                          </div>

                          <div className="mt-4 grid gap-3 sm:grid-cols-3">
                            <div className="rounded-2xl bg-slate-50 p-4">
                              <p className="text-xs text-slate-500">Investido</p>
                              <p className="mt-2 font-display text-lg font-bold text-slate-950">
                                {fmt(Number(investment.amount))}
                              </p>
                            </div>
                            <div className="rounded-2xl bg-slate-50 p-4">
                              <p className="text-xs text-slate-500">Esperado ao mes</p>
                              <p className="mt-2 font-display text-lg font-bold text-slate-950">
                                {fmt(expectedMonthly)}
                              </p>
                            </div>
                            <div className="rounded-2xl bg-slate-50 p-4">
                              <p className="text-xs text-slate-500">Realizado</p>
                              <p className="mt-2 font-display text-lg font-bold text-primary">
                                {fmt(realizedEarnings)}
                              </p>
                            </div>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            </div>
          )}

          {activeTab === "companies" && (
            <div className="space-y-4">
              {investments.length === 0 ? (
                <div className="rounded-[32px] border border-white/70 bg-white/80 p-12 text-center shadow-[0_24px_60px_rgba(15,23,42,0.08)] backdrop-blur-xl">
                  <p className="font-display text-2xl font-bold text-slate-950">
                    Nenhum investimento ativo
                  </p>
                  <p className="mt-2 text-sm text-slate-500">
                      Assim que voce fizer seu primeiro investimento, suas
                      posicoes aparecem aqui.
                  </p>
                </div>
              ) : (
                <div className="grid gap-4 lg:grid-cols-2">
                  {investments.map((investment) => {
                    const expectedDaily = getPositionDailyEstimate(investment);
                    const expectedMonthly = expectedDaily * 30;
                    const realizedEarnings = getRealizedCompanyEarnings(
                      investment.company_id
                    );

                    return (
                      <div
                        key={investment.id}
                        className="rounded-[28px] border border-white/70 bg-white/80 p-6 shadow-[0_18px_50px_rgba(15,23,42,0.07)] backdrop-blur-xl"
                      >
                        <div className="flex items-start gap-4">
                          <div className="rounded-2xl bg-blue-100 p-4 text-blue-700">
                            <Building2 className="h-6 w-6" />
                          </div>
                          <div>
                            <p className="font-display text-xl font-bold text-slate-950">
                              {investment.companies?.name || "Investimento"}
                            </p>
                            <p className="mt-1 text-sm text-slate-500">
                              {investment.companies?.sector || "Setor nao informado"}
                            </p>
                          </div>
                        </div>

                        <div className="mt-6 rounded-[28px] border border-emerald-100 bg-[linear-gradient(135deg,#ecfdf5,#ffffff)] p-5">
                          <p className="text-[11px] uppercase tracking-[0.18em] text-emerald-700/80">
                            Rendimento esperado
                          </p>

                          <div className="mt-4 grid gap-3 sm:grid-cols-2">
                            <div className="rounded-2xl border border-white/80 bg-white/90 p-4 shadow-sm">
                              <p className="text-xs text-slate-500">Ao dia</p>
                              <p className="mt-2 font-display text-2xl font-bold text-emerald-600">
                                {fmt(expectedDaily)}
                              </p>
                            </div>
                            <div className="rounded-2xl border border-white/80 bg-white/90 p-4 shadow-sm">
                              <p className="text-xs text-slate-500">Ao mes</p>
                              <p className="mt-2 font-display text-2xl font-bold text-slate-950">
                                {fmt(expectedMonthly)}
                              </p>
                            </div>
                          </div>
                        </div>

                        <div className="mt-4 grid gap-3 rounded-3xl bg-slate-50/80 p-5 sm:grid-cols-3">
                          <div>
                            <p className="text-xs uppercase tracking-[0.16em] text-slate-500">
                              Valor investido
                            </p>
                            <p className="mt-2 font-display text-2xl font-bold text-blue-700">
                              {fmt(Number(investment.amount))}
                            </p>
                          </div>
                          <div>
                            <p className="text-xs uppercase tracking-[0.16em] text-slate-500">
                              Data do investimento
                            </p>
                            <p className="mt-2 text-sm font-semibold text-slate-900">
                              {formatDate(investment.invested_at)}
                            </p>
                          </div>
                          <div>
                            <p className="text-xs uppercase tracking-[0.16em] text-slate-500">
                              Rendimento realizado
                            </p>
                            <p className="mt-2 font-display text-xl font-bold text-primary">
                              {fmt(realizedEarnings)}
                            </p>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {activeTab === "wallet" && (
            <div className="space-y-6">
              <div className="rounded-[32px] border border-white/70 bg-white/80 p-6 shadow-[0_24px_60px_rgba(15,23,42,0.08)] backdrop-blur-xl sm:p-8">
                <p className="text-xs uppercase tracking-[0.2em] text-slate-500">
                  Caixa e liquidez
                </p>
                <h3 className="mt-2 font-display text-2xl font-bold text-slate-950">
                  Movimentacoes da carteira
                </h3>
              </div>

              <div className="grid gap-6 lg:grid-cols-2">
                <DepositSection userId={user!.id} onSuccess={fetchData} />

                {available > 0 ? (
                  <WithdrawSection
                    userId={user!.id}
                    available={available}
                    onSuccess={fetchData}
                  />
                ) : (
                  <div className="rounded-[32px] border border-white/70 bg-white/80 p-8 text-center shadow-[0_24px_60px_rgba(15,23,42,0.08)] backdrop-blur-xl">
                    <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-slate-100 text-slate-500">
                      <ArrowDownToLine className="h-8 w-8" />
                    </div>
                    <h3 className="mt-5 font-display text-2xl font-bold text-slate-950">
                      Sem saldo para saque
                    </h3>
                    <p className="mt-2 text-sm text-slate-500">
                      Quando os rendimentos forem creditados, a area de saque
                      sera liberada automaticamente.
                    </p>
                  </div>
                )}
              </div>
            </div>
          )}

          {activeTab === "history" && (
            <div className="space-y-3">
              {transactions.length === 0 ? (
                <div className="rounded-[32px] border border-white/70 bg-white/80 p-12 text-center shadow-[0_24px_60px_rgba(15,23,42,0.08)] backdrop-blur-xl">
                  <p className="font-display text-2xl font-bold text-slate-950">
                    Nenhuma movimentacao registrada
                  </p>
                  <p className="mt-2 text-sm text-slate-500">
                    Seu extrato completo vai aparecer aqui.
                  </p>
                </div>
              ) : (
                transactions.map((item) => {
                  const positive = Number(item.amount) > 0;
                  return (
                    <motion.div
                      key={item.id}
                      whileHover={{ x: 4 }}
                      className="flex items-center justify-between rounded-2xl border border-white/70 bg-white/80 px-5 py-4 shadow-[0_12px_30px_rgba(15,23,42,0.05)] backdrop-blur-xl"
                    >
                      <div className="flex items-center gap-4">
                        <div
                          className={`flex h-11 w-11 items-center justify-center rounded-2xl ${
                            positive
                              ? "bg-emerald-100 text-emerald-600"
                              : "bg-blue-100 text-blue-700"
                          }`}
                        >
                          {positive ? (
                            <ArrowUpRight className="h-5 w-5" />
                          ) : (
                            <ArrowDownRight className="h-5 w-5" />
                          )}
                        </div>
                        <div>
                          <p className="text-sm font-semibold text-slate-900">
                            {item.description}
                          </p>
                          <p className="text-xs text-slate-500">
                            {item.detail ? `${item.detail} - ` : ""}
                            {formatDate(item.created_at)}
                          </p>
                        </div>
                      </div>
                      <p
                        className={`font-display text-base font-bold ${
                          positive ? "text-emerald-600" : "text-blue-700"
                        }`}
                      >
                        {positive ? "+" : ""}
                        {fmt(Number(item.amount))}
                      </p>
                    </motion.div>
                  );
                })
              )}
            </div>
          )}

          {activeTab === "profile" && (
            <div className="grid gap-6 xl:grid-cols-[0.9fr_1.1fr]">
              <div className="space-y-6">
                <div className="rounded-[32px] border border-white/70 bg-white/80 p-8 shadow-[0_24px_60px_rgba(15,23,42,0.08)] backdrop-blur-xl">
                  <div className="flex items-center gap-5">
                    <div className="flex h-20 w-20 items-center justify-center rounded-full bg-[linear-gradient(135deg,#0f172a,#2563eb)] text-white">
                      <User className="h-10 w-10" />
                    </div>
                    <div>
                      <p className="font-display text-2xl font-bold text-slate-950">
                        {displayName}
                      </p>
                      <p className="mt-1 text-sm text-slate-500">{user?.email}</p>
                      <p className="mt-3 inline-flex items-center gap-2 rounded-full bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-700">
                        <Shield className="h-3.5 w-3.5" />
                        Conta verificada
                      </p>
                    </div>
                  </div>
                </div>

                <div className="rounded-[32px] border border-white/70 bg-white/80 p-8 shadow-[0_24px_60px_rgba(15,23,42,0.08)] backdrop-blur-xl">
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                    <div>
                      <p className="text-xs uppercase tracking-[0.2em] text-slate-500">
                        Perfil investidor
                      </p>
                      <h3 className="mt-2 font-display text-2xl font-bold text-slate-950">
                        {!canUseInvestorProfile
                          ? "Formulario indisponivel"
                          : hasInvestorProfile
                          ? "Perfil atualizado"
                          : "Perfil pendente"}
                      </h3>
                      <p className="mt-3 text-sm text-slate-500">
                        {!canUseInvestorProfile
                          ? getProfileOnboardingSchemaMessage()
                          : hasInvestorProfile
                          ? "Revise suas respostas e atualize o perfil sempre que seu momento mudar."
                          : "Preencha o formulario para receber sugestoes mais aderentes ao seu perfil."}
                      </p>
                    </div>
                    <Button
                      variant={
                        !canUseInvestorProfile
                          ? "hero"
                          : hasInvestorProfile
                            ? "outline"
                            : "hero"
                      }
                      className={`rounded-full ${
                        hasInvestorProfile
                          ? ""
                          : "bg-[linear-gradient(135deg,#0f172a,#2563eb)]"
                      }`}
                      onClick={() =>
                        !canUseInvestorProfile
                          ? void retryInvestorProfile()
                          : setTourOpen(true)
                      }
                      disabled={retryingInvestorProfile}
                    >
                      {!canUseInvestorProfile
                        ? retryingInvestorProfile
                          ? "Validando..."
                          : "Tentar novamente"
                        : hasInvestorProfile
                          ? "Editar perfil"
                          : "Preencher perfil"}
                    </Button>
                  </div>

                  {hasInvestorProfile && (
                    <div className="mt-6 space-y-4">
                      <div className="flex flex-wrap gap-2">
                        <Badge variant="secondary" className="rounded-full px-3 py-1">
                          {getAnswerLabel(
                            "investment_experience",
                            profile?.investment_experience
                          )}
                        </Badge>
                        <Badge variant="secondary" className="rounded-full px-3 py-1">
                          {getAnswerLabel(
                            "investment_goal",
                            profile?.investment_goal
                          )}
                        </Badge>
                        <Badge variant="secondary" className="rounded-full px-3 py-1">
                          {getAnswerLabel(
                            "investment_horizon",
                            profile?.investment_horizon
                          )}
                        </Badge>
                        <Badge variant="secondary" className="rounded-full px-3 py-1">
                          {getAnswerLabel("risk_appetite", profile?.risk_appetite)}
                        </Badge>
                        <Badge variant="secondary" className="rounded-full px-3 py-1">
                          {getAnswerLabel(
                            "planned_ticket_range",
                            profile?.planned_ticket_range
                          )}
                        </Badge>
                        <Badge variant="secondary" className="rounded-full px-3 py-1">
                          {getAnswerLabel(
                            "preferred_sector",
                            profile?.preferred_sector
                          )}
                        </Badge>
                      </div>
                      <div className="grid gap-3 sm:grid-cols-2">
                        <div className="rounded-2xl bg-slate-50 p-4">
                          <p className="text-xs text-slate-500">Profissao</p>
                          <p className="mt-2 font-medium text-slate-950">
                            {profile?.profession || "Nao informado"}
                          </p>
                        </div>
                        <div className="rounded-2xl bg-slate-50 p-4">
                          <p className="text-xs text-slate-500">
                            Renda media mensal
                          </p>
                          <p className="mt-2 font-medium text-slate-950">
                            {getAnswerLabel(
                              "monthly_income_range",
                              profile?.monthly_income_range
                            )}
                          </p>
                        </div>
                      </div>
                    </div>
                  )}

                  {hasInvestorProfile && recommendation && (
                    <div className="mt-6 rounded-3xl border border-blue-100 bg-blue-50/70 p-5">
                      <p className="text-xs uppercase tracking-[0.18em] text-blue-700/80">
                        Melhor encaixe atual
                      </p>
                      <p className="mt-2 font-display text-xl font-bold text-slate-950">
                        {recommendation.company.name}
                      </p>
                      <p className="mt-1 text-sm text-slate-500">
                        {recommendation.reason}
                      </p>
                    </div>
                  )}
                </div>
              </div>

              <div className="space-y-6">
                <SupportChat />

                <div className="rounded-[32px] border border-rose-200/70 bg-[linear-gradient(180deg,#fff1f2,#ffffff)] p-8 shadow-[0_24px_60px_rgba(244,63,94,0.08)]">
                  <div>
                    <p className="text-xs uppercase tracking-[0.2em] text-rose-500">
                      Seguranca
                    </p>
                    <h3 className="mt-2 font-display text-2xl font-bold text-slate-950">
                      Encerrar sessao
                    </h3>
                    <p className="mt-3 text-sm text-slate-500">
                      Use este botao para sair da conta em dispositivos
                      compartilhados.
                    </p>
                    <Button
                      variant="outline"
                      className="mt-6 rounded-full border-rose-200 bg-white text-rose-600 hover:bg-rose-50"
                      onClick={handleLogout}
                    >
                      <LogOut className="mr-2 h-4 w-4" />
                      Sair da conta
                    </Button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </main>

      {user && (
        <NewInvestorTour
          open={tourOpen}
          onOpenChange={handleTourOpenChange}
          userId={user.id}
          profile={profile}
          canPersistInvestorProfile={canUseInvestorProfile}
          availableCompanies={availableCompanies}
          onCompleted={handleTourCompleted}
          onRetrySchema={retryInvestorProfile}
          onExploreRecommendation={() => navigate("/invest")}
        />
      )}

      <BottomNav
        active={activeTab}
        onNavigate={(value) => setActiveTab(value as TabKey)}
      />
    </div>
  );
};

export default Dashboard;
