import { isOnboardingComplete } from "@/lib/onboarding";

export type VirtualAssistantContext = {
  pathname: string;
  isAuthenticated: boolean;
  isAdmin: boolean;
  firstName?: string | null;
  profile?: Parameters<typeof isOnboardingComplete>[0];
};

export type VirtualAssistantAction =
  | {
      kind: "navigate";
      label: string;
      value: string;
    }
  | {
      kind: "prompt";
      label: string;
      value: string;
    };

export type VirtualAssistantReply = {
  content: string;
  actions?: VirtualAssistantAction[];
};

export type VirtualAssistantQuickReply = {
  label: string;
  prompt: string;
};

const dashboardTabs = ["overview", "companies", "wallet", "history", "profile"] as const;

const removeAccents = (value: string) =>
  value.normalize("NFD").replace(/[\u0300-\u036f]/g, "");

const normalizeInput = (value: string) =>
  removeAccents(value).toLowerCase().replace(/\s+/g, " ").trim();

const includesAny = (value: string, terms: string[]) =>
  terms.some((term) => value.includes(term));

const getDisplayName = (context: VirtualAssistantContext) =>
  context.firstName?.trim() || (context.isAuthenticated ? "investidor" : "visitante");

const hasInvestorProfile = (context: VirtualAssistantContext) =>
  isOnboardingComplete(context.profile);

const createDashboardTabUrl = (tab: (typeof dashboardTabs)[number]) =>
  `/dashboard?tab=${tab}`;

const getGenericActions = (
  context: VirtualAssistantContext
): VirtualAssistantAction[] => {
  if (!context.isAuthenticated) {
    return [
      { kind: "navigate", label: "Criar conta", value: "/signup" },
      { kind: "navigate", label: "Entrar", value: "/login" },
      { kind: "prompt", label: "Como funciona?", value: "Como funciona a plataforma?" },
    ];
  }

  const actions: VirtualAssistantAction[] = [
    { kind: "navigate", label: "Carteira", value: createDashboardTabUrl("wallet") },
    { kind: "navigate", label: "Investir", value: "/invest" },
    { kind: "navigate", label: "Suporte", value: createDashboardTabUrl("profile") },
  ];

  if (!hasInvestorProfile(context)) {
    actions.push({
      kind: "navigate",
      label: "Completar perfil",
      value: createDashboardTabUrl("profile"),
    });
  }

  if (context.isAdmin) {
    actions.push({ kind: "navigate", label: "Admin", value: "/admin" });
  } else {
    actions.push({
      kind: "navigate",
      label: "Extrato",
      value: createDashboardTabUrl("history"),
    });
  }

  return actions.slice(0, 4);
};

export const getVirtualAssistantWelcome = (
  context: VirtualAssistantContext
): VirtualAssistantReply => {
  const name = getDisplayName(context);

  if (!context.isAuthenticated) {
    return {
      content: `Sou o assistente virtual da plataforma. Posso explicar cadastro, login, depositos e como os investimentos funcionam antes de voce entrar, ${name}.`,
      actions: getGenericActions(context),
    };
  }

  const profileHint = hasInvestorProfile(context)
    ? "Tambem consigo te direcionar para carteira, extrato e oportunidades."
    : "Vale completar seu perfil para melhorar as recomendacoes de investimento.";

  return {
    content: `Sou seu assistente virtual dentro da plataforma, ${name}. Posso te ajudar com deposito, saque, investimentos, extrato e conta. ${profileHint}`,
    actions: getGenericActions(context),
  };
};

export const getVirtualAssistantQuickReplies = (
  context: VirtualAssistantContext
): VirtualAssistantQuickReply[] => {
  if (!context.isAuthenticated) {
    return [
      { label: "Como funciona?", prompt: "Como funciona a plataforma?" },
      { label: "Criar conta", prompt: "Quero criar conta" },
      { label: "Problema no login", prompt: "Estou com problema para entrar" },
    ];
  }

  if (context.pathname.startsWith("/invest")) {
    return [
      { label: "Quero investir", prompt: "Como investir?" },
      { label: "Depositar saldo", prompt: "Como deposito saldo?" },
      { label: "Falar com suporte", prompt: "Quero falar com o suporte" },
    ];
  }

  if (context.pathname.startsWith("/admin") && context.isAdmin) {
    return [
      { label: "Painel admin", prompt: "O que eu encontro no admin?" },
      { label: "Clientes", prompt: "Como acompanho clientes?" },
      { label: "Depositos", prompt: "Como acompanho depositos?" },
    ];
  }

  const replies: VirtualAssistantQuickReply[] = [
    { label: "Depositar saldo", prompt: "Como deposito saldo?" },
    { label: "Investir", prompt: "Como investir?" },
    { label: "Suporte", prompt: "Quero falar com o suporte" },
  ];

  if (!hasInvestorProfile(context)) {
    replies[2] = { label: "Completar perfil", prompt: "Como completo meu perfil?" };
  }

  return replies;
};

export const buildVirtualAssistantReply = (
  rawInput: string,
  context: VirtualAssistantContext
): VirtualAssistantReply => {
  const input = normalizeInput(rawInput);

  if (!input) {
    return {
      content:
        "Escreva sua duvida em uma frase curta. Posso te orientar sobre deposito, saque, investimentos, extrato, conta ou acesso.",
      actions: getGenericActions(context),
    };
  }

  if (
    !context.isAuthenticated &&
    includesAny(input, ["criar conta", "cadastro", "registrar", "registrar conta"])
  ) {
    return {
      content:
        "Para abrir sua conta, use a tela de cadastro. Depois disso voce podera entrar, completar seu perfil e acessar carteira, extrato e investimentos.",
      actions: [
        { kind: "navigate", label: "Criar conta", value: "/signup" },
        { kind: "navigate", label: "Entrar", value: "/login" },
      ],
    };
  }

  if (
    includesAny(input, [
      "oi",
      "ola",
      "bom dia",
      "boa tarde",
      "boa noite",
      "ajuda",
      "help",
      "quem e voce",
      "quem voce e",
    ])
  ) {
    return getVirtualAssistantWelcome(context);
  }

  if (
    includesAny(input, [
      "como funciona",
      "plataforma",
      "app",
      "site",
      "funciona",
    ])
  ) {
    if (!context.isAuthenticated) {
      return {
        content:
          "A plataforma permite criar conta, depositar saldo e acessar oportunidades de investimento. Depois do login, voce acompanha carteira, extrato, perfil e confirmacoes de pagamento no painel.",
        actions: [
          { kind: "navigate", label: "Criar conta", value: "/signup" },
          { kind: "navigate", label: "Entrar", value: "/login" },
        ],
      };
    }

    return {
      content:
        "No painel voce gerencia saldo, pedidos de saque, extrato e conta. A area de investimentos mostra oportunidades, risco, rendimento diario e valor minimo antes da confirmacao.",
      actions: [
        { kind: "navigate", label: "Painel", value: createDashboardTabUrl("overview") },
        { kind: "navigate", label: "Investimentos", value: "/invest" },
      ],
    };
  }

  if (
    includesAny(input, [
      "suporte",
      "atendimento",
      "falar com suporte",
      "ajuda humana",
      "falar com atendente",
    ])
  ) {
    if (!context.isAuthenticated) {
      return {
        content:
          "O chat com o suporte fica dentro da conta. Entre primeiro e depois abra a aba Conta para iniciar a conversa com o time.",
        actions: [{ kind: "navigate", label: "Entrar", value: "/login" }],
      };
    }

    if (context.isAdmin) {
      return {
        content:
          "Os atendimentos do suporte ficam no admin, na aba Suporte. La voce acompanha novas conversas e responde os clientes pelo bate-papo.",
        actions: [{ kind: "navigate", label: "Abrir suporte", value: "/admin?tab=support" }],
      };
    }

    return {
      content:
        "O chat com o suporte fica na aba Conta do dashboard. Quando voce enviar uma mensagem, o admin recebe notificacao para responder pelo bate-papo.",
      actions: [{ kind: "navigate", label: "Abrir suporte", value: createDashboardTabUrl("profile") }],
    };
  }

  if (
    includesAny(input, [
      "deposito",
      "depositar",
      "pix",
      "cartao",
      "saldo",
      "adicionar saldo",
    ])
  ) {
    if (!context.isAuthenticated) {
      return {
        content:
          "Depois do login, a recarga de saldo fica na Carteira. La voce pode gerar PIX ou abrir o checkout com cartao, e o credito entra apos a confirmacao automatica do pagamento.",
        actions: [{ kind: "navigate", label: "Entrar", value: "/login" }],
      };
    }

    return {
      content:
        "Para depositar saldo, abra a Carteira no dashboard. La voce escolhe PIX ou cartao, informa o valor, gera o pagamento e acompanha a confirmacao automatica.",
      actions: [
        { kind: "navigate", label: "Abrir Carteira", value: createDashboardTabUrl("wallet") },
        { kind: "prompt", label: "Como funciona o PIX?", value: "Como deposito com pix?" },
      ],
    };
  }

  if (includesAny(input, ["sacar", "saque", "retirar", "retirada"])) {
    if (!context.isAuthenticated) {
      return {
        content:
          "Os pedidos de saque ficam disponiveis para usuarios autenticados dentro da Carteira. Primeiro entre na conta para liberar esse fluxo.",
        actions: [{ kind: "navigate", label: "Entrar", value: "/login" }],
      };
    }

    return {
      content:
        "Para solicitar saque, abra a Carteira no dashboard, informe o valor e acompanhe o status do pedido. O saldo disponivel ja considera retiradas pendentes.",
      actions: [{ kind: "navigate", label: "Ir para Carteira", value: createDashboardTabUrl("wallet") }],
    };
  }

  if (
    includesAny(input, [
      "investir",
      "investimento",
      "aporte",
      "empresa",
      "oportunidade",
    ])
  ) {
    if (!context.isAuthenticated) {
      return {
        content:
          "Depois do login, voce acessa a area de investimentos para comparar risco, rendimento diario, meta e valor minimo antes de confirmar o aporte.",
        actions: [
          { kind: "navigate", label: "Entrar", value: "/login" },
          { kind: "navigate", label: "Criar conta", value: "/signup" },
        ],
      };
    }

    const profileAction = hasInvestorProfile(context)
      ? undefined
      : {
          kind: "navigate" as const,
          label: "Completar perfil",
          value: createDashboardTabUrl("profile"),
        };

    return {
      content:
        "A area de investimentos permite comparar oportunidades por risco, rendimento diario, meta captada e valor minimo. Se o seu perfil ainda nao estiver completo, vale revisar sua conta para melhorar a aderencia das recomendacoes.",
      actions: [
        { kind: "navigate", label: "Abrir Investimentos", value: "/invest" },
        ...(profileAction ? [profileAction] : []),
      ],
    };
  }

  if (includesAny(input, ["extrato", "historico", "movimentacao", "transacao"])) {
    if (!context.isAuthenticated) {
      return {
        content:
          "O extrato fica disponivel no painel do usuario, depois do login, com depositos, saques e demais movimentacoes registradas.",
        actions: [{ kind: "navigate", label: "Entrar", value: "/login" }],
      };
    }

    return {
      content:
        "Seu extrato fica no dashboard, na aba Extrato. La voce acompanha depositos, saques e demais movimentacoes em ordem cronologica.",
      actions: [{ kind: "navigate", label: "Abrir Extrato", value: createDashboardTabUrl("history") }],
    };
  }

  if (
    includesAny(input, [
      "perfil",
      "conta",
      "cadastro",
      "onboarding",
      "recomendacao",
      "recomendacoes",
    ])
  ) {
    if (!context.isAuthenticated) {
      return {
        content:
          "Depois do login voce pode completar os dados da conta e, quando disponivel, o perfil de investidor para receber indicacoes mais alinhadas ao seu momento.",
        actions: [{ kind: "navigate", label: "Entrar", value: "/login" }],
      };
    }

    if (hasInvestorProfile(context)) {
      return {
        content:
          "Seu perfil de investidor ja pode ser consultado na aba Conta. La voce revisa respostas, preferencias e sinais usados para orientar as recomendacoes.",
        actions: [{ kind: "navigate", label: "Abrir Conta", value: createDashboardTabUrl("profile") }],
      };
    }

    return {
      content:
        "Seu perfil ainda precisa ser concluido. Abra a aba Conta no dashboard para preencher o onboarding e melhorar o encaixe das recomendacoes de investimento.",
      actions: [{ kind: "navigate", label: "Completar perfil", value: createDashboardTabUrl("profile") }],
    };
  }

  if (includesAny(input, ["admin", "clientes", "depositos", "saques", "empresa"])) {
    if (!context.isAuthenticated) {
      return {
        content:
          "O painel administrativo so aparece depois do login e apenas para contas com permissao adequada.",
        actions: [{ kind: "navigate", label: "Entrar", value: "/login" }],
      };
    }

    if (!context.isAdmin) {
      return {
        content:
          "Seu usuario nao tem acesso administrativo. Se voce precisava visualizar clientes, depositos ou empresas, sera necessario usar uma conta com permissao de admin.",
        actions: [{ kind: "navigate", label: "Voltar ao painel", value: createDashboardTabUrl("overview") }],
      };
    }

    return {
      content:
        "No admin voce acompanha clientes, depositos, saques, empresas e distribuicoes. Se quiser, posso te levar direto para o painel administrativo.",
      actions: [{ kind: "navigate", label: "Abrir admin", value: "/admin" }],
    };
  }

  if (includesAny(input, ["login", "entrar", "senha", "sessao", "acesso"])) {
    if (context.isAuthenticated) {
      return {
        content:
          "Se a sessao expirar, normalmente basta entrar novamente. A plataforma tenta renovar o token quando possivel, mas em falhas de autenticacao o melhor caminho e refazer o login.",
        actions: [{ kind: "navigate", label: "Abrir conta", value: createDashboardTabUrl("profile") }],
      };
    }

    return {
      content:
        "Se voce estiver com problema para entrar, confira email e senha e use a tela de recuperacao se necessario. Depois do login, o acesso ao painel e liberado automaticamente.",
      actions: [
        { kind: "navigate", label: "Entrar", value: "/login" },
        { kind: "navigate", label: "Recuperar senha", value: "/reset-password" },
      ],
    };
  }

  return {
    content:
      "Posso te ajudar com deposito, saque, investimentos, extrato, conta, login ou administracao. Se preferir, toque em uma das acoes abaixo para eu te levar ao lugar certo.",
    actions: getGenericActions(context),
  };
};
