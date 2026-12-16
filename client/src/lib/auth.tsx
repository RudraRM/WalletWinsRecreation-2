import { isGuest as guestMode, startGuest, endGuest } from "./guest";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { useLocation } from "wouter";
import { useQueryClient } from "@tanstack/react-query";
import { client } from "./supabase";

type AuthUser = { id: string; email: string };
interface AuthState {
  user: AuthUser | null;
  configured: boolean;
  recovering: boolean;
  sendRecovery(email:string):Promise<void>;
  resendConfirmation(email:string):Promise<void>;
  updatePassword(password:string):Promise<void>;
  isGuest: boolean;
  continueAsGuest(): void;
  isAuthenticated: boolean;
  signIn(email: string, password: string, register: boolean): Promise<boolean>;
  signOut(): Promise<void>;
}
const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [guest, setGuest] = useState(guestMode);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [configured, setConfigured] = useState(false);
  const [recovering,setRecovering] = useState(()=>sessionStorage.getItem('walletwins.recovery')==='yes');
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
        if (_event === "PASSWORD_RECOVERY") {sessionStorage.setItem("walletwins.recovery","yes");setRecovering(true);navigate("/login");}
        if (_event === "SIGNED_OUT") {sessionStorage.removeItem("walletwins.recovery");setRecovering(false);}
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
  async function sendRecovery(email:string) {
    const api=await client;if(!api) throw new Error("Supabase unavailable.");
    const result=await api.auth.resetPasswordForEmail(email,{redirectTo:location.origin+"/login"});
    if(result.error) throw result.error;
  }
  async function resendConfirmation(email:string) {
    const api=await client;if(!api) throw new Error("Supabase unavailable.");
    const result=await api.auth.resend({type:"signup",email,options:{emailRedirectTo:location.origin+"/login"}});
    if(result.error) throw result.error;
  }
  async function updatePassword(password:string) {
    const api=await client;if(!api) throw new Error("Supabase unavailable.");
    const result=await api.auth.updateUser({password});
    if(result.error) throw result.error;
    sessionStorage.removeItem("walletwins.recovery");setRecovering(false);navigate("/onboard");
  }
  function continueAsGuest() {
    startGuest(); cache.clear(); setGuest(true); navigate("/onboard");
  }
  async function signOut() {
    if (guest) { endGuest(); cache.clear(); setGuest(false); navigate("/"); return; }
    const api = await client;
    const result = await api?.auth.signOut({ scope: "local" });
    if (result?.error) throw result.error;
  }
  if (!ready && !guest) return <p className="p-8 text-center">Loading Pocket Perks…</p>;
  return <AuthContext.Provider value={{ recovering,sendRecovery,resendConfirmation,updatePassword, user: guest ? {id:"guest",email:"Guest session"} : user, configured, isGuest:guest, continueAsGuest, isAuthenticated: guest || !!user, signIn, signOut }}>
    <div key={guest ? "temporary-guest" : user?.id ?? "signed-out"}>{children}</div>
  </AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("AuthProvider required");
  return context;
}
