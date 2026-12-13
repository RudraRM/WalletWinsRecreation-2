import {test} from "node:test";
import assert from "node:assert/strict";
import {emptyLedger,ledgerRequest as request,summary,recalculate,filtered,duplicateRows} from "../shared/ledger.ts";
const input=(name="A",amount=10,date="2026-01-01")=>({card:{name},categoryRates:{Dining:2},transactions:[{clientId:"a",date,merchant:"Starbucks",category:"Dining",amount}]});
const seed=()=>{const state=emptyLedger();request(state,"POST","/api/statements/import",input());return state;};
test("duplicate review counts occurrences and keeps repeats when chosen",()=>{
 const state=emptyLedger();const first=input();first.transactions.push({...first.transactions[0],clientId:"b"});
 request(state,"POST","/api/statements/import",first);assert.equal(state.transactions.length,2);
 assert.deepEqual(duplicateRows(state.transactions,first.transactions),[true,true]);
 assert.equal((request(state,"POST","/api/statements/import",first) as any).reviewRequired,true);
 request(state,"POST","/api/statements/import",{...first,decisions:["keep","skip"]});
 assert.equal(state.transactions.length,3);
});
test("caps, base rates and calendar rollover apply to both guest and account engine",()=>{
 const state=seed(),card=state.cards[0],rule=state.categories[0];
 request(state,"PATCH","/api/cards/"+card.id,{baseRate:1,annualFee:95,categories:[{id:rule.id,rewardRate:3,maxMonthlySpend:15}]});
 request(state,"POST","/api/statements/import",{...input("A",20,"2026-01-02"),categoryRates:{Dining:3}});
 request(state,"POST","/api/statements/import",{...input("A",10,"2026-02-01"),categoryRates:{Dining:3}});
 assert.deepEqual(state.transactions.map(t=>t.rewardsEarned),[.3,.3,.3]);
 assert.equal(state.cards[0].annualFee,95);
 assert.equal(summary(filtered(state,"2026-02-01","2026-02-28")).monthlySpend,10);
});
test("linked partial refunds reverse original rewards and never create missed rewards",()=>{
 const state=seed(),original=state.transactions[0];
 request(state,"POST","/api/statements/import",{...input("A",-4,"2026-01-02"),transactions:[{...input().transactions[0],amount:-4,date:"2026-01-02",refundOf:original.id}]});
 assert.equal(state.transactions[1].rewardsEarned,-.08);
 assert.equal(summary(state).totalRewardsEarned,.12);
 assert.equal(summary(state).monthlySpend,6);assert.equal(summary(state).missedRewards,0);
 assert.throws(()=>request(structuredClone(state),"PATCH","/api/transactions/"+state.transactions[1].id,{...state.transactions[1],date:"2026-01-02",amount:-11}),/cannot exceed/);
});
test("refund can link to a purchase in same incoming file",()=>{
 const state=emptyLedger(),first=input();
 first.transactions.push({...first.transactions[0],clientId:"b",amount:-5,date:"2026-01-02",refundOf:"pending:a"} as any);
 request(state,"POST","/api/statements/import",first);
 assert.equal(state.transactions[1].refundOf,state.transactions[0].id);
 assert.equal(summary(state).totalRewardsEarned,.1);
});
test("edit, delete, undo and tip feedback preserve data",()=>{
 const state=seed(),t=state.transactions[0],batch=state.batches[0];
 request(state,"PATCH","/api/transactions/"+t.id,{...t,date:"2026-01-05",amount:25,merchant:"Coffee"});
 assert.equal(state.transactions[0].rewardsEarned,.5);
 request(state,"DELETE","/api/statements/"+batch.id);assert.equal(state.transactions.length,0);
 request(state,"POST","/api/statements/"+batch.id+"/restore");
 assert.equal(state.transactions[0].merchant,"Coffee");assert.equal(summary(state).monthlySpend,25);
 request(state,"PUT","/api/feedback",{key:'["Dining","coffee"]',value:"necessary"});
 assert.equal(state.feedback['["Dining","coffee"]'],"necessary");
 assert.throws(()=>request(state,"PATCH","/api/transactions/not-owned",{}),/not found/);
});
test("strict dates and card fallback",()=>{
 const state=seed();
 assert.throws(()=>request(state,"POST","/api/statements/import",input("A",1,"2026-02-30")),/valid date/);
 state.categories=[];state.cards[0].baseRate=1;recalculate(state);
 assert.equal(state.transactions[0].rewardsEarned,.1);
});

test("a unique merchant refund matches automatically, including partial amounts",()=>{
 const state=emptyLedger();
 request(state,"POST","/api/statements/import",{card:{name:"A"},categoryRates:{"Online Shopping":2,Other:1},
  transactions:[{date:"2026-01-01",merchant:"Amazon Marketplace",category:"Online Shopping",amount:52.99},{date:"2026-01-02",merchant:"Amazon Refund",category:"Other",amount:-12.99}]});
 const refund=state.transactions[1];
 assert.equal(refund.refundOf,state.transactions[0].id);
 assert.equal(refund.refundPending,false);
 assert.equal(refund.rewardsEarned,-.26);
 assert.equal(refund.category,"Online Shopping");
 assert.equal(summary(state).monthlySpend,40);
});
test("missing or ambiguous purchases never block refund import",()=>{
 for(const multiple of [false,true]){
   const state=emptyLedger(),rows=multiple?[{date:"2026-01-01",merchant:"Amazon",category:"Shopping",amount:20},{date:"2026-01-01",merchant:"Amazon",category:"Shopping",amount:20}]:[];
   rows.push({date:"2026-01-02",merchant:"Amazon Refund",category:"Shopping",amount:-5});
   const result:any=request(state,"POST","/api/statements/import",{card:{name:"A"},categoryRates:{Shopping:2},transactions:rows});
   const refund=state.transactions.at(-1)!;
   assert.equal(refund.refundPending,true);assert.equal(refund.refundOf,null);
   assert.equal(refund.rewardsEarned,0);assert.equal(result.pendingRefundCount,1);
   assert.equal(summary(state).missedRewards,0);
   if(multiple){
     request(state,"PATCH","/api/transactions/"+refund.id,{...refund,date:"2026-01-02",refundOf:state.transactions[0].id});
     assert.equal(refund.refundPending,false);assert.equal(refund.rewardsEarned,-.1);
   }
 }
});
test("automatic matches never use a future, different-card, or over-refunded purchase",()=>{
 const state=seed();
 request(state,"POST","/api/statements/import",{...input("B",-5,"2026-01-02"),transactions:[{date:"2026-01-02",merchant:"Starbucks Refund",category:"Dining",amount:-5}]});
 assert.equal(state.transactions.at(-1)!.refundPending,true);
 request(state,"POST","/api/statements/import",{...input("A",-15,"2026-01-02"),transactions:[{date:"2026-01-02",merchant:"Starbucks Refund",category:"Dining",amount:-15}]});
 assert.equal(state.transactions.at(-1)!.refundPending,true);
 const future=emptyLedger();
 request(future,"POST","/api/statements/import",{...input(),transactions:[{date:"2026-01-03",merchant:"Starbucks",category:"Dining",amount:10},{date:"2026-01-01",merchant:"Starbucks Refund",category:"Dining",amount:-5}]});
 assert.equal(future.transactions[1].refundPending,true);
});
