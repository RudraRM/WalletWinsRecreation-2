import { round, type Ledger, type Row } from "./ledger";

export function comparePurchase(ledger:Ledger, purchase:Row) {
  // Use the same ordering and cap consumption as the ledger, including rows
  // outside the date filter. Refunds don't reopen a monthly allowance.
  const used = new Map<string,number>();
  for (const row of ledger.transactions) {
    if (row.id === purchase.id) break;
    if (row.date === purchase.date && row.category === purchase.category && row.amount>0)
      used.set(row.cardId,(used.get(row.cardId)??0)+row.amount);
  }
  for (const row of ledger.transactions) {
    if (row.date < purchase.date && row.date.slice(0,7)===purchase.date.slice(0,7)
        && row.category===purchase.category && row.amount>0)
      used.set(row.cardId,(used.get(row.cardId)??0)+row.amount);
  }
  return ledger.cards.map(card=>{
    const rule=ledger.categories.find(r=>r.cardId===card.id && r.category===purchase.category);
    const base=card.baseRate??0;
    const remaining=rule?.maxMonthlySpend==null ? purchase.amount : Math.max(0,rule.maxMonthlySpend-(used.get(card.id)??0));
    const eligible=Math.min(remaining,purchase.amount);
    const reward=round((eligible*(rule?.rewardRate??base)+(purchase.amount-eligible)*base)/100);
    return {card,reward};
  }).sort((a,b)=>b.reward-a.reward);
}

export function breakdown(rows:Row[]) {
  const groups=new Map<string,{category:string;spent:number;earned:number;missed:number}>();
  for(const row of rows){
    const g=groups.get(row.category)??{category:row.category,spent:0,earned:0,missed:0};
    g.spent=round(g.spent+row.amount);
    g.earned=round(g.earned+row.rewardsEarned);
    if(row.amount>0) g.missed=round(g.missed+Math.max(0,(row.optimalRewards??0)-row.rewardsEarned));
    groups.set(row.category,g);
  }
  return Array.from(groups.values()).sort((a,b)=>b.spent-a.spent);
}

export interface RewardsCalculation {
  purchase: Row;
  used: Ledger["cards"][number];
  best: Ledger["cards"][number];
  potential: number;
  missed: number;
}

// The ledger quotes each purchase before date/card filtering, preserving earlier cap use.
export function rewardComparisons(view: Ledger): RewardsCalculation[] {
  const cards = new Map(view.cards.map(card => [card.id, card]));
  return view.transactions.flatMap(purchase => {
    const used = cards.get(purchase.cardId);
    if (!used || purchase.amount <= 0) return [];
    const alternative = cards.get(purchase.optimalCardId ?? "");
    const potential = alternative ? Math.max(purchase.rewardsEarned, purchase.optimalRewards ?? 0) : purchase.rewardsEarned;
    const missed = round(potential - purchase.rewardsEarned);
    return [{purchase, used, best: alternative && missed > 0 ? alternative : used, potential, missed}];
  }).sort((a,b) => b.missed - a.missed);
}

export interface MerchantOffer {
  merchant: string;
  category: string;
  spend: number;
  savings: number;
}

export function merchantOffers(rows: Row[], rate: number): MerchantOffer[] {
  if (!Number.isFinite(rate) || rate <= 0 || rate > 100) return [];
  const groups = new Map<string, MerchantOffer>();
  for (const row of rows) {
    const key = JSON.stringify([row.merchant.trim().toLowerCase(), row.category]);
    const group = groups.get(key) ?? {merchant: row.merchant, category: row.category, spend: 0, savings: 0};
    group.spend = round(group.spend + row.amount);
    group.savings = round(group.spend * rate / 100);
    groups.set(key, group);
  }
  return Array.from(groups.values()).filter(g => g.savings > 0).sort((a,b) => b.savings - a.savings);
}
