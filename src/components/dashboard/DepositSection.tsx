import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  AlertCircle,
  ArrowUpToLine,
  CheckCircle2,
  Copy,
  CreditCard,
  ExternalLink,
  Loader2,
  Shield,
  Sparkles,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import {
  formatPixCountdown,
  isValidCpfCnpj,
  MIN_PIX_DEPOSIT_AMOUNT,
  onlyDigits,
} from "@/lib/pix";
import { asaasService } from "@/services/asaas";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";

const fmt = (value: number) =>
  value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

const toQrImageSrc = (encodedImage: string) =>
  encodedImage.startsWith("data:")
    ? encodedImage
    : `data:image/png;base64,${encodedImage}`;

interface Props {
  userId: string;
  onSuccess: () => void;
}

type PaymentMethod = "pix" | "credit_card";

const quickAmounts = [500, 1000, 5000];

const paymentMethodContent: Record<
  PaymentMethod,
  {
    badge: string;
    title: string;
    description: string;
    cta: string;
    successToast: string;
    errorMessage: string;
    infoText: string;
  }
> = {
  pix: {
    badge: "Credito instantaneo",
    title: "Saldo para investir",
    description: "Gere um QR Code e acompanhe a confirmacao automatica do deposito.",
    cta: "Gerar dados de pagamento",
    successToast: "PIX gerado com sucesso.",
    errorMessage: "Erro ao gerar PIX",
    infoText:
      "O deposito fica pendente ate a confirmacao do pagamento via webhook.",
  },
  credit_card: {
    badge: "Checkout seguro",
    title: "Pague com cartao",
    description:
      "Abra a cobranca segura da Asaas para finalizar com cartao de credito.",
    cta: "Continuar para checkout",
    successToast: "Checkout com cartao liberado.",
    errorMessage: "Erro ao gerar checkout com cartao",
    infoText:
      "Os dados do cartao sao preenchidos no ambiente seguro da Asaas e a confirmacao continua automatica.",
  },
};

const DepositSection = ({ userId: _userId, onSuccess: _onSuccess }: Props) => {
  const { user } = useAuth();
  const [step, setStep] = useState<"amount" | "payment" | "error">("amount");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("pix");
  const [amount, setAmount] = useState("");
  const [cpfCnpj, setCpfCnpj] = useState("");
  const [loading, setLoading] = useState(false);
  const [refCode, setRefCode] = useState("");
  const [qrCodeImage, setQrCodeImage] = useState("");
  const [pixPayload, setPixPayload] = useState("");
  const [invoiceUrl, setInvoiceUrl] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [expiryTime, setExpiryTime] = useState<Date | null>(null);
  const [activeDepositId, setActiveDepositId] = useState<string | null>(null);
  const [activePaymentId, setActivePaymentId] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());

  const value = Number.parseFloat(amount);
  const hasValidDocument = isValidCpfCnpj(cpfCnpj);
  const hasValidAmount =
    !Number.isNaN(value) && value >= MIN_PIX_DEPOSIT_AMOUNT;
  const isValid = hasValidAmount && hasValidDocument;
  const timeRemaining = formatPixCountdown(expiryTime, now);

  useEffect(() => {
    if (!expiryTime) {
      return undefined;
    }

    setNow(Date.now());

    const timer = window.setInterval(() => {
      setNow(Date.now());
    }, 1_000);

    return () => window.clearInterval(timer);
  }, [expiryTime]);

  const clearActiveFlow = () => {
    setActiveDepositId(null);
    setActivePaymentId(null);
    setRefCode("");
    setQrCodeImage("");
    setPixPayload("");
    setInvoiceUrl("");
    setExpiryTime(null);
    setErrorMessage("");
  };

  const reset = () => {
    clearActiveFlow();
    setStep("amount");
  };

  const handleMethodChange = (nextMethod: PaymentMethod) => {
    if (loading || paymentMethod === nextMethod) {
      return;
    }

    setPaymentMethod(nextMethod);
    clearActiveFlow();
    setStep("amount");
  };

  const handleGenerate = async () => {
    if (!user?.email) {
      toast.error("Email nao encontrado. Tente fazer login novamente.");
      return;
    }

    if (loading) {
      return;
    }

    setLoading(true);
    setErrorMessage("");
    const currentMethod = paymentMethod;

    try {
      let depositId = activeDepositId;

      if (!depositId) {
        const { data: depositData, error: dbError } = await supabase.rpc(
          "safe_deposit",
          { _amount: value }
        );

        if (dbError) {
          throw new Error(dbError.message || "Erro ao criar deposito");
        }

        if (!depositData) {
          throw new Error("Resposta vazia ao criar deposito");
        }

        depositId = depositData;
        setActiveDepositId(depositData);
      }

      if (currentMethod === "pix") {
        let paymentId = activePaymentId;

        if (!paymentId) {
          const pixPayment = await asaasService.createPixPayment(
            user.email,
            onlyDigits(cpfCnpj),
            value,
            "Deposito MONETIZE",
            depositId
          );

          paymentId = pixPayment.id;
          setActivePaymentId(pixPayment.id);
          setRefCode(pixPayment.referenceCode || depositId);
        }

        const qrCodeData = await asaasService.getPixQRCode(paymentId);

        setQrCodeImage(toQrImageSrc(qrCodeData.encodedImage));
        setPixPayload(qrCodeData.payload);
        setInvoiceUrl("");
        setExpiryTime(new Date(qrCodeData.expirationDate));
        setNow(Date.now());
        setStep("payment");
      } else {
        const cardPayment = await asaasService.createCreditCardPayment(
          user.email,
          onlyDigits(cpfCnpj),
          value,
          "Deposito MONETIZE",
          depositId
        );

        setActivePaymentId(cardPayment.id);
        setRefCode(cardPayment.referenceCode || depositId);
        setInvoiceUrl(cardPayment.invoiceUrl || "");
        setQrCodeImage("");
        setPixPayload("");
        setExpiryTime(null);
        setNow(Date.now());
        setStep("payment");
      }

      toast.success(paymentMethodContent[currentMethod].successToast);
    } catch (error) {
      let message = paymentMethodContent[currentMethod].errorMessage;

      if (error instanceof TypeError && error.message.includes("Failed to fetch")) {
        message =
          "Erro de conexao com a API. Verifique sua internet e tente novamente.";
      } else if (error instanceof Error) {
        message = error.message;
      }

      console.error("[DepositSection] Erro:", error);
      setErrorMessage(message);
      setStep("error");
      toast.error(message);
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = async (text: string) => {
    await navigator.clipboard.writeText(text);
    toast.success("Copiado.");
  };

  const handleAlreadyPaid = () => {
    toast.info("Pagamento aguardando confirmacao automatica.");
  };

  const handleOpenCheckout = () => {
    if (!invoiceUrl) {
      toast.error("Link do checkout indisponivel.");
      return;
    }

    window.open(invoiceUrl, "_blank", "noopener,noreferrer");
  };

  return (
    <div className="rounded-[32px] border border-white/70 bg-white/80 p-6 shadow-[0_24px_60px_rgba(15,23,42,0.08)] backdrop-blur-xl sm:p-8">
      <div className="mb-6 flex items-center gap-3">
        <div
          className={`flex h-12 w-12 items-center justify-center rounded-2xl ${
            paymentMethod === "pix"
              ? "bg-[linear-gradient(135deg,#dbeafe,#eff6ff)] text-blue-700"
              : "bg-[linear-gradient(135deg,#ffedd5,#fff7ed)] text-orange-700"
          }`}
        >
          {paymentMethod === "pix" ? (
            <ArrowUpToLine className="h-5 w-5" />
          ) : (
            <CreditCard className="h-5 w-5" />
          )}
        </div>
        <div>
          <h3 className="font-display text-lg font-semibold text-slate-950">
            Depositar saldo
          </h3>
          <p className="text-xs uppercase tracking-[0.18em] text-slate-500">
            Entrada minima de R$ 100
          </p>
        </div>
      </div>

      <div className="mb-4 grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => handleMethodChange("pix")}
          disabled={loading}
          className={`flex items-center justify-center gap-2 rounded-2xl border px-4 py-3 text-sm font-medium transition-all ${
            paymentMethod === "pix"
              ? "border-blue-600 bg-[linear-gradient(135deg,#0f172a,#2563eb)] text-white shadow-[0_12px_24px_rgba(37,99,235,0.18)]"
              : "border-slate-200 bg-white text-slate-500 hover:border-blue-200 hover:text-slate-950"
          }`}
        >
          <ArrowUpToLine className="h-4 w-4" />
          PIX
        </button>
        <button
          type="button"
          onClick={() => handleMethodChange("credit_card")}
          disabled={loading}
          className={`flex items-center justify-center gap-2 rounded-2xl border px-4 py-3 text-sm font-medium transition-all ${
            paymentMethod === "credit_card"
              ? "border-orange-500 bg-[linear-gradient(135deg,#7c2d12,#ea580c)] text-white shadow-[0_12px_24px_rgba(234,88,12,0.18)]"
              : "border-slate-200 bg-white text-slate-500 hover:border-orange-200 hover:text-slate-950"
          }`}
        >
          <CreditCard className="h-4 w-4" />
          Cartao
        </button>
      </div>

      <div
        className={`mb-6 rounded-[28px] p-5 ${
          paymentMethod === "pix"
            ? "border border-blue-100 bg-[linear-gradient(135deg,#eff6ff,#ffffff)]"
            : "border border-orange-100 bg-[linear-gradient(135deg,#fff7ed,#ffffff)]"
        }`}
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <p
              className={`text-[11px] uppercase tracking-[0.18em] ${
                paymentMethod === "pix"
                  ? "text-blue-600/80"
                  : "text-orange-600/80"
              }`}
            >
              {paymentMethodContent[paymentMethod].badge}
            </p>
            <p className="mt-2 font-display text-2xl font-bold text-slate-950">
              {paymentMethodContent[paymentMethod].title}
            </p>
            <p className="mt-2 text-sm leading-relaxed text-slate-500">
              {paymentMethodContent[paymentMethod].description}
            </p>
          </div>
          <div
            className={`rounded-2xl bg-white/80 p-3 shadow-sm ${
              paymentMethod === "pix" ? "text-blue-700" : "text-orange-700"
            }`}
          >
            {paymentMethod === "pix" ? (
              <Sparkles className="h-5 w-5" />
            ) : (
              <CreditCard className="h-5 w-5" />
            )}
          </div>
        </div>
      </div>

      <AnimatePresence mode="wait">
        {step === "amount" && (
          <motion.div
            key="amount"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="space-y-5"
          >
            <div>
              <label className="mb-2 block text-sm font-medium text-slate-900">
                Valor do deposito
              </label>
              <Input
                type="number"
                value={amount}
                onChange={(event) => setAmount(event.target.value)}
                placeholder="R$ 0,00"
                className="h-12 rounded-2xl border-slate-200 bg-slate-50/80"
                min={MIN_PIX_DEPOSIT_AMOUNT}
                disabled={loading}
              />
              {amount && !hasValidAmount && (
                <p className="mt-1 text-xs text-destructive">
                  Valor minimo: R$ 100,00
                </p>
              )}
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium text-slate-900">
                CPF ou CNPJ do pagador
              </label>
              <Input
                type="text"
                value={cpfCnpj}
                onChange={(event) => setCpfCnpj(event.target.value)}
                placeholder="Somente numeros"
                className="h-12 rounded-2xl border-slate-200 bg-slate-50/80"
                inputMode="numeric"
                disabled={loading}
              />
              {cpfCnpj && !hasValidDocument && (
                <p className="mt-1 text-xs text-destructive">
                  Informe um CPF ou CNPJ valido.
                </p>
              )}
            </div>

            <div className="grid grid-cols-3 gap-2">
              {quickAmounts.map((quickAmount) => (
                <button
                  key={quickAmount}
                  type="button"
                  onClick={() => setAmount(String(quickAmount))}
                  disabled={loading}
                  className={`rounded-2xl border px-3 py-3 text-sm font-medium transition-all ${
                    amount === String(quickAmount)
                      ? "border-blue-600 bg-[linear-gradient(135deg,#0f172a,#2563eb)] text-white shadow-[0_12px_24px_rgba(37,99,235,0.18)]"
                      : "border-slate-200 bg-white text-slate-500 hover:border-blue-200 hover:text-slate-950"
                  }`}
                >
                  {fmt(quickAmount)}
                </button>
              ))}
            </div>

            <div className="rounded-[24px] border border-slate-200 bg-slate-50/80 p-4">
              <div className="flex items-start gap-3">
                <div className="rounded-2xl bg-white p-2.5 text-slate-600 shadow-sm">
                  <Shield className="h-4 w-4" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-slate-900">
                    Ambiente protegido
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-slate-500">
                    {paymentMethodContent[paymentMethod].infoText}
                  </p>
                </div>
              </div>
            </div>

            <Button
              variant="hero"
              size="lg"
              className={`w-full rounded-full ${
                paymentMethod === "pix"
                  ? "bg-[linear-gradient(135deg,#0f172a,#2563eb)]"
                  : "bg-[linear-gradient(135deg,#7c2d12,#ea580c)]"
              }`}
              disabled={!isValid || loading}
              onClick={handleGenerate}
            >
              {loading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                paymentMethodContent[paymentMethod].cta
              )}
            </Button>
          </motion.div>
        )}

        {step === "payment" && (
          <motion.div
            key={`payment-${paymentMethod}`}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="space-y-4"
          >
            {paymentMethod === "pix" ? (
              <>
                <div className="rounded-[28px] border border-blue-100 bg-[linear-gradient(135deg,#eff6ff,#ffffff)] p-5 text-center">
                  {qrCodeImage ? (
                    <div className="mx-auto mb-4 flex h-48 w-48 items-center justify-center overflow-hidden rounded-[24px] border border-slate-200 bg-white">
                      <img
                        src={qrCodeImage}
                        alt="PIX QR Code"
                        className="h-full w-full object-cover"
                      />
                    </div>
                  ) : (
                    <div className="mx-auto mb-4 flex h-48 w-48 items-center justify-center rounded-[24px] border border-slate-200 bg-white">
                      <Loader2 className="h-8 w-8 animate-spin text-blue-400" />
                    </div>
                  )}
                  <p className="font-display text-3xl font-bold text-slate-950">
                    {fmt(value)}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    Escaneie o QR Code ou use o codigo abaixo
                  </p>
                  {expiryTime && (
                    <p
                      className={`mt-2 text-xs ${
                        timeRemaining === "expirado"
                          ? "text-destructive"
                          : "text-amber-600"
                      }`}
                    >
                      Expira em: {timeRemaining}
                    </p>
                  )}
                </div>

                <div className="space-y-3 rounded-[28px] border border-slate-200 bg-slate-50/80 p-4">
                  {pixPayload && (
                    <div>
                      <p className="mb-1 text-xs text-slate-500">Pix copia e cola</p>
                      <div className="flex items-center gap-2">
                        <code className="flex-1 break-all rounded-2xl border border-slate-200 bg-white px-3 py-2 text-xs font-mono">
                          {pixPayload}
                        </code>
                        <Button
                          variant="outline"
                          size="sm"
                          className="rounded-2xl"
                          onClick={() => handleCopy(pixPayload)}
                        >
                          <Copy className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </div>
                  )}

                  <div className="border-t border-slate-200/80 pt-3">
                    <p className="mb-1 text-xs text-slate-500">Codigo de referencia</p>
                    <div className="flex items-center gap-2">
                      <code className="flex-1 rounded-2xl border border-slate-200 bg-white px-3 py-2 text-sm font-mono font-bold text-blue-700">
                        {refCode}
                      </code>
                      <Button
                        variant="outline"
                        size="sm"
                        className="rounded-2xl"
                        onClick={() => handleCopy(refCode)}
                      >
                        <Copy className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                </div>

                <div className="rounded-[24px] border border-emerald-200 bg-[linear-gradient(135deg,#ecfdf5,#ffffff)] p-4 text-xs text-slate-600">
                  <p>
                    <strong className="text-slate-900">Como funciona:</strong>
                  </p>
                  <ul className="mt-2 space-y-1">
                    <li>Escaneie o QR Code no app do banco</li>
                    <li>Ou copie o codigo Pix e cole manualmente</li>
                    <li>A confirmacao acontece automaticamente quando o pagamento cair</li>
                  </ul>
                </div>

                <div className="flex gap-3">
                  <Button
                    variant="outline"
                    className="flex-1 rounded-full"
                    onClick={reset}
                  >
                    Voltar
                  </Button>
                  <Button
                    variant="hero"
                    className="flex-1 rounded-full bg-[linear-gradient(135deg,#0f172a,#2563eb)]"
                    onClick={handleAlreadyPaid}
                  >
                    <CheckCircle2 className="mr-1 h-4 w-4" />
                    Ja paguei
                  </Button>
                </div>
              </>
            ) : (
              <>
                <div className="rounded-[28px] border border-orange-100 bg-[linear-gradient(135deg,#fff7ed,#ffffff)] p-5 text-center">
                  <div className="mx-auto mb-4 flex h-20 w-20 items-center justify-center rounded-[24px] border border-orange-100 bg-white text-orange-600">
                    <CreditCard className="h-9 w-9" />
                  </div>
                  <p className="font-display text-3xl font-bold text-slate-950">
                    {fmt(value)}
                  </p>
                  <p className="mt-2 text-sm leading-relaxed text-slate-500">
                    Abra o checkout seguro para concluir o deposito com cartao
                    de credito.
                  </p>
                </div>

                <div className="space-y-3 rounded-[28px] border border-slate-200 bg-slate-50/80 p-4">
                  {invoiceUrl && (
                    <div>
                      <p className="mb-1 text-xs text-slate-500">Link do checkout</p>
                      <div className="flex items-center gap-2">
                        <code className="flex-1 break-all rounded-2xl border border-slate-200 bg-white px-3 py-2 text-xs font-mono">
                          {invoiceUrl}
                        </code>
                        <Button
                          variant="outline"
                          size="sm"
                          className="rounded-2xl"
                          onClick={() => handleCopy(invoiceUrl)}
                        >
                          <Copy className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </div>
                  )}

                  <div className={invoiceUrl ? "border-t border-slate-200/80 pt-3" : ""}>
                    <p className="mb-1 text-xs text-slate-500">Codigo de referencia</p>
                    <div className="flex items-center gap-2">
                      <code className="flex-1 rounded-2xl border border-slate-200 bg-white px-3 py-2 text-sm font-mono font-bold text-orange-700">
                        {refCode}
                      </code>
                      <Button
                        variant="outline"
                        size="sm"
                        className="rounded-2xl"
                        onClick={() => handleCopy(refCode)}
                      >
                        <Copy className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                </div>

                <div className="rounded-[24px] border border-orange-200 bg-[linear-gradient(135deg,#fff7ed,#ffffff)] p-4 text-xs text-slate-600">
                  <p>
                    <strong className="text-slate-900">Como funciona:</strong>
                  </p>
                  <ul className="mt-2 space-y-1">
                    <li>Abra o checkout seguro da Asaas em uma nova aba</li>
                    <li>Preencha os dados do cartao diretamente no ambiente da Asaas</li>
                    <li>O saldo entra automaticamente apos a confirmacao do pagamento</li>
                  </ul>
                </div>

                <div className="flex gap-3">
                  <Button
                    variant="outline"
                    className="flex-1 rounded-full"
                    onClick={reset}
                  >
                    Voltar
                  </Button>
                  <Button
                    variant="hero"
                    className="flex-1 rounded-full bg-[linear-gradient(135deg,#7c2d12,#ea580c)]"
                    disabled={!invoiceUrl}
                    onClick={handleOpenCheckout}
                  >
                    <ExternalLink className="mr-1 h-4 w-4" />
                    Abrir checkout
                  </Button>
                </div>
              </>
            )}
          </motion.div>
        )}

        {step === "error" && (
          <motion.div
            key="error"
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="py-4 text-center"
          >
            <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-destructive/10">
              <AlertCircle className="h-8 w-8 text-destructive" />
            </div>
            <h4 className="font-display text-lg font-semibold text-slate-950">
              Erro ao gerar pagamento
            </h4>
            <p className="mt-2 text-sm text-slate-500">{errorMessage}</p>
            <div className="mt-6 flex gap-3">
              <Button
                variant="outline"
                className="flex-1 rounded-full"
                onClick={reset}
              >
                Voltar
              </Button>
              <Button
                variant="hero"
                className={`flex-1 rounded-full ${
                  paymentMethod === "pix"
                    ? "bg-[linear-gradient(135deg,#0f172a,#2563eb)]"
                    : "bg-[linear-gradient(135deg,#7c2d12,#ea580c)]"
                }`}
                disabled={loading}
                onClick={handleGenerate}
              >
                {loading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  "Tentar novamente"
                )}
              </Button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default DepositSection;
