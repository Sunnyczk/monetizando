import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  AlertTriangle,
  ArrowDownToLine,
  CheckCircle2,
  Loader2,
  ShieldCheck,
  WalletCards,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

const fmt = (value: number) =>
  value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

interface Props {
  userId: string;
  available: number;
  onSuccess: () => void;
}

const pixTypes = ["CPF", "E-mail", "Telefone", "Chave aleatoria"] as const;

const placeholders: Record<(typeof pixTypes)[number], string> = {
  CPF: "000.000.000-00",
  "E-mail": "seu@email.com",
  Telefone: "(11) 99999-9999",
  "Chave aleatoria": "Cole a chave aleatoria",
};

const WithdrawSection = ({
  userId,
  available,
  onSuccess,
}: Props) => {
  const [step, setStep] = useState<"form" | "confirm" | "done">("form");
  const [amount, setAmount] = useState("");
  const [pixKey, setPixKey] = useState("");
  const [pixType, setPixType] =
    useState<(typeof pixTypes)[number]>("CPF");
  const [loading, setLoading] = useState(false);

  const value = Number.parseFloat(amount);
  const isValid =
    Number.isFinite(value) &&
    value > 0 &&
    value <= available &&
    pixKey.trim().length >= 3;

const handleConfirm = async () => {
    if (!isValid) return;

    setLoading(true);

    try {
      const { error } = await supabase.rpc("safe_withdraw", {
        _amount: value,
        _pix_key: `${pixType}: ${pixKey.trim()}`,
      });

      if (error) {
        throw new Error(
          error.message || "Erro ao solicitar saque. Tente novamente."
        );
      }

      setStep("done");
      onSuccess();
      toast.success("Solicitacao de saque registrada.");
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "Erro ao solicitar saque. Tente novamente.";
      toast.error(message);
    } finally {
      setLoading(false);
    }
  };

  const reset = () => {
    setStep("form");
    setAmount("");
    setPixKey("");
    setPixType("CPF");
  };

  return (
    <div className="rounded-[32px] border border-white/70 bg-white/80 p-6 shadow-[0_24px_60px_rgba(15,23,42,0.08)] backdrop-blur-xl sm:p-8">
      <div className="mb-6 flex items-center gap-3">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[linear-gradient(135deg,#dcfce7,#f0fdf4)] text-emerald-700">
          <ArrowDownToLine className="h-5 w-5" />
        </div>
        <div>
          <h3 className="font-display text-lg font-semibold text-slate-950">
            Solicitar saque
          </h3>
          <p className="text-xs uppercase tracking-[0.18em] text-slate-500">
            Pix em processamento
          </p>
        </div>
      </div>

      <div className="mb-6 rounded-[28px] border border-emerald-100 bg-[linear-gradient(135deg,#ecfdf5,#ffffff)] p-5">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-[11px] uppercase tracking-[0.18em] text-emerald-600/80">
              Liquidez disponivel
            </p>
            <p className="mt-2 font-display text-2xl font-bold text-slate-950">
              {fmt(Math.max(available, 0))}
            </p>
            <p className="mt-2 text-sm leading-relaxed text-slate-500">
              Depois do envio, seu saque entra em processamento e segue o fluxo
              operacional da plataforma.
            </p>
          </div>
          <div className="rounded-2xl bg-white/80 p-3 text-emerald-700 shadow-sm">
            <WalletCards className="h-5 w-5" />
          </div>
        </div>
      </div>

      <AnimatePresence mode="wait">
        {step === "form" && (
          <motion.div
            key="form"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="space-y-5"
          >
            <div>
              <label className="mb-2 block text-sm font-medium text-slate-900">
                Valor do saque
              </label>
              <Input
                type="number"
                value={amount}
                onChange={(event) => setAmount(event.target.value)}
                placeholder="R$ 0,00"
                className="h-12 rounded-2xl border-slate-200 bg-slate-50/80"
                min={0}
              />
              {amount && value > available && (
                <p className="mt-1 text-xs text-destructive">
                  Valor excede o saldo disponivel.
                </p>
              )}
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium text-slate-900">
                Tipo de chave Pix
              </label>
              <div className="grid grid-cols-2 gap-2">
                {pixTypes.map((type) => (
                  <button
                    key={type}
                    type="button"
                    onClick={() => setPixType(type)}
                    className={`rounded-2xl border px-3 py-3 text-sm font-medium transition-all ${
                      pixType === type
                        ? "border-emerald-600 bg-[linear-gradient(135deg,#065f46,#10b981)] text-white shadow-[0_12px_24px_rgba(16,185,129,0.18)]"
                        : "border-slate-200 bg-white text-slate-500 hover:border-emerald-200 hover:text-slate-950"
                    }`}
                  >
                    {type}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium text-slate-900">
                Chave Pix
              </label>
              <Input
                value={pixKey}
                onChange={(event) => setPixKey(event.target.value)}
                placeholder={placeholders[pixType]}
                className="h-12 rounded-2xl border-slate-200 bg-slate-50/80"
              />
            </div>

            <div className="rounded-[24px] border border-slate-200 bg-slate-50/80 p-4">
              <div className="flex items-start gap-3">
                <div className="rounded-2xl bg-white p-2.5 text-slate-600 shadow-sm">
                  <ShieldCheck className="h-4 w-4" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-slate-900">
                    Etapa de validacao
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-slate-500">
                    Confira a chave antes de prosseguir. Assim que o pedido for
                    registrado, ele entra em processamento.
                  </p>
                </div>
              </div>
            </div>

            <Button
              variant="hero"
              size="lg"
              className="w-full rounded-full bg-[linear-gradient(135deg,#065f46,#10b981)]"
              disabled={!isValid || loading}
              onClick={() => setStep("confirm")}
            >
              Continuar
            </Button>
          </motion.div>
        )}

        {step === "confirm" && (
          <motion.div
            key="confirm"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="space-y-4"
          >
            <div className="rounded-[24px] border border-amber-200 bg-[linear-gradient(135deg,#fff7ed,#ffffff)] p-4">
              <div className="flex items-start gap-3">
                <div className="rounded-2xl bg-amber-100 p-2.5 text-amber-700">
                  <AlertTriangle className="h-4 w-4" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-slate-900">
                    Confirmacao final
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-slate-500">
                    Revise os dados. Depois da confirmacao, o pedido entra em
                    processamento.
                  </p>
                </div>
              </div>
            </div>

            <div className="space-y-3 rounded-[28px] border border-slate-200 bg-slate-50/80 p-4">
              <div className="flex items-center justify-between text-sm">
                <span className="text-slate-500">Valor</span>
                <span className="font-display text-lg font-bold text-emerald-700">
                  {fmt(value)}
                </span>
              </div>
              <div className="border-t border-slate-200/80 pt-3">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-slate-500">Tipo</span>
                  <span className="font-medium text-slate-900">{pixType}</span>
                </div>
              </div>
              <div className="border-t border-slate-200/80 pt-3">
                <p className="mb-1 text-xs text-slate-500">Chave informada</p>
                <code className="block break-all rounded-2xl border border-slate-200 bg-white px-3 py-2 text-xs font-mono text-slate-900">
                  {pixKey}
                </code>
              </div>
            </div>

            <div className="flex gap-3">
              <Button
                variant="outline"
                className="flex-1 rounded-full"
                onClick={() => setStep("form")}
                disabled={loading}
              >
                Voltar
              </Button>
              <Button
                variant="hero"
                className="flex-1 rounded-full bg-[linear-gradient(135deg,#065f46,#10b981)]"
                onClick={handleConfirm}
                disabled={loading}
              >
                {loading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  "Confirmar saque"
                )}
              </Button>
            </div>
          </motion.div>
        )}

        {step === "done" && (
          <motion.div
            key="done"
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="py-4 text-center"
          >
            <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-emerald-100">
              <CheckCircle2 className="h-8 w-8 text-emerald-600" />
            </div>
            <h4 className="font-display text-lg font-semibold text-slate-950">
              Saque solicitado
            </h4>
            <p className="mt-2 text-sm text-slate-500">
              Seu pedido de <strong className="text-slate-900">{fmt(value)}</strong>{" "}
              foi registrado com sucesso e agora esta em processamento.
            </p>
            <Button
              variant="outline"
              className="mt-6 rounded-full"
              onClick={reset}
            >
              Nova solicitacao
            </Button>
          </motion.div>
        )}
      </AnimatePresence>

      <p className="mt-4 text-center text-xs text-slate-400">
        Prazo minimo de liquidez: 30 dias apos o investimento.
      </p>
    </div>
  );
};

export default WithdrawSection;
