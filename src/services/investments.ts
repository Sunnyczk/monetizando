import { invokeAuthenticatedEdgeFunction } from "@/lib/edgeFunctions";

type SafeInvestResponse = {
  investmentId: string;
};

const isSafeInvestResponse = (value: unknown): value is SafeInvestResponse =>
  typeof value === "object" &&
  value !== null &&
  "investmentId" in value &&
  typeof value.investmentId === "string";

export async function confirmInvestment(companyId: string, amount: number) {
  const result = await invokeAuthenticatedEdgeFunction<SafeInvestResponse>({
    functionName: "safe-invest",
    body: {
      companyId,
      amount,
    },
    fallbackMessage: "Erro ao confirmar investimento",
    invalidSessionMessage:
      "Nao foi possivel validar sua sessao para confirmar o investimento. Atualize a pagina e tente novamente.",
    emptyResponseMessage: "Resposta vazia ao confirmar investimento",
    isData: isSafeInvestResponse,
  });

  return result.investmentId;
}
