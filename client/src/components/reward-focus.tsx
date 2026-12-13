import { useLedger, changeLedger } from "@/lib/ledger";
import { categoryAdvice } from "@/lib/category-advice";
import { motion } from "framer-motion";
import { useState } from "react";
import { Card } from "@/components/ui/card";
import type { CreditCard, Transaction } from "@shared/schema";

const dollars = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const money = (cents: number) => dollars.format(cents / 100);

type Group = {
  category: string;
  spend: number;
  extra: number;
  betterCard?: string;
  betterCardId?: string;
};

function summarize(transactions: Transaction[], cards: CreditCard[]) {
  const names = new Map(cards.map(card => [card.id, card.name]));
  const spending = new Map<string, Group>();
  const opportunities = new Map<string, Group>();

  for (const tx of transactions.filter(t=>t.amount>0)) {
    const amount = Math.round(tx.amount * 100);
    const group = spending.get(tx.category) ?? { category: tx.category, spend: 0, extra: 0 };
    group.spend += amount;
    spending.set(tx.category, group);

    if (!tx.optimalCardId || tx.optimalCardId === tx.cardId || tx.optimalRewards == null) continue;
    const betterCard = names.get(tx.optimalCardId);
    const extra = Math.round(tx.optimalRewards * 100) - Math.round(tx.rewardsEarned * 100);
    if (!betterCard || extra <= 0) continue;

    // Count only purchases that would have benefited from this card.
    const key = JSON.stringify([tx.category, tx.optimalCardId]);
    const switchGroup = opportunities.get(key) ?? { category: tx.category, betterCard, betterCardId: tx.optimalCardId, spend: 0, extra: 0 };
    switchGroup.spend += amount;
    switchGroup.extra += extra;
    opportunities.set(key, switchGroup);
  }

  const best = Array.from(opportunities.values()).sort((a, b) => b.extra - a.extra)[0];
  const categories = Array.from(spending.values()).sort((a, b) => b.spend - a.spend);
  // Roll up by category for the chart even if different cards won individual purchases.
  for (const opportunity of Array.from(opportunities.values())) {
    const category = spending.get(opportunity.category);
    if (category) category.extra += opportunity.extra;
  }
  if (best) categories.sort((a, b) => b.extra - a.extra);
  return { best, categories };
}

function suggestions(rows: Transaction[]) {
  const { merchant, category } = rows[0];
  const tips: string[] = [];
  const seen = new Set<string>();
  for (const row of rows) {
    const key = JSON.stringify([row.cardId, new Date(row.date).toISOString().slice(0,10), Math.round(row.amount * 100)]);
    if (seen.has(key)) {
      tips.push("Two charges match on card, date and amount. Check both receipts before counting them twice.");
      break;
    }
    seen.add(key);
  }
  const average = money(Math.round(rows.reduce((sum, row) => sum + row.amount, 0) * 100 / rows.length));
  if (/starbucks|sbux|coffee|dunkin|café|cafe/i.test(merchant)) {
    tips.push("Optional coffee purchase. If you want to cut back, bring a drink from home once. Your average order here was " + average + ".");
  } else if (/doordash|uber.?eats|grubhub/i.test(merchant)) {
    tips.push("Compare the checkout total with pickup. Check delivery and service fees before ordering.");
  } else if (category === "Streaming" || /subscription|membership/i.test(merchant)) {
    tips.push("Check the renewal date and last time you used this service. Pause it for a month if you rarely use it.");
  } else if (/Shopping|Dining|Entertainment|Delivery/i.test(category)) {
    tips.push("Review this discretionary spending. Set a limit before your next visit and leave out one optional extra.");
  } else if (category === "Travel") {
    tips.push("Compare the full trip price including baggage and seat fees before booking.");
  } else if (category === "Groceries") {
    tips.push("Check the unit prices of your usual items and compare store brands on your next trip.");
  }
  if (rows.length > 1) tips.push("You made " + rows.length + " purchases here averaging " + average + ". Check whether any repeat visits were optional.");
  const extra = rows.reduce((total, t) => total + Math.max(0, Math.round((t.optimalRewards ?? 0)*100) - Math.round(t.rewardsEarned*100)), 0);
  if (extra) tips.push("Your tracked rates show " + money(extra) + " in additional potential rewards here. Review the card comparisons above.");
  return tips;
}

function OptimizationPlan({ transactions }: { transactions: Transaction[] }) {
  const {data:ledger}=useLedger();
  const [feedbackError,setFeedbackError]=useState("");
  const [showHidden,setShowHidden]=useState(false);
  const [saving,setSaving]=useState(false);
  async function feedback(key:string,value:string|null) {
    setSaving(true);setFeedbackError("");
    try{await changeLedger("PUT","/api/feedback",{key,value});}
    catch(e){setFeedbackError(e instanceof Error?e.message:"Could not save feedback.");}
    finally{setSaving(false);}
  }
  const [percent, setPercent] = useState(10);
  const [selected, setSelected] = useState("");
  const [expanded, setExpanded] = useState(false);
  const groups = new Map<string, Transaction[]>();
  for (const tx of transactions.filter(t=>t.amount>0)) {
    const key = JSON.stringify([tx.category, tx.merchant.trim().toLowerCase()]);
    const group = groups.get(key) ?? [];
    group.push(tx);
    groups.set(key, group);
  }
  const items = Array.from(groups, ([key, rows]) => ({
    key, merchant: rows[0].merchant, category: rows[0].category, tips: suggestions(rows),
    spend: rows.reduce((sum, t) => sum + Math.round(t.amount * 100), 0),
  })).sort((a,b) => b.tips.length - a.tips.length || b.spend - a.spend);
  const hidden=(key:string)=>["irrelevant","necessary"].includes(ledger?.feedback[key]??"");
  const flagged = items.filter(item => item.tips.length && (showHidden||!hidden(item.key)));
  const visible=(expanded?items:flagged).filter(i=>showHidden||!hidden(i.key));
  const active = visible.find(item=>item.key===selected)??visible[0];

  const reduction = Math.round((active?.spend??0) * percent / 100);
  return (
    <section className="min-w-0 md:col-span-2" data-testid="where-to-optimize">
      <h2 className="font-bold">Where to Optimize</h2>
      <p className="my-2 text-sm text-muted-foreground">{flagged.length} of {items.length} merchant groups worth reviewing. You decide which purchases were necessary.</p>
      <div className="grid gap-4 md:grid-cols-2">
        <div>
          <div className="max-h-80 space-y-2 overflow-y-auto">
            {visible.map(item => (
              <button key={item.key} type="button" aria-pressed={active.key === item.key}
                onClick={() => setSelected(item.key)}
                className="block w-full rounded-xl border bg-card p-3 text-left text-sm aria-pressed:border-primary">
                <span className="flex justify-between gap-2"><strong className="break-all">{item.merchant}</strong>{money(item.spend)}</span>
                <span className="text-xs text-muted-foreground">{item.category} · {item.tips[0] ?? "No specific flag"}</span>
              </button>
            ))}
          </div>
          {items.length > flagged.length && <button className="mt-3 text-sm underline" onClick={() => { setExpanded(!expanded); setSelected(""); }}>
            {expanded ? "Show flagged only" : "Show all merchants"}
          </button>}
        </div>
        {active ? <motion.div key={active.key} initial={{opacity:0,y:8}} animate={{opacity:1,y:0}} className="rounded-xl bg-card p-4 text-sm">
          <h3 className="break-words font-bold">{active.merchant} · {money(active.spend)}</h3>
          {active.tips.map(tip => <p key={tip} className="mt-3">{tip}</p>)}
          <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Tip feedback">
            {(["useful","irrelevant","necessary"] as const).map(value=><button key={value} disabled={saving}
              aria-pressed={ledger?.feedback[active.key]===value} className="rounded-lg border p-2 text-xs aria-pressed:bg-accent"
              onClick={()=>void feedback(active.key,value)}>{value==="useful"?"Useful":value==="irrelevant"?"Not relevant":"Necessary purchase"}</button>)}
            {ledger?.feedback[active.key]&&<button disabled={saving} className="underline text-xs" onClick={()=>void feedback(active.key,null)}>Reset feedback</button>}
          </div>
          <p className="mt-4 text-xs text-muted-foreground">Optional spending reduction</p>
          <div className="my-2 flex gap-2">{[5,10,15].map(value =>
            <button key={value} aria-pressed={value === percent} onClick={() => setPercent(value)}
              className="rounded-lg bg-muted px-3 py-2 aria-pressed:bg-primary aria-pressed:text-primary-foreground">{value}%</button>)}</div>
          <p aria-live="polite">Target <strong>{money(active.spend - reduction)}</strong> to spend <strong>{money(reduction)} less</strong> over a similar period.</p>
        </motion.div> : <p className="text-sm">No tips remain in this view. Show hidden tips to reset your feedback.</p>}
      </div>
      <button className="mt-3 text-sm underline" onClick={()=>setShowHidden(!showHidden)}>{showHidden?"Hide dismissed tips":"Show hidden tips"}</button>
      <p role="status" className="text-sm">{feedbackError}</p>
    </section>
  );
}

export function RewardFocus({ transactions, cards }: { transactions: Transaction[]; cards: CreditCard[] }) {
  const {data:tipLedger}=useLedger();
  const [selectedCategory, selectCategory] = useState("");
  const { best, categories } = summarize(transactions, cards);
  const focus = categories.find(c => c.category === selectedCategory) ?? best ?? categories[0];
  const categoryRows = transactions.filter(t=>t.amount>0 && t.category===focus?.category && !["irrelevant","necessary"].includes(tipLedger?.feedback[JSON.stringify([t.category,t.merchant.trim().toLowerCase()])]??""));
  const showBest = best && best.category === focus?.category;
  if (!focus || focus.spend <= 0) return null;
  const metric = best ? "extra" : "spend";
  const peak = categories[0][metric];

  return (
    <Card className="grid min-w-0 gap-6 p-5 sm:p-6 md:grid-cols-2 md:items-center" data-testid="reward-focus">
      <div className="min-w-0 space-y-2 break-words">
        <h2 className="text-sm font-medium text-muted-foreground">
          {showBest ? "Best reward opportunity" : "Where to compare rates"}
        </h2>
        <label className="block text-xs text-muted-foreground">Choose a category
          <select aria-label="Comparison category" value={focus.category} onChange={e=>selectCategory(e.target.value)}
            className="mt-2 block min-h-11 w-full rounded-xl border bg-card px-3 text-sm text-foreground">
            {categories.map(c=><option key={c.category} value={c.category}>{c.category}</option>)}
          </select>
        </label>
        <p className="text-xl font-semibold tracking-tight">{focus.category} · {money(focus.spend)}</p>
        <p className="text-sm leading-relaxed">
          {showBest ? (
            <>Using <strong>{best.betterCard}</strong> for these purchases could have earned
              <strong className="text-emerald-700 dark:text-emerald-400"> {money(best.extra)} more</strong> at your entered rates.</>
          ) : (
            <>A rate one percentage point higher on this category’s spending
              would mean about <strong>{money(Math.round(focus.spend / 100))} more</strong> in rewards.</>
          )}
        </p>
        {!showBest && <p className="text-xs text-muted-foreground">Illustrative estimate only. Check the Rewards tab for comparisons using your tracked card rates.</p>}
        <motion.div key={focus.category} initial={{opacity:0,y:8}} animate={{opacity:1,y:0}} data-testid="category-advice">
          <h3 className="pt-3 text-sm font-semibold">Actions for {focus.category}</h3>
          <ul className="mt-2 space-y-2 text-sm leading-relaxed">
            {categoryAdvice(focus.category, categoryRows).map(tip=><li className="rounded-xl bg-muted/60 p-3" key={tip}>{tip}</li>)}
          </ul>
        </motion.div>
      </div>
      <figure className="min-w-0 space-y-3 border-t pt-4 md:border-l md:border-t-0 md:pl-6 md:pt-0">
        <figcaption className="text-sm font-medium">{best ? "Extra rewards by category" : "Top spending categories"}</figcaption>
        {categories.filter(row => row[metric] > 0).slice(0, 3).map(row => (
          <div key={row.category}>
            <div className="mb-1.5 flex justify-between gap-3 text-xs">
              <span className="min-w-0 break-words">{row.category}</span>
              <span className="font-medium tabular-nums">{money(row[metric])}</span>
            </div>
            <div aria-hidden="true" className="h-1.5 overflow-hidden rounded-full bg-muted">
              <motion.div initial={{width:0}} whileInView={{width:(100 * row[metric] / peak) + "%"}} viewport={{once:true}} className={best ? "h-full rounded-full bg-emerald-500" : "h-full rounded-full bg-emerald-600"}
                 />
            </div>
          </div>
        ))}
      </figure>
      <OptimizationPlan transactions={transactions} />
    </Card>
  );
}
