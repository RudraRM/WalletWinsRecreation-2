import { formatCurrency } from "@/lib/money";
import { useState } from "react";
import { useLedger } from "@/lib/ledger";
export function AnnualValue() {
  const {data}=useLedger();
  const years=Array.from(new Set(data?.transactions.map(t=>t.date.slice(0,4))??[])).sort().reverse();
  const [selected,setSelected]=useState("");
  const year=years.includes(selected)?selected:years[0];
  if(!data||!year) return null;
  const rows=data.transactions.filter(t=>t.date.startsWith(year));
  const months=new Set(rows.map(t=>t.date.slice(0,7))).size;
  const annual=(amount:number)=>amount*12/months;
  const fees=data.cards.reduce((s,c)=>s+c.annualFee,0);
  const earnedTotal=rows.reduce((s,t)=>s+t.rewardsEarned,0);
  const extra=rows.reduce((s,t)=>s+(t.amount>0?Math.max(0,(t.optimalRewards??0)-t.rewardsEarned):0),0);
  return <section className="space-y-3 rounded-xl border bg-card p-5">
    <h2 className="text-lg font-bold">Annual value after card fees</h2>
    <label className="text-sm">Calendar year <select className="ml-2 min-h-11 rounded-lg border bg-background p-2" value={year} onChange={e=>setSelected(e.target.value)}>{years.map(y=><option key={y}>{y}</option>)}</select></label>
    <p className="text-xs text-muted-foreground">This section uses all imported activity in the chosen calendar year, independently of the dashboard date filter. One full annual fee is deducted per card. Import the full year before judging annual value. These are cash-equivalent percentage estimates, with no point valuation or sign-up bonuses.</p>
    <div className="rounded-xl bg-muted p-4">
      <strong>12-month estimate after fees · {formatCurrency((annual(earnedTotal)-fees))}</strong>
      <p className="text-sm">Estimated additional rewards · {formatCurrency(annual(extra))} per year</p>
      <p className="text-xs">Based on {months} active month(s) repeated at the same pace. Partial months count as full months. Edit fees in Manage.</p>
    </div>
    {data.cards.map(c=>{
      const earned=data.transactions.filter(t=>t.cardId===c.id&&t.date.startsWith(year)).reduce((s,t)=>s+t.rewardsEarned,0);
      return <div className="flex flex-wrap justify-between gap-2 rounded-lg bg-muted p-3 text-sm" key={c.id}>
        <strong className="break-words">{c.name}</strong><span>Rewards {formatCurrency(earned)} − fee {formatCurrency(c.annualFee)} = <strong>{formatCurrency((earned-c.annualFee))}</strong></span>
      </div>;
    })}
  </section>;
}
