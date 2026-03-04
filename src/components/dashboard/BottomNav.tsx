import {
  ArrowDownUp,
  Building2,
  LayoutDashboard,
  ReceiptText,
  User,
} from "lucide-react";

interface Props {
  active: string;
  onNavigate: (tab: string) => void;
}

const tabs = [
  { key: "overview", label: "Painel", icon: LayoutDashboard },
  { key: "companies", label: "Invest.", icon: Building2 },
  { key: "wallet", label: "Carteira", icon: ArrowDownUp },
  { key: "history", label: "Extrato", icon: ReceiptText },
  { key: "profile", label: "Conta", icon: User },
];

const BottomNav = ({ active, onNavigate }: Props) => (
  <nav className="fixed bottom-4 left-4 right-4 z-50 sm:hidden">
    <div className="mx-auto max-w-xl rounded-[28px] border border-white/70 bg-white/85 px-2 py-2 shadow-[0_22px_60px_rgba(15,23,42,0.16)] backdrop-blur-xl">
      <div className="grid grid-cols-5 items-center gap-1">
        {tabs.map(({ key, label, icon: Icon }) => (
          <button
            key={key}
            type="button"
            onClick={() => onNavigate(key)}
            className={`flex min-w-0 flex-col items-center gap-1 rounded-[20px] px-2 py-2 text-center transition-all ${
              active === key
                ? "bg-[linear-gradient(135deg,#0f172a,#2563eb)] text-white shadow-[0_14px_28px_rgba(37,99,235,0.24)]"
                : "text-slate-500"
            }`}
          >
            <Icon className={`h-4 w-4 ${active === key ? "stroke-[2.5]" : ""}`} />
            <span className="truncate text-[10px] font-medium">{label}</span>
          </button>
        ))}
      </div>
    </div>
  </nav>
);

export default BottomNav;
