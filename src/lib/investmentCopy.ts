import { normalizeInvestmentName } from "@/lib/catalogNames";

const investmentDescriptionByName: Record<string, string> = {
  "Tesouro Selic":
    "Titulo publico pos-fixado muito usado para reserva de emergencia e caixa de curto prazo, com liquidez e risco soberano.",
  "CDB Liquidez Diaria":
    "Produto bancario de renda fixa usado por quem busca previsibilidade, liquidez diaria e rendimento atrelado ao CDI.",
  "LCI / LCA Isentas":
    "Titulos de renda fixa isentos de Imposto de Renda para pessoa fisica, normalmente usados em horizontes de medio prazo.",
  "Debenture Incentivada":
    "Titulo de credito privado emitido por empresas, com foco em prazo maior e isencao de IR nas versoes incentivadas.",
  "Fundo Imobiliario (FII)":
    "Cota negociada em bolsa com exposicao a imoveis e recebiveis, usada por quem busca renda recorrente e diversificacao.",
  "ETF Internacional":
    "Fundo listado que replica indices e facilita acesso a carteiras amplas e exposicao global com um unico ativo.",
  "BDR Global":
    "Recibo negociado na bolsa brasileira que permite acessar empresas estrangeiras sem abrir conta fora do pais.",
  "Fundo Multimercado":
    "Fundo com estrategia flexivel que combina renda fixa e variavel, gerido de acordo com a tese do gestor.",
};

const sectorFallbackDescription: Record<string, string> = {
  "Reserva e liquidez":
    "Produto voltado a objetivos de curto prazo, com prioridade para liquidez e preservacao de capital.",
  "Renda fixa":
    "Produto com retorno contratado ou indexado, usado para previsibilidade e composicao da parcela conservadora da carteira.",
  "Renda fixa isenta":
    "Produto de renda fixa com beneficio tributario para pessoa fisica, geralmente usado em prazos maiores.",
  "Credito privado":
    "Produto de renda fixa corporativa que exige leitura de prazo, emissor e risco da operacao.",
  "Fundos imobiliarios":
    "Ativo de bolsa com exposicao ao mercado imobiliario, usado para diversificacao e distribuicoes recorrentes.",
  ETFs:
    "Fundo listado em bolsa que replica indices e facilita diversificacao com baixo custo operacional.",
  "Exposicao internacional":
    "Produto usado para acessar empresas e mercados de fora, ampliando a diversificacao geografica da carteira.",
  Fundos:
    "Produto gerido profissionalmente, com composicao variada entre classes de ativos e estrategia definida pelo gestor.",
};

export const getInvestmentDescription = (
  name?: string | null,
  sector?: string | null,
  currentDescription?: string | null
) => {
  const normalizedName = normalizeInvestmentName(name);
  const canonicalDescription = investmentDescriptionByName[normalizedName];

  if (canonicalDescription) {
    return canonicalDescription;
  }

  const trimmedDescription = currentDescription?.trim();

  if (trimmedDescription) {
    return trimmedDescription;
  }

  return (
    sectorFallbackDescription[sector || ""] ||
    "Produto de investimento com liquidez, risco e potencial de retorno que devem ser avaliados antes da alocacao."
  );
};
