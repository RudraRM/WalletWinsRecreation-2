import type { Region } from "./regions";
import type { CreditCard, RewardCategory, Transaction, Reward, Insight } from "./schema";
export type Card = CreditCard & { baseRate?: number };
export type Row = Omit<Transaction,"date"> & { date: string; importId?: string; refundOf?: string | null; refundPending?: boolean };
export type Batch = { id:string; name:string; createdAt:string; cardId:string; count:number; deleted?:boolean; rows?:Row[] };
export interface Ledger {
  region?:Region;
  cards: Card[]; categories: RewardCategory[]; transactions: Row[]; batches: Batch[];
  rewards?:Reward[]; insights?:Insight[];
  feedback: Record<string,"useful"|"irrelevant"|"necessary">;
}
export const emptyLedger = (): Ledger => ({cards:[],categories:[],transactions:[],batches:[],feedback:{}});
export const round = (n:number) => Math.round((n + Math.sign(n)*Number.EPSILON)*100)/100;
export const day = (value:unknown) => {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new Error("Use a valid date.");
  const d = new Date(value + "T12:00:00Z");
  if (!Number.isFinite(d.getTime()) || d.toISOString().slice(0,10)!==value) throw new Error("Use a valid date.");
  return value;
};
const number = (v:unknown,min:number,max:number) => {
  if (v === "" || v == null || !Number.isFinite(Number(v)) || Number(v)<min || Number(v)>max) throw new Error("Invalid amount or rate.");
  return Number(v);
};
const text = (v:unknown,max=200) => {
  if (typeof v!=="string" || !v.trim() || v.length>max) throw new Error("A valid name or category is required.");
  return v.trim();
};
export function validateRow(input:any) {
  return { date:day(input.date),merchant:text(input.merchant),category:text(input.category,50),
    amount:round(number(input.amount,-1000000,1000000)),refundOf:input.refundOf || null };
}
export function fingerprint(row:{date:string;merchant:string;amount:number}) {
  return JSON.stringify([row.date.slice(0,10),row.merchant.trim().toLowerCase(),round(row.amount)]);
}
// Occurrence counts identify possible overlap without discarding repeated purchases.
export function duplicateRows(existing: Row[], incoming: {date:string;merchant:string;amount:number}[]) {
  const counts = new Map<string,number>();
  existing.forEach(t=>counts.set(fingerprint(t),(counts.get(fingerprint(t))??0)+1));
  return incoming.map(row=>{const key=fingerprint(row),n=counts.get(key)??0; if(n) counts.set(key,n-1); return n>0;});
}

function refundMerchant(merchant:string) {
  return merchant.toLowerCase().replace(/\b(refunds?|returns?|credits?|reversals?|marketplace|inc|llc|ltd)\b/g," ")
    .replace(/[^a-z0-9]+/g," ").trim();
}

export function recalculate(state:Ledger, onQuote?:(purchase:Row,card:Card,reward:number)=>void) {
  const ordered = [...state.transactions].sort((a,b)=>a.date.localeCompare(b.date) || Number(a.amount<0)-Number(b.amount<0));
  const spent = new Map<string,number>();
  const allocations = new Map<string,{cardId:string;category:string;amount:number;bonus:number;rate:number;base:number;refunded:number}[]>();
  function quote(card:Card,t:Row,commit=false):number {
    const rule=state.categories.find(c=>c.cardId===card.id && c.category===t.category);
    const base=card.baseRate??0, rate=rule?.rewardRate??base;
    const key=JSON.stringify([card.id,t.category,t.date.slice(0,7)]);
    const used=spent.get(key)??0;
    const bonus=Math.max(0,Math.min(t.amount,rule?.maxMonthlySpend == null?t.amount:rule.maxMonthlySpend-used));
    if(commit) {
      spent.set(key,used+t.amount);
      allocations.set(t.id,[{cardId:card.id,category:t.category,amount:t.amount,bonus,rate,base,refunded:0}]);
    }
    return round((bonus*rate+(t.amount-bonus)*base)/100);
  }
  for(const t of ordered) {
    t.optimalCardId=null;t.optimalRewards=null;t.refundPending=false;
    const own=state.cards.find(c=>c.id===t.cardId);
    if(!own) throw new Error("Missing card.");
    if(t.amount<0) {
      if(!t.refundOf) {
        const merchant=refundMerchant(t.merchant);
        const candidates=state.transactions.filter(original=>{
          const allocated=allocations.get(original.id)?.[0];
          return original.amount>0 && original.cardId===t.cardId && original.date<=t.date &&
            merchant.length>=3 && refundMerchant(original.merchant)===merchant &&
            allocated && allocated.refunded-t.amount<=original.amount+.001;
        });
        if(candidates.length===1) t.refundOf=candidates[0].id;
        else {t.rewardsEarned=0;t.refundPending=true;continue;}
      }
      const original=state.transactions.find(x=>x.id===t.refundOf && x.cardId===t.cardId && x.amount>0);
      const allocation=original && allocations.get(original.id)?.[0];
      if(!original || !allocation || original.date>t.date || allocation.refunded-t.amount>original.amount+.001)
        throw new Error("Link each refund to an earlier purchase on the same card. Refund total cannot exceed that purchase.");
      t.category=original.category;
      // Prorate the original reward, including capped portions. Reverse final cent exactly.
      const before=round(allocation.refunded/original.amount*original.rewardsEarned);
      allocation.refunded=round(allocation.refunded-t.amount);
      t.rewardsEarned=-round(round(allocation.refunded/original.amount*original.rewardsEarned)-before);
      continue;
    }
    t.refundOf=null;
    const ownQuote=quote(own,t);
    let best=ownQuote;
    for(const other of state.cards) {
      if(other.id===own.id) continue;
      const candidate=quote(other,t);
      onQuote?.(t,other,candidate);
      if(candidate>best) {best=candidate;t.optimalCardId=other.id;t.optimalRewards=candidate;}
    }
    t.rewardsEarned=quote(own,t,true);
  }
  for(const c of state.cards) c.totalRewards=round(state.transactions.filter(t=>t.cardId===c.id).reduce((s,t)=>s+t.rewardsEarned,0));
  return state;
}
export function filtered(state:Ledger,from="",to="") {
  if(from) day(from);if(to) day(to);
  if(from && to && from>to) throw new Error("Start date must precede end date.");
  const transactions=state.transactions.filter(t=>(!from||t.date.slice(0,10)>=from)&&(!to||t.date.slice(0,10)<=to));
  const cards=state.cards.map(c=>({...c,totalRewards:round(transactions.filter(t=>t.cardId===c.id).reduce((s,t)=>s+t.rewardsEarned,0))}));
  return {...state,transactions,cards};
}
export function summary(state:Ledger) {
  const earned=round(state.transactions.reduce((s,t)=>s+t.rewardsEarned,0));
  const spend=round(state.transactions.reduce((s,t)=>s+t.amount,0));
  return {totalRewardsEarned:earned,monthlySpend:spend,totalCards:state.cards.length,
    rewardRate:spend>0?earned/spend*100:0,missedRewards:round(state.transactions.filter(t=>t.amount>0&&t.optimalRewards!=null).reduce((s,t)=>s+Math.max(0,t.optimalRewards!-t.rewardsEarned),0)),
    expiringRewardsCount:state.rewards?.filter(r=>r.isExpiringSoon).length??0,expiringRewardsValue:state.rewards?.filter(r=>r.isExpiringSoon).reduce((s,r)=>s+r.amount,0)??0};
}
export function statements(state:Ledger) {
  return state.cards.map(card=>{
    const rows=state.transactions.filter(t=>t.cardId===card.id), totals=summary({...state,transactions:rows,cards:[card]});
    return {card,totalSpend:totals.monthlySpend,rewardsEarned:totals.totalRewardsEarned,effectiveCashback:totals.rewardRate,transactionCount:rows.length,
      categoryBreakdown:Array.from(new Set(rows.map(t=>t.category))).map(category=>{
        const transactions=rows.filter(t=>t.category===category), rule=state.categories.find(c=>c.cardId===card.id&&c.category===category);
        return {category,rewardRate:rule?.rewardRate??card.baseRate??0,transactions,spend:round(transactions.reduce((s,t)=>s+t.amount,0)),rewards:round(transactions.reduce((s,t)=>s+t.rewardsEarned,0))};
      })};
  });
}
export function ledgerRequest(state:Ledger,method:string,path:string,input:any={}) {
  if(method==="GET") {
    switch(path) {
      case "/api/ledger":return state;
      case "/api/cards":return state.cards;
      case "/api/categories":return state.categories;
      case "/api/transactions":return state.transactions;
      case "/api/dashboard/summary":return summary(state);
      case "/api/statements":return statements(state);
      case "/api/rewards":return state.rewards??[];
      case "/api/insights":return state.insights??[];
      default:throw new Error("Unknown page.");
    }
  }
  if(method==="POST" && path==="/api/statements/import") {
    const region:Region=input.region??"US";
    if(!["IN","US","GB"].includes(region)) throw new Error("Unsupported country.");
    if((state.region || state.cards.length) && (state.region??"US")!==region) throw new Error("Use a separate guest session for a different currency.");
    const name=text(input.card?.name,100);
    if(!Array.isArray(input.transactions)||!input.transactions.length||input.transactions.length>5000) throw new Error("Import 1–5,000 rows.");
    let card=state.cards.find(c=>c.name.toLowerCase()===name.toLowerCase());
    const rows=input.transactions.map(validateRow);
    if(rows.some((r:any)=>r.amount===0)) throw new Error("Zero amounts cannot be imported.");
    state.region=region;
    if(!card){card={id:crypto.randomUUID(),ownerId:null,name,issuer:"Unknown issuer",lastFour:"----",cardType:input.card?.cardType==="Debit Card"?"Debit Card":"Credit Card",color:"blue",annualFee:0,rewardUnit:"cashback",totalRewards:0,baseRate:0};state.cards.push(card);}
    const matches=duplicateRows(state.transactions.filter(t=>t.cardId===card.id),rows);
    if(matches.some((match:boolean,i:number)=>match && !["keep","skip"].includes(input.decisions?.[i])))
      return {reviewRequired:true,matches};
    for(const category of Array.from(new Set<string>(rows.map((r:any)=>r.category)))) {
      const rate=number(input.categoryRates?.[category],0,100);
      let rule=state.categories.find(c=>c.cardId===card.id&&c.category===category);
      if(rule) rule.rewardRate=rate;
      else state.categories.push({id:crypto.randomUUID(),cardId:card.id,category,rewardRate:rate,maxMonthlySpend:null});
    }
    const id=crypto.randomUUID();let skipped=0;
    const incomingIds = new Map<string,string>(input.transactions.map((r:any,i:number)=>[String(r.clientId??i),crypto.randomUUID()]));
    rows.forEach((r:any,i:number)=>{
      if(matches[i]&&input.decisions?.[i]==="skip"){skipped++;return;}
      state.transactions.push({...r,refundOf:r.refundOf?.startsWith("pending:")?incomingIds.get(r.refundOf.slice(8)):r.refundOf,id:incomingIds.get(String(input.transactions[i].clientId??i))!,cardId:card.id,importId:id,rewardsEarned:0,optimalCardId:null,optimalRewards:null,paymentMode:"physical",date:r.date+"T12:00:00.000Z"});
    });
    state.batches.push({id,name:text(input.fileName||"Statement",200),cardId:card.id,createdAt:new Date().toISOString(),count:rows.length-skipped});
    recalculate(state);
    return {importedCount:rows.length-skipped,duplicateCount:skipped,importId:id,card,
      pendingRefundCount:state.transactions.filter(t=>t.importId===id&&t.refundPending).length};
  }
  if(method==="PATCH" && path.startsWith("/api/transactions/")) {
    const row=state.transactions.find(t=>t.id===path.split("/").pop());
    if(!row) throw new Error("Transaction not found.");
    const next=validateRow(input);
    if(!next.amount) throw new Error("Amount cannot be zero.");
    if(!state.categories.some(c=>c.cardId===row.cardId&&c.category===next.category)) state.categories.push({
      id:crypto.randomUUID(),cardId:row.cardId,category:next.category,rewardRate:state.cards.find(c=>c.id===row.cardId)?.baseRate??0,maxMonthlySpend:null,
    });
    Object.assign(row,next,{date:next.date+"T12:00:00.000Z"});
    recalculate(state);return row;
  }
  if(method==="DELETE" && path.startsWith("/api/statements/")) {
    const batch=state.batches.find(b=>b.id===path.split("/").pop()&&!b.deleted);
    if(!batch) throw new Error("Import not found.");
    const ids=new Set(state.transactions.filter(t=>t.importId===batch.id).map(t=>t.id));
    if(state.transactions.some(t=>!ids.has(t.id)&&t.refundOf&&ids.has(t.refundOf))) throw new Error("Remove or relink refunds in other imports first.");
    batch.rows=state.transactions.filter(t=>ids.has(t.id));batch.deleted=true;
    state.transactions=state.transactions.filter(t=>!ids.has(t.id));
    recalculate(state);return {deleted:true};
  }
  if(method==="POST" && path.startsWith("/api/statements/")&&path.endsWith("/restore")) {
    const id=path.split("/")[3],batch=state.batches.find(b=>b.id===id&&b.deleted);
    if(!batch) throw new Error("Deleted import not found.");
    state.transactions.push(...batch.rows??[]);batch.rows=undefined;batch.deleted=false;
    recalculate(state);return {restored:true};
  }
  if(method==="PATCH" && path.startsWith("/api/cards/")) {
    const card=state.cards.find(c=>c.id===path.split("/").pop());
    if(!card) throw new Error("Card not found.");
    card.baseRate=number(input.baseRate,0,100);card.annualFee=number(input.annualFee,0,100000);
    if(!Array.isArray(input.categories)) throw new Error("Category rates required.");
    for(const edit of input.categories) {
      const rule=state.categories.find(c=>c.id===edit.id&&c.cardId===card.id);
      if(!rule) throw new Error("Category not found.");
      rule.rewardRate=number(edit.rewardRate,0,100);
      rule.maxMonthlySpend=edit.maxMonthlySpend===""||edit.maxMonthlySpend==null?null:number(edit.maxMonthlySpend,0,10000000);
    }
    recalculate(state);return card;
  }
  if(method==="PUT"&&path==="/api/feedback") {
    const key=text(input.key,500);
    if(input.value===null) delete state.feedback[key];
    else if(["useful","irrelevant","necessary"].includes(input.value)) state.feedback[key]=input.value;
    else throw new Error("Invalid feedback.");
    return state.feedback;
  }
  throw new Error("Unsupported operation.");
}
