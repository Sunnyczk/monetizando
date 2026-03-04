import type { TablesUpdate } from "@/integrations/supabase/types";
import type { CompanyOpportunity } from "@/lib/companies";

const AUTO_ONBOARDING_FIRST_SIGNIN_TOLERANCE_MS = 10 * 60 * 1000;
const AUTO_ONBOARDING_FALLBACK_WINDOW_MS = 24 * 60 * 60 * 1000;

export type InvestorProfileAnswers = Pick<
  TablesUpdate<"profiles">,
  | "profession"
  | "monthly_income_range"
  | "investment_experience"
  | "investment_goal"
  | "investment_horizon"
  | "risk_appetite"
  | "preferred_sector"
  | "planned_ticket_range"
  | "onboarding_completed_at"
>;

export type OnboardingAnswerKey = Exclude<
  keyof InvestorProfileAnswers,
  "onboarding_completed_at"
>;

type Option = {
  value: string;
  label: string;
  description: string;
};

type Step = {
  key: OnboardingAnswerKey;
  title: string;
  description: string;
} & (
  | {
      input: "choice";
      options: Option[];
    }
  | {
      input: "text";
      placeholder: string;
      helperText?: string;
      maxLength?: number;
    }
  );

export const onboardingSteps: Step[] = [
  {
    key: "profession",
    title: "Em que voce trabalha hoje?",
    description:
      "Sua ocupacao ajuda a contextualizar melhor seu momento, sem exigir detalhes sensiveis.",
    input: "text",
    placeholder: "Ex.: Dentista, empresario, autonomo, analista comercial",
    helperText: "Pode informar profissao, cargo ou area principal de atuacao.",
    maxLength: 80,
  },
  {
    key: "monthly_income_range",
    title: "Qual faixa de renda mensal melhor descreve seu momento atual?",
    description:
      "Nao precisamos do valor exato. A faixa ja ajuda a entender capacidade de aporte e perfil financeiro.",
    input: "choice",
    options: [
      {
        value: "up_to_3000",
        label: "Ate R$ 3.000",
        description: "Quero comecar com mais controle e aportes menores.",
      },
      {
        value: "3000_to_8000",
        label: "R$ 3.000 a R$ 8.000",
        description: "Tenho alguma folga para investir com regularidade.",
      },
      {
        value: "8000_to_15000",
        label: "R$ 8.000 a R$ 15.000",
        description: "Consigo avaliar aportes mais consistentes ao longo do tempo.",
      },
      {
        value: "above_15000",
        label: "Acima de R$ 15.000",
        description: "Tenho margem para diversificar melhor e alongar parte da carteira.",
      },
    ],
  },
  {
    key: "investment_experience",
    title: "Qual seu nivel de familiaridade com investimentos?",
    description: "Isso evita sugestoes acima ou abaixo do seu momento.",
    input: "choice",
    options: [
      {
        value: "beginner",
        label: "Primeiros passos",
        description: "Prefiro opcoes simples e faceis de entender.",
      },
      {
        value: "intermediate",
        label: "Ja tenho pratica",
        description: "Ja invisto e consigo comparar alternativas com alguma seguranca.",
      },
      {
        value: "advanced",
        label: "Nivel avancado",
        description: "Entendo melhor risco, prazo e estrutura dos produtos.",
      },
    ],
  },
  {
    key: "investment_goal",
    title: "O que voce quer priorizar nesta fase?",
    description: "A recomendacao muda bastante conforme o objetivo principal da carteira.",
    input: "choice",
    options: [
      {
        value: "preserve",
        label: "Proteger patrimonio",
        description: "Priorizo seguranca, liquidez e previsibilidade.",
      },
      {
        value: "income",
        label: "Gerar renda recorrente",
        description: "Busco fluxo mais constante ao longo do tempo.",
      },
      {
        value: "growth",
        label: "Aumentar patrimonio",
        description: "Aceito mais variacao para buscar retorno superior.",
      },
    ],
  },
  {
    key: "investment_horizon",
    title: "Em quanto tempo esse dinheiro pode ser usado?",
    description: "Prazo muda tudo: liquidez, risco e tipo de oportunidade.",
    input: "choice",
    options: [
      {
        value: "short",
        label: "Ate 12 meses",
        description: "Preciso de mais liquidez e menos oscilacao.",
      },
      {
        value: "medium",
        label: "Entre 1 e 3 anos",
        description: "Posso equilibrar estabilidade com algum crescimento.",
      },
      {
        value: "long",
        label: "Acima de 3 anos",
        description: "Tenho horizonte para assumir mais prazo e volatilidade.",
      },
    ],
  },
  {
    key: "risk_appetite",
    title: "Como voce lida com oscilacoes no caminho?",
    description: "Queremos alinhar a sugestao com sua tolerancia real a risco.",
    input: "choice",
    options: [
      {
        value: "low",
        label: "Conservador",
        description: "Prefiro previsibilidade e fico desconfortavel com quedas.",
      },
      {
        value: "moderate",
        label: "Equilibrado",
        description: "Aceito alguma oscilacao, desde que faca sentido.",
      },
      {
        value: "high",
        label: "Arrojado",
        description: "Tolero mais variacao para buscar retorno maior.",
      },
    ],
  },
  {
    key: "planned_ticket_range",
    title: "Qual faixa de aporte voce pretende fazer agora?",
    description: "Isso ajuda a filtrar oportunidades viaveis desde a entrada.",
    input: "choice",
    options: [
      {
        value: "up_to_1000",
        label: "Ate R$ 1.000",
        description: "Quero comecar com um valor menor e testar o fluxo.",
      },
      {
        value: "1000_to_5000",
        label: "R$ 1.000 a R$ 5.000",
        description: "Tenho espaco para montar uma posicao mais relevante.",
      },
      {
        value: "above_5000",
        label: "Acima de R$ 5.000",
        description: "Posso avaliar tickets maiores com mais flexibilidade.",
      },
    ],
  },
  {
    key: "preferred_sector",
    title: "Qual tipo de produto mais combina com voce hoje?",
    description: "Se nao houver preferencia, usamos apenas o melhor encaixe do seu perfil.",
    input: "choice",
    options: [
      {
        value: "Reserva e liquidez",
        label: "Liquidez e reserva",
        description: "Prioridade para caixa, acesso rapido e baixa complexidade.",
      },
      {
        value: "Renda fixa",
        label: "Renda fixa",
        description: "Prefiro produtos previsiveis e mais faceis de comparar.",
      },
      {
        value: "Fundos imobiliarios",
        label: "Imobiliario",
        description: "Tenho interesse em renda e exposicao a ativos reais.",
      },
      {
        value: "ETFs",
        label: "Diversificacao",
        description: "Quero acessar cestas amplas e exposicao mais diversificada.",
      },
      {
        value: "Sem preferencia",
        label: "Sem preferencia",
        description: "Prefiro ver a sugestao mais aderente ao meu perfil.",
      },
    ],
  },
];

export const onboardingAnswerLabels: Partial<
  Record<OnboardingAnswerKey, Record<string, string>>
> = {
  monthly_income_range: {
    up_to_3000: "Ate R$ 3.000",
    "3000_to_8000": "R$ 3.000 a R$ 8.000",
    "8000_to_15000": "R$ 8.000 a R$ 15.000",
    above_15000: "Acima de R$ 15.000",
  },
  investment_experience: {
    beginner: "Primeiros passos",
    intermediate: "Ja tenho pratica",
    advanced: "Nivel avancado",
  },
  investment_goal: {
    preserve: "Proteger patrimonio",
    income: "Gerar renda recorrente",
    growth: "Aumentar patrimonio",
  },
  investment_horizon: {
    short: "Ate 12 meses",
    medium: "Entre 1 e 3 anos",
    long: "Acima de 3 anos",
  },
  risk_appetite: {
    low: "Conservador",
    moderate: "Equilibrado",
    high: "Arrojado",
  },
  planned_ticket_range: {
    up_to_1000: "Ate R$ 1.000",
    "1000_to_5000": "R$ 1.000 a R$ 5.000",
    above_5000: "Acima de R$ 5.000",
  },
  preferred_sector: {
    "Reserva e liquidez": "Liquidez e reserva",
    "Renda fixa": "Renda fixa",
    "Fundos imobiliarios": "Imobiliario",
    ETFs: "Diversificacao",
    "Sem preferencia": "Sem preferencia",
  },
};

export const hasOnboardingAnswer = (value?: string | null) =>
  typeof value === "string" && value.trim().length > 0;

const parseTimestamp = (value?: string | null) => {
  const parsed = Date.parse(value ?? "");
  return Number.isFinite(parsed) ? parsed : null;
};

export const isAutoOnboardingEligible = (
  user?: { created_at?: string; last_sign_in_at?: string | null } | null
) => {
  const createdAt = parseTimestamp(user?.created_at);

  if (createdAt === null) {
    return false;
  }

  const lastSignInAt = parseTimestamp(user?.last_sign_in_at);

  if (lastSignInAt !== null) {
    return (
      Math.abs(lastSignInAt - createdAt) <=
      AUTO_ONBOARDING_FIRST_SIGNIN_TOLERANCE_MS
    );
  }

  return Date.now() - createdAt <= AUTO_ONBOARDING_FALLBACK_WINDOW_MS;
};

const ticketRangeLimit: Record<string, number> = {
  up_to_1000: 1000,
  "1000_to_5000": 5000,
  above_5000: Number.POSITIVE_INFINITY,
};

const riskScore: Record<string, number> = {
  low: 0,
  moderate: 1,
  high: 2,
};

export const createEmptyOnboardingAnswers = (): InvestorProfileAnswers => ({
  profession: null,
  monthly_income_range: null,
  investment_experience: null,
  investment_goal: null,
  investment_horizon: null,
  risk_appetite: null,
  preferred_sector: null,
  planned_ticket_range: null,
  onboarding_completed_at: null,
});

export const isOnboardingComplete = (
  profile?: Partial<InvestorProfileAnswers> | null
) =>
  Boolean(profile?.onboarding_completed_at) &&
  onboardingSteps.every((step) =>
    hasOnboardingAnswer(profile?.[step.key] as string | null | undefined)
  );

export const getAnswerLabel = (
  key: OnboardingAnswerKey,
  value?: string | null
) => {
  if (!value) {
    return "Nao respondido";
  }

  return onboardingAnswerLabels[key]?.[value] || value;
};

const getDesiredRisk = (
  answers: Partial<InvestorProfileAnswers>
): "low" | "moderate" | "high" => {
  const appetite = answers.risk_appetite;
  const goal = answers.investment_goal;
  const horizon = answers.investment_horizon;
  const experience = answers.investment_experience;

  let score = riskScore[appetite || "moderate"] ?? 1;

  if (goal === "preserve") {
    score -= 1;
  }

  if (goal === "growth") {
    score += 1;
  }

  if (horizon === "short") {
    score -= 1;
  }

  if (horizon === "long") {
    score += 1;
  }

  if (experience === "beginner") {
    score -= 1;
  }

  if (experience === "advanced") {
    score += 1;
  }

  if (score <= 0) {
    return "low";
  }

  if (score >= 2) {
    return "high";
  }

  return "moderate";
};

const getRiskDistance = (left?: string | null, right?: string | null) =>
  Math.abs((riskScore[left || "moderate"] ?? 1) - (riskScore[right || "moderate"] ?? 1));

const buildReason = (
  company: CompanyOpportunity,
  answers: Partial<InvestorProfileAnswers>,
  desiredRisk: "low" | "moderate" | "high"
) => {
  const parts: string[] = [];

  if (
    answers.preferred_sector &&
    answers.preferred_sector !== "Sem preferencia" &&
    company.sector === answers.preferred_sector
  ) {
    parts.push(`setor ${company.sector.toLowerCase()}`);
  }

  if (company.risk_level === desiredRisk) {
    parts.push(`risco ${getAnswerLabel("risk_appetite", desiredRisk).toLowerCase()}`);
  }

  if (
    answers.planned_ticket_range &&
    company.min_investment <= ticketRangeLimit[answers.planned_ticket_range]
  ) {
    parts.push("minimo de entrada dentro da sua faixa");
  }

  if (parts.length === 0) {
    parts.push("objetivo e prazo compativeis com seu momento");
  }

  return `Indicado pelo encaixe com ${parts.join(", ")}.`;
};

export type InvestmentRecommendation = {
  company: CompanyOpportunity;
  reason: string;
  desiredRisk: "low" | "moderate" | "high";
  score: number;
};

export const getInvestmentRecommendation = (
  companies: CompanyOpportunity[],
  answers?: Partial<InvestorProfileAnswers> | null
): InvestmentRecommendation | null => {
  if (!answers) {
    return null;
  }

  const desiredRisk = getDesiredRisk(answers);
  const eligibleCompanies = companies.filter((company) =>
    ["open", "active"].includes(company.status)
  );

  if (eligibleCompanies.length === 0) {
    return null;
  }

  const sorted = [...eligibleCompanies].sort((left, right) => {
    const leftScore = scoreCompany(left, answers, desiredRisk);
    const rightScore = scoreCompany(right, answers, desiredRisk);

    if (rightScore !== leftScore) {
      return rightScore - leftScore;
    }

    if (right.daily_yield_percent !== left.daily_yield_percent) {
      return right.daily_yield_percent - left.daily_yield_percent;
    }

    return left.min_investment - right.min_investment;
  });

  const company = sorted[0];
  return {
    company,
    desiredRisk,
    score: scoreCompany(company, answers, desiredRisk),
    reason: buildReason(company, answers, desiredRisk),
  };
};

const scoreCompany = (
  company: CompanyOpportunity,
  answers: Partial<InvestorProfileAnswers>,
  desiredRisk: "low" | "moderate" | "high"
) => {
  let score = 0;

  const riskDistance = getRiskDistance(company.risk_level, desiredRisk);
  score += Math.max(0, 5 - riskDistance * 2);

  if (
    answers.preferred_sector &&
    answers.preferred_sector !== "Sem preferencia" &&
    company.sector === answers.preferred_sector
  ) {
    score += 4;
  }

  if (answers.preferred_sector === "Sem preferencia") {
    score += 1;
  }

  const ticketLimit = answers.planned_ticket_range
    ? ticketRangeLimit[answers.planned_ticket_range]
    : Number.POSITIVE_INFINITY;
  score += company.min_investment <= ticketLimit ? 3 : -3;

  if (answers.investment_goal === "preserve" && company.risk_level === "low") {
    score += 3;
  }

  if (answers.investment_goal === "income" && company.risk_level !== "high") {
    score += 2;
  }

  if (answers.investment_goal === "growth" && company.risk_level !== "low") {
    score += 2;
  }

  if (answers.investment_horizon === "short" && company.risk_level === "low") {
    score += 2;
  }

  if (answers.investment_horizon === "long" && company.risk_level === "high") {
    score += 2;
  }

  if (answers.investment_experience === "beginner" && company.risk_level === "low") {
    score += 2;
  }

  if (answers.investment_experience === "advanced" && company.risk_level === "high") {
    score += 1;
  }

  return score;
};
