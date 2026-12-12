import { CardArt } from "@/components/card-art";
import { motion } from "framer-motion";
import { useState } from "react";
import { Link, Redirect } from "wouter";
import { ArrowRight, UserRound } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { Button } from "@/components/ui/button";

export default function Login() {
  const { isAuthenticated, signIn, configured, continueAsGuest } = useAuth();
  const [message, notify] = useState("");
  const [register, setRegister] = useState(false);
  const [pending, setPending] = useState(false);

  if (isAuthenticated) return <Redirect to="/onboard" replace />;

  async function startSession(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    notify("");
    const form = new FormData(event.currentTarget);
    try {
      const active = await signIn(String(form.get("email")).trim(), String(form.get("password")), register);
      if (!active) notify("Check your email for a confirmation link, then sign in.");
    } catch (error) {
      notify(error instanceof Error ? error.message : "Please try again.");
    } finally {
      setPending(false);
    }
  }

  return (
    <main className="wrap login-panel">
      <motion.section initial={{ opacity:0, y:18 }} animate={{opacity:1, y:0}}>
        <div className="eyebrow mb-6"><UserRound size={17}/> Account access</div>
        <h1>{register ? "Join" : "Sign in to"}<br/><em>WalletWins.</em></h1>
        {configured ? <form className="my-6 space-y-4" onSubmit={startSession}>
          <label className="block">Email<input required autoComplete="email" name="email" type="email" className="mt-1 w-full border bg-background p-3" /></label>
          <label className="block">Password<input required autoComplete={register ? "new-password" : "current-password"} name="password" type="password" className="mt-1 w-full border bg-background p-3" /></label>
          <Button disabled={pending} type="submit" className="w-full">{pending ? "Please wait…" : register ? "Create account" : "Sign in"} <ArrowRight /></Button>
          <p role="status">{message}</p>
          <button type="button" disabled={pending} className="text-sm underline" onClick={() => { setRegister(!register); notify(""); }}>{register ? "Already registered? Sign in" : "Create an account"}</button>
        </form> : <p className="my-6">Sign-in is unavailable. Check the Supabase settings and restart WalletWins.</p>}
        <Button variant="outline" onClick={continueAsGuest} className="mb-3 w-full">Continue without signing in</Button>
        <p className="mb-5 text-xs text-muted-foreground">Guest imports stay in this tab until you close it or end the guest session. They are never added to an account.</p>
        <Link className="text-sm font-medium hover:underline" href="/">Back to overview</Link>
      </motion.section>
      <CardArt />
    </main>
  );
}
