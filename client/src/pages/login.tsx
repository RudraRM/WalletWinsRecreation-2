import { emailCallback } from "@/lib/supabase";
import { CardArt } from "@/components/card-art";
import { motion } from "framer-motion";
import { useState } from "react";
import { Link, Redirect } from "wouter";
import { ArrowRight, UserRound, Eye, EyeOff } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { Button } from "@/components/ui/button";

export default function Login() {
  const {isAuthenticated,signIn,configured,continueAsGuest,recovering,sendRecovery,resendConfirmation,updatePassword}=useAuth();
  const [message,notify]=useState("");
  const [mode,setMode]=useState<"login"|"signup"|"reset">("login");
  const [pending,setPending]=useState(false);
  const [visible,setVisible]=useState(false);
  const [email,setEmail]=useState("");
  const [cooldown,setCooldown]=useState(0);
  if(isAuthenticated&&!recovering) return <Redirect to="/onboard" replace />;
  async function run(action:()=>Promise<unknown>) {
    setPending(true);notify("");
    try {await action();}
    catch(error) {
      const raw=error instanceof Error?error.message:"Please try again.";
      notify(/rate.?limit|too many/i.test(raw)?"Too many email requests. Wait before retrying. Your Supabase email provider may have reached its hourly limit.":raw);
    } finally {setPending(false);}
  }
  async function send(action:()=>Promise<void>) {
    if(Date.now()<cooldown) throw new Error("Wait one minute before requesting another email.");
    setCooldown(Date.now()+60000);await action();
    notify("If this address is eligible, an email will arrive. Check spam and use the latest link.");
  }
  const title=recovering?"Set a new password":mode==="signup"?"Join":mode==="reset"?"Reset password":"Sign in to";
  return <main className="wrap login-panel">
    <motion.section initial={{opacity:0,y:18}} animate={{opacity:1,y:0}}>
      <div className="eyebrow mb-6"><UserRound size={17}/> Account access</div>
      <h1>{title}<br/><em>Pocket Perks.</em></h1>
      {configured?<form className="my-6 space-y-4" onSubmit={event=>{
        event.preventDefault();const data=new FormData(event.currentTarget);
        void run(async()=>{
          if(recovering) {await updatePassword(String(data.get("password")));return;}
          if(mode==="reset") {await send(()=>sendRecovery(email));return;}
          const active=await signIn(email.trim(),String(data.get("password")),mode==="signup");
          if(!active) notify("Check your email for a confirmation link, then sign in.");
        });
      }}>
        {!recovering&&<label className="block">Email<input required autoComplete="email" name="email" type="email" value={email}
          onChange={e=>setEmail(e.target.value)} className="mt-1 w-full border bg-background p-3"/></label>}
        {(recovering||mode!=="reset")&&<div>
          <label htmlFor="password" className="block">Password</label>
          <div className="relative mt-1">
            <input id="password" required minLength={recovering||mode==="signup"?8:undefined}
              autoComplete={recovering||mode==="signup"?"new-password":"current-password"} name="password"
              type={visible?"text":"password"} className="w-full border bg-background p-3 pr-14"/>
            <button type="button" aria-label={visible?"Hide password":"Show password"} aria-pressed={visible}
              className="absolute right-1 top-1 grid h-11 w-11 place-items-center" onClick={()=>setVisible(!visible)}>
              {visible?<EyeOff size={20}/>:<Eye size={20}/>}
            </button>
          </div>
        </div>}
        <Button disabled={pending} type="submit" className="w-full">{pending?"Please wait…":recovering?"Save new password":mode==="signup"?"Create account":mode==="reset"?"Send reset link":"Sign in"}<ArrowRight/></Button>
        <p role="status">{message}</p>
        {!recovering&&<div className="flex flex-wrap gap-4 text-sm underline">
          <button type="button" disabled={pending} onClick={()=>{setMode(mode==="signup"?"login":"signup");notify("");setVisible(false);}}>{mode==="signup"?"Already registered? Sign in":"Create an account"}</button>
          <button type="button" disabled={pending} onClick={()=>{setMode(mode==="reset"?"login":"reset");notify("");setVisible(false);}}>{mode==="reset"?"Back to sign in":"Forgot password?"}</button>
          <button type="button" disabled={pending} onClick={()=>void run(async()=>{
            if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) throw new Error("Enter your email first.");
            await send(()=>resendConfirmation(email.trim()));
          })}>Resend confirmation</button>
        </div>}
      </form>:<p className="my-6">Sign-in is unavailable. Check the Supabase settings and restart Pocket Perks.</p>}
      {!recovering&&<><Button variant="outline" onClick={continueAsGuest} className="mb-3 w-full">Continue without signing in</Button>
      <p className="mb-5 text-xs text-muted-foreground">Refreshing or closing this page signs you out and clears guest imports. {emailCallback ? "Confirmed account imports remain saved." : "Account imports stay on this computer and don’t sync to other devices."}</p></>}
      <Link className="text-sm font-medium hover:underline" href="/">Back to overview</Link>
    </motion.section><CardArt/>
  </main>;
}
