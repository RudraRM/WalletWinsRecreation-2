import { useMemo, useState, type CSSProperties, type Dispatch, type SetStateAction } from "react";
import { Shuffle, RotateCcw } from "lucide-react";
import { recalculate, round, type Ledger } from "@shared/ledger";
import { formatCurrency as money, walletCurrency } from "@/lib/money";
import { Nearby } from "./insights";
import { RewardFocus } from "./reward-focus";
import type { Transaction } from "@shared/schema";
import "./rewards.css";

const palettes = [
  ["Forest",151,43],["Ocean",209,28],["Orchid",272,166],
  ["Berry",337,211],["Copper",24,252],["Lagoon",181,325],["Indigo",238,78]
] as const;
type Offers=Record<string,[number,number]>;
interface Props {
  all:Ledger;view:Ledger;palette:number;setPalette:(p:number)=>void;
  offers:Offers;setOffers:Dispatch<SetStateAction<Offers>>;
}
const size=25;
export function Rewards({all,view,palette,setPalette,offers,setOffers}:Props){
  const [category,select]=useState("");
  const [page,go]=useState(0);
  const [name,hue,accent]=palettes[palette];
  const choices=Array.from(new Set(view.transactions.map(t=>t.category))).sort();
  const selected=choices.includes(category)?category:"";
  const quotes=useMemo(()=>{
    const result=new Map<string,Map<string,number>>();
    const copy=structuredClone(all);
    recalculate(copy,(t,c,reward)=>{
      if(!result.has(t.id))result.set(t.id,new Map());
      result.get(t.id)!.set(c.id,reward);
    });
    return result;
  },[all]);
  const rows=view.transactions.filter(t=>!selected||t.category===selected).map(t=>{
    const cardValues=view.cards.map(c=>Math.max(0,round((quotes.get(t.id)?.get(c.id)??0)-t.rewardsEarned))*(t.amount>0?1:0));
    const issuer=Math.max(0,...cardValues);
    const prices=t.amount>0?(offers[t.id]??[0,0]):[0,0];
    const merchant=Math.max(...prices);
    const missed=round(issuer+merchant);
    return {t,cardValues,issuer,prices,merchant,missed,total:round(t.rewardsEarned+missed)};
  });
  const pages=Math.max(1,Math.ceil(rows.length/size));
  const index=Math.min(page,pages-1);
  const visible=rows.slice(index*size,(index+1)*size);
  const peak=Math.max(.01,...visible.map(r=>Math.max(0,r.total)));
  const sum=(fn:(r:typeof rows[number])=>number)=>money(round(rows.reduce((s,r)=>s+fn(r),0)));
  function update(id:string,i:number,n:number){
    setOffers(old=>{
      const pair:[number,number]=[...(old[id]??[0,0])];
      pair[i]=Number.isFinite(n)?round(Math.min(999999.99,Math.max(0,n))):0;
      return {...old,[id]:pair};
    });
  }
  return <div className="pp-rewards space-y-5" style={{"--a":hue,"--b":accent} as CSSProperties}>
    <section className="pp-panel" data-testid="purchase-breakdown" data-color={name}>
      <div className="pp-toolbar">
        <h2 className="text-xl font-bold mr-auto">Purchase breakdown</h2>
        <select aria-label="Reward category" value={selected} onChange={e=>{select(e.target.value);go(0)}}>
          <option value="">All categories</option>{choices.map(c=><option key={c}>{c}</option>)}
        </select>
        <button onClick={()=>setPalette((palette+1+Math.floor(Math.random()*(palettes.length-1)))%palettes.length)}>
          <Shuffle size={16}/>Randomize colors</button>
        <button aria-label="Reset colors" title="Reset colors" onClick={()=>setPalette(0)}><RotateCcw size={16}/></button>
        <span className="sr-only" aria-live="polite">{name} palette</span>
      </div>
      <div className="overflow-x-auto" tabIndex={0}>
        <table aria-label="Rewards by purchase">
          <thead><tr><th colSpan={5}>Purchase details</th><th className="issuer" colSpan={view.cards.length+1}>Card issuers</th><th className="seller" colSpan={4}>Merchants</th></tr>
            <tr><th>Category</th><th>Merchant</th><th>Expense</th><th>Rewards<br/>earned</th><th>Maximum<br/>missed</th>
            {view.cards.map(c=><th key={c.id} className="issuer">{c.name}</th>)}<th className="issuer">Issuer<br/>maximum</th>
            <th className="seller">Current</th><th className="seller">Merchant 1</th><th className="seller">Merchant 2</th><th className="seller">Merchant<br/>maximum</th></tr></thead>
          <tbody>{visible.map(({t,cardValues,issuer,merchant,prices,missed})=><tr key={t.id}>
            <td>{t.category}</td><td><strong>{t.merchant}</strong><small>{t.date.slice(0,10)}</small></td><td>{money(t.amount)}</td>
            <td>{t.refundPending?"Pending":money(t.rewardsEarned)}</td><td><strong>{money(missed)}</strong></td>
            {view.cards.map((c,i)=><td className="issuer" key={c.id}><span className={issuer>0&&cardValues[i]===issuer?"best":""}>{money(cardValues[i])}</span>{c.id===t.cardId&&<small>Current</small>}</td>)}
            <td className="issuer maximum">{money(issuer)}</td><td className="seller">{money(0)}</td>
            {prices.map((n,i)=><td className="seller" key={i}>{t.amount>0?<input type="number" min="0" max="999999.99" step=".01" placeholder="0.00" aria-label={"Merchant "+(i+1)+" extra for "+t.merchant} defaultValue={n||""}
              onChange={e=>update(t.id,i,e.target.valueAsNumber)} onBlur={e=>{e.target.value=n?n.toFixed(2):""}}/>:"—"}</td>)}
            <td className="seller maximum">{money(merchant)}</td>
          </tr>)}</tbody>
          <tfoot><tr><td colSpan={2}>Total · {rows.length}</td><td>{sum(r=>r.t.amount)}</td><td>{sum(r=>r.t.rewardsEarned)}</td><td>{sum(r=>r.missed)}</td>
            {view.cards.map((c,i)=><td className="issuer" key={c.id}>{sum(r=>r.cardValues[i])}</td>)}
            <td className="issuer">{sum(r=>r.issuer)}</td><td className="seller">{money(0)}</td>
            {[0,1].map(i=><td className="seller" key={i}>{sum(r=>r.prices[i])}</td>)}<td className="seller">{sum(r=>r.merchant)}</td></tr></tfoot>
        </table>
      </div>
      {pages>1&&<div className="pp-toolbar"><button disabled={!index} onClick={()=>go(index-1)}>Previous</button>Page {index+1} of {pages}<button disabled={index===pages-1} onClick={()=>go(index+1)}>Next</button></div>}
      <p className="p-5 text-sm text-muted-foreground">Enter extra rewards in {walletCurrency()} for two alternative merchants. Maximum missed adds the best card gain and merchant gain per purchase, assuming they combine. Card limits and refunds may reduce actual savings. Merchant estimates last for this dashboard session.</p>
    </section>
    <section className="pp-panel p-5 space-y-5" data-testid="comparison-chart">
      <h2 className="text-xl font-bold">Rewards by purchase</h2>
      {!visible.length&&<p>No transactions for this selection.</p>}
      {visible.map(({t,issuer,merchant,total})=><div key={t.id}>
        <div className="flex justify-between gap-3 mb-2"><b>{t.merchant} · {t.category}</b><strong>{money(total)}</strong></div>
        <div className="flex h-5 overflow-hidden rounded-md bg-muted" aria-hidden="true">{[t.rewardsEarned,issuer,merchant].map((n,i)=><i key={i} className={"tone"+i} style={{width:Math.max(0,n)/peak*100+"%"}}/>)}</div>
        <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-xs">{["Earned","Missed on card","Missed at merchant"].map((label,i)=><span key={i}><i className={"tone"+i}/>{label} {money([t.rewardsEarned,issuer,merchant][i])}</span>)}</div>
      </div>)}
    </section>
    <details className="pp-panel p-5"><summary className="font-bold cursor-pointer">More reward tools</summary>
      <div className="mt-4 space-y-4"><Nearby/>{!!view.transactions.length&&<RewardFocus transactions={view.transactions as unknown as Transaction[]} cards={view.cards}/>}</div>
    </details>
  </div>;
}
