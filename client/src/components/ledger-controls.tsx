import { walletCurrency } from "@/lib/money";
import { useState } from "react";
import { useLedger, changeLedger, exportRows, useRange } from "@/lib/ledger";
import type { Ledger, Row, Card } from "@shared/ledger";
import { CATEGORIES } from "@shared/categorizer";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

export function RangeControls({range}:{range:ReturnType<typeof useRange>}) {
  return <div className="flex flex-wrap items-end gap-3 rounded-xl border bg-card p-4">
    <label className="min-w-0 text-sm">From<Input type="date" value={range.from} onChange={e=>range.setFrom(e.target.value)}/></label>
    <label className="min-w-0 text-sm">Through<Input type="date" value={range.to} onChange={e=>range.setTo(e.target.value)}/></label>
    <Button variant="outline" onClick={()=>{range.setFrom("");range.setTo("");}}>All dates</Button>
    <Button variant="outline" disabled={range.invalid||!range.state.transactions.length} onClick={()=>exportRows(range.state.transactions,range.state)}>Export CSV</Button>
    <p className="w-full text-xs text-muted-foreground">{range.invalid?"Start date must precede end date.":"Showing "+(range.from||"first import")+" through "+(range.to||"latest import")+". Rewards use full calendar-month activity before filtering."}</p>
  </div>;
}
export function LedgerManager() {
  const {data:state}=useLedger();
  const [message,setMessage]=useState(""),[busy,setBusy]=useState(false);
  async function run(fn:()=>Promise<unknown>) {
    setBusy(true);setMessage("");
    try{await fn();setMessage("Changes saved.");}
    catch(e){setMessage(e instanceof Error?e.message:"Please try again.");}
    finally{setBusy(false);}
  }
  if(!state) return null;
  return <section className="space-y-5" data-testid="ledger-manager">
    <h2 className="text-xl font-bold">Manage imports and card rates</h2>
    <p role="status" className="text-sm">{message}</p>
    <details className="rounded-xl border bg-card p-4" open>
      <summary className="cursor-pointer font-semibold">Imports and undo</summary>
      <p className="my-2 text-xs text-muted-foreground">Deleting removes the imported rows from your totals. Undo restores their most recent saved edits. Earlier data is grouped by card.</p>
      {state.batches.map(batch=><div key={batch.id} className="my-2 flex flex-wrap items-center justify-between gap-3 rounded-lg border p-3 text-sm">
        <span className="min-w-0 break-words">{batch.name} · {batch.count} rows{batch.deleted?" · deleted":""}</span>
        <Button disabled={busy} variant="outline" onClick={()=>void run(async()=>{
          if(!batch.deleted&&!window.confirm("Remove this import from your totals? You can undo it here.")) return;
          await changeLedger(batch.deleted?"POST":"DELETE","/api/statements/"+batch.id+(batch.deleted?"/restore":""));
        })}>{batch.deleted?"Undo deletion":"Delete import"}</Button>
      </div>)}
    </details>
    <details className="rounded-xl border bg-card p-4">
      <summary className="cursor-pointer font-semibold">Base rates, category caps and annual fees</summary>
      <p className="my-3 text-sm text-muted-foreground">Enter rates as percentages. A blank cap is unlimited. Caps apply to category spending on a card each calendar month, then the base rate applies. Refunds reverse the original reward proportionally and do not reopen the cap. Caps shared across categories and points valuations are not modeled.</p>
      {state.cards.map(card=><CardForm key={card.id+JSON.stringify(card)+JSON.stringify(state.categories)} card={card} state={state} busy={busy} run={run}/>)}
    </details>
    <details className="rounded-xl border bg-card p-4">
      <summary className="cursor-pointer font-semibold">Edit saved transactions</summary>
      <p className="my-3 text-sm text-muted-foreground">Change merchant, date, category or amount. Negative amounts are refunds. Matching is optional. An unmatched refund is included in spending while its reward adjustment is pending.</p>
      <div className="max-h-[36rem] space-y-3 overflow-y-auto">
        {state.transactions.map(row=><RowForm key={row.id+JSON.stringify(row)} row={row} state={state} busy={busy} run={run}/>)}
      </div>
    </details>
  </section>;
}
type Runner=(fn:()=>Promise<unknown>)=>Promise<void>;
function CardForm({card,state,busy,run}:{card:Card;state:Ledger;busy:boolean;run:Runner}) {
  return <form className="my-4 space-y-3 rounded-xl border p-3" onSubmit={e=>{
    e.preventDefault();const data=new FormData(e.currentTarget);
    void run(()=>changeLedger("PATCH","/api/cards/"+card.id,{baseRate:data.get("baseRate"),annualFee:data.get("annualFee"),
      categories:state.categories.filter(c=>c.cardId===card.id).map(c=>({id:c.id,rewardRate:data.get(c.id+"rate"),maxMonthlySpend:data.get(c.id+"cap")}))}));
  }}>
    <h3 className="break-words font-semibold">{card.name}</h3>
    <div className="grid gap-3 sm:grid-cols-2">
      <label className="text-sm">Base rate %<Input name="baseRate" type="number" required min="0" max="100" step=".01" defaultValue={card.baseRate??0}/></label>
      <label className="text-sm">Annual fee {walletCurrency()}<Input name="annualFee" type="number" required min="0" step=".01" defaultValue={card.annualFee}/></label>
      {state.categories.filter(c=>c.cardId===card.id).map(c=><fieldset key={c.id} className="min-w-0 space-y-2 rounded-lg border p-2">
        <legend className="text-sm">{c.category}</legend>
        <label className="block text-xs">Rate %<Input name={c.id+"rate"} type="number" required min="0" max="100" step=".01" defaultValue={c.rewardRate}/></label>
        <label className="block text-xs">Monthly spending cap {walletCurrency()}<Input name={c.id+"cap"} type="number" min="0" step=".01" placeholder="Unlimited" defaultValue={c.maxMonthlySpend??""}/></label>
      </fieldset>)}
    </div>
    <p className="text-xs text-muted-foreground">Annual fee {card.annualFee.toFixed(2)}. At the current settings, lifetime imported rewards less one annual fee total {(card.totalRewards-card.annualFee).toFixed(2)}. Compare a full year of activity before assessing annual value.</p>
    <Button disabled={busy}>Save rates for {card.name}</Button>
  </form>;
}
function RowForm({row,state,busy,run}:{row:Row;state:Ledger;busy:boolean;run:Runner}) {
  return <form className="grid gap-3 rounded-xl border p-3 sm:grid-cols-2" onSubmit={e=>{
    e.preventDefault();const data=new FormData(e.currentTarget);
    void run(()=>changeLedger("PATCH","/api/transactions/"+row.id,Object.fromEntries(data)));
  }}>
    <label className="text-xs">Merchant<Input name="merchant" required defaultValue={row.merchant}/></label>
    <label className="text-xs">Date<Input name="date" type="date" required defaultValue={row.date.slice(0,10)}/></label>
    <label className="text-xs">Amount {walletCurrency()}<Input name="amount" type="number" step=".01" required defaultValue={row.amount}/></label>
    <label className="text-xs">Category<select className="min-h-11 w-full rounded-lg border bg-background p-2" name="category" defaultValue={row.category}>
      {Array.from(new Set([...CATEGORIES,row.category])).map(c=><option key={c}>{c}</option>)}
    </select></label>
    <label className="text-xs sm:col-span-2">Refund of purchase<select className="min-h-11 w-full rounded-lg border bg-background p-2" name="refundOf" defaultValue={row.refundOf??""}>
      <option value="">{row.amount<0?"Automatic match, or review later":"Not a refund"}</option>
      {state.transactions.filter(t=>t.cardId===row.cardId&&t.amount>0&&t.id!==row.id).map(t=><option key={t.id} value={t.id}>{t.date.slice(0,10)} · {t.merchant} · {t.amount.toFixed(2)}</option>)}
    </select></label>
    <Button disabled={busy}>Save transaction</Button>
  </form>;
}
