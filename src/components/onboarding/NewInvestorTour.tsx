import { useEffect, useState } from "react";
import { ArrowLeft, ArrowRight, CheckCircle2, Loader2, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import type { CompanyOpportunity } from "@/lib/companies";
import {
  createEmptyOnboardingAnswers,
  getAnswerLabel,
  getInvestmentRecommendation,
  hasOnboardingAnswer,
  isOnboardingComplete,
  onboardingSteps,
  type InvestorProfileAnswers,
} from "@/lib/onboarding";
import {
  getProfileOnboardingSchemaMessage,
  isMissingSchemaError,
  markProfileOnboardingSchemaMissing,
} from "@/lib/profileOnboardingSchema";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";

const fmt = (value: number) =>
  value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

type TourProfile = Partial<InvestorProfileAnswers> & {
  full_name?: string | null;
};

interface NewInvestorTourProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  userId: string;
  profile: TourProfile | null;
  canPersistInvestorProfile: boolean;
  availableCompanies: CompanyOpportunity[];
  onCompleted: () => Promise<void> | void;
  onRetrySchema: () => Promise<void> | void;
  onExploreRecommendation: () => void;
}

const getInitialAnswers = (profile: TourProfile | null): InvestorProfileAnswers => ({
  ...createEmptyOnboardingAnswers(),
  profession: profile?.profession ?? null,
  monthly_income_range: profile?.monthly_income_range ?? null,
  investment_experience: profile?.investment_experience ?? null,
  investment_goal: profile?.investment_goal ?? null,
  investment_horizon: profile?.investment_horizon ?? null,
  risk_appetite: profile?.risk_appetite ?? null,
  preferred_sector: profile?.preferred_sector ?? null,
  planned_ticket_range: profile?.planned_ticket_range ?? null,
  onboarding_completed_at: profile?.onboarding_completed_at ?? null,
});

const getFirstIncompleteStep = (answers: InvestorProfileAnswers) => {
  const index = onboardingSteps.findIndex((step) =>
    !hasOnboardingAnswer(answers[step.key])
  );
  return index === -1 ? 0 : index;
};

const NewInvestorTour = ({
  open,
  onOpenChange,
  userId,
  profile,
  canPersistInvestorProfile,
  availableCompanies,
  onCompleted,
  onRetrySchema,
  onExploreRecommendation,
}: NewInvestorTourProps) => {
  const [stepIndex, setStepIndex] = useState(0);
  const [answers, setAnswers] = useState<InvestorProfileAnswers>(
    createEmptyOnboardingAnswers()
  );
  const [saving, setSaving] = useState(false);
  const [showSummary, setShowSummary] = useState(false);
  const [retryingSchema, setRetryingSchema] = useState(false);

  useEffect(() => {
    if (!open) {
      return;
    }

    const initialAnswers = getInitialAnswers(profile);
    setAnswers(initialAnswers);
    setStepIndex(
      isOnboardingComplete(profile) ? 0 : getFirstIncompleteStep(initialAnswers)
    );
    setShowSummary(false);
  }, [open, profile]);

  const currentStep = onboardingSteps[stepIndex];
  const currentValue = currentStep ? answers[currentStep.key] ?? "" : "";
  const progressValue = ((stepIndex + 1) / onboardingSteps.length) * 100;
  const recommendation = getInvestmentRecommendation(availableCompanies, answers);
  const canContinue = hasOnboardingAnswer(currentValue);

  const handleSelect = (value: string) => {
    setAnswers((current) => ({
      ...current,
      [currentStep.key]: value,
    }));
  };

  const handleTextChange = (value: string) => {
    setAnswers((current) => ({
      ...current,
      [currentStep.key]: value,
    }));
  };

  const handleNext = async () => {
    if (!canContinue) {
      return;
    }

    if (stepIndex < onboardingSteps.length - 1) {
      setStepIndex((current) => current + 1);
      return;
    }

    setSaving(true);

    const payload: InvestorProfileAnswers = {
      ...answers,
      onboarding_completed_at: new Date().toISOString(),
    };

    const { error } = await supabase
      .from("profiles")
      .update(payload)
      .eq("user_id", userId);

    setSaving(false);

    if (error) {
      if (isMissingSchemaError(error)) {
        markProfileOnboardingSchemaMissing();
        toast.error(getProfileOnboardingSchemaMessage());
        await onCompleted();
        onOpenChange(false);
        return;
      }

      toast.error(error.message || "Nao foi possivel salvar seu perfil.");
      return;
    }

    setAnswers(payload);
    setShowSummary(true);
    toast.success("Perfil investidor atualizado.");
    await onCompleted();
  };

  const handleBack = () => {
    if (stepIndex === 0) {
      return;
    }

    setStepIndex((current) => current - 1);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] max-w-3xl overflow-y-auto rounded-[28px] border-none bg-[linear-gradient(180deg,#f8fbff,#ffffff)] p-0 shadow-[0_32px_90px_rgba(15,23,42,0.2)]">
        <div className="border-b border-slate-200 bg-[linear-gradient(135deg,#0f172a,#2563eb)] px-6 py-6 text-white sm:px-8">
          <DialogHeader className="space-y-3 text-left">
            <div className="inline-flex w-fit items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs uppercase tracking-[0.18em] text-blue-100">
              <Sparkles className="h-3.5 w-3.5" />
              Perfil do investidor
            </div>
            <DialogTitle className="font-display text-2xl font-bold sm:text-3xl">
              {showSummary
                ? "Perfil concluido"
                : `Vamos montar seu perfil, ${profile?.full_name || "investidor"}`}
            </DialogTitle>
            <DialogDescription className="max-w-2xl text-sm text-blue-100/80">
              {showSummary
                ? "Suas respostas foram salvas. Agora o app consegue personalizar melhor as sugestoes e o acompanhamento."
                : "Leva menos de 1 minuto. Vamos entender seu momento financeiro, seu objetivo e sua tolerancia a risco."}
            </DialogDescription>
          </DialogHeader>
        </div>

        <div className="px-6 py-6 sm:px-8 sm:py-8">
          {!canPersistInvestorProfile ? (
            <div className="space-y-6">
              <div className="rounded-[28px] border border-amber-200 bg-amber-50/80 p-6">
                <p className="text-xs uppercase tracking-[0.18em] text-amber-700/80">
                  Configuracao pendente
                </p>
                <h3 className="mt-3 font-display text-2xl font-bold text-slate-950">
                  Ainda nao foi possivel carregar este formulario
                </h3>
                <p className="mt-3 text-sm leading-relaxed text-slate-600">
                  {getProfileOnboardingSchemaMessage()}
                </p>
              </div>

              <div className="flex justify-end">
                <div className="flex gap-3">
                  <Button
                    variant="outline"
                    size="lg"
                    className="rounded-full"
                    onClick={() => onOpenChange(false)}
                  >
                    Fechar
                  </Button>
                  <Button
                    variant="hero"
                    size="lg"
                    className="rounded-full bg-[linear-gradient(135deg,#0f172a,#2563eb)]"
                    onClick={async () => {
                      setRetryingSchema(true);
                      await onRetrySchema();
                      setRetryingSchema(false);
                    }}
                    disabled={retryingSchema}
                  >
                    {retryingSchema ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      "Tentar novamente"
                    )}
                  </Button>
                </div>
              </div>
            </div>
          ) : showSummary ? (
            <div className="space-y-6">
              <div className="grid gap-4 rounded-[28px] border border-emerald-100 bg-emerald-50/70 p-5 sm:grid-cols-[0.72fr_1.28fr]">
                <div>
                  <p className="text-xs uppercase tracking-[0.18em] text-emerald-700/80">
                    Resumo do perfil
                  </p>
                  <div className="mt-4 space-y-2">
                    <div className="inline-flex items-center gap-2 rounded-full bg-white px-3 py-1 text-xs font-medium text-slate-700">
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                      {answers.profession || "Profissao nao informada"}
                    </div>
                    <div className="inline-flex items-center gap-2 rounded-full bg-white px-3 py-1 text-xs font-medium text-slate-700">
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                      {getAnswerLabel(
                        "monthly_income_range",
                        answers.monthly_income_range
                      )}
                    </div>
                    <div className="inline-flex items-center gap-2 rounded-full bg-white px-3 py-1 text-xs font-medium text-slate-700">
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                      {getAnswerLabel(
                        "investment_goal",
                        answers.investment_goal
                      )}
                    </div>
                    <div className="inline-flex items-center gap-2 rounded-full bg-white px-3 py-1 text-xs font-medium text-slate-700">
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                      {getAnswerLabel(
                        "risk_appetite",
                        answers.risk_appetite
                      )}
                    </div>
                    <div className="inline-flex items-center gap-2 rounded-full bg-white px-3 py-1 text-xs font-medium text-slate-700">
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                      {getAnswerLabel(
                        "planned_ticket_range",
                        answers.planned_ticket_range
                      )}
                    </div>
                  </div>
                </div>

                <div className="rounded-[24px] border border-white/80 bg-white p-5">
                  <p className="text-xs uppercase tracking-[0.18em] text-slate-500">
                    Oportunidade com melhor encaixe agora
                  </p>
                  {recommendation ? (
                    <>
                      <h3 className="mt-3 font-display text-2xl font-bold text-slate-950">
                        {recommendation.company.name}
                      </h3>
                      <p className="mt-1 text-sm text-slate-500">
                        {recommendation.company.sector}
                      </p>
                      <p className="mt-4 text-sm leading-relaxed text-slate-600">
                        {recommendation.reason}
                      </p>
                      <div className="mt-5 grid gap-3 sm:grid-cols-2">
                        <div className="rounded-2xl bg-slate-50 p-4">
                          <p className="text-xs text-slate-500">Entrada minima</p>
                          <p className="mt-2 font-display text-lg font-bold text-slate-950">
                            {fmt(Number(recommendation.company.min_investment))}
                          </p>
                        </div>
                        <div className="rounded-2xl bg-slate-50 p-4">
                          <p className="text-xs text-slate-500">Rendimento diario</p>
                          <p className="mt-2 font-display text-lg font-bold text-emerald-600">
                            {recommendation.company.daily_yield_percent.toLocaleString(
                              "pt-BR",
                              {
                                minimumFractionDigits: 2,
                                maximumFractionDigits: 2,
                              }
                            )}
                            %
                          </p>
                        </div>
                      </div>
                    </>
                  ) : (
                    <p className="mt-3 text-sm text-slate-500">
                      Ainda nao ha oportunidades disponiveis para gerar uma sugestao agora.
                    </p>
                  )}
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <Button
                  variant="outline"
                  size="lg"
                  className="rounded-full"
                  onClick={() => onOpenChange(false)}
                >
                  Fechar e continuar
                </Button>
                <Button
                  variant="hero"
                  size="lg"
                  className="rounded-full bg-[linear-gradient(135deg,#0f172a,#2563eb)]"
                  onClick={() => {
                    onOpenChange(false);
                    onExploreRecommendation();
                  }}
                >
                  Ver sugestao
                </Button>
              </div>
            </div>
          ) : (
            <div className="space-y-6">
              <div>
                <div className="mb-3 flex items-center justify-between text-xs uppercase tracking-[0.18em] text-slate-500">
                  <span>
                    Etapa {stepIndex + 1} de {onboardingSteps.length}
                  </span>
                  <span>{Math.round(progressValue)}%</span>
                </div>
                <Progress value={progressValue} className="h-2 bg-slate-200" />
              </div>

              <div className="rounded-[28px] border border-slate-200 bg-white p-6 shadow-[0_18px_40px_rgba(15,23,42,0.05)]">
                <p className="text-xs uppercase tracking-[0.18em] text-slate-500">
                  {currentStep.title}
                </p>
                <h3 className="mt-3 font-display text-2xl font-bold text-slate-950">
                  {currentStep.description}
                </h3>

                <div className="mt-6 grid gap-3">
                  {currentStep.input === "text" ? (
                    <div className="rounded-[24px] border border-slate-200 bg-slate-50/80 p-5">
                      <Input
                        value={currentValue}
                        onChange={(event) => handleTextChange(event.target.value)}
                        placeholder={currentStep.placeholder}
                        maxLength={currentStep.maxLength}
                        className="h-12 rounded-2xl border-slate-200 bg-white text-base shadow-none placeholder:text-slate-400"
                      />
                      {currentStep.helperText ? (
                        <p className="mt-3 text-sm text-slate-500">
                          {currentStep.helperText}
                        </p>
                      ) : null}
                    </div>
                  ) : (
                    currentStep.options.map((option) => {
                      const selected = answers[currentStep.key] === option.value;
                      return (
                        <button
                          key={option.value}
                          type="button"
                          onClick={() => handleSelect(option.value)}
                          className={`rounded-[24px] border px-5 py-4 text-left transition ${
                            selected
                              ? "border-blue-500 bg-blue-50 shadow-[0_10px_30px_rgba(37,99,235,0.12)]"
                              : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50"
                          }`}
                        >
                          <div className="flex items-start justify-between gap-4">
                            <div>
                              <p className="font-medium text-slate-950">
                                {option.label}
                              </p>
                              <p className="mt-1 text-sm leading-relaxed text-slate-500">
                                {option.description}
                              </p>
                            </div>
                            <div
                              className={`mt-1 h-5 w-5 rounded-full border ${
                                selected
                                  ? "border-blue-600 bg-blue-600 shadow-[0_0_0_4px_rgba(59,130,246,0.15)]"
                                  : "border-slate-300"
                              }`}
                            />
                          </div>
                        </button>
                      );
                    })
                  )}
                </div>
              </div>

              <div className="rounded-[24px] border border-slate-200 bg-slate-50/80 p-5">
                <p className="text-xs uppercase tracking-[0.18em] text-slate-500">
                  Resumo parcial
                </p>
                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  <div className="rounded-2xl bg-white p-4">
                    <p className="text-xs text-slate-500">Profissao</p>
                    <p className="mt-2 font-medium text-slate-950">
                      {answers.profession || "Nao respondido"}
                    </p>
                  </div>
                  <div className="rounded-2xl bg-white p-4">
                    <p className="text-xs text-slate-500">Renda media mensal</p>
                    <p className="mt-2 font-medium text-slate-950">
                      {getAnswerLabel(
                        "monthly_income_range",
                        answers.monthly_income_range
                      )}
                    </p>
                  </div>
                  <div className="rounded-2xl bg-white p-4">
                    <p className="text-xs text-slate-500">Objetivo</p>
                    <p className="mt-2 font-medium text-slate-950">
                      {getAnswerLabel("investment_goal", answers.investment_goal)}
                    </p>
                  </div>
                  <div className="rounded-2xl bg-white p-4">
                    <p className="text-xs text-slate-500">Risco</p>
                    <p className="mt-2 font-medium text-slate-950">
                      {getAnswerLabel("risk_appetite", answers.risk_appetite)}
                    </p>
                  </div>
                </div>
              </div>

              <div className="flex flex-col gap-3 sm:flex-row sm:justify-between">
                <Button
                  variant="ghost"
                  className="rounded-full text-slate-500"
                  onClick={() => onOpenChange(false)}
                >
                  Continuar depois
                </Button>
                <div className="flex gap-3">
                  <Button
                    variant="outline"
                    className="rounded-full"
                    onClick={handleBack}
                    disabled={stepIndex === 0}
                  >
                    <ArrowLeft className="h-4 w-4" />
                    Voltar
                  </Button>
                  <Button
                    variant="hero"
                    className="rounded-full bg-[linear-gradient(135deg,#0f172a,#2563eb)]"
                    onClick={() => void handleNext()}
                    disabled={!canContinue || saving}
                  >
                    {saving ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : stepIndex === onboardingSteps.length - 1 ? (
                      "Concluir perfil"
                    ) : (
                      <>
                        Continuar
                        <ArrowRight className="h-4 w-4" />
                      </>
                    )}
                  </Button>
                </div>
              </div>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default NewInvestorTour;
