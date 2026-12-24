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
