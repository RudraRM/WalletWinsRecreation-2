import { useState } from "react";
import { Link } from "wouter";
import { motion } from "framer-motion";
import { ArrowDown, ArrowRight, ChartNoAxesCombined, Check, Layers, Plus, ShieldCheck, Sparkles } from "lucide-react";
import { CardArt } from "@/components/card-art";
import { Brand } from "@/components/site-header";
import { useAuth } from "@/lib/auth";

const features = [
  { icon: Layers, title: "One view of your cards", copy: "Bring purchases from different statements together by card and category." },
  { icon: ChartNoAxesCombined, title: "Rewards you missed", copy: "See where another card in your wallet could have earned more." },
  { icon: ShieldCheck, title: "No bank login", copy: "Your browser reads each file locally. You decide which purchases to save." },
];

const steps = [
  ["Choose a statement", "Use a digital PDF, TXT, CSV, OFX or QFX file. Start with sample data while sign-in is in test mode."],
  ["Check the details", "Review merchants and categories, remove unwanted rows and enter the rates for each card."],
  ["Compare your rewards", "Explore the dashboard to see what you earned, which card could have done better and where to cut spending."],
];
const questions = [
  ["Do I need to connect a bank account?", "No. WalletWins reads statement exports in your browser without requesting your bank credentials."],
  ["How are rewards calculated?", "Each purchase amount is multiplied by the category rate you enter. Estimates may differ from actual rewards because of caps, fees or special offers."],
  ["What happens to my data?", "The original file stays in your browser. When you confirm an import, card details, rates and purchases are saved on the WalletWins server. The test sign-in uses a shared database, so use fictional statements only."],
  ["Which files can I use?", "Upload a digital PDF with selectable text, TXT, CSV, OFX or QFX file up to 10 MB. PDFs can contain up to 25 pages. Scans and image-only statements aren’t supported."],
];
const examples = [
  { category: "Groceries", amount: 420, rates: [1, 3] },
  { category: "Dining", amount: 185, rates: [2, 4] },
  { category: "Travel", amount: 650, rates: [1, 2] },
];

function Comparison() {
  const [index, setIndex] = useState(0);
  const { amount, rates } = examples[index];
  return (
    <div className="demo">
      <div className="demo-title">Example purchase <span>${amount.toFixed(2)}</span></div>
      <div className="segments" role="group" aria-label="Example purchase category">
        {examples.map((item,i) => <button key={item.category} aria-pressed={index === i} onClick={() => setIndex(i)}>{item.category}</button>)}
      </div>
      {rates.map((rate,i) => (
        <div key={i} className="demo-row">
          <div><span>{i ? "Rewards" : "Everyday"} card · {rate}%</span><strong>${(amount*rate/100).toFixed(2)}</strong></div>
          <div className="bar"><motion.div animate={{width: (rate/4*100)+"%"}} transition={{duration:.5}}/></div>
        </div>
      ))}
      <div className="result" aria-live="polite"><Check size={18}/> ${(amount*(rates[1]-rates[0])/100).toFixed(2)} more with the Rewards card</div>
    </div>
  );
}

export default function Landing() {
  const { isAuthenticated } = useAuth();
  const target = isAuthenticated ? "/onboard" : "/login";
  const label = isAuthenticated ? "Upload a statement" : "Get started";
  return (
    <main className="home">
      <section className="hero wrap">
        <motion.div className="intro" initial={{opacity:0,y:24}} animate={{opacity:1,y:0}} transition={{ duration:.65, ease:"easeOut" }}>
          <div className="eyebrow"><Sparkles size={17}/> Credit card rewards tracker</div>
          <h1 data-testid="text-hero-heading">Your cards.<br/><em>More rewards.</em></h1>
          <p>See what you earned, spot missed rewards, and find the best card in your wallet for each purchase.</p>
          <div className="actions">
            <Link className="pill" href={target} data-testid={isAuthenticated ? "button-upload-statement" : "button-sign-in"}>{label} <ArrowRight size={19}/></Link>
            {isAuthenticated ? <Link href="/dashboard" className="secondary-link">View dashboard <ArrowRight size={17}/></Link>
              : <a href="#how" className="secondary-link">How it works <ArrowDown size={17}/></a>}
          </div>
        </motion.div>
        <CardArt />
      </section>
      <section className="wrap benefits" id="features" aria-label="Features">
        {features.map(({icon: Icon, title, copy}, i) => (
          <motion.article whileHover={{y:-5}} key={title} initial={{opacity:0,y:14}} whileInView={{opacity:1,y:0}} viewport={{once:true}} transition={{delay:i*.09}}>
            <span><Icon size={23} strokeWidth={1.8}/></span>
            <div><h2>{title}</h2><p>{copy}</p></div>
          </motion.article>
        ))}
      </section>
      <section className="walkthrough" id="how">
        <div className="wrap split">
          <div>
            <div className="eyebrow">How it works</div>
            <h2 className="display">From statement<br/>to <em>strategy.</em></h2>
            {steps.map(([title,copy],i) => <motion.div className="step" key={title} initial={{opacity:0,x:-18}} whileInView={{opacity:1,x:0}} viewport={{once:true}} transition={{delay:i*.09}}><span>0{i+1}</span><div><h3>{title}</h3><p>{copy}</p></div></motion.div>)}
          </div>
          <motion.div initial={{opacity:0,y:25}} whileInView={{opacity:1,y:0}} viewport={{once:true}} transition={{duration:.5}}><Comparison/></motion.div>
        </div>
      </section>
      <section id="faq" className="wrap split questions">
        <h2 className="display">Common <em>questions.</em></h2>
        <div>{questions.map(([question,answer]) => <motion.details initial={{opacity:0,y:16}} whileInView={{opacity:1,y:0}} viewport={{once:true}} key={question}><summary>{question}<Plus size={19}/></summary><p>{answer}</p></motion.details>)}</div>
      </section>
      <motion.div initial={{scale:.96,opacity:0}} whileInView={{scale:1,opacity:1}} viewport={{once:true}} className="wrap final-cta">
        <h2 className="display">See what <em>adds up.</em></h2>
        <Link href={target} className="pill">{label} <ArrowRight size={18}/></Link>
      </motion.div>
      <footer className="wrap"><Brand/><Link href={isAuthenticated ? "/dashboard" : "/login"}>{isAuthenticated ? "Dashboard" : "Sign In"} ↗</Link></footer>
    </main>
  );
}
