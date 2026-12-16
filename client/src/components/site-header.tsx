import { Link, useLocation } from "wouter";
import { ArrowUpRight, LogOut } from "lucide-react";
import { motion } from "framer-motion";
import { useAuth } from "@/lib/auth";
import { ThemeToggle } from "@/components/theme-toggle";
import { useToast } from "@/hooks/use-toast";

export function Brand() {
  return <Link href="/" className="brand" aria-label="Pocket Perks home">
    <img width="37" height="37" src="/pocket-perks.svg" alt="" /> Pocket Perks
  </Link>;
}

const links = [["/onboard", "Upload Statement"], ["/dashboard", "Dashboard"], ["/statements", "Statements"]];

export function SiteHeader() {
  const { user, signOut, isGuest, continueAsGuest } = useAuth();
  const [path] = useLocation();
  const { toast } = useToast();
  return (
    <header className={user ? "mast mast-app" : "mast"}>
      <div className="wrap mast-row">
        <Brand />
        {user ? (
          <nav aria-label="Workspace" className="work-nav">
            {links.map(([href, label]) => (
              <Link key={href} href={href} aria-current={path === href ? "page" : undefined}>
                {path === href && <motion.span layoutId="nav-item" className="nav-track" transition={{ duration: .25 }} />}
                <span className="relative">{label}</span>
              </Link>
            ))}
          </nav>
        ) : path === "/" ? (
          <nav aria-label="Overview" className="public-nav">
            <a href="#features">Features</a><a href="#how">How it works</a><a href="#faq">FAQ</a>
          </nav>
        ) : <Link href="/" className="public-nav">Overview</Link>}
        <div className="mast-account">
        {user && <span className="account-email" title={user.email}>{user.email}</span>}
        <div className="mast-actions">
          <ThemeToggle />
          {user ? (
            <button className="pill compact" onClick={() => signOut().catch(() =>
              toast({ title: "Could not clear saved session", description: "Clear site data before reloading.", variant: "destructive" })
            )}>{isGuest ? "End guest session" : "Sign Out"} <LogOut size={15}/></button>
          ) : path !== "/login" && <><button className="text-xs font-medium" onClick={continueAsGuest}>No sign in</button><Link className="pill compact" href="/login">Sign In <ArrowUpRight size={17}/></Link></>}
        </div>
        </div>
      </div>
    </header>
  );
}
