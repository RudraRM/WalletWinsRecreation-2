import test from "node:test";
import assert from "node:assert/strict";
import {emptyLedger, recalculate,type Ledger} from "../shared/ledger";
import {comparePurchase,breakdown} from "../shared/comparison";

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
