import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { AuthProvider } from "@/hooks/useAuth";
import AdminSupportNotifier from "@/components/admin/AdminSupportNotifier";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import VirtualAssistant from "@/components/assistant/VirtualAssistant";
import { hasSupabaseEnv, missingSupabaseEnv } from "@/integrations/supabase/client";
import Landing from "./pages/Landing";
import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import Admin from "./pages/Admin";
import Invest from "./pages/Invest";
import ResetPassword from "./pages/ResetPassword";
import NotFound from "./pages/NotFound";

const queryClient = new QueryClient();

const DeploymentConfigNotice = () => (
  <div className="flex min-h-screen items-center justify-center bg-slate-950 px-6 py-10 text-slate-50">
    <div className="w-full max-w-2xl rounded-3xl border border-slate-800 bg-slate-900 p-8 shadow-2xl">
      <p className="text-sm font-semibold uppercase tracking-[0.24em] text-sky-400">
        Deploy configuration required
      </p>
      <h1 className="mt-4 text-3xl font-bold tracking-tight">
        Este deploy na Vercel esta sem as variaveis do Supabase.
      </h1>
      <p className="mt-4 text-base leading-7 text-slate-300">
        O frontend carrega o cliente do Supabase logo na inicializacao. Sem essas variaveis,
        a aplicacao nao consegue autenticar nem abrir as rotas protegidas.
      </p>

      <div className="mt-6 rounded-2xl border border-amber-500/30 bg-amber-500/10 p-5">
        <p className="text-sm font-semibold text-amber-200">Configure na Vercel:</p>
        <ul className="mt-3 space-y-2 text-sm text-amber-50">
          {missingSupabaseEnv.map((envName) => (
            <li key={envName} className="font-mono">
              {envName}
            </li>
          ))}
        </ul>
      </div>

      <div className="mt-6 space-y-2 text-sm text-slate-300">
        <p>1. Abra o projeto na Vercel.</p>
        <p>2. Entre em Settings &gt; Environment Variables.</p>
        <p>3. Cadastre as variaveis acima com os valores corretos do seu projeto Supabase.</p>
        <p>4. Faça um redeploy depois de salvar.</p>
      </div>
    </div>
  </div>
);

const App = () => (
  hasSupabaseEnv ? (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <Toaster />
        <Sonner />
        <BrowserRouter
          future={{
            v7_relativeSplatPath: true,
            v7_startTransition: true,
          }}
        >
          <AuthProvider>
            <AdminSupportNotifier />
            <Routes>
              <Route path="/" element={<Landing />} />
              <Route path="/login" element={<Login />} />
              <Route path="/signup" element={<Login />} />
              <Route path="/reset-password" element={<ResetPassword />} />
              <Route path="/dashboard" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
              <Route path="/invest" element={<ProtectedRoute><Invest /></ProtectedRoute>} />
              <Route path="/admin" element={<ProtectedRoute><Admin /></ProtectedRoute>} />
              <Route path="*" element={<NotFound />} />
            </Routes>
            <VirtualAssistant />
          </AuthProvider>
        </BrowserRouter>
      </TooltipProvider>
    </QueryClientProvider>
  ) : (
    <DeploymentConfigNotice />
  )
);

export default App;
