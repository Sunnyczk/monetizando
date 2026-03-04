import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useLocation, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowLeft, Eye, EyeOff, TrendingUp, Shield, Lock, Users, BarChart3, CheckCircle2 } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { z } from "zod";

const signupSchema = z.object({
  name: z.string().trim().min(3, "Nome deve ter no mínimo 3 caracteres").max(100),
  email: z.string().trim().email("E-mail inválido").max(255),
  password: z.string().min(8, "Mínimo 8 caracteres").max(128),
  confirmPassword: z.string(),
}).refine((d) => d.password === d.confirmPassword, {
  message: "As senhas não coincidem",
  path: ["confirmPassword"],
});

const loginSchema = z.object({
  email: z.string().trim().email("E-mail inválido"),
  password: z.string().min(1, "Informe sua senha"),
});

const Login = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { signIn, signUp } = useAuth();
  const isSignupRoute = location.pathname === "/signup";
  const [isSignup, setIsSignup] = useState(isSignupRoute);
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [name, setName] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    setIsSignup(isSignupRoute);
    setErrors({});
  }, [isSignupRoute]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrors({});

    if (isSignup) {
      const result = signupSchema.safeParse({ name, email, password, confirmPassword });
      if (!result.success) {
        const fieldErrors: Record<string, string> = {};
        result.error.errors.forEach((err) => {
          if (err.path[0]) fieldErrors[String(err.path[0])] = err.message;
        });
        setErrors(fieldErrors);
        return;
      }
    } else {
      const result = loginSchema.safeParse({ email, password });
      if (!result.success) {
        const fieldErrors: Record<string, string> = {};
        result.error.errors.forEach((err) => {
          if (err.path[0]) fieldErrors[String(err.path[0])] = err.message;
        });
        setErrors(fieldErrors);
        return;
      }
    }

    setLoading(true);
    if (isSignup) {
      const { error } = await signUp(email.trim(), password, name.trim());
      if (error) {
        toast.error(error.message || "Erro ao criar conta.");
      } else {
        toast.success("Conta criada! Verifique seu e-mail para confirmar.");
      }
    } else {
      const { error } = await signIn(email.trim(), password);
      if (error) {
        toast.error("E-mail ou senha incorretos.");
      } else {
        navigate("/dashboard");
      }
    }
    setLoading(false);
  };

  const handleForgotPassword = async () => {
    if (!email) {
      toast.error("Informe seu e-mail primeiro.");
      return;
    }
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    if (error) {
      toast.error("Erro ao enviar link. Tente novamente.");
    } else {
      toast.success("Link de recuperação enviado para seu e-mail.");
    }
  };

  return (
    <div className="flex min-h-screen bg-background">
      {/* Left — branding panel */}
      <div className="hidden lg:flex lg:w-[45%] relative flex-col justify-between p-12 overflow-hidden bg-gradient-to-br from-primary/5 via-background to-background">
        <div className="absolute bottom-0 right-0 w-[400px] h-[400px] rounded-full bg-primary/5 blur-[100px]" />

        <div className="relative z-10">
          <div className="flex items-center gap-2">
            <div className="h-9 w-9 rounded-xl bg-primary/20 flex items-center justify-center">
              <TrendingUp className="h-5 w-5 text-primary" />
            </div>
            <span className="font-display text-2xl font-bold gradient-text">MONETIZE</span>
          </div>
        </div>

        <div className="relative z-10 max-w-md">
          <h2 className="font-display text-3xl font-bold leading-tight">
            Sua plataforma de{" "}
            <span className="gradient-text">investimento coletivo</span>
            <br />em empresas reais.
          </h2>
          <p className="mt-5 text-muted-foreground leading-relaxed">
            Acompanhe o desempenho de empresas brasileiras com operação comprovada. 
            Rendimentos variáveis, transparência total e sem dependência de novos membros.
          </p>

          <div className="mt-8 space-y-4">
            {[
              { icon: BarChart3, text: "Rendimento variável baseado em lucro operacional real" },
              { icon: Shield, text: "Fundo de liquidez obrigatório para segurança dos investidores" },
              { icon: Users, text: "Modelo autossustentavel: funciona sem depender de novos investidores" },
            ].map((item) => (
              <div key={item.text} className="flex items-start gap-3 group">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 ring-1 ring-primary/20 mt-0.5">
                  <item.icon className="h-4 w-4 text-primary" />
                </div>
                <span className="text-sm text-muted-foreground leading-relaxed">{item.text}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="relative z-10 flex items-center gap-2 text-xs text-muted-foreground/60">
          <Lock className="h-3.5 w-3.5" />
          Conexão segura com criptografia de ponta a ponta
        </div>
      </div>

      {/* Right — form */}
      <div className="flex flex-1 items-center justify-center px-6 py-12">
        <motion.div
          className="w-full max-w-md"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
        >
          <button
            onClick={() => navigate("/")}
            className="mb-8 flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors"
          >
            <ArrowLeft className="h-4 w-4" /> Voltar ao início
          </button>

          <div className="lg:hidden mb-8 flex items-center gap-2">
            <div className="h-8 w-8 rounded-lg bg-primary/20 flex items-center justify-center">
              <TrendingUp className="h-4 w-4 text-primary" />
            </div>
            <span className="font-display text-xl font-bold gradient-text">MONETIZE</span>
          </div>

          <div>
            <h1 className="font-display text-2xl font-bold sm:text-3xl">
              {isSignup ? "Crie sua conta" : "Bem-vindo de volta"}
            </h1>
            <p className="mt-2 text-muted-foreground">
              {isSignup
                ? "Cadastro rápido para acompanhar empresas reais."
                : "Acesse seu painel e acompanhe seus investimentos."
              }
            </p>
          </div>

          <form onSubmit={handleSubmit} className="mt-8 space-y-5">
            {isSignup && (
              <div className="space-y-2">
                <Label htmlFor="name" className="text-sm font-medium">Nome completo</Label>
                <Input
                  id="name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Seu nome completo"
                  className="h-12 bg-card border-border focus:border-primary transition-colors"
                />
                {errors.name && <p className="text-xs text-destructive">{errors.name}</p>}
              </div>
            )}
            <div className="space-y-2">
              <Label htmlFor="email" className="text-sm font-medium">E-mail</Label>
              <Input
                id="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="seu@email.com"
                className="h-12 bg-card border-border focus:border-primary transition-colors"
              />
              {errors.email && <p className="text-xs text-destructive">{errors.email}</p>}
            </div>
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label htmlFor="password" className="text-sm font-medium">Senha</Label>
                {!isSignup && (
                  <button type="button" onClick={handleForgotPassword} className="text-xs text-primary hover:underline font-medium">
                    Esqueci minha senha
                  </button>
                )}
              </div>
              <div className="relative">
                <Input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Mínimo 8 caracteres"
                  className="h-12 bg-card border-border pr-12 focus:border-primary transition-colors"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-4 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              {errors.password && <p className="text-xs text-destructive">{errors.password}</p>}
            </div>

            {isSignup && (
              <div className="space-y-2">
                <Label htmlFor="confirmPassword" className="text-sm font-medium">Confirmar senha</Label>
                <Input
                  id="confirmPassword"
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Repita a senha"
                  className="h-12 bg-card border-border focus:border-primary transition-colors"
                />
                {errors.confirmPassword && <p className="text-xs text-destructive">{errors.confirmPassword}</p>}
              </div>
            )}

            {isSignup && password.length > 0 && (
              <div className="rounded-xl bg-secondary/50 p-3 space-y-1.5">
                <p className="text-xs font-medium text-muted-foreground mb-2">Requisitos de senha:</p>
                {[
                  { check: password.length >= 8, text: "Mínimo 8 caracteres" },
                  { check: /[A-Z]/.test(password), text: "Uma letra maiúscula" },
                  { check: /[0-9]/.test(password), text: "Um número" },
                ].map((req) => (
                  <div key={req.text} className="flex items-center gap-2">
                    <CheckCircle2 className={`h-3.5 w-3.5 ${req.check ? "text-primary" : "text-muted-foreground/40"}`} />
                    <span className={`text-xs ${req.check ? "text-foreground" : "text-muted-foreground"}`}>{req.text}</span>
                  </div>
                ))}
              </div>
            )}

            <Button variant="hero" size="lg" className="w-full h-12 mt-2" type="submit" disabled={loading}>
              {loading ? "Processando..." : isSignup ? "Criar conta" : "Acessar meu painel"}
            </Button>
          </form>

          {isSignup && (
            <div className="mt-5 flex items-start gap-2 rounded-xl bg-secondary/50 p-4 border border-border">
              <Shield className="h-4 w-4 text-primary shrink-0 mt-0.5" />
              <p className="text-xs text-muted-foreground leading-relaxed">
                Ao criar sua conta, você concorda com nossos Termos de Uso e 
                reconhece que todo investimento envolve riscos. Rendimentos não são garantidos.
              </p>
            </div>
          )}

          <p className="mt-8 text-center text-sm text-muted-foreground">
            {isSignup ? "Já tem conta?" : "Ainda não tem conta?"}{" "}
            <button
              onClick={() => {
                setErrors({});
                navigate(isSignup ? "/login" : "/signup");
              }}
              className="text-primary hover:underline font-semibold"
            >
              {isSignup ? "Faça login" : "Crie sua conta"}
            </button>
          </p>
        </motion.div>
      </div>
    </div>
  );
};

export default Login;
