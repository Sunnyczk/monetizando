import { useState } from "react";
import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import {
  ArrowRight,
  Shield,
  BarChart3,
  Wallet,
  TrendingUp,
  Users,
  FileText,
  Zap,
  Lock,
  Eye,
  CheckCircle2,
  ChevronRight,
  ChevronDown,
  Star,
  Quote,
  Target,
  Sparkles,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import heroBg from "@/assets/hero-bg.jpg";
import accountPreviewImage from "@/assets/image.png";
import dashboardPreviewImage from "@/assets/image3.avif";
import invitePreviewImage from "@/assets/convite.png";

const quickBenefits = [
  {
    icon: Wallet,
    title: "Reserva e liquidez",
    description: "Tesouro Selic, CDBs com liquidez diaria e contas remuneradas para objetivos de curto prazo.",
  },
  {
    icon: Eye,
    title: "Renda fixa para diferentes prazos",
    description: "CDBs, LCI, LCA e debentures para montar uma base mais previsivel na carteira.",
  },
  {
    icon: Shield,
    title: "Bolsa, exterior e risco",
    description: "Acoes, FIIs, ETFs, BDRs, fundos multimercado e criptoativos para diversificacao.",
  },
];

const proofMetrics = [
  {
    value: "Tesouro",
    label: "Selic e curto prazo",
    detail: "Considerado um dos produtos mais seguros do pais e muito usado para reserva de emergencia.",
    icon: TrendingUp,
  },
  {
    value: "CDB / LCI / LCA",
    label: "Renda fixa bancária",
    detail: "Opcoes com liquidez diaria, medio prazo e possibilidade de isencao de IR em alguns casos.",
    icon: Users,
  },
  {
    value: "FIIs / ETFs",
    label: "Bolsa e diversificacao",
    detail: "Alternativas para ganhar exposicao a imoveis, indices e carteiras amplas com um unico ativo.",
    icon: Star,
  },
  {
    value: "Acoes / BDRs / Cripto",
    label: "Maior risco e potencial",
    detail: "Produtos de renda variavel e exposicao internacional para perfis mais arrojados.",
    icon: Wallet,
  },
];

const editorialCards = [
  {
    title: "Reserva e curto prazo",
    description:
      "Tesouro Selic, CDB com liquidez diaria e contas remuneradas costumam ser a porta de entrada de quem quer previsibilidade.",
    image: accountPreviewImage,
    imageAlt: "Aplicativo da Monetize exibindo resumo da conta em um celular.",
    imagePosition: "center center",
  },
  {
    title: "Renda fixa e diversificacao",
    description:
      "CDBs, LCI, LCA e debentures ajudam a distribuir vencimentos, liquidez e tratamento tributario na carteira.",
    image: dashboardPreviewImage,
    imageAlt: "Celular e notebook exibindo telas da plataforma da Monetize.",
    imagePosition: "center center",
  },
  {
    title: "Bolsa e ativos globais",
    description:
      "Acoes, FIIs, ETFs, BDRs, multimercado e criptoativos ampliam o leque para quem busca valorizacao e exposicao global.",
    image: invitePreviewImage,
    imageAlt: "Dois celulares exibindo telas de convite e compartilhamento no aplicativo da Monetize.",
    imagePosition: "center center",
  },
];

const steps = [
  {
    number: "01",
    title: "Defina seu objetivo",
    description: "Comece entendendo se o foco e reserva de emergencia, medio prazo ou valorizacao no longo prazo.",
    icon: Sparkles,
  },
  {
    number: "02",
    title: "Escolha a classe de ativo",
    description: "Compare Tesouro, CDB, LCI/LCA, FIIs, ETFs, acoes e outros produtos de acordo com risco e liquidez.",
    icon: Target,
  },
  {
    number: "03",
    title: "Monte sua carteira",
    description: "Distribua entre renda fixa e renda variavel conforme seu perfil e o prazo de cada objetivo.",
    icon: BarChart3,
  },
  {
    number: "04",
    title: "Acompanhe e rebalanceie",
    description: "Revise liquidez, rentabilidade e exposicao ao longo do tempo para manter a carteira alinhada.",
    icon: Wallet,
  },
];

const features = [
  {
    icon: Shield,
    title: "Tesouro Selic para reserva",
    description:
      "Produto muito usado para reserva de emergencia e objetivos de curto prazo por combinar seguranca e liquidez.",
  },
  {
    icon: Wallet,
    title: "CDB para quem esta comecando",
    description:
      "CDBs com liquidez diaria e rendimento em linha com o CDI costumam ser uma das primeiras escolhas do investidor iniciante.",
  },
  {
    icon: Lock,
    title: "LCI e LCA para medio prazo",
    description:
      "Titulos isentos de Imposto de Renda para pessoa fisica, usados por quem busca previsibilidade e eficiencia tributaria.",
  },
  {
    icon: BarChart3,
    title: "Acoes, FIIs e ETFs",
    description:
      "Renda variavel para buscar valorizacao, exposicao a setores e participacao em indices do mercado.",
  },
  {
    icon: Eye,
    title: "BDRs e fundos multimercado",
    description:
      "Alternativas para acessar empresas globais e estrategias mais flexiveis administradas por gestores profissionais.",
  },
  {
    icon: Zap,
    title: "Criptoativos para perfis arrojados",
    description:
      "Bitcoin, Ethereum e outros ativos digitais entram na carteira com risco elevado e exigem mais disciplina de alocacao.",
  },
];

const testimonials = [
  {
    name: "Ricardo M.",
    role: "Investidor ha 8 meses",
    text: "Comecei por Tesouro Selic e CDB, depois fui abrindo espaco para ETFs e FIIs. O importante foi entender quando cada produto faz sentido.",
    avatar: "RM",
  },
  {
    name: "Ana Carolina S.",
    role: "Investidora ha 5 meses",
    text: "Ter renda fixa e renda variavel no mesmo fluxo ajuda muito. Fica mais facil comparar prazo, liquidez e risco antes de investir.",
    avatar: "AS",
  },
  {
    name: "Felipe T.",
    role: "Investidor ha 11 meses",
    text: "Hoje eu separo reserva, medio prazo e crescimento em produtos diferentes. A clareza da plataforma ajuda a manter essa disciplina.",
    avatar: "FT",
  },
];

const faqs = [
  {
    q: "Qual produto costuma ser usado para reserva de emergencia?",
    a: "Tesouro Selic, CDB com liquidez diaria e contas remuneradas costumam ser as opcoes mais usadas para reserva e objetivos de curto prazo.",
  },
  {
    q: "Qual a diferenca entre CDB, LCI e LCA?",
    a: "Os tres sao produtos de renda fixa. O CDB costuma ter opcoes com liquidez diaria, enquanto LCI e LCA se destacam pela isencao de IR para pessoa fisica.",
  },
  {
    q: "Quando renda variavel faz sentido?",
    a: "Acoes, FIIs, ETFs e BDRs entram melhor em carteiras voltadas a prazo mais longo e maior tolerancia a oscilacao.",
  },
  {
    q: "Como funciona a exposicao internacional?",
    a: "ETFs internacionais e BDRs ajudam a acessar empresas e mercados de fora sem sair da bolsa brasileira.",
  },
  {
    q: "Criptoativos sao indicados para iniciantes?",
    a: "Criptoativos costumam ser tratados como uma pequena parcela da carteira, porque combinam alto risco e grande volatilidade.",
  },
];

const fadeUp = {
  hidden: { opacity: 0, y: 30 },
  visible: (i: number) => ({
    opacity: 1,
    y: 0,
    transition: { delay: i * 0.1, duration: 0.6, ease: "easeOut" as const },
  }),
};

const Landing = () => {
  const navigate = useNavigate();
  const [openFaq, setOpenFaq] = useState<number | null>(null);

  return (
    <div className="min-h-screen overflow-x-hidden bg-background">
      <nav className="fixed left-0 right-0 top-0 z-50 border-b border-border/60 bg-background/80 backdrop-blur-xl">
        <div className="container mx-auto flex h-16 items-center justify-between px-6 sm:h-[72px]">
          <div className="flex items-center gap-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary/12 shadow-[0_10px_25px_rgba(37,99,235,0.12)]">
              <TrendingUp className="h-[18px] w-[18px] text-primary" />
            </div>
            <span className="font-display text-xl font-bold tracking-tight">
              <span className="gradient-text">MONETIZE</span>
            </span>
          </div>

          <div className="flex items-center gap-3">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => navigate("/login")}
              className="hidden text-muted-foreground hover:bg-primary/10 hover:text-primary sm:inline-flex"
            >
              Entrar
            </Button>
            <Button
              variant="hero"
              size="sm"
              onClick={() => navigate("/login")}
              className="border-0 bg-[linear-gradient(135deg,#0f172a,#2563eb)] shadow-[0_14px_32px_rgba(37,99,235,0.22)] hover:brightness-110"
            >
              Abrir conta
            </Button>
          </div>
        </div>
      </nav>

      <section className="relative overflow-hidden">
        <div
          className="absolute inset-0 bg-cover bg-center opacity-[0.14]"
          style={{ backgroundImage: `url(${heroBg})` }}
        />
        <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(239,246,255,0.62),rgba(248,250,252,0.92),rgba(248,250,252,1))]" />
        <div className="absolute left-[14%] top-[18%] h-[34rem] w-[34rem] rounded-full bg-primary/[0.10] blur-[140px]" />
        <div className="absolute bottom-[-8rem] right-[-4rem] h-[24rem] w-[24rem] rounded-full bg-accent/[0.10] blur-[120px]" />

        <div className="container relative z-10 mx-auto px-6 pb-14 pt-32 sm:pb-16 sm:pt-36 lg:pb-20 lg:pt-40">
          <div className="mx-auto max-w-[54rem]">
            <div className="text-center">
              <motion.div initial="hidden" animate="visible" variants={fadeUp} custom={0}>
                <span className="eyebrow-chip mb-6">
                  <span className="h-2 w-2 rounded-full bg-primary" />
                  Da reserva de emergencia a carteira diversificada
                </span>
              </motion.div>

              <motion.h1
                className="font-display max-w-5xl text-[2.75rem] font-extrabold leading-[0.98] tracking-[-0.045em] text-balance sm:text-5xl md:text-6xl lg:text-[4.8rem]"
                initial="hidden"
                animate="visible"
                variants={fadeUp}
                custom={1}
              >
                Invista melhor em cada etapa da sua vida financeira.
                <br className="hidden sm:block" />
                <span className="gradient-text">Tesouro, CDB, FIIs, ETFs e mais.</span>
                <br className="hidden sm:block" />
                Com mais clareza para decidir.
              </motion.h1>

              <motion.p
                className="mx-auto mt-6 max-w-[42rem] text-lg leading-relaxed text-muted-foreground sm:text-xl"
                initial="hidden"
                animate="visible"
                variants={fadeUp}
                custom={2}
              >
                Entenda quando usar Tesouro Selic, CDB, LCI, LCA, acoes, FIIs, ETFs, BDRs,
                multimercado e criptoativos para montar uma carteira mais consistente.
              </motion.p>

              <motion.div
                className="mt-10 flex flex-col items-center gap-4 sm:flex-row sm:justify-center"
                initial="hidden"
                animate="visible"
                variants={fadeUp}
                custom={3}
              >
                <Button
                  variant="hero"
                  size="xl"
                  onClick={() => navigate("/login")}
                  className="w-full border-0 bg-[linear-gradient(135deg,#0f172a,#2563eb)] shadow-[0_18px_40px_rgba(37,99,235,0.24)] hover:brightness-110 sm:w-auto"
                >
                  Abrir conta gratuita <ArrowRight className="ml-1.5 h-5 w-5" />
                </Button>
                <Button
                  variant="hero-outline"
                  size="xl"
                  onClick={() =>
                    document.getElementById("como-funciona")?.scrollIntoView({ behavior: "smooth" })
                  }
                  className="w-full border-primary/30 text-primary hover:bg-primary/10 hover:text-primary sm:w-auto"
                >
                  Ver como funciona
                </Button>
              </motion.div>

              <motion.div
                className="mt-10 grid gap-4 text-left sm:grid-cols-2 xl:grid-cols-3"
                initial="hidden"
                animate="visible"
                variants={fadeUp}
                custom={3.4}
              >
                {quickBenefits.map((benefit) => (
                  <div
                    key={benefit.title}
                    className="flex h-full flex-col rounded-[24px] border border-white/70 bg-white/75 p-5 shadow-[0_18px_40px_rgba(15,23,42,0.05)] backdrop-blur-xl"
                  >
                    <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                      <benefit.icon className="h-4 w-4" />
                    </div>
                    <p className="mt-4 text-sm font-semibold text-foreground">{benefit.title}</p>
                    <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                      {benefit.description}
                    </p>
                  </div>
                ))}
              </motion.div>

              <motion.p
                className="mx-auto mt-7 max-w-xl text-xs text-muted-foreground/70"
                initial="hidden"
                animate="visible"
                variants={fadeUp}
                custom={3.8}
              >
                Cadastro gratis - Sem taxa de entrada - Comece com R$ 50
              </motion.p>
            </div>
          </div>

          <motion.div
            className="mt-8 grid gap-4 md:grid-cols-2 xl:mt-10 xl:grid-cols-4"
            initial="hidden"
            animate="visible"
            variants={fadeUp}
            custom={4}
          >
            {proofMetrics.map((metric) => (
              <div
                key={metric.label}
                className="flex h-full flex-col rounded-[28px] border border-white/70 bg-white/78 p-5 shadow-[0_18px_50px_rgba(15,23,42,0.06)] backdrop-blur-xl"
              >
                <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                  <metric.icon className="h-5 w-5" />
                </div>
                <p className="mt-4 font-display text-3xl font-bold text-foreground">{metric.value}</p>
                <p className="mt-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-primary/80">
                  {metric.label}
                </p>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{metric.detail}</p>
              </div>
            ))}
          </motion.div>
        </div>
      </section>

      <div className="section-divider mx-auto max-w-4xl" />

      <section className="py-20 sm:py-24 lg:py-28">
        <div className="container mx-auto px-6">
          <motion.div
            className="mx-auto max-w-4xl text-center"
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
          >
            <span className="eyebrow-chip">A plataforma em uso</span>
            <h2 className="font-display mt-3 text-3xl font-bold text-balance sm:text-4xl lg:text-5xl">
              Produtos diferentes, uma mesma jornada de investimento
            </h2>
            <p className="mx-auto mt-5 max-w-2xl text-lg text-muted-foreground">
              Da reserva ao longo prazo, cada classe de ativo pode ocupar um papel diferente dentro da carteira.
            </p>
          </motion.div>

          <div className="mt-14 grid gap-8 lg:grid-cols-3">
            {editorialCards.map((card, index) => (
              <motion.div
                key={card.title}
                className="group"
                initial={{ opacity: 0, y: 30 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: index * 0.08 }}
              >
                <div className="relative overflow-hidden rounded-[30px] border border-white/70 bg-white/70 p-3 shadow-[0_20px_50px_rgba(15,23,42,0.06)] backdrop-blur-xl">
                  <div className="relative aspect-[4/5] overflow-hidden rounded-[24px] bg-slate-100">
                    <img
                      src={card.image}
                      alt={card.imageAlt}
                      className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.02]"
                      style={{ objectPosition: card.imagePosition }}
                    />
                  </div>
                  <div className="px-1 pb-2 pt-5">
                    <h3 className="font-display text-2xl font-bold text-foreground">{card.title}</h3>
                    <p className="mt-4 text-base leading-relaxed text-muted-foreground">
                      {card.description}
                    </p>
                  </div>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      <div className="section-divider mx-auto max-w-4xl" />

      <section id="como-funciona" className="py-20 sm:py-24 lg:py-28">
        <div className="container mx-auto px-6">
          <motion.div
            className="mx-auto max-w-3xl text-center"
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
          >
            <span className="eyebrow-chip">Simples e direto</span>
            <h2 className="font-display mt-3 text-3xl font-bold text-balance sm:text-4xl lg:text-5xl">
              Como montar uma carteira com mais criterio
            </h2>
            <p className="mx-auto mt-5 max-w-xl text-lg text-muted-foreground">
              Um fluxo simples para sair da reserva, diversificar e acompanhar cada parte da sua alocacao.
            </p>
          </motion.div>

          <div className="mt-14 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {steps.map((step, index) => (
              <motion.div
                key={step.number}
                className="glass-card-hover group relative flex h-full flex-col rounded-2xl p-7"
                initial={{ opacity: 0, y: 30 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: index * 0.1 }}
              >
                <div className="mb-4 flex items-center gap-3">
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 ring-1 ring-primary/20 group-hover:bg-primary/15 transition-colors">
                    <step.icon className="h-5 w-5 text-primary" />
                  </div>
                  <span className="font-display text-3xl font-extrabold text-primary/20">
                    {step.number}
                  </span>
                </div>
                <h3 className="font-display text-lg font-semibold">{step.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                  {step.description}
                </p>
                {index < steps.length - 1 && (
                  <ChevronRight className="absolute right-3 top-1/2 hidden h-5 w-5 -translate-y-1/2 text-border lg:block" />
                )}
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      <div className="section-divider mx-auto max-w-4xl" />

      <section className="relative py-20 sm:py-24 lg:py-28">
        <div className="absolute inset-0 bg-gradient-to-b from-transparent via-primary/[0.04] to-transparent" />
        <div className="container relative mx-auto px-6">
          <motion.div
            className="mx-auto max-w-3xl text-center"
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
          >
            <span className="eyebrow-chip">Nossos diferenciais</span>
            <h2 className="font-display mt-3 text-3xl font-bold text-balance sm:text-4xl lg:text-5xl">
              O que voce encontra para investir hoje
            </h2>
            <p className="mx-auto mt-5 max-w-xl text-lg text-muted-foreground">
              Produtos de renda fixa, renda variavel, exterior e ativos alternativos para compor carteiras com objetivos diferentes.
            </p>
          </motion.div>

          <div className="mt-14 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {features.map((feature, index) => (
              <motion.div
                key={feature.title}
                className="glass-card-hover group flex h-full flex-col rounded-2xl p-7"
                initial={{ opacity: 0, y: 30 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: index * 0.07 }}
              >
                <div className="mb-5 flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10 ring-1 ring-primary/20 group-hover:bg-primary/15 group-hover:ring-primary/30 transition-all">
                  <feature.icon className="h-5 w-5 text-primary" />
                </div>
                <h3 className="font-display text-lg font-semibold">{feature.title}</h3>
                <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                  {feature.description}
                </p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      <div className="section-divider mx-auto max-w-4xl" />

      <section className="py-20 sm:py-24 lg:py-28">
        <div className="container mx-auto px-6">
          <motion.div
            className="mx-auto max-w-3xl text-center"
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
          >
            <span className="eyebrow-chip">Quem ja investe</span>
            <h2 className="font-display mt-3 text-3xl font-bold text-balance sm:text-4xl lg:text-5xl">
              Como investidores organizam a carteira na pratica
            </h2>
            <p className="mx-auto mt-5 max-w-xl text-lg text-muted-foreground">
              Os relatos abaixo mostram como diferentes perfis combinam liquidez, renda fixa e renda variavel.
            </p>
          </motion.div>

          <div className="mt-14 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {testimonials.map((testimonial, index) => (
              <motion.div
                key={testimonial.name}
                className="glass-card relative flex h-full flex-col rounded-2xl p-7"
                initial={{ opacity: 0, y: 30 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: index * 0.1 }}
              >
                <Quote className="mb-4 h-8 w-8 text-primary/15" />
                <p className="text-sm italic leading-relaxed text-muted-foreground">
                  "{testimonial.text}"
                </p>
                <div className="mt-auto flex items-center gap-3 border-t border-border/30 pt-5">
                  <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/10 ring-1 ring-primary/20">
                    <span className="font-display text-xs font-bold text-primary">
                      {testimonial.avatar}
                    </span>
                  </div>
                  <div>
                    <p className="text-sm font-semibold">{testimonial.name}</p>
                    <p className="text-xs text-muted-foreground">{testimonial.role}</p>
                  </div>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      <div className="section-divider mx-auto max-w-4xl" />

      <section className="py-20 sm:py-24 lg:py-28">
        <div className="container mx-auto px-6">
          <motion.div
            className="mx-auto max-w-3xl text-center"
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
          >
            <span className="eyebrow-chip">Tire suas duvidas</span>
            <h2 className="font-display mt-3 text-3xl font-bold text-balance sm:text-4xl lg:text-5xl">
              Perguntas frequentes
            </h2>
            <p className="mx-auto mt-5 max-w-xl text-lg text-muted-foreground">
              Respostas diretas sobre analise, acompanhamento, liquidez e funcionamento da conta.
            </p>
          </motion.div>

          <div className="mx-auto mt-14 max-w-3xl space-y-4">
            {faqs.map((faq, index) => (
              <motion.div
                key={faq.q}
                className="glass-card overflow-hidden rounded-xl"
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: index * 0.05 }}
              >
                <button
                  onClick={() => setOpenFaq(openFaq === index ? null : index)}
                  className="flex w-full items-center justify-between p-5 text-left transition-colors hover:bg-secondary/20"
                >
                  <span className="pr-4 font-display text-sm font-semibold sm:text-base">
                    {faq.q}
                  </span>
                  <ChevronDown
                    className={`h-5 w-5 shrink-0 text-primary/70 transition-transform duration-200 ${
                      openFaq === index ? "rotate-180" : ""
                    }`}
                  />
                </button>
                <motion.div
                  initial={false}
                  animate={{ height: openFaq === index ? "auto" : 0, opacity: openFaq === index ? 1 : 0 }}
                  transition={{ duration: 0.25, ease: "easeInOut" }}
                  className="overflow-hidden"
                >
                  <p className="px-5 pb-5 text-sm leading-relaxed text-muted-foreground">{faq.a}</p>
                </motion.div>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      <div className="section-divider mx-auto max-w-4xl" />
      <section className="py-20 sm:py-24 lg:py-28">
        <div className="container mx-auto px-6">
          <motion.div
            className="landing-panel relative overflow-hidden rounded-[2rem] p-8 text-center sm:p-12 lg:p-14"
            initial={{ opacity: 0, scale: 0.98 }}
            whileInView={{ opacity: 1, scale: 1 }}
            viewport={{ once: true }}
          >
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(37,99,235,0.18),transparent_30%),radial-gradient(circle_at_bottom_left,rgba(15,23,42,0.12),transparent_32%)]" />
            <div className="relative z-10">
              <span className="eyebrow-chip">Acesso sem taxa de entrada</span>
              <h2 className="font-display text-3xl font-bold text-balance sm:text-4xl lg:text-5xl">
                Abra sua conta e monte sua base de investimentos
              </h2>
              <p className="mx-auto mt-5 max-w-lg text-lg text-muted-foreground">
                Comece pela reserva, avance para a renda fixa e amplie a carteira com bolsa, exterior e outros ativos quando fizer sentido.
              </p>
              <div className="mt-8 flex flex-col items-center gap-4 sm:flex-row sm:justify-center">
                <Button
                  variant="hero"
                  size="xl"
                  onClick={() => navigate("/login")}
                  className="border-0 bg-[linear-gradient(135deg,#0f172a,#2563eb)] shadow-[0_18px_40px_rgba(37,99,235,0.24)] hover:brightness-110"
                >
                  Abrir minha conta <ArrowRight className="ml-1.5 h-5 w-5" />
                </Button>
              </div>
              <div className="mt-8 flex flex-wrap items-center justify-center gap-x-8 gap-y-3 text-sm text-muted-foreground">
                <span className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-primary" /> Sem taxa de entrada
                </span>
                <span className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-primary" /> Produtos para curto, medio e longo prazo
                </span>
                <span className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-primary" /> Painel para acompanhar a carteira
                </span>
              </div>
              <p className="mt-4 text-xs text-muted-foreground/40">
                Investimento envolve risco e nao possui garantia de retorno.
              </p>
            </div>
          </motion.div>
        </div>
      </section>

      <section className="py-12 sm:py-16">
        <div className="container mx-auto px-6">
          <div className="mx-auto max-w-3xl rounded-2xl border border-warning/10 bg-warning/[0.03] p-8 sm:p-10">
            <div className="flex items-start gap-4">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-warning/10">
                <Shield className="h-5 w-5 text-warning" />
              </div>
              <div>
                <h3 className="font-display text-lg font-semibold">Aviso obrigatorio sobre riscos</h3>
                <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                  <strong className="text-foreground/70">
                    Todo investimento envolve riscos, incluindo perda total do capital investido.
                  </strong>{" "}
                  Os resultados sao variaveis e dependem do desempenho real das empresas. Avalie sua
                  situacao financeira, seu perfil de risco e os documentos da oferta antes de tomar
                  qualquer decisao.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <footer className="border-t border-border/50 py-8 sm:py-10">
        <div className="container mx-auto flex flex-col items-center justify-between gap-6 px-6 sm:flex-row">
          <div className="flex items-center gap-2">
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary/12">
              <TrendingUp className="h-3.5 w-3.5 text-primary" />
            </div>
            <span className="font-display text-lg font-bold gradient-text">MONETIZE</span>
          </div>

          <div className="flex items-center gap-6 text-sm text-muted-foreground">
            <span className="cursor-pointer transition-colors hover:text-foreground">Termos de uso</span>
            <span className="cursor-pointer transition-colors hover:text-foreground">Politica de privacidade</span>
            <span className="cursor-pointer transition-colors hover:text-foreground">Contato</span>
          </div>

          <p className="text-xs text-muted-foreground/60">(c) 2026 Monetize. Todos os direitos reservados.</p>
        </div>
      </footer>
    </div>
  );
};

export default Landing;
