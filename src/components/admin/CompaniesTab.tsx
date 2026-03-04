import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import {
  AlertTriangle,
  Building2,
  Loader2,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { normalizeInvestmentName } from "@/lib/catalogNames";
import { getDemoCompanyByName } from "@/lib/demoCompanies";
import { MIN_INVESTMENT_AMOUNT } from "@/lib/investmentConfig";
import { getInvestmentDescription } from "@/lib/investmentCopy";
import { deriveDailyYieldPercent } from "@/lib/companyMetrics";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

const fmt = (value: number) =>
  value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

const fmtPct = (value: number) =>
  `${value.toLocaleString("pt-BR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}%`;

interface Company {
  id: string;
  name: string;
  sector: string;
  description: string | null;
  min_investment: number;
  total_raised: number;
  target_amount: number;
  monthly_revenue: number;
  daily_yield_percent: number;
  status: string;
  risk_level: string;
  founded_year: number | null;
  employee_count: number | null;
  city: string | null;
  state: string | null;
}

type CompanyRow = Partial<Company> & {
  id: string;
  name: string;
};

const normalizeCompany = (company: CompanyRow): Company => {
  const canonicalCompany = getDemoCompanyByName(company.name);
  const normalizedName = normalizeInvestmentName(company.name);
  const totalRaised = Number(
    company.total_raised ?? canonicalCompany?.total_raised ?? 0
  );
  const targetAmount = Number(
    company.target_amount ?? canonicalCompany?.target_amount ?? 250000
  );
  const monthlyRevenue = Number(
    company.monthly_revenue ?? canonicalCompany?.monthly_revenue ?? 0
  );
  const explicitDailyYield = Number(company.daily_yield_percent ?? Number.NaN);
  const configuredDailyYield = Number.isFinite(explicitDailyYield)
    ? explicitDailyYield
    : null;

  return {
    id: company.id,
    name: normalizedName,
    sector: company.sector || canonicalCompany?.sector || "Setor nao informado",
    description: getInvestmentDescription(
      normalizedName,
      company.sector || canonicalCompany?.sector,
      company.description
    ),
    min_investment: Number(
      company.min_investment ??
        canonicalCompany?.min_investment ??
        MIN_INVESTMENT_AMOUNT
    ),
    total_raised: totalRaised,
    target_amount: targetAmount,
    monthly_revenue: monthlyRevenue,
    daily_yield_percent: deriveDailyYieldPercent({
      daily_yield_percent:
        configuredDailyYield !== null && configuredDailyYield > 0
          ? configuredDailyYield
          : canonicalCompany?.daily_yield_percent ?? null,
      monthly_revenue: monthlyRevenue,
      total_raised:
        totalRaised > 0 ? totalRaised : Number(canonicalCompany?.total_raised ?? 0),
    }),
    status: company.status || canonicalCompany?.status || "open",
    risk_level: company.risk_level || canonicalCompany?.risk_level || "moderate",
    founded_year: company.founded_year ?? canonicalCompany?.founded_year ?? null,
    employee_count:
      company.employee_count ?? canonicalCompany?.employee_count ?? null,
    city: company.city || canonicalCompany?.city || null,
    state: company.state || canonicalCompany?.state || null,
  };
};

const emptyForm = {
  name: "",
  sector: "",
  description: "",
  min_investment: String(MIN_INVESTMENT_AMOUNT),
  target_amount: "250000",
  monthly_revenue: "30000",
  daily_yield_percent: "0.50",
  status: "open",
  risk_level: "moderate",
  founded_year: "",
  employee_count: "",
  city: "",
  state: "",
};

const buildCompanyPayload = (form: typeof emptyForm) => ({
  name: normalizeInvestmentName(form.name),
  sector: form.sector.trim(),
  description: form.description.trim() || null,
  min_investment: parseFloat(form.min_investment) || MIN_INVESTMENT_AMOUNT,
  target_amount: parseFloat(form.target_amount) || 100000,
  monthly_revenue: parseFloat(form.monthly_revenue) || 0,
  daily_yield_percent: parseFloat(form.daily_yield_percent) || 0,
  status: form.status,
  risk_level: form.risk_level,
  founded_year: form.founded_year ? parseInt(form.founded_year, 10) : null,
  employee_count: form.employee_count ? parseInt(form.employee_count, 10) : null,
  city: form.city.trim() || null,
  state: form.state.trim() || null,
});

const buildLegacyCompanyPayload = (
  payload: ReturnType<typeof buildCompanyPayload>,
  options?: { includeDailyYieldPercent?: boolean }
) => ({
  name: payload.name,
  sector: payload.sector,
  monthly_revenue: payload.monthly_revenue,
  status: payload.status,
  ...(options?.includeDailyYieldPercent
    ? { daily_yield_percent: payload.daily_yield_percent }
    : {}),
});

const isMissingColumnError = (error: { message?: string } | null) =>
  typeof error?.message === "string" &&
  error.message.toLowerCase().includes("column");

const CompaniesTab = () => {
  const [companies, setCompanies] = useState<Company[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [deleteDialog, setDeleteDialog] = useState<Company | null>(null);
  const [editing, setEditing] = useState<Company | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [supportsDailyYieldField, setSupportsDailyYieldField] = useState(true);

  const fetchCompanies = async () => {
    setLoading(true);

    const [{ data, error }, { error: schemaError }] = await Promise.all([
      supabase.from("companies").select("*").order("created_at", { ascending: false }),
      supabase.from("companies").select("id, daily_yield_percent").limit(1),
    ]);

    if (error) {
      toast.error("Erro ao carregar investimentos.");
      setCompanies([]);
      setLoading(false);
      return;
    }

    setSupportsDailyYieldField(!isMissingColumnError(schemaError));
    setCompanies(((data || []) as CompanyRow[]).map(normalizeCompany));
    setLoading(false);
  };

  useEffect(() => {
    void fetchCompanies();
  }, []);

  const openCreate = () => {
    setEditing(null);
    setForm(emptyForm);
    setDialogOpen(true);
  };

  const openEdit = (company: Company) => {
    setEditing(company);
    setForm({
      name: company.name,
      sector: company.sector,
      description: company.description || "",
      min_investment: String(company.min_investment),
      target_amount: String(company.target_amount),
      monthly_revenue: String(company.monthly_revenue),
      daily_yield_percent: String(company.daily_yield_percent),
      status: company.status,
      risk_level: company.risk_level,
      founded_year: company.founded_year ? String(company.founded_year) : "",
      employee_count: company.employee_count ? String(company.employee_count) : "",
      city: company.city || "",
      state: company.state || "",
    });
    setDialogOpen(true);
  };

  const handleSave = async () => {
    const requestedDailyYield = parseFloat(form.daily_yield_percent) || 0;
    const currentDailyYield = editing?.daily_yield_percent ?? 0;

    if (!form.name.trim() || !form.sector.trim()) {
      toast.error("Nome e setor sao obrigatorios.");
      return;
    }

    if (requestedDailyYield < 0) {
      toast.error("O rendimento diario nao pode ser negativo.");
      return;
    }

    if (!supportsDailyYieldField && requestedDailyYield !== currentDailyYield) {
      toast.error(
        "O banco remoto ainda nao suporta salvar rendimento diario. Aplique a migration do Supabase primeiro."
      );
      return;
    }

    setSaving(true);
    const payload = buildCompanyPayload(form);
    let didSave = false;

    if (editing) {
      const { error } = await supabase
        .from("companies")
        .update(payload)
        .eq("id", editing.id);

      if (!error) {
        toast.success("Investimento atualizado!");
        didSave = true;
      } else if (isMissingColumnError(error)) {
        const { error: legacyError } = await supabase
          .from("companies")
          .update(
            buildLegacyCompanyPayload(payload, {
              includeDailyYieldPercent: supportsDailyYieldField,
            })
          )
          .eq("id", editing.id);

        if (legacyError) {
          toast.error("Erro ao atualizar investimento.");
        } else {
          toast.error("O schema remoto esta antigo. Campos avancados nao foram salvos.");
          didSave = true;
        }
      } else {
        toast.error("Erro ao atualizar investimento.");
      }
    } else {
      const { error } = await supabase.from("companies").insert(payload);

      if (!error) {
        toast.success("Investimento criado!");
        didSave = true;
      } else if (isMissingColumnError(error)) {
        const { error: legacyError } = await supabase
          .from("companies")
          .insert(
            buildLegacyCompanyPayload(payload, {
              includeDailyYieldPercent: supportsDailyYieldField,
            })
          );

        if (legacyError) {
          toast.error("Erro ao criar investimento.");
        } else {
          toast.error("O schema remoto esta antigo. Campos avancados nao foram salvos.");
          didSave = true;
        }
      } else {
        toast.error("Erro ao criar investimento.");
      }
    }

    setSaving(false);

    if (didSave) {
      setDialogOpen(false);
      void fetchCompanies();
    }
  };

  const handleDelete = async () => {
    if (!deleteDialog) {
      return;
    }

    const { error } = await supabase
      .from("companies")
      .delete()
      .eq("id", deleteDialog.id);

    if (error) {
      toast.error("Erro ao remover investimento. Verifique se nao ha investimentos vinculados.");
    } else {
      toast.success("Investimento removido.");
    }

    setDeleteDialog(null);
    void fetchCompanies();
  };

  const riskLabel: Record<string, string> = {
    low: "Baixo",
    moderate: "Moderado",
    high: "Alto",
  };

  const statusLabel: Record<string, string> = {
    open: "Aberta",
    active: "Ativa",
    closed: "Encerrada",
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-16">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-4">
      {!supportsDailyYieldField && (
        <div className="rounded-2xl border border-warning/20 bg-warning/5 p-4 text-sm text-muted-foreground">
          O banco remoto ainda nao tem a coluna `daily_yield_percent`. O campo de
          rendimento diario nao pode ser salvo ate a migration ser aplicada no Supabase.
        </div>
      )}

      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">
          {companies.length} investimento(s) cadastrados
        </p>
        <Button variant="hero" size="sm" onClick={openCreate}>
          <Plus className="mr-1.5 h-4 w-4" /> Novo investimento
        </Button>
      </div>

      {companies.map((company) => {
        const progress =
          company.target_amount > 0
            ? (company.total_raised / company.target_amount) * 100
            : 0;

        return (
          <div key={company.id} className="glass-card-hover rounded-2xl p-5 sm:p-6">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-4">
                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10 ring-1 ring-primary/15">
                  <Building2 className="h-6 w-6 text-primary" />
                </div>
                <div>
                  <div className="flex items-center gap-2.5">
                    <h4 className="font-display font-semibold">{company.name}</h4>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                        company.status === "open" || company.status === "active"
                          ? "bg-primary/10 text-primary ring-1 ring-primary/20"
                          : "bg-muted text-muted-foreground ring-1 ring-border"
                      }`}
                    >
                      {statusLabel[company.status] || company.status}
                    </span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                        company.risk_level === "low"
                          ? "bg-primary/10 text-primary"
                          : company.risk_level === "high"
                            ? "bg-destructive/10 text-destructive"
                            : "bg-warning/10 text-warning"
                      }`}
                    >
                      {riskLabel[company.risk_level] || company.risk_level}
                    </span>
                  </div>
                  <p className="mt-0.5 text-sm text-muted-foreground">
                    Categoria: {company.sector}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <Button variant="ghost" size="sm" onClick={() => openEdit(company)}>
                  <Pencil className="h-4 w-4" />
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  className="text-destructive hover:text-destructive"
                  onClick={() => setDeleteDialog(company)}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
              <div className="rounded-xl bg-secondary/50 p-3 text-center">
                <p className="mb-1 text-xs text-muted-foreground">Receita mensal</p>
                <p className="font-display text-sm font-semibold text-primary">
                  {fmt(company.monthly_revenue)}
                </p>
              </div>
              <div className="rounded-xl bg-secondary/50 p-3 text-center">
                <p className="mb-1 text-xs text-muted-foreground">Rendimento diario</p>
                <p className="font-display text-sm font-semibold text-emerald-600">
                  {fmtPct(company.daily_yield_percent)}
                </p>
              </div>
              <div className="rounded-xl bg-secondary/50 p-3 text-center">
                <p className="mb-1 text-xs text-muted-foreground">Volume</p>
                <p className="font-display text-sm font-semibold">
                  {fmt(company.total_raised)}
                </p>
              </div>
              <div className="rounded-xl bg-secondary/50 p-3 text-center">
                <p className="mb-1 text-xs text-muted-foreground">Meta</p>
                <p className="font-display text-sm font-semibold">
                  {fmt(company.target_amount)}
                </p>
              </div>
            </div>

            <div className="mt-3">
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-secondary">
                <div
                  className="h-full rounded-full bg-primary transition-all"
                  style={{ width: `${Math.min(progress, 100)}%` }}
                />
              </div>
              <p className="mt-1 text-right text-xs text-muted-foreground">
                {Math.round(progress)}% captado
              </p>
            </div>
          </div>
        );
      })}

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-h-[90vh] max-w-xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editing ? "Editar investimento" : "Novo investimento"}</DialogTitle>
            <DialogDescription>
              {editing
                ? "Atualize os dados do investimento."
                : "Crie uma oportunidade com tese clara, numeros consistentes e uma apresentacao forte para o investidor."}
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-4 py-2">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Nome do investimento *</Label>
                <Input
                  value={form.name}
                  onChange={(event) => setForm({ ...form, name: event.target.value })}
                  placeholder="Ex: Atlas Prime"
                />
              </div>
              <div className="space-y-1.5">
                <Label>Categoria *</Label>
                <Input
                  value={form.sector}
                  onChange={(event) => setForm({ ...form, sector: event.target.value })}
                  placeholder="Ex: Fintech"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label>Descricao</Label>
              <textarea
                value={form.description}
                onChange={(event) => setForm({ ...form, description: event.target.value })}
                placeholder="Explique a tese, a origem do rendimento e por que essa oportunidade merece capital."
                className="min-h-[80px] w-full resize-none rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
            </div>

            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <div className="space-y-1.5">
                <Label>Investimento minimo</Label>
                <Input
                  type="number"
                  value={form.min_investment}
                  onChange={(event) =>
                    setForm({ ...form, min_investment: event.target.value })
                  }
                />
              </div>
              <div className="space-y-1.5">
                <Label>Meta alvo</Label>
                <Input
                  type="number"
                  value={form.target_amount}
                  onChange={(event) =>
                    setForm({ ...form, target_amount: event.target.value })
                  }
                />
              </div>
              <div className="space-y-1.5">
                <Label>Base mensal</Label>
                <Input
                  type="number"
                  value={form.monthly_revenue}
                  onChange={(event) =>
                    setForm({ ...form, monthly_revenue: event.target.value })
                  }
                />
              </div>
              <div className="space-y-1.5">
                <Label>Taxa diaria (%)</Label>
                <Input
                  type="number"
                  step="0.01"
                  min="0"
                  disabled={!supportsDailyYieldField}
                  value={form.daily_yield_percent}
                  onChange={(event) =>
                    setForm({ ...form, daily_yield_percent: event.target.value })
                  }
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Status</Label>
                <select
                  value={form.status}
                  onChange={(event) => setForm({ ...form, status: event.target.value })}
                  className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                >
                  <option value="open">Aberta</option>
                  <option value="active">Ativa</option>
                  <option value="closed">Encerrada</option>
                </select>
              </div>
              <div className="space-y-1.5">
                <Label>Nivel de risco</Label>
                <select
                  value={form.risk_level}
                  onChange={(event) =>
                    setForm({ ...form, risk_level: event.target.value })
                  }
                  className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                >
                  <option value="low">Baixo</option>
                  <option value="moderate">Moderado</option>
                  <option value="high">Alto</option>
                </select>
              </div>
            </div>
          </div>

          <DialogFooter>
            <Button variant="ghost" onClick={() => setDialogOpen(false)}>
              Cancelar
            </Button>
            <Button variant="hero" onClick={handleSave} disabled={saving}>
              {saving ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : null}
              {editing ? "Salvar alteracoes" : "Criar investimento"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!deleteDialog} onOpenChange={() => setDeleteDialog(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-destructive" /> Remover investimento
            </DialogTitle>
            <DialogDescription>
              Tem certeza que deseja remover <strong>{deleteDialog?.name}</strong>? Esta
              acao nao pode ser desfeita. Investimentos com registros vinculados nao
              poderao ser removidos.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setDeleteDialog(null)}>
              Cancelar
            </Button>
            <Button variant="destructive" onClick={handleDelete}>
              Remover
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </motion.div>
  );
};

export default CompaniesTab;
