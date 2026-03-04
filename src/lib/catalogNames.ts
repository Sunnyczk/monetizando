const legacyInvestmentNameMap: Record<string, string> = {
  "Atlas Pay": "Tesouro Selic",
  "Atlas Renda Prime": "Tesouro Selic",
  "Verde Mercado": "CDB Liquidez Diaria",
  "Verde Consumo Plus": "CDB Liquidez Diaria",
  "Rota Cloud": "LCI / LCA Isentas",
  "Rota Log Alpha": "LCI / LCA Isentas",
  "Clinica Prisma": "Debenture Incentivada",
  "Prisma Saude Income": "Debenture Incentivada",
  "Campo Vivo": "Fundo Imobiliario (FII)",
  "Campo Agro Valor": "Fundo Imobiliario (FII)",
  "Viva Studio": "ETF Internacional",
  "Viva Performance Yield": "ETF Internacional",
  "Lume Solar": "BDR Global",
  "Lume Solar Renda": "BDR Global",
  "Mira Educacao": "Fundo Multimercado",
  "Mira Educacao Growth": "Fundo Multimercado",
};

export const normalizeInvestmentName = (name?: string | null) => {
  const trimmedName = name?.trim();

  if (!trimmedName) {
    return "Investimento";
  }

  return legacyInvestmentNameMap[trimmedName] || trimmedName;
};

export const isLegacyInvestmentName = (name?: string | null) => {
  const trimmedName = name?.trim();
  return Boolean(trimmedName && legacyInvestmentNameMap[trimmedName]);
};

export const getCanonicalInvestmentNames = () =>
  Array.from(new Set(Object.values(legacyInvestmentNameMap)));
