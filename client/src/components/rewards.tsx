import { formatCurrency } from "@/lib/money";
import { useState } from "react";
import { merchantOffers, rewardComparisons } from "@shared/comparison";
import type { Ledger } from "@shared/ledger";
import { CompareCards, Nearby, CategoryChart } from "./insights";
import { AnnualValue } from "./annual-value";
import { TransactionsSection } from "./transactions-section";
import { RewardChart } from "./reward-chart";
import { CreditCardsSection } from "./credit-cards-section";
import { RewardFocus } from "./reward-focus";
import { MissedOpportunities } from "./missed-opportunities";
import type { Transaction } from "@shared/schema";

const sections = ["Current card", "Other cards", "Merchants"] as const;
export type Section = typeof sections[number];
const money = formatCurrency;
const field = "block mt-1 w-full max-w-sm rounded-lg border bg-background p-3";
const list = "max-h-[28rem] overflow-y-auto divide-y";
const line = "grid gap-2 py-4 sm:grid-cols-3 sm:items-center [overflow-wrap:anywhere]";
const note = "text-sm text-muted-foreground";

function MerchantSavings({view}:{view:Ledger}) {
  const [rate,setRate] = useState("3");
  const [category,setCategory]=useState("");
  const valid=rate.trim()!==""&&Number(rate)>=0&&Number(rate)<=100;
  const offers = merchantOffers(view.transactions,valid?Number(rate):0);
  const categories=Array.from(new Set(offers.map(o=>o.category))).sort();
  const selected=categories.includes(category)?category:"";
  const visible=offers.filter(o=>!selected||o.category===selected);
  return <>
    <section className="space-y-4 rounded-2xl border bg-card p-5">
      <h2 className="text-xl font-bold">Savings at different merchants</h2>
      <p className={note}>Try a discount from a competing store or a cashback portal. The starting rate is an example. Check eligibility and activate the offer before shopping.</p>
      <label className="block text-sm font-medium">Example discount (%)
        <input className={field} type="number" min="0" max="100" step="0.01" value={rate} onChange={e=>setRate(e.target.value)}/>
      </label>
      <label className="block text-sm font-medium">Spending category
        <select className={field} value={selected} onChange={e=>setCategory(e.target.value)}>
          <option value="">All categories ({offers.length})</option>
          {categories.map(c=><option key={c}>{c}</option>)}
        </select>
      </label>
      {!valid&&<p role="alert">Enter a percentage from 0 to 100.</p>}
      <ul className={list}>{visible.map(o=><li className={line} key={JSON.stringify([o.merchant,o.category])}>
        <div><strong>{o.merchant}</strong><p className={note}>{o.category} · {money(o.spend)} net spend</p></div>
        <span className="text-sm">{o.spend<=0?"No positive net spend":valid?"Target price · "+money(o.spend-o.savings):"Estimate unavailable"}</span>
        <strong className="text-primary sm:text-right">{valid?"Save "+money(o.savings):"—"}</strong>
      </li>)}</ul>
      {!offers.length && <p>No merchants in this period.</p>}
    </section>
    <Nearby/>
  </>;
}

function CardSavings({all,view}:{all:Ledger;view:Ledger}) {
  const rows = rewardComparisons(view);
  const transactions = view.transactions as unknown as Transaction[];
  return <>
    <section className="space-y-3 rounded-2xl border bg-card p-5">
      <h2 className="text-xl font-bold">Rewards savings on other cards</h2>
      <p className={note}>Each purchase is compared independently using the remaining monthly limits at that time. Estimates exclude later refunds and may not all be achievable together.</p>
      {view.cards.length<2 ? <p>Import a second card to compare rewards.</p> : !rows.length ? <p>No purchases in this period.</p> :
        <ul className={list}>{rows.map(({purchase:t,used,best,potential,missed})=><li key={t.id} className={line}>
          <div><strong>{t.merchant} · {money(t.amount)}</strong><p className={note}>{t.category} · {t.date.slice(0,10)}</p></div>
          <div className="text-sm">{used.name} earned {money(t.rewardsEarned)}<p className="font-medium">{best.name} could earn {money(potential)}</p></div>
          <strong className="text-primary sm:text-right">{missed ? money(missed)+" missed":"Best rate used"}</strong>
        </li>)}</ul>}
    </section>
    <CompareCards all={all} view={view}/>
    <MissedOpportunities transactions={transactions} cards={view.cards} isLoading={false}/>
    {!!transactions.length && <RewardFocus transactions={transactions} cards={view.cards}/>}
  </>;
}

function CurrentCard({view}:{view:Ledger}) {
  const [selected,select] = useState("");
  const card = view.cards.find(c=>c.id===selected) ?? view.cards[0];
  const rows = view.transactions.filter(t=>t.cardId===card?.id).sort((a,b)=>b.date.localeCompare(a.date));
  return <>
    <section className="space-y-4 rounded-2xl border bg-card p-5">
      <h2 className="text-xl font-bold">Current card expenses</h2>
      <label className="block text-sm font-medium">Debit or credit card
        <select className={field} value={card?.id ?? ""} onChange={e=>select(e.target.value)}>
          {view.cards.map(c=><option key={c.id} value={c.id}>{c.name} · {c.cardType}</option>)}
        </select>
      </label>
      <p className={note}>Rewards are estimated from your saved rates. Check your statement for posted amounts.</p>
      <ul className={list}>{rows.map(t=><li key={t.id} className={line}>
        <div><strong>{t.merchant}</strong><p className={note}>{t.date.slice(0,10)} · {t.category}</p></div>
        <div>{money(t.amount)} <span className={note}>on {card.name}</span></div>
        <strong className="text-primary sm:text-right">{t.refundPending?"Refund pending":money(t.rewardsEarned)+" rewards"}</strong>
      </li>)}</ul>
      {!rows.length && <p>No transactions on this card in this period.</p>}
    </section>
    <h2 className="text-xl font-bold">All cards</h2>
    <CategoryChart view={view}/>
    <AnnualValue/>
    <div className={view.cards.length===1?"dashboard-pair single-card":"dashboard-pair"}>
      <RewardChart cards={view.cards} isLoading={false}/>
      <CreditCardsSection cards={view.cards} categories={view.categories} isLoading={false}/>
    </div>
    <TransactionsSection transactions={view.transactions as unknown as Transaction[]} cards={view.cards} isLoading={false}/>
  </>;
}

interface Props { all:Ledger; view:Ledger; section:Section; onChange:(section:Section)=>void }
export function Rewards({all,view,section,onChange}:Props) {
  return <>
    <div role="group" aria-label="Rewards views" className="grid grid-cols-3 gap-1 rounded-xl border bg-card p-1">
      {sections.map(name=><button key={name} aria-pressed={name===section} onClick={()=>onChange(name)}
        className="rounded-lg px-1 py-3 text-xs font-semibold aria-pressed:bg-primary aria-pressed:text-primary-foreground sm:text-sm">{name}</button>)}
    </div>
    {section==="Current card" ? <CurrentCard view={view}/> : section==="Other cards" ? <CardSavings all={all} view={view}/> : <MerchantSavings view={view}/>}
  </>;
}
