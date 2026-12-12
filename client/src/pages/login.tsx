import { CardArt } from "@/components/card-art";
import { motion } from "framer-motion";
import { useState } from "react";
import { Link, Redirect } from "wouter";
import { ArrowRight, UserRound } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { Button } from "@/components/ui/button";

export default function Login() {
  const { isAuthenticated, signIn } = useAuth();
  const [error, setError] = useState(false);
  const [pending, setPending] = useState(false);

  if (isAuthenticated) return <Redirect to="/onboard" replace />;

  async function startSession() {
    setPending(true);
    setError(false);
    try {
      await signIn();
    } catch {
      setError(true);
      setPending(false);
    }
  }

  return (
    <main className="wrap login-panel">
      <motion.section initial={{ opacity:0, y:18 }} animate={{opacity:1, y:0}}>
        <div className="eyebrow mb-6"><UserRound size={17}/> Test account</div>
        <h1>Sign in to<br/><em>WalletWins.</em></h1>
        <p className="mt-5 text-sm text-muted-foreground">Explore the dashboard with a sample statement.</p>
        <Button disabled={pending} onClick={startSession} className="mt-6 w-full">
          {pending ? "Signing in…" : "Continue as Test User"} <ArrowRight className="h-4 w-4" />
        </Button>
        {error && <p role="alert" className="mt-3 text-sm text-destructive">Allow local storage in this browser and try again.</p>}
        <p className="my-5 text-xs leading-relaxed text-muted-foreground">
          This test session stays in your browser until you sign out. All users share the same data. Use sample statements only.
        </p>
        <Link className="text-sm font-medium hover:underline" href="/">Back to overview</Link>
      </motion.section>
      <CardArt />
    </main>
  );
}
