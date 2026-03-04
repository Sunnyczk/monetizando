import { useState, useEffect, createContext, useContext, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";
import type { AuthError, Session, User } from "@supabase/supabase-js";
import type { Tables } from "@/integrations/supabase/types";
import { getValidSessionOrNull } from "@/lib/authSession";
import { createEmptyOnboardingAnswers } from "@/lib/onboarding";
import {
  clearProfileOnboardingSchemaMissing,
  isMissingSchemaError,
  isProfileOnboardingSchemaMissing,
  markProfileOnboardingSchemaMissing,
  profileBaseSelect,
  profileOnboardingSelect,
} from "@/lib/profileOnboardingSchema";

type ProfileData = Pick<
  Tables<"profiles">,
  | "full_name"
  | "profession"
  | "monthly_income_range"
  | "investment_experience"
  | "investment_goal"
  | "investment_horizon"
  | "risk_appetite"
  | "preferred_sector"
  | "planned_ticket_range"
  | "onboarding_completed_at"
>;

interface AuthContextType {
  user: User | null;
  session: Session | null;
  loading: boolean;
  isAdmin: boolean;
  profile: ProfileData | null;
  canUseInvestorProfile: boolean;
  refreshProfile: (options?: { forceRetry?: boolean }) => Promise<void>;
  signUp: (
    email: string,
    password: string,
    fullName: string
  ) => Promise<{ error: AuthError | null }>;
  signIn: (
    email: string,
    password: string
  ) => Promise<{ error: AuthError | null }>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const toProfileData = (
  profile: Partial<ProfileData> | null | undefined
): ProfileData | null => {
  if (!profile) {
    return null;
  }

  return {
    ...createEmptyOnboardingAnswers(),
    full_name: profile.full_name ?? null,
    profession: profile.profession ?? null,
    monthly_income_range: profile.monthly_income_range ?? null,
    investment_experience: profile.investment_experience ?? null,
    investment_goal: profile.investment_goal ?? null,
    investment_horizon: profile.investment_horizon ?? null,
    risk_appetite: profile.risk_appetite ?? null,
    preferred_sector: profile.preferred_sector ?? null,
    planned_ticket_range: profile.planned_ticket_range ?? null,
    onboarding_completed_at: profile.onboarding_completed_at ?? null,
  };
};

const fetchAccountContext = async (
  userId: string,
  options?: { forceRetry?: boolean }
) => {
  const loadProfile = async () => {
    if (options?.forceRetry) {
      clearProfileOnboardingSchemaMissing();
    }

    if (isProfileOnboardingSchemaMissing() && !options?.forceRetry) {
      const { data } = await supabase
        .from("profiles")
        .select(profileBaseSelect)
        .eq("user_id", userId)
        .maybeSingle();

      return {
        profileData: toProfileData(data),
        canUseInvestorProfile: false,
      };
    }

    const { data, error } = await supabase
      .from("profiles")
      .select(profileOnboardingSelect)
      .eq("user_id", userId)
      .maybeSingle();

    if (error && isMissingSchemaError(error)) {
      markProfileOnboardingSchemaMissing();

      const { data: fallbackData } = await supabase
        .from("profiles")
        .select(profileBaseSelect)
        .eq("user_id", userId)
        .maybeSingle();

      return {
        profileData: toProfileData(fallbackData),
        canUseInvestorProfile: false,
      };
    }

    clearProfileOnboardingSchemaMissing();

    return {
      profileData: toProfileData(data),
      canUseInvestorProfile: true,
    };
  };

  const [profileResult, { data: roleData }] = await Promise.all([
    loadProfile(),
    supabase.from("user_roles").select("role").eq("user_id", userId),
  ]);

  return {
    profileData: profileResult.profileData,
    canUseInvestorProfile: profileResult.canUseInvestorProfile,
    isAdmin: roleData?.some((role) => role.role === "admin") ?? false,
  };
};

export const AuthProvider = ({ children }: { children: React.ReactNode }) => {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);
  const [profile, setProfile] = useState<ProfileData | null>(null);
  const hasBootstrappedInitialSession = useRef(false);
  const [canUseInvestorProfile, setCanUseInvestorProfile] = useState(
    !isProfileOnboardingSchemaMissing()
  );

  const refreshProfile = async (options?: { forceRetry?: boolean }) => {
    if (!user) {
      setProfile(null);
      setIsAdmin(false);
      setCanUseInvestorProfile(!isProfileOnboardingSchemaMissing());
      return;
    }

    const accountContext = await fetchAccountContext(user.id, options);
    setProfile(accountContext.profileData);
    setIsAdmin(accountContext.isAdmin);
    setCanUseInvestorProfile(accountContext.canUseInvestorProfile);
  };

  useEffect(() => {
    const loadAccountContext = async (userId: string) => {
      const accountContext = await fetchAccountContext(userId);
      setProfile(accountContext.profileData);
      setIsAdmin(accountContext.isAdmin);
      setCanUseInvestorProfile(accountContext.canUseInvestorProfile);
    };

    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      async (event, session) => {
        if (event === "INITIAL_SESSION" && hasBootstrappedInitialSession.current) {
          return;
        }

        if (event === "INITIAL_SESSION") {
          hasBootstrappedInitialSession.current = true;
        }

        setSession(session);
        setUser(session?.user ?? null);

        if (session?.user) {
          // Defer DB calls to avoid blocking auth state
          setTimeout(async () => {
            await loadAccountContext(session.user.id);
          }, 0);
        } else {
          setProfile(null);
          setIsAdmin(false);
          setCanUseInvestorProfile(!isProfileOnboardingSchemaMissing());
        }
        setLoading(false);
      }
    );

    getValidSessionOrNull().then(async (authState) => {
      if (hasBootstrappedInitialSession.current) {
        return;
      }

      hasBootstrappedInitialSession.current = true;

      if (!authState) {
        setSession(null);
        setUser(null);
        setProfile(null);
        setIsAdmin(false);
        setCanUseInvestorProfile(!isProfileOnboardingSchemaMissing());
        setLoading(false);
        return;
      }

      setSession(authState.session);
      setUser(authState.user);
      await loadAccountContext(authState.user.id);

      setLoading(false);
    });

    return () => subscription.unsubscribe();
  }, []);

  const signUp = async (email: string, password: string, fullName: string) => {
    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: { full_name: fullName },
        emailRedirectTo: window.location.origin,
      },
    });
    return { error };
  };

  const signIn = async (email: string, password: string) => {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    return { error };
  };

  const signOut = async () => {
    await supabase.auth.signOut();
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        session,
        loading,
        isAdmin,
        profile,
        canUseInvestorProfile,
        refreshProfile,
        signUp,
        signIn,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
};
