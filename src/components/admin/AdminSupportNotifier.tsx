import { useEffect, useRef } from "react";
import { useLocation } from "react-router-dom";
import { toast } from "sonner";
import { useAuth } from "@/hooks/useAuth";
import { fetchAdminSupportUnreadCount } from "@/lib/supportChat";

const AdminSupportNotifier = () => {
  const location = useLocation();
  const { isAdmin, loading } = useAuth();
  const unreadCountRef = useRef<number | null>(null);

  useEffect(() => {
    if (loading || !isAdmin) {
      unreadCountRef.current = null;
      return;
    }

    let active = true;

    const checkUnreadSupport = async () => {
      try {
        const nextCount = await fetchAdminSupportUnreadCount();

        if (!active) {
          return;
        }

        if (
          unreadCountRef.current !== null &&
          nextCount > unreadCountRef.current &&
          location.pathname !== "/admin"
        ) {
          toast.info("Novo atendimento no suporte aguardando resposta no admin.");
        }

        unreadCountRef.current = nextCount;
      } catch {
        // Quiet polling failure to avoid noisy global toasts.
      }
    };

    void checkUnreadSupport();

    const intervalId = window.setInterval(() => {
      void checkUnreadSupport();
    }, 8000);

    return () => {
      active = false;
      window.clearInterval(intervalId);
    };
  }, [isAdmin, loading, location.pathname]);

  return null;
};

export default AdminSupportNotifier;
