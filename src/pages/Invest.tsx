import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import {
  AlertTriangle,
  ArrowLeft,
  Building2,
  ChevronRight,
  Loader2,
  Search,
  ShieldAlert,
  Sparkles,
  Wallet,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useAuth } from "@/hooks/useAuth";
import { fetchAvailableBalance } from "@/lib/adminData";
import {
  getProjectedDailyYield,
  getTargetParticipationShare,
} from "@/lib/companyMetrics";
import {
  publishDemoCompanies,
} from "@/lib/demoCompanies";
import {
  buildDemoCatalog,
  fetchPublishedCompanies,
  type CompanyOpportunity as Company,
} from "@/lib/companies";
import { confirmInvestment } from "@/services/investments";
import {
  getInvestmentRecommendation,
  isOnboardingComplete,
} from "@/lib/onboarding";

const fmt = (value: number) =>
  value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

const fmtPct = (value: number) =>
  `${value.toLocaleString("pt-BR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}%`;

const riskLabel: Record<string, { text: string; className: string }> = {
  low: {
    text: "Risco baixo",
    className: "bg-primary/10 text-primary ring-1 ring-primary/20",
  },
  moderate: {
    text: "Risco moderado",
    className: "bg-warning/10 text-warning ring-1 ring-warning/20",
  },
  high: {
    text: "Risco alto",
    className: "bg-destructive/10 text-destructive ring-1 ring-destructive/20",
  },
};

const getReadableInvestErrorMessage = (error: unknown) => {
  const rawMessage =
    error instanceof Error ? error.message : "Erro ao confirmar investimento.";

  if (rawMessage.includes("Valor do aporte invalido")) {
    return "Valor do investimento invalido.";
  }

  if (rawMessage.includes("A empresa nao esta aberta para novos aportes")) {
    return "Este investimento nao esta disponivel no momento.";
  }

  if (rawMessage.includes("Aporte minimo atual")) {
    return rawMessage.replace("Aporte minimo atual", "Investimento minimo atual");
  }

  if (
    rawMessage.includes("Invalid JWT") ||
    rawMessage.includes("Usuario nao autenticado") ||
    rawMessage.includes("Sessao invalida")
  ) {
    return "Sua sessao expirou. Faca login novamente para confirmar o investimento.";
  }

  return rawMessage
    .replace(/aportes reais/gi, "investimentos reais")
    .replace(/aporte/gi, "investimento");
};

const Invest = () => {
  const navigate = useNavigate();
  const { user, isAdmin, profile } = useAuth();
  const [companies, setCompanies] = useState<Company[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedCompany, setSelectedCompany] = useState<Company | null>(null);
  const [availableBalance, setAvailableBalance] = useState(0);
  const [amount, setAmount] = useState("");
  const [investing, setInvesting] = useState(false);
  const [publishingCatalog, setPublishingCatalog] = useState(false);
  const [usingDemoCatalog, setUsingDemoCatalog] = useState(false);
  const [confirmStep, setConfirmStep] = useState(false);
  const [search, setSearch] = useState("");
  const [sectorFilter, setSectorFilter] = useState("");

  useEffect(() => {
    const loadPage = async () => {
      if (!user) {
        setLoading(false);
        return;
      }

      try {
        const [companiesRes, balance] = await Promise.all([
          fetchPublishedCompanies(),
          fetchAvailableBalance(user.id),
        ]);

        let rows = companiesRes;

        if (rows.length === 0 && isAdmin) {
          setPublishingCatalog(true);

          try {
            await publishDemoCompanies();
            rows = await fetchPublishedCompanies();
          } catch (publishError) {
            console.error("[Invest] Failed to auto-publish demo catalog:", publishError);
          } finally {
            setPublishingCatalog(false);
          }
        }

        if (rows.length > 0) {
          setCompanies(rows);
          setUsingDemoCatalog(false);
        } else {
          setCompanies(buildDemoCatalog());
          setUsingDemoCatalog(true);
        }

        setAvailableBalance(Number(balance || 0));
      } catch (error) {
        const message =
          error instanceof Error
            ? error.message
            : "Erro ao carregar oportunidades.";
        toast.error(message);
      } finally {
        setLoading(false);
      }
    };

    void loadPage();
  }, [isAdmin, user]);

  const sectors = [...new Set(companies.map((company) => company.sector))];
  const recommendation = getInvestmentRecommendation(companies, profile);
  const recommendedCompanyId = recommendation?.company.id;
  const hasProfileRecommendation = isOnboardingComplete(profile) && recommendation;

  const filteredCompanies = companies.filter((company) => {
    const searchTerm = search.toLowerCase();
    const matchesSearch =
      company.name.toLowerCase().includes(searchTerm) ||
      company.sector.toLowerCase().includes(searchTerm);
    const matchesSector = !sectorFilter || company.sector === sectorFilter;
    return matchesSearch && matchesSector;
  });
  const sortedCompanies = [...filteredCompanies].sort((left, right) => {
    const leftRecommended = left.id === recommendedCompanyId ? 1 : 0;
    const rightRecommended = right.id === recommendedCompanyId ? 1 : 0;

    if (rightRecommended !== leftRecommended) {
      return rightRecommended - leftRecommended;
    }

    return right.daily_yield_percent - left.daily_yield_percent;
  });

  const investmentValue = Number.parseFloat(amount);
  const remainingAfterInvestment = Number.isFinite(investmentValue)
    ? availableBalance - investmentValue
    : availableBalance;

  const projectedShare = selectedCompany
    ? investmentValue > 0
      ? getTargetParticipationShare(
          investmentValue,
          Number(selectedCompany.target_amount)
        )
      : 0
    : 0;

  const projectedDailyEstimate = selectedCompany
    ? getProjectedDailyYield(investmentValue, selectedCompany.daily_yield_percent)
    : 0;

  const resetModal = () => {
    setSelectedCompany(null);
    setAmount("");
    setConfirmStep(false);
    setInvesting(false);
  };

  const openCompany = (company: Company) => {
    setSelectedCompany(company);
    setAmount("");
    setConfirmStep(false);
  };

  const handleInvest = async () => {
    if (!user || !selectedCompany) {
      return;
    }

    if (selectedCompany.isDemo) {
      toast.error(
        isAdmin
          ? "Publique o catalogo demo no banco antes de liberar investimentos reais."
          : "Este catalogo esta em modo demonstrativo no momento."
      );
      return;
    }

    if (!Number.isFinite(investmentValue)) {
      toast.error("Informe um valor valido.");
      return;
    }

    if (investmentValue < Number(selectedCompany.min_investment)) {
      toast.error(
        `Investimento minimo atual: ${fmt(Number(selectedCompany.min_investment))}`
      );
      return;
    }

    if (investmentValue > availableBalance) {
      toast.error("Saldo insuficiente para investir.");
      return;
    }

    if (!confirmStep) {
      setConfirmStep(true);
      return;
    }

    setInvesting(true);

    try {
      await confirmInvestment(selectedCompany.id, investmentValue);

      toast.success("Investimento confirmado com sucesso.");
      setAvailableBalance((current) =>
        Math.max(current - investmentValue, 0)
      );
      resetModal();
      navigate("/dashboard");
    } catch (error) {
      toast.error(getReadableInvestErrorMessage(error));
    } finally {
      setInvesting(false);
    }
  };

  const handlePublishCatalog = async () => {
    setPublishingCatalog(true);

    try {
      const insertedCount = await publishDemoCompanies();
      if (insertedCount === 0) {
        toast.success("O catalogo demo ja esta publicado.");
      } else {
        toast.success(`${insertedCount} investimentos publicados com sucesso.`);
      }

      const rows = await fetchPublishedCompanies();

      if (rows.length > 0) {
        setCompanies(rows);
        setUsingDemoCatalog(false);
      } else {
        setCompanies(buildDemoCatalog());
        setUsingDemoCatalog(true);
      }
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "Erro ao publicar catalogo demo.";
      toast.error(message);
    } finally {
      setPublishingCatalog(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="h-8 w-8 rounded-full border-2 border-primary border-t-transparent animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border/50 glass-card sticky top-0 z-40">
        <div className="container mx-auto flex h-16 items-center justify-between px-6">
          <div className="flex items-center gap-3">
            <button
              onClick={() => navigate("/dashboard")}
              className="text-muted-foreground hover:text-foreground transition-colors"
            >
              <ArrowLeft className="h-5 w-5" />
            </button>
            <span className="font-display text-lg font-bold gradient-text">
              Investimentos
            </span>
          </div>
        </div>
      </header>

      <main className="container mx-auto max-w-6xl px-6 py-8">
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
          <h1 className="font-display text-2xl font-bold sm:text-3xl">
            Investimentos disponiveis
          </h1>
          <p className="mt-1 text-muted-foreground">
            Compare risco, rendimento diario, meta e valor minimo. Depois,
            escolha quanto investir e acompanhe tudo pelo painel.
          </p>
        </motion.div>

        {hasProfileRecommendation && (
          <div className="mt-6 rounded-[28px] border border-blue-200 bg-[linear-gradient(135deg,#eff6ff,#ffffff)] p-5 shadow-[0_18px_50px_rgba(37,99,235,0.08)]">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
              <div>
                <div className="inline-flex items-center gap-2 rounded-full bg-blue-100 px-3 py-1 text-xs font-medium uppercase tracking-[0.18em] text-blue-700">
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

              <div className="flex flex-col gap-3 sm:min-w-[260px]">
                <div className="rounded-2xl bg-white p-4 shadow-sm">
                  <p className="text-xs uppercase tracking-[0.18em] text-slate-500">
                    Entrada minima
                  </p>
                  <p className="mt-2 font-display text-2xl font-bold text-slate-950">
                    {fmt(Number(recommendation.company.min_investment))}
                  </p>
                </div>
                <Button
                  variant="hero"
                  className="rounded-full bg-[linear-gradient(135deg,#0f172a,#2563eb)]"
                  onClick={() => openCompany(recommendation.company)}
                >
                  Ver recomendacao
                </Button>
              </div>
            </div>
          </div>
        )}

        <div className="mt-6 grid gap-4 lg:grid-cols-[1fr_0.38fr]">
          <div className="rounded-2xl border border-border/40 bg-secondary/20 p-4">
            <div className="flex items-start gap-3">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-warning" />
              <p className="text-xs leading-relaxed text-muted-foreground">
                Todo investimento tem risco. Os numeros exibidos aqui ajudam na
                analise, mas o rendimento so entra no saldo quando a operacao
                registrar uma distribuicao.
              </p>
            </div>
          </div>

          <div className="rounded-2xl border border-primary/15 bg-primary/5 p-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs uppercase tracking-[0.18em] text-primary/80">
                  Saldo disponivel
                </p>
                <p className="mt-2 font-display text-2xl font-bold">
                  {fmt(availableBalance)}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Saldo livre para novos investimentos.
                </p>
              </div>
              <div className="rounded-2xl bg-background p-3 text-primary">
                <Wallet className="h-5 w-5" />
              </div>
            </div>
          </div>
        </div>

        {usingDemoCatalog && (
          <div className="mt-4 rounded-2xl border border-primary/15 bg-primary/5 p-4">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-sm font-semibold text-foreground">
                  Catalogo demonstrativo ativo
                </p>
                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                  Ainda nao encontramos investimentos publicados no banco.
                  Por isso, a vitrine esta usando exemplos locais.
                </p>
              </div>

              {isAdmin && (
                <Button
                  variant="hero"
                  size="sm"
                  onClick={handlePublishCatalog}
                  disabled={publishingCatalog}
                >
                  {publishingCatalog ? (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  ) : (
                    <Sparkles className="mr-2 h-4 w-4" />
                  )}
                  Publicar catalogo demo
                </Button>
              )}
            </div>
          </div>
        )}

        <div className="mt-6 flex flex-col gap-3 sm:flex-row">
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input
              placeholder="Buscar investimento ou categoria..."
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              className="w-full rounded-xl border border-border bg-secondary/30 py-3 pl-10 pr-4 text-sm outline-none transition-all placeholder:text-muted-foreground/50 focus:border-primary focus:ring-1 focus:ring-primary/20"
            />
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => setSectorFilter("")}
              className={`rounded-lg px-4 py-2.5 text-sm font-medium transition-all ${
                !sectorFilter
                  ? "bg-primary text-primary-foreground"
                  : "bg-secondary/50 text-muted-foreground hover:text-foreground"
              }`}
            >
              Todos
            </button>

            {sectors.map((sector) => (
              <button
                key={sector}
                onClick={() => setSectorFilter(sector)}
                className={`rounded-lg px-4 py-2.5 text-sm font-medium transition-all ${
                  sectorFilter === sector
                    ? "bg-primary text-primary-foreground"
                    : "bg-secondary/50 text-muted-foreground hover:text-foreground"
                }`}
              >
                {sector}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {sortedCompanies.map((company, index) => {
            const progress =
              Number(company.target_amount) > 0
                ? (Number(company.total_raised) / Number(company.target_amount)) *
                  100
                : 0;
            const risk = riskLabel[company.risk_level] || riskLabel.moderate;
            const isRecommended = company.id === recommendedCompanyId;
            return (
              <motion.div
                key={company.id}
                className={`glass-card-hover cursor-pointer rounded-2xl p-6 ${
                  isRecommended
                    ? "ring-2 ring-blue-300 shadow-[0_22px_60px_rgba(37,99,235,0.16)]"
                    : ""
                }`}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.05 }}
                onClick={() => openCompany(company)}
              >
                <div className="mb-4 flex items-start justify-between">
                  <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10 ring-1 ring-primary/15">
                    <Building2 className="h-6 w-6 text-primary" />
                  </div>
                  <div className="flex flex-col items-end gap-2">
                    {isRecommended && (
                      <Badge className="border-transparent bg-blue-600 px-3 py-1 text-[11px] uppercase tracking-[0.16em] text-white">
                        Indicado para voce
                      </Badge>
                    )}
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${risk.className}`}
                    >
                      {risk.text}
                    </span>
                  </div>
                </div>

                <h3 className="font-display text-lg font-semibold">
                  {company.name}
                </h3>
                <p className="mt-1 text-sm text-muted-foreground">
                  {company.sector}
                </p>

                {company.description && (
                  <div className="mt-3 rounded-xl bg-secondary/25 p-3">
                    <p className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
                      Tese
                    </p>
                    <p className="mt-1 text-truncate-3 text-xs leading-relaxed text-muted-foreground/80">
                      {company.description}
                    </p>
                  </div>
                )}

                <div className="mt-4 grid grid-cols-2 gap-3">
                  <div className="rounded-xl bg-secondary/40 p-3">
                    <p className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
                      Rendimento diario
                    </p>
                    <p className="mt-2 font-display text-sm font-bold text-emerald-600">
                      {fmtPct(company.daily_yield_percent)}
                    </p>
                  </div>
                  <div className="rounded-xl bg-secondary/40 p-3">
                    <p className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
                      Investimento minimo
                    </p>
                    <p className="mt-2 font-display text-sm font-bold">
                      {fmt(Number(company.min_investment))}
                    </p>
                  </div>
                </div>

                <div className="mt-4">
                  <div className="mb-1.5 flex justify-between text-xs">
                    <span className="text-muted-foreground">Captado</span>
                    <span className="font-medium">
                      {Math.round(Math.min(progress, 100))}%
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-secondary">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-primary to-accent transition-all duration-500"
                      style={{ width: `${Math.min(progress, 100)}%` }}
                    />
                  </div>
                  <div className="mt-1.5 flex justify-between text-xs">
                    <span className="text-muted-foreground">
                      {fmt(Number(company.total_raised))}
                    </span>
                    <span className="text-muted-foreground">
                      Meta: {fmt(Number(company.target_amount))}
                    </span>
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-border/30 pt-4">
                  <div>
                    <p className="text-xs text-muted-foreground">
                      Status da oferta
                    </p>
                    <p className="font-display text-sm font-semibold">
                      {company.isDemo
                        ? "Catalogo demonstrativo"
                        : company.status === "open"
                          ? "Alocacoes abertas"
                          : "Carteira ativa"}
                    </p>
                  </div>
                  <Button variant="ghost" size="sm" className="text-primary">
                    {company.isDemo ? "Explorar" : "Analisar"}
                    <ChevronRight className="h-4 w-4" />
                  </Button>
                </div>
              </motion.div>
            );
          })}
        </div>

        {filteredCompanies.length === 0 && (
          <div className="mt-12 text-center text-muted-foreground">
            <Building2 className="mx-auto mb-3 h-12 w-12 opacity-30" />
            <p className="font-medium">Nenhum investimento encontrado</p>
            <p className="mt-1 text-sm">Ajuste os filtros e tente novamente.</p>
          </div>
        )}
      </main>

      {selectedCompany && (
        <motion.div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
        >
          <div
            className="absolute inset-0 bg-background/80 backdrop-blur-sm"
            onClick={resetModal}
          />

          <motion.div
            className="relative max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl glass-card p-6 sm:p-8"
            initial={{ scale: 0.96, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
          >
            {!confirmStep ? (
              <>
                <div className="mb-6 flex items-start gap-4">
                  <div className="flex h-14 w-14 items-center justify-center rounded-xl bg-primary/10 ring-1 ring-primary/15">
                    <Building2 className="h-7 w-7 text-primary" />
                  </div>
                  <div>
                    <h2 className="font-display text-xl font-bold">
                      {selectedCompany.name}
                    </h2>
                    <p className="text-sm text-muted-foreground">
                      Categoria: {selectedCompany.sector}
                    </p>
                  </div>
                </div>

                {selectedCompany.id === recommendedCompanyId && recommendation && (
                  <div className="mb-6 rounded-2xl border border-blue-200 bg-blue-50/80 p-4">
                    <div className="flex items-start gap-3">
                      <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-blue-700" />
                      <div>
                        <p className="text-sm font-medium text-slate-950">
                          Esta oportunidade foi indicada para o seu perfil
                        </p>
                        <p className="mt-1 text-xs leading-relaxed text-slate-600">
                          {recommendation.reason}
                        </p>
                      </div>
                    </div>
                  </div>
                )}

                {selectedCompany.description && (
                  <div className="mb-6 rounded-2xl border border-border/40 bg-secondary/20 p-4">
                    <p className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
                      Resumo da oportunidade
                    </p>
                    <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                      {selectedCompany.description}
                    </p>
                  </div>
                )}

                <div className="mb-6 grid grid-cols-2 gap-3">
                  <div className="rounded-xl bg-secondary/30 p-3 text-center">
                    <p className="mb-1 text-xs text-muted-foreground">
                      Base mensal
                    </p>
                    <p className="font-display text-sm font-semibold text-primary">
                      {fmt(Number(selectedCompany.monthly_revenue))}
                    </p>
                  </div>
                  <div className="rounded-xl bg-secondary/30 p-3 text-center">
                    <p className="mb-1 text-xs text-muted-foreground">
                      Volume alocado
                    </p>
                    <p className="font-display text-sm font-semibold">
                      {fmt(Number(selectedCompany.total_raised))}
                    </p>
                  </div>
                  <div className="rounded-xl bg-secondary/30 p-3 text-center">
                    <p className="mb-1 text-xs text-muted-foreground">
                      Investimento minimo
                    </p>
                    <p className="font-display text-sm font-semibold">
                      {fmt(Number(selectedCompany.min_investment))}
                    </p>
                  </div>
                  <div className="rounded-xl bg-secondary/30 p-3 text-center">
                    <p className="mb-1 text-xs text-muted-foreground">
                      Rendimento diario
                    </p>
                    <p className="font-display text-sm font-semibold">
                      {fmtPct(selectedCompany.daily_yield_percent)}
                    </p>
                  </div>
                </div>

                <div className="mb-6 rounded-xl border border-destructive/15 bg-destructive/5 p-4">
                  <div className="flex items-start gap-3">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-destructive" />
                    <div className="text-xs leading-relaxed text-muted-foreground">
                      <strong className="text-destructive">
                        {riskLabel[selectedCompany.risk_level]?.text ||
                          "Risco moderado"}
                      </strong>
                      <p className="mt-1">
                        {selectedCompany.isDemo
                          ? "Este investimento esta em modo demonstrativo ate o catalogo ser publicado no banco."
                          : "O rendimento depende do resultado real da operacao e so entra no saldo quando houver distribuicao registrada."}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="mb-4 rounded-xl border border-primary/15 bg-primary/5 p-4">
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <p className="text-xs uppercase tracking-[0.18em] text-primary/80">
                        Saldo disponivel para investir
                      </p>
                      <p className="mt-2 font-display text-2xl font-bold">
                        {fmt(availableBalance)}
                      </p>
                    </div>
                    <div className="rounded-2xl bg-background p-3 text-primary">
                      <Wallet className="h-5 w-5" />
                    </div>
                  </div>
                </div>

                <div className="space-y-3">
                  <label className="text-sm font-medium">
                    Quanto deseja investir?
                  </label>
                  <input
                    type="number"
                    value={amount}
                    onChange={(event) => setAmount(event.target.value)}
                    placeholder={`Minimo: ${fmt(Number(selectedCompany.min_investment))}`}
                    className="w-full rounded-xl border border-border bg-secondary/30 px-4 py-3 text-sm outline-none transition-all placeholder:text-muted-foreground/50 focus:border-primary focus:ring-1 focus:ring-primary/20"
                    min={Number(selectedCompany.min_investment)}
                  />
                  {Number.isFinite(investmentValue) && investmentValue > 0 && (
                    <div className="grid gap-3 rounded-xl bg-secondary/20 p-4 sm:grid-cols-3">
                      <div>
                        <p className="text-[11px] uppercase tracking-[0.16em] text-muted-foreground">
                          Participacao estimada na meta
                        </p>
                        <p className="mt-2 font-display text-lg font-bold text-primary">
                          {(projectedShare * 100).toFixed(2)}%
                        </p>
                      </div>
                      <div>
                        <p className="text-[11px] uppercase tracking-[0.16em] text-muted-foreground">
                          Estimativa diaria
                        </p>
                        <p className="mt-2 font-display text-lg font-bold text-emerald-600">
                          {fmt(projectedDailyEstimate)}
                        </p>
                        <p className="mt-1 text-[11px] text-muted-foreground">
                          Taxa configurada: {fmtPct(selectedCompany.daily_yield_percent)}
                        </p>
                      </div>
                      <div>
                        <p className="text-[11px] uppercase tracking-[0.16em] text-muted-foreground">
                          Saldo restante
                        </p>
                        <p className="mt-2 font-display text-lg font-bold">
                          {fmt(Math.max(remainingAfterInvestment, 0))}
                        </p>
                      </div>
                    </div>
                  )}
                </div>

                <div className="mt-6 flex gap-3">
                  <Button variant="ghost" className="flex-1" onClick={resetModal}>
                    Cancelar
                  </Button>
                  <Button
                    variant="hero"
                    className="flex-1"
                    onClick={handleInvest}
                    disabled={!amount || selectedCompany.isDemo}
                  >
                    {selectedCompany.isDemo ? "Disponivel apos publicacao" : "Continuar"}
                  </Button>
                </div>
              </>
            ) : (
              <>
                <div className="mb-6 rounded-xl border border-warning/20 bg-warning/5 p-4">
                  <div className="flex items-start gap-3">
                    <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-warning" />
                    <div>
                      <p className="text-sm font-medium text-foreground/80">
                        Confirmacao do investimento
                      </p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        Revise os dados antes de confirmar. O valor sera
                        descontado do seu saldo assim que voce concluir.
                      </p>
                    </div>
                  </div>
                </div>

                <div className="mb-6 space-y-3 rounded-xl bg-secondary/20 p-5">
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Investimento</span>
                    <span className="font-display font-semibold">
                      {selectedCompany.name}
                    </span>
                  </div>
                  <div className="border-t border-border/30" />
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Valor do investimento</span>
                    <span className="font-display text-lg font-bold text-primary">
                      {fmt(investmentValue)}
                    </span>
                  </div>
                  <div className="border-t border-border/30" />
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">
                      Participacao estimada na meta
                    </span>
                    <span className="font-medium">
                      {(projectedShare * 100).toFixed(2)}%
                    </span>
                  </div>
                  <div className="border-t border-border/30" />
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">
                      Taxa diaria configurada
                    </span>
                    <span className="font-medium">
                      {fmtPct(selectedCompany.daily_yield_percent)}
                    </span>
                  </div>
                  <div className="border-t border-border/30" />
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">
                      Estimativa diaria
                    </span>
                    <span className="font-medium text-emerald-600">
                      {fmt(projectedDailyEstimate)}
                    </span>
                  </div>
                  <div className="border-t border-border/30" />
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Saldo restante</span>
                    <span className="font-medium">
                      {fmt(Math.max(remainingAfterInvestment, 0))}
                    </span>
                  </div>
                </div>

                <div className="rounded-xl border border-primary/15 bg-primary/5 p-4">
                  <div className="flex items-start gap-3">
                    <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                    <p className="text-xs leading-relaxed text-muted-foreground">
                      Se a operacao registrar rendimento, o valor entra
                      automaticamente no seu saldo e tambem aparece no extrato.
                    </p>
                  </div>
                </div>

                <div className="mt-6 flex gap-3">
                  <Button
                    variant="outline"
                    className="flex-1"
                    onClick={() => setConfirmStep(false)}
                    disabled={investing}
                  >
                    Voltar
                  </Button>
                  <Button
                    variant="hero"
                    className="flex-1"
                    onClick={handleInvest}
                    disabled={investing}
                  >
                    {investing ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      "Confirmar investimento"
                    )}
                  </Button>
                </div>
              </>
            )}
          </motion.div>
        </motion.div>
      )}
    </div>
  );
};

export default Invest;
