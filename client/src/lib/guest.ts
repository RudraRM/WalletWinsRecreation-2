import type { CreditCard, RewardCategory, Transaction } from "@shared/schema";

const modeKey = "walletwins.guest";
const dataKey = "walletwins.guest-data";
export const isGuest = () => sessionStorage.getItem(modeKey) === "yes";
export function startGuest() { sessionStorage.setItem(modeKey, "yes"); }
export function endGuest() { sessionStorage.removeItem(modeKey); sessionStorage.removeItem(dataKey); }

interface State { cards: CreditCard[]; categories: RewardCategory[]; transactions: Transaction[] }
const empty = (): State => ({cards:[], categories:[], transactions:[]});
function read(): State {
  try { return JSON.parse(sessionStorage.getItem(dataKey) ?? "null") ?? empty(); }
  catch { return empty(); }
}
type Import = { card: {name:string}; categoryRates: Record<string,number>;
  transactions: {date:string;merchant:string;amount:number;category:string}[] };
const cents = (value: number) => Math.round(value * 100) / 100;
export function guestRequest(method:string, path:string, body?:unknown): Response {
  const state = read();
  let result: unknown;
  if (method === "POST" && path === "/api/statements/import") {
    const input = body as Import;
    if (!input.card?.name?.trim() || !input.transactions?.length || input.transactions.length > 5000)
      throw new Error("A card name and 1–5,000 purchases are required.");
    for (const row of input.transactions) {
      if (!row.merchant?.trim() || !Number.isFinite(row.amount) || row.amount <= 0 ||
        !Number.isFinite(input.categoryRates[row.category]) || input.categoryRates[row.category] < 0 ||
        input.categoryRates[row.category] > 100 || !/^\d{4}-\d{2}-\d{2}$/.test(row.date) ||
        !Number.isFinite(new Date(row.date).getTime())) throw new Error("Invalid purchase or reward rate.");
    }
    let card = state.cards.find(c => c.name.toLowerCase() === input.card.name.trim().toLowerCase());
    if (!card) {
      card = {id:crypto.randomUUID(),ownerId:null,name:input.card.name.trim(),issuer:"Unknown issuer",
        lastFour:"----",cardType:"Credit Card",color:"blue",totalRewards:0,rewardUnit:"cashback",annualFee:0};
      state.cards.push(card);
    }
    for (const [category,rewardRate] of Object.entries(input.categoryRates)) {
      const existing = state.categories.find(c => c.cardId === card!.id && c.category === category);
      if (existing) existing.rewardRate = rewardRate;
      else state.categories.push({id:crypto.randomUUID(),cardId:card.id,category,rewardRate,maxMonthlySpend:null});
    }
    let importedCount = 0;
    for (const row of input.transactions) {
      const amount = cents(row.amount);
      const date = new Date(row.date + "T12:00:00Z");
      if (state.transactions.some(t => t.cardId === card!.id && t.merchant === row.merchant.trim() &&
        t.amount === amount && new Date(t.date).toISOString().slice(0,10) === row.date)) continue;
      state.transactions.push({...row,amount,date,merchant:row.merchant.trim(),id:crypto.randomUUID(),cardId:card.id,
        rewardsEarned:0,optimalCardId:null,optimalRewards:null,paymentMode:"physical"});
      importedCount++;
    }
    for (const t of state.transactions) {
      const ownRate = state.categories.find(c => c.cardId === t.cardId && c.category === t.category)?.rewardRate ?? 1;
      t.rewardsEarned = cents(t.amount * ownRate / 100);
      t.optimalCardId = null; t.optimalRewards = null;
      let best = ownRate;
      for (const candidate of state.categories.filter(c => c.category === t.category && c.cardId !== t.cardId)) {
        if (candidate.rewardRate > best) {
          best = candidate.rewardRate; t.optimalCardId = candidate.cardId;
          t.optimalRewards = cents(t.amount * best / 100);
        }
      }
    }
    for (const c of state.cards) c.totalRewards = cents(state.transactions.filter(t=>t.cardId===c.id).reduce((sum,t)=>sum+t.rewardsEarned,0));
    sessionStorage.setItem(dataKey,JSON.stringify(state));
    result = {card,importedCount,duplicateCount:input.transactions.length-importedCount};
  } else if (method !== "GET") throw new Error("Unsupported guest operation.");
  else if (path === "/api/cards") result = state.cards;
  else if (path === "/api/categories") result = state.categories;
  else if (path === "/api/transactions") result = state.transactions;
  else if (path === "/api/rewards" || path === "/api/insights") result = [];
  else if (path === "/api/dashboard/summary") {
    const earned = state.transactions.reduce((s,t)=>s+t.rewardsEarned,0);
    const spend = state.transactions.reduce((s,t)=>s+t.amount,0);
    result = {totalRewardsEarned:earned,monthlySpend:spend,rewardRate:spend?earned/spend*100:0,
      totalCards:state.cards.length,missedRewards:state.transactions.reduce((s,t)=>s+Math.max(0,(t.optimalRewards??0)-t.rewardsEarned),0),
      expiringRewardsCount:0,expiringRewardsValue:0};
  } else if (path === "/api/statements") result = state.cards.map(card => {
    const rows = state.transactions.filter(t=>t.cardId===card.id);
    const totalSpend = rows.reduce((s,t)=>s+t.amount,0);
    const rewardsEarned = rows.reduce((s,t)=>s+t.rewardsEarned,0);
    return {card,totalSpend,rewardsEarned,effectiveCashback:totalSpend?rewardsEarned/totalSpend*100:0,
      transactionCount:rows.length,categoryBreakdown:state.categories.filter(c=>c.cardId===card.id).map(c=>{
        const transactions = rows.filter(t=>t.category===c.category);
        return {category:c.category,rewardRate:c.rewardRate,transactions,spend:transactions.reduce((s,t)=>s+t.amount,0),
          rewards:transactions.reduce((s,t)=>s+t.rewardsEarned,0)};
      }).filter(c=>c.transactions.length)};
  });
  else throw new Error("Unknown guest page.");
  return new Response(JSON.stringify(result), {headers:{"Content-Type":"application/json"}});
}
