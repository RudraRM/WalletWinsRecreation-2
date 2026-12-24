import test from "node:test";
import assert from "node:assert/strict";
import {emptyLedger, ledgerRequest, recalculate,type Ledger} from "../shared/ledger";
import {comparePurchase,breakdown,merchantOffers,rewardComparisons} from "../shared/comparison";

test("same expense uses earlier cap consumption and shows refund-adjusted totals",()=>{
  const ledger=recalculate({...emptyLedger(),
    cards:[{id:"a",baseRate:1},{id:"b",baseRate:1}],
    categories:[{cardId:"b",category:"Gas",rewardRate:5,maxMonthlySpend:100}],
    transactions:[
      {id:"earlier",cardId:"b",date:"2026-01-02",amount:80},
      {id:"target",cardId:"a",date:"2026-01-03",amount:100},
      {id:"return",cardId:"a",date:"2026-01-04",amount:-10,refundOf:"target"}
    ].map(row=>({...row,merchant:"Sample",category:"Gas"}))
  } as unknown as Ledger);
  const purchase=ledger.transactions[1];
  assert.deepEqual(comparePurchase(ledger,purchase).map(x=>x.reward),[1.8,1]);
  assert.equal(purchase.optimalRewards,1.8);
  assert.deepEqual(breakdown(ledger.transactions),[{category:"Gas",spent:170,earned:4.9,missed:.8}]);
});

test("debit expenses, card edits and merchant scenarios use the current ledger",()=>{
  const state=emptyLedger();
  for (const [name,rate] of [["Everyday",0],["Travel",3]] as const) {
    ledgerRequest(state,"POST","/api/statements/import",{
      card:{name,cardType:rate?"Credit Card":"Debit Card"},categoryRates:{Dining:rate},
      transactions:[{merchant:"Cafe",category:"Dining",amount:100,date:"2026-01-01"}]
    });
  }
  const [first,second]=rewardComparisons(state);
  assert.equal(first.used.cardType,"Debit Card");
  assert.equal(first.purchase.rewardsEarned,0);
  assert.equal(first.best.name,"Travel");
  assert.equal(first.missed,3);
  assert.equal(second.missed,0);
  ledgerRequest(state,"PATCH","/api/cards/"+first.best.id,{
    baseRate:0,annualFee:0,categories:[{id:state.categories[1].id,rewardRate:4.5}]
  });
  assert.equal(rewardComparisons(state)[0].missed,4.5);
  assert.deepEqual(merchantOffers([...state.transactions,{...first.purchase,amount:-20}],3),
    [{merchant:"Cafe",category:"Dining",spend:180,savings:5.4}]);
  assert.deepEqual(merchantOffers(state.transactions,101),[]);
});
