import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Building2, Coins, Loader2, Sparkles, TrendingUp } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { normalizeInvestmentName } from "@/lib/catalogNames";
import {
  deriveDailyYieldPercent,
  getCompanyDailyRevenue,
} from "@/lib/companyMetrics";

const fmt = (value: number) =>
  value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

const fmtPct = (value: number) =>
  `${value.toLocaleString("pt-BR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}%`;

const formatDate = (value: string) =>
  new Date(value).toLocaleDateString("pt-BR", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });

interface CompanyOption {
  id: string;
  name: string;
  sector: string;
  status: string;
  total_raised: number;
  monthly_revenue: number;
  daily_yield_percent: number;
}

interface CompanyDistribution {
  id: string;
  company_id: string;
  company_name: string;
  reference_label: string;
  amount: number;
  base_amount: number;
  investors_count: number;
  notes: string | null;
  created_at: string;
  created_by: string | null;
}

const initialForm = {
  companyId: "",
  amount: "",
  referenceLabel: "",
  notes: "",
};

const YieldsTab = () => {
  const [companies, setCompanies] = useState<CompanyOption[]>([]);
  const [distributions, setDistributions] = useState<CompanyDistribution[]>([]);
  const [form, setForm] = useState(initialForm);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const loadData = async () => {
    setLoading(true);

    try {
      const [companiesRes, distributionsRes] = await Promise.all([
        supabase
          .from("companies")
          .select("*")
          .order("name"),
        supabase.rpc("list_company_distributions"),
      ]);

      if (companiesRes.error) {
        throw companiesRes.error;
      }

      if (distributionsRes.error) {
        throw distributionsRes.error;
      }

      setCompanies(
        ((companiesRes.data || []) as Array<Partial<CompanyOption> & {
          id: string;
          name: string;
        }>).map((company) => ({
          id: company.id,
          name: normalizeInvestmentName(company.name),
          sector: company.sector || "Setor nao informado",
          status: company.status || "open",
          total_raised: Number(company.total_raised ?? 0),
          monthly_revenue: Number(company.monthly_revenue ?? 0),
          daily_yield_percent: deriveDailyYieldPercent(company),
        }))
      );
      setDistributions(
        ((distributionsRes.data || []) as CompanyDistribution[]).map(
          (distribution) => ({
            ...distribution,
            company_name: normalizeInvestmentName(distribution.company_name),
          })
        )
      );
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "Erro ao carregar distribuicoes.";
      toast.error(message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
  }, []);

  const selectedCompany =
    companies.find((company) => company.id === form.companyId) || null;

  const distributedTotal = distributions.reduce(
    (sum, item) => sum + Number(item.amount),
    0
  );

  const handleSubmit = async () => {
    const amount = Number.parseFloat(form.amount);

    if (!form.companyId) {
      toast.error("Selecione um investimento.");
      return;
    }

    if (!Number.isFinite(amount) || amount <= 0) {
      toast.error("Informe um valor de rendimento valido.");
      return;
    }

    if (!form.referenceLabel.trim()) {
      toast.error("Informe a referencia da distribuicao.");
      return;
    }

    setSubmitting(true);

    try {
      const { error } = await supabase.rpc("distribute_company_earnings", {
        _company_id: form.companyId,
        _amount: amount,
        _reference_label: form.referenceLabel.trim(),
        _notes: form.notes.trim() || null,
      });

      if (error) {
        throw error;
      }

      toast.success("Rendimentos distribuidos com sucesso.");
      setForm(initialForm);
      await loadData();
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "Erro ao distribuir rendimentos.";
      toast.error(message);
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-16">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="space-y-6"
    >
      <div className="grid gap-4 md:grid-cols-3">
        <div className="rounded-2xl border border-border/60 bg-background/80 p-5">
          <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-2xl bg-primary/10 text-primary">
            <Coins className="h-5 w-5" />
          </div>
          <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">
            Total distribuido
          </p>
          <p className="mt-2 font-display text-2xl font-bold">
            {fmt(distributedTotal)}
          </p>
        </div>

        <div className="rounded-2xl border border-border/60 bg-background/80 p-5">
          <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-2xl bg-secondary text-foreground">
            <Building2 className="h-5 w-5" />
          </div>
          <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">
            Investimentos elegiveis
          </p>
          <p className="mt-2 font-display text-2xl font-bold">
            {companies.length}
          </p>
        </div>

        <div className="rounded-2xl border border-border/60 bg-background/80 p-5">
          <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-2xl bg-primary/10 text-primary">
            <TrendingUp className="h-5 w-5" />
          </div>
          <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">
            Ciclos registrados
          </p>
          <p className="mt-2 font-display text-2xl font-bold">
            {distributions.length}
          </p>
        </div>
      </div>

      <div className="grid gap-6 xl:grid-cols-[0.95fr_1.05fr]">
        <div className="rounded-2xl border border-border/60 bg-background/80 p-6">
          <div className="mb-6 flex items-start gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-primary/10 text-primary">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <h3 className="font-display text-xl font-bold">
                Distribuir rendimento
              </h3>
              <p className="mt-1 text-sm text-muted-foreground">
                O valor sera creditado automaticamente no extrato e na carteira
                de cada investidor proporcionalmente ao capital alocado.
              </p>
            </div>
          </div>

          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="company">Investimento</Label>
              <select
                id="company"
                value={form.companyId}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    companyId: event.target.value,
                  }))
                }
                className="flex h-11 w-full rounded-md border border-input bg-background px-3 text-sm"
              >
                <option value="">Selecione um investimento</option>
                {companies.map((company) => (
                  <option key={company.id} value={company.id}>
                    {company.name} - {company.sector}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="amount">Valor a distribuir</Label>
                <Input
                  id="amount"
                  type="number"
                  min={0}
                  value={form.amount}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      amount: event.target.value,
                    }))
                  }
                  placeholder="R$ 0,00"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="reference">Referencia</Label>
                <Input
                  id="reference"
                  value={form.referenceLabel}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      referenceLabel: event.target.value,
                    }))
                  }
                  placeholder="Ex: Fevereiro 2026"
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="notes">Observacao interna</Label>
              <Textarea
                id="notes"
                value={form.notes}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    notes: event.target.value,
                  }))
                }
                placeholder="Opcional. Ex: distribuicao referente ao fechamento mensal."
                className="min-h-[110px]"
              />
            </div>
          </div>

          {selectedCompany && (
            <div className="mt-6 rounded-2xl border border-primary/15 bg-primary/5 p-4">
              <p className="text-sm font-semibold">{selectedCompany.name}</p>
              <p className="mt-1 text-xs text-muted-foreground">
                Categoria {selectedCompany.sector} - status {selectedCompany.status}
              </p>
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <div className="rounded-xl bg-background p-3">
                  <p className="text-xs uppercase tracking-[0.16em] text-muted-foreground">
                    Volume atual
                  </p>
                  <p className="mt-2 font-display text-lg font-bold">
                    {fmt(Number(selectedCompany.total_raised))}
                  </p>
                </div>
                <div className="rounded-xl bg-background p-3">
                  <p className="text-xs uppercase tracking-[0.16em] text-muted-foreground">
                    Receita mensal
                  </p>
                  <p className="mt-2 font-display text-lg font-bold">
                    {fmt(Number(selectedCompany.monthly_revenue))}
                  </p>
                </div>
                <div className="rounded-xl bg-background p-3">
                  <p className="text-xs uppercase tracking-[0.16em] text-muted-foreground">
                    Receita diaria
                  </p>
                  <p className="mt-2 font-display text-lg font-bold">
                    {fmt(getCompanyDailyRevenue(Number(selectedCompany.monthly_revenue)))}
                  </p>
                </div>
                <div className="rounded-xl bg-background p-3">
                  <p className="text-xs uppercase tracking-[0.16em] text-muted-foreground">
                    Taxa diaria
                  </p>
                  <p className="mt-2 font-display text-lg font-bold text-emerald-600">
                    {fmtPct(Number(selectedCompany.daily_yield_percent))}
                  </p>
                </div>
              </div>
            </div>
          )}

          <Button
            variant="hero"
            className="mt-6 w-full"
            onClick={handleSubmit}
            disabled={submitting}
          >
            {submitting ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <Coins className="mr-2 h-4 w-4" />
            )}
            Distribuir rendimento
          </Button>
        </div>

        <div className="rounded-2xl border border-border/60 bg-background/80 p-6">
          <div className="mb-6">
            <h3 className="font-display text-xl font-bold">
              Historico de distribuicoes
            </h3>
            <p className="mt-1 text-sm text-muted-foreground">
              Cada ciclo gera creditos reais na carteira dos investidores e fica
              refletido no extrato.
            </p>
          </div>

          <div className="space-y-3">
            {distributions.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
                Nenhuma distribuicao registrada ainda.
              </div>
            ) : (
              distributions.map((distribution) => (
                <div
                  key={distribution.id}
                  className="rounded-2xl border border-border/60 bg-background p-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="font-semibold">{distribution.company_name}</p>
                      <p className="mt-1 text-xs uppercase tracking-[0.16em] text-muted-foreground">
                        {distribution.reference_label}
                      </p>
                    </div>
                    <p className="font-display text-xl font-bold text-primary">
                      {fmt(Number(distribution.amount))}
                    </p>
                  </div>

                  <div className="mt-4 grid gap-3 sm:grid-cols-3">
                    <div className="rounded-xl bg-secondary/40 p-3">
                      <p className="text-xs uppercase tracking-[0.16em] text-muted-foreground">
                        Base distribuida
                      </p>
                      <p className="mt-2 font-semibold">
                        {fmt(Number(distribution.base_amount))}
                      </p>
                    </div>
                    <div className="rounded-xl bg-secondary/40 p-3">
                      <p className="text-xs uppercase tracking-[0.16em] text-muted-foreground">
                        Investidores
                      </p>
                      <p className="mt-2 font-semibold">
                        {distribution.investors_count}
                      </p>
                    </div>
                    <div className="rounded-xl bg-secondary/40 p-3">
                      <p className="text-xs uppercase tracking-[0.16em] text-muted-foreground">
                        Registrado em
                      </p>
                      <p className="mt-2 font-semibold">
                        {formatDate(distribution.created_at)}
                      </p>
                    </div>
                  </div>

                  {distribution.notes && (
                    <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
                      {distribution.notes}
                    </p>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </motion.div>
  );
};

export default YieldsTab;
