import { discover, type Place } from "@shared/places";
import { CATEGORIES } from "@shared/categorizer";
import { formatMoney, regions, type Region } from "@shared/regions";
import { walletRegion } from "@/lib/money";
import { formatCurrency } from "@/lib/money";
import {useState} from "react";
import {motion,useReducedMotion} from "framer-motion";
import {breakdown,comparePurchase} from "@shared/comparison";
import {round,type Ledger} from "@shared/ledger";

const money=formatCurrency;
const panel="min-w-0 rounded-2xl border bg-card p-4 sm:p-6 space-y-5";
const field="mt-1 block w-full min-w-0 rounded-xl border bg-background p-3 text-sm";
const action="rounded-full bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground";
function Bar({label,value,peak,alt=false,format=money}:{format?:(n:number)=>string;label:string;value:number;peak:number;alt?:boolean}){
  const less=useReducedMotion();
  return <div className="space-y-1.5">
    <div className="flex flex-wrap justify-between gap-2 text-sm"><span className="min-w-0 break-words">{label}</span><strong>{format(value)}</strong></div>
    <div aria-hidden className="h-2 overflow-hidden rounded-full bg-muted">
      <motion.div initial={false} animate={{width:Math.abs(value)/Math.max(peak,.01)*100+"%"}}
        transition={{duration:less?0:.3}} className={"h-full rounded-full "+(value<0?"bg-rose-500":alt?"bg-amber-500":"bg-emerald-500")}/>
    </div>
  </div>;
}

export function CompareCards({all,view}:{all:Ledger;view:Ledger}){
  const [id,select]=useState("");
  const [hidden,hide]=useState<string[]>([]);
  const purchases=view.transactions.filter(r=>r.amount>0);
  const row=purchases.find(t=>t.id===id)??purchases[0];
  if(!row)return <p>No purchases in this period.</p>;
  const list=comparePurchase(all,row);
  const shown=list.filter(x=>x.card.id===row.cardId||!hidden.includes(x.card.id));
  const best=shown[0].reward;
  const gain=round(best-row.rewardsEarned);
  return <section className={panel}>
    <label className="block font-semibold">Choose a purchase
      <select className={field} value={row.id} onChange={e=>select(e.target.value)}>
        {purchases.map(t=><option key={t.id} value={t.id}>{t.date.slice(0,10)} · {t.merchant} · {money(t.amount)} · {all.cards.find(c=>c.id===t.cardId)?.name}</option>)}
      </select>
    </label>
    <div className="flex flex-wrap gap-3">{list.map(({card})=><label key={card.id} className="min-w-0 break-words rounded-xl bg-muted p-3 text-sm">
      <input type="checkbox" checked={row.cardId===card.id||!hidden.includes(card.id)} disabled={row.cardId===card.id}
        onChange={e=>hide(e.target.checked?hidden.filter(i=>i!==card.id):[...hidden,card.id])}/> {card.name}</label>)}</div>
    <div className="rounded-xl bg-muted p-4"><p className="text-sm">{row.category} · {money(row.amount)} before refunds</p>
      <h3 className="break-words text-xl font-bold">{shown.length<2 ? list.length<2?"Import a second card to compare":"Select another card":gain>0?shown[0].card.name+" could have earned "+money(gain)+" more":"You matched the best selected rate"}</h3>
    </div>
    {shown.map(({card,reward})=><Bar key={card.id} label={card.name+(card.id===row.cardId?" · used":"")+" · "+(100*reward/row.amount).toFixed(2)+"% effective"} value={reward} peak={best}/>)}
    <p className="text-xs text-muted-foreground">Estimated for this purchase using your rates and remaining monthly limits. Fees excluded.</p>
  </section>;
}

export function CategoryChart({view}:{view:Ledger}){
  const [rewards,toggle]=useState(true);
  const groups=breakdown(view.transactions);
  const total=(key:"spent"|"earned"|"missed")=>groups.reduce((sum,g)=>sum+g[key],0);
  const peak=groups.reduce((max,g)=>Math.max(max,...(rewards?[Math.abs(g.earned),g.missed]:[Math.abs(g.spent)])),0);
  return <section className={panel}>
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">{[["Spent",total("spent")],["Earned",total("earned")],["Missed",total("missed")],["Potential",total("earned")+total("missed")]].map(([label,n])=>
      <div key={label} className="rounded-xl bg-muted p-3 text-sm">{label}<strong className="block break-words text-lg">{money(Number(n))}</strong></div>)}</div>
    <div className="flex flex-wrap gap-2">{["Rewards","Expenses"].map((label,i)=><button key={label} aria-pressed={rewards===(i===0)} className={rewards===(i===0)?action:"rounded-full border px-5 py-3 text-sm font-semibold"} onClick={()=>toggle(i===0)}>{label}</button>)}</div>
    {groups.map(g=><div key={g.category} className="grid gap-3 border-t pt-4 md:grid-cols-[1fr_3fr]"><strong>{g.category}</strong>
      <div className="space-y-2">{rewards?<><Bar label="Earned" value={g.earned} peak={peak}/><Bar label="Missed" alt value={g.missed} peak={peak}/></>:<Bar label={g.spent<0?"Net credit":"Net spending"} value={g.spent} peak={peak}/>}</div></div>)}
    <p className="text-xs text-muted-foreground">Potential adds estimated missed rewards on individual purchases to net earned rewards. Refunds reduce earnings. Card limits may prevent earning every opportunity together.</p>
  </section>;
}

export function Nearby(){
  const [area,setArea]=useState("");
  const [region,setRegion]=useState<Region>(walletRegion);
  const [kind,setKind]=useState<typeof CATEGORIES[number]>("Groceries");
  const [radius,setRadius]=useState(3);
  const [results,setResults]=useState<Place[]>([]);
  const [places,setPlaces]=useState(["",""]);
  const [prices,setPrices]=useState<string[]>([]);
  const [status,setStatus]=useState("");
  const [busy,setBusy]=useState(false);
  const [item,setItem]=useState("");
  const reset=()=>{setResults([]);setStatus("")};
  const local=(value:number)=>formatMoney(value,region);
  async function search(){
    setBusy(true);setResults([]);setStatus("Looking up nearby businesses…");
    try {
      const found=await discover(region,area,kind,radius);
      setResults(found.places);
      setStatus(found.label+" · "+(found.places.length?"Showing "+found.places.length+" listings by distance from the area center.":"No matching listings found. Try a larger radius or another category."));
    } catch(error){
      setStatus(error instanceof Error&&/^(Enter |Location |Map service)/.test(error.message)?error.message:"Couldn’t reach the map service. Retry online or enter businesses manually.");
    } finally {setBusy(false)}
  }
  function add(place:Place){
    const label=place.name+" · "+(place.address||place.km.toFixed(2)+" km");
    if(places.includes(label))return;
    const index=places.findIndex((name,i)=>!name.trim()&&!prices[i]);
    setPlaces(index<0?[...places,label]:places.map((name,i)=>i===index?label:name));
  }
  const ranked=places.map((name,i)=>({name,i,n:Number(prices[i])})).filter(x=>x.name.trim()&&Number.isFinite(x.n)&&x.n>0).sort((a,b)=>a.n-b.n);
  const ready=ranked.length>=2&&item.trim();
  const info=regions[region];
  return <section className={panel}>
    <h2 className="text-xl font-bold">Compare City</h2>
    <form className="space-y-4" onSubmit={e=>{e.preventDefault();if(area.trim()&&!busy)void search()}}>
      <fieldset disabled={busy} className="grid min-w-0 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <label>Country<select className={field} value={region} onChange={e=>{setRegion(e.target.value as Region);setArea("");reset();setPrices([]);setPlaces(["",""])}}>
          {Object.entries(regions).map(([code,r])=><option key={code} value={code}>{r.name}</option>)}</select></label>
        <label>City or {info.code}<input required maxLength={70} className={field} value={area} placeholder={info.example} onChange={e=>{setArea(e.target.value);reset()}}/></label>
        <label>Category<select className={field} value={kind} onChange={e=>{setKind(e.target.value as typeof kind);reset()}}>
          {CATEGORIES.map(k=><option key={k}>{k}</option>)}</select></label>
        <label>Search radius<select className={field} value={radius} onChange={e=>{setRadius(Number(e.target.value));reset()}}>
          {[1,3,5,10].map(n=><option value={n} key={n}>{n} km</option>)}</select></label>
      </fieldset>
      {kind==="Streaming"&&<p>Streaming is online. Search results show local music, video and electronics stores.</p>}
      {kind==="Online Shopping"&&<p>Search results show parcel lockers, pickup points and post offices.</p>}
      {kind==="Other"&&<p>Search results include all types of mapped shops.</p>}
      <button className={action+" disabled:opacity-50"} disabled={busy||!area.trim()}>Find nearby places</button>
    </form>
    <p className="text-xs text-muted-foreground">Online lookup sends the city or postal code to Zippopotam.us, Postcodes.io, <a className="underline" href="https://aniket-thapa.github.io/india-pincode-api/" target="_blank" rel="noreferrer">India Pincode API (Aniket Thapa, CC BY-NC 4.0)</a> or Open-Meteo. Overpass (OpenStreetMap France or overpass-api.de) receives coordinates, radius and category only. Coverage varies. © <a className="underline" target="_blank" rel="noreferrer" href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a> · GeoNames via Open-Meteo</p>
    <p role="status">{status}</p>
    {area.trim()&&<a className="inline-block text-sm font-semibold underline" target="_blank" rel="noreferrer"
      href={"https://www.google.com/maps/search/?api=1&query="+encodeURIComponent(({Gas:"Fuel stations",Other:"Shops",General:"Department stores",Transit:"Transit stations",Delivery:"Delivery services",Streaming:"Media stores","Online Shopping":"Parcel pickup points",Travel:"Hotels",Drugstores:"Pharmacies"} as Partial<Record<typeof kind,string>>)[kind]??kind)+encodeURIComponent(" near "+area.trim()+", "+info.name)}>
      Search this area on Google Maps ↗</a>}
    <ul className="max-h-80 divide-y overflow-auto">{results.map(place=><li className="flex flex-wrap items-center justify-between gap-2 py-3" key={place.url}>
      <div className="min-w-0 break-words"><a target="_blank" rel="noreferrer" href={place.mapsUrl} className="font-semibold underline">{place.name} ↗</a>
      <p className="text-sm text-muted-foreground">{place.km.toFixed(2)} km · {place.address||"View on map"}</p></div>
      <a className="ml-auto rounded-full border px-4 py-2 text-sm font-semibold" href={place.mapsUrl}
        target="_blank" rel="noopener noreferrer" aria-label={"Open "+place.name+" in Google Maps"}>Open in Google Maps ↗</a>
      <button className="rounded-full border px-4 py-2 text-sm" onClick={()=>add(place)}>Add to comparison</button>
    </li>)}</ul>
    <label className="block">Same item and size, grade or dates<input className={field} placeholder="Example: 12 oz latte" value={item} onChange={e=>setItem(e.target.value)}/></label>
    <p className="text-sm">Enter current prices in {info.currency} for the same item, including fees. Prices are not live.</p>
    {places.map((name,i)=><div key={i} className="grid grid-cols-[minmax(0,1fr)_6rem] gap-2">
      <input className={field} aria-label={"Place "+(i+1)} value={name} placeholder="Place name" onChange={e=>setPlaces(places.map((v,j)=>j===i?e.target.value:v))}/>
      <input className={field} aria-label={"Price "+(i+1)} type="number" min=".01" step=".01" placeholder={local(0)} value={prices[i]??""} onChange={e=>setPrices(Object.assign([...prices],{[i]:e.target.value}))}/>
    </div>)}
    <button className="underline" onClick={()=>setPlaces([...places,""])}>+ Add place</button>
    {ready&&<div className="space-y-4 rounded-xl border p-4"><strong className="block break-words">{ranked[0].name} · {local(ranked[0].n)} for {item}</strong>
      {ranked.map(x=><Bar key={x.i} label={x.name} format={local} value={x.n} peak={ranked[ranked.length-1].n}/>)}
      <p>Lowest vs. highest price · {local(ranked[ranked.length-1].n-ranked[0].n)} difference</p></div>}
  </section>;
}
