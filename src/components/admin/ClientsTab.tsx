import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import {
  Building2,
  ChevronDown,
  ChevronUp,
  Loader2,
  Search,
  User,
} from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { normalizeInvestmentName } from "@/lib/catalogNames";
import { fetchAdminClients, type AdminClient } from "@/lib/adminData";
import {
  getAnswerLabel,
  hasOnboardingAnswer,
  isOnboardingComplete,
} from "@/lib/onboarding";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

const fmt = (value: number) =>
  value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

const formatDate = (value?: string | null) =>
  value
    ? new Date(value).toLocaleDateString("pt-BR", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      })
    : "Nao informado";

const formatDateTime = (value?: string | null) =>
  value
    ? new Date(value).toLocaleString("pt-BR", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      })
    : "Nunca acessou";

type InvestmentRow = {
  user_id: string;
  amount: number;
  invested_at: string;
  company_id: string | null;
};

type ClientData = AdminClient & {
  totalInvested: number;
  investmentCount: number;
  withdrawalsPending: number;
  pendingWithdrawalCount: number;
  pendingDeposits: number;
  pendingDepositCount: number;
  investments: { company_name: string; amount: number; invested_at: string }[];
};

const createClientData = (userId: string): ClientData => ({
  user_id: userId,
  email: null,
  phone: null,
  created_at: null,
  last_sign_in_at: null,
  full_name: null,
  profession: null,
  monthly_income_range: null,
  investment_experience: null,
  investment_goal: null,
  investment_horizon: null,
  risk_appetite: null,
  preferred_sector: null,
  planned_ticket_range: null,
  onboarding_completed_at: null,
  pending_withdrawals: 0,
  pending_withdrawal_count: 0,
  pending_deposits: 0,
  pending_deposit_count: 0,
  totalInvested: 0,
  investmentCount: 0,
  withdrawalsPending: 0,
  pendingWithdrawalCount: 0,
  pendingDeposits: 0,
  pendingDepositCount: 0,
  investments: [],
});

const buildClientData = (client: AdminClient): ClientData => ({
  ...createClientData(client.user_id),
  ...client,
  withdrawalsPending: Number(client.pending_withdrawals || 0),
  pendingWithdrawalCount: Number(client.pending_withdrawal_count || 0),
  pendingDeposits: Number(client.pending_deposits || 0),
  pendingDepositCount: Number(client.pending_deposit_count || 0),
});

const visibleProfileBadges = (client: ClientData) =>
  [
    getAnswerLabel("investment_experience", client.investment_experience),
    getAnswerLabel("investment_goal", client.investment_goal),
    getAnswerLabel("investment_horizon", client.investment_horizon),
    getAnswerLabel("risk_appetite", client.risk_appetite),
    getAnswerLabel("planned_ticket_range", client.planned_ticket_range),
    getAnswerLabel("preferred_sector", client.preferred_sector),
  ].filter((value) => value !== "Nao respondido");

const ProfileSummary = ({ client }: { client: ClientData }) => (
  <div className="rounded-2xl bg-secondary/40 p-4">
    <div className="flex items-center justify-between gap-3">
      <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
        Perfil investidor
      </p>
      <span className="text-xs text-muted-foreground">
        {isOnboardingComplete(client) ? "Completo" : "Parcial"}
      </span>
    </div>

    <div className="mt-3 grid gap-3 md:grid-cols-2 xl:grid-cols-4">
      <div className="rounded-xl bg-white/70 px-3 py-3">
        <p className="text-xs text-muted-foreground">Profissao</p>
        <p className="mt-1 text-sm font-medium text-foreground">
          {client.profession || "Nao informado"}
        </p>
      </div>
      <div className="rounded-xl bg-white/70 px-3 py-3">
        <p className="text-xs text-muted-foreground">Renda media mensal</p>
        <p className="mt-1 text-sm font-medium text-foreground">
          {getAnswerLabel("monthly_income_range", client.monthly_income_range)}
        </p>
      </div>
      <div className="rounded-xl bg-white/70 px-3 py-3">
        <p className="text-xs text-muted-foreground">Objetivo</p>
        <p className="mt-1 text-sm font-medium text-foreground">
          {getAnswerLabel("investment_goal", client.investment_goal)}
        </p>
      </div>
      <div className="rounded-xl bg-white/70 px-3 py-3">
        <p className="text-xs text-muted-foreground">Aporte planejado</p>
        <p className="mt-1 text-sm font-medium text-foreground">
          {getAnswerLabel(
            "planned_ticket_range",
            client.planned_ticket_range
          )}
        </p>
      </div>
    </div>

    <div className="mt-3 grid gap-3 md:grid-cols-2 xl:grid-cols-4">
      <div className="rounded-xl bg-white/70 px-3 py-3">
        <p className="text-xs text-muted-foreground">Experiencia</p>
        <p className="mt-1 text-sm font-medium text-foreground">
          {getAnswerLabel(
            "investment_experience",
            client.investment_experience
          )}
        </p>
      </div>
      <div className="rounded-xl bg-white/70 px-3 py-3">
        <p className="text-xs text-muted-foreground">Prazo</p>
        <p className="mt-1 text-sm font-medium text-foreground">
          {getAnswerLabel("investment_horizon", client.investment_horizon)}
        </p>
      </div>
      <div className="rounded-xl bg-white/70 px-3 py-3">
        <p className="text-xs text-muted-foreground">Risco</p>
        <p className="mt-1 text-sm font-medium text-foreground">
          {getAnswerLabel("risk_appetite", client.risk_appetite)}
        </p>
      </div>
      <div className="rounded-xl bg-white/70 px-3 py-3">
        <p className="text-xs text-muted-foreground">Preferencia</p>
        <p className="mt-1 text-sm font-medium text-foreground">
          {getAnswerLabel("preferred_sector", client.preferred_sector)}
        </p>
      </div>
    </div>

    {visibleProfileBadges(client).length > 0 ? (
      <div className="mt-3 flex flex-wrap gap-2">
        {visibleProfileBadges(client).map((badge) => (
          <Badge key={badge} variant="secondary" className="rounded-full px-3 py-1">
            {badge}
          </Badge>
        ))}
      </div>
    ) : !hasOnboardingAnswer(client.profession) &&
      !hasOnboardingAnswer(client.monthly_income_range) ? (
      <p className="mt-3 text-sm text-muted-foreground">
        Nenhuma resposta de perfil registrada ate o momento.
      </p>
    ) : null}
  </div>
);

const ClientMeta = ({ client }: { client: ClientData }) => (
  <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
    <div className="rounded-xl bg-white/70 px-3 py-3">
      <p className="text-xs text-muted-foreground">Email</p>
      <p className="mt-1 break-all text-sm font-medium text-foreground">
        {client.email || "Nao informado"}
      </p>
    </div>
    <div className="rounded-xl bg-white/70 px-3 py-3">
      <p className="text-xs text-muted-foreground">Telefone</p>
      <p className="mt-1 text-sm font-medium text-foreground">
        {client.phone || "Nao informado"}
      </p>
    </div>
    <div className="rounded-xl bg-white/70 px-3 py-3">
      <p className="text-xs text-muted-foreground">Cadastro</p>
      <p className="mt-1 text-sm font-medium text-foreground">
        {formatDate(client.created_at)}
      </p>
    </div>
    <div className="rounded-xl bg-white/70 px-3 py-3">
      <p className="text-xs text-muted-foreground">Ultimo acesso</p>
      <p className="mt-1 text-sm font-medium text-foreground">
        {formatDateTime(client.last_sign_in_at)}
      </p>
    </div>
  </div>
);

const PendingOperations = ({ client }: { client: ClientData }) => (
  <div className="mt-4 grid gap-3 md:grid-cols-2">
    <div className="rounded-2xl bg-secondary/40 p-4">
      <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
        Saques pendentes
      </p>
      <p className="mt-2 font-display text-xl font-bold text-primary">
        {fmt(client.withdrawalsPending)}
      </p>
      <p className="mt-1 text-xs text-muted-foreground">
        {client.pendingWithdrawalCount} solicitacao(oes)
      </p>
    </div>
    <div className="rounded-2xl bg-secondary/40 p-4">
      <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
        Depositos pendentes
      </p>
      <p className="mt-2 font-display text-xl font-bold text-primary">
        {fmt(client.pendingDeposits)}
      </p>
      <p className="mt-1 text-xs text-muted-foreground">
        {client.pendingDepositCount} solicitacao(oes)
      </p>
    </div>
  </div>
);

const ClientsTab = () => {
  const [clients, setClients] = useState<ClientData[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [expandedClient, setExpandedClient] = useState<string | null>(null);
  const [processingCredit, setProcessingCredit] = useState<string | null>(null);

  const fetchClients = async () => {
    setLoading(true);

    try {
      const [clientsRes, investmentsRes] = await Promise.all([
        fetchAdminClients(),
        supabase
          .from("investments")
          .select("user_id, amount, invested_at, company_id"),
      ]);

      if (investmentsRes.error) {
        toast.error(
          investmentsRes.error.message || "Erro ao carregar investimentos."
        );
      }

      const investmentRows = (investmentsRes.data || []) as InvestmentRow[];
      const companyIds = [
        ...new Set(
          investmentRows
            .map((investment) => investment.company_id)
            .filter((companyId): companyId is string => Boolean(companyId))
        ),
      ];

      const { data: companies } =
        companyIds.length === 0
          ? { data: [] }
          : await supabase
              .from("companies")
              .select("id, name")
              .in("id", companyIds);

      const companyMap = new Map(
        (companies || []).map((company) => [
          company.id,
          normalizeInvestmentName(company.name),
        ])
      );

      const clientMap = new Map<string, ClientData>();

      for (const client of clientsRes.data) {
        clientMap.set(client.user_id, buildClientData(client));
      }

      for (const investment of investmentRows) {
        const client =
          clientMap.get(investment.user_id) || createClientData(investment.user_id);

        client.totalInvested += Number(investment.amount);
        client.investmentCount += 1;
        client.investments.push({
          company_name:
            (investment.company_id && companyMap.get(investment.company_id)) ||
            "Investimento",
          amount: Number(investment.amount),
          invested_at: investment.invested_at,
        });

        clientMap.set(investment.user_id, client);
      }

      setClients(Array.from(clientMap.values()));
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "Erro ao carregar lista de clientes.";
      toast.error(message);
      setClients([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void fetchClients();
  }, []);

  const handleGrantTestCredit = async (client: ClientData) => {
    setProcessingCredit(client.user_id);

    const { error } = await supabase.rpc("grant_manual_credit", {
      _user_id: client.user_id,
      _amount: 500,
      _description: "Credito manual para testes",
    });

    if (error) {
      toast.error(error.message || "Erro ao creditar saldo de teste.");
    } else {
      toast.success(`R$ 500,00 creditados para ${client.full_name || "cliente"}.`);
      await fetchClients();
    }

    setProcessingCredit(null);
  };

  const filtered = clients.filter((client) => {
    const query = search.toLowerCase();
    return (
      (client.full_name || "").toLowerCase().includes(query) ||
      (client.email || "").toLowerCase().includes(query)
    );
  });

  const totalCapital = clients.reduce((sum, client) => sum + client.totalInvested, 0);
  const activeInvestors = clients.filter((client) => client.investmentCount > 0).length;
  const averageTicket =
    activeInvestors > 0 ? totalCapital / activeInvestors : 0;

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
      <div className="grid grid-cols-3 gap-4">
        <div className="stat-card-primary rounded-2xl p-5 text-center">
          <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
            Total de clientes
          </p>
          <p className="mt-1 font-display text-2xl font-bold">{clients.length}</p>
        </div>
        <div className="stat-card-primary rounded-2xl p-5 text-center">
          <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
            Capital total
          </p>
          <p className="mt-1 font-display text-2xl font-bold">{fmt(totalCapital)}</p>
        </div>
        <div className="stat-card-primary rounded-2xl p-5 text-center">
          <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
            Ticket medio
          </p>
          <p className="mt-1 font-display text-2xl font-bold">
            {fmt(averageTicket)}
          </p>
        </div>
      </div>

      <div className="relative">
        <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <input
          placeholder="Buscar por nome ou email..."
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          className="w-full rounded-xl border border-border bg-card py-3 pl-10 pr-4 text-sm outline-none transition-all placeholder:text-muted-foreground/50 focus:border-primary focus:ring-1 focus:ring-primary/20"
        />
      </div>

      {filtered.length === 0 ? (
        <div className="glass-card rounded-2xl p-10 text-center">
          <User className="mx-auto mb-3 h-10 w-10 text-muted-foreground/40" />
          <p className="text-muted-foreground">Nenhum cliente encontrado.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((client) => {
            const isExpanded = expandedClient === client.user_id;

            return (
              <div
                key={client.user_id}
                className="glass-card overflow-hidden rounded-2xl"
              >
                <button
                  onClick={() =>
                    setExpandedClient(isExpanded ? null : client.user_id)
                  }
                  className="flex w-full items-center justify-between p-5 text-left transition-colors hover:bg-secondary/30"
                >
                  <div className="flex items-center gap-4">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary/10 ring-1 ring-primary/20">
                      <User className="h-5 w-5 text-primary" />
                    </div>
                    <div>
                      <p className="font-display font-semibold">
                        {client.full_name || "Sem nome"}
                      </p>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        {client.email || "Email nao informado"} - Desde{" "}
                        {formatDate(client.created_at)}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-4">
                    <div className="text-right">
                      <p className="font-display font-bold text-primary">
                        {fmt(client.totalInvested)}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {client.investmentCount} investimento(s)
                      </p>
                      {client.withdrawalsPending > 0 && (
                        <p className="text-xs font-medium text-warning">
                          Saque pendente: {fmt(client.withdrawalsPending)}
                        </p>
                      )}
                    </div>
                    {isExpanded ? (
                      <ChevronUp className="h-4 w-4 text-muted-foreground" />
                    ) : (
                      <ChevronDown className="h-4 w-4 text-muted-foreground" />
                    )}
                  </div>
                </button>

                {isExpanded && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: "auto", opacity: 1 }}
                    className="border-t border-border px-5 pb-5"
                  >
                    <div className="mt-4 space-y-4">
                      <ClientMeta client={client} />
                      <ProfileSummary client={client} />
                      <PendingOperations client={client} />
                    </div>

                    {client.investments.length > 0 ? (
                      <>
                        <p className="mb-3 mt-4 text-xs font-medium uppercase tracking-wider text-muted-foreground">
                          Investimentos ativos
                        </p>
                        <div className="space-y-2">
                          {client.investments.map((investment, index) => (
                            <div
                              key={`${client.user_id}-${index}`}
                              className="flex items-center justify-between rounded-xl bg-secondary/50 px-4 py-3"
                            >
                              <div className="flex items-center gap-3">
                                <Building2 className="h-4 w-4 text-primary" />
                                <div>
                                  <p className="text-sm font-medium">
                                    {investment.company_name}
                                  </p>
                                  <p className="text-xs text-muted-foreground">
                                    {formatDate(investment.invested_at)}
                                  </p>
                                </div>
                              </div>
                              <p className="font-display text-sm font-semibold">
                                {fmt(investment.amount)}
                              </p>
                            </div>
                          ))}
                        </div>
                      </>
                    ) : (
                      <p className="mt-4 text-center text-sm text-muted-foreground">
                        Nenhum investimento ativo.
                      </p>
                    )}

                    <div className="mt-4 flex justify-end">
                      <Button
                        variant="outline"
                        className="rounded-full"
                        disabled={processingCredit === client.user_id}
                        onClick={() => handleGrantTestCredit(client)}
                      >
                        {processingCredit === client.user_id ? (
                          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        ) : null}
                        Creditar R$ 500
                      </Button>
                    </div>
                  </motion.div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </motion.div>
  );
};

export default ClientsTab;
