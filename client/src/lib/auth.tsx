import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { useLocation } from "wouter";
import { useQueryClient } from "@tanstack/react-query";
import { client } from "./supabase";

type AuthUser = { id: string; email: string };
interface AuthState {
  user: AuthUser | null;
  configured: boolean;
  isAuthenticated: boolean;
  signIn(email: string, password: string, register: boolean): Promise<boolean>;
  signOut(): Promise<void>;
}
const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [configured, setConfigured] = useState(false);
  const [ready, setReady] = useState(false);
  const cache = useQueryClient();
  const [, navigate] = useLocation();

  useEffect(() => {
    let stopped = false;
    let unsubscribe = () => {};
    let previous: string | undefined;
    void client.then(api => {
      if (stopped) return;
      if (!api) return setReady(true);
      setConfigured(true);
      const { data } = api.auth.onAuthStateChange((_event, session) => {
        const current = session?.user;
        if (previous !== current?.id) cache.clear();
        if (previous && !current) navigate("/", { replace: true });
        previous = current?.id;
        setUser(current ? { id: current.id, email: current.email ?? "" } : null);
        setReady(true);
      });
      unsubscribe = () => data.subscription.unsubscribe();
    });
    return () => { stopped = true; unsubscribe(); };
  }, [cache, navigate]);

  async function signIn(email: string, password: string, register: boolean) {
    const api = await client;
    if (!api) throw new Error("Supabase is unavailable.");
    const result = register
      ? await api.auth.signUp({ email, password, options: { emailRedirectTo: location.origin + "/login" } })
      : await api.auth.signInWithPassword({ email, password });
    if (result.error) throw result.error;
    return !!result.data.session;
  }
  async function signOut() {
    const api = await client;
    const result = await api?.auth.signOut({ scope: "local" });
    if (result?.error) throw result.error;
  }
  if (!ready) return <p className="p-8 text-center">Loading WalletWins…</p>;
  return <AuthContext.Provider value={{ user, configured, isAuthenticated: !!user, signIn, signOut }}>
    <div key={user?.id ?? "guest"}>{children}</div>
  </AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("AuthProvider required");
  return context;
}
