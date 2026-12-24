import {test} from "node:test";
import assert from "node:assert/strict";
import {readStructuredStatement as parse} from "../shared/statementParser.ts";
import {emptyLedger,ledgerRequest} from "../shared/ledger.ts";
import {merchantOffers} from "../shared/comparison.ts";
import {locationInput,nearby,discover,kinds} from "../shared/places.ts";
import {CATEGORIES} from "../shared/categorizer.ts";
import {formatMoney} from "../shared/regions.ts";

test("regional CSV, UPI narration, debit, reversal, non-Latin names and grouped rupees",()=>{
  const csv='Date,Narration,Withdrawal Amt.,Deposit Amt.\n04/05/26,UPI-SWIGGY-123,"₹1,23,456.00",\n30-Jun-2026,DMart,,₹99\n31-07-2026,दुकान,80,';
  const rows=parse(csv,"csv",2026,true,"IN").transactions;
  assert.deepEqual(rows.map(t=>[t.date,t.category,t.amount]),[["2026-05-04","Delivery",123456],["2026-06-30","Groceries",-99],["2026-07-31","Other",80]]);
  assert.equal(rows[2].merchant,"दुकान");
  assert.match(formatMoney(123456,"IN"),/₹1,23,456/);
});
test("UK debits, UK digital PDF and US dates",()=>{
  const rows=parse("Date,Description,Money Out,Money In\n03/04/2026,Tesco,£4.90,\n14/04/26,TfL,£3,","csv",2026,true,"GB").transactions;
  assert.deepEqual(rows.map(t=>[t.date,t.category]),[["2026-04-03","Groceries"],["2026-04-14","Transit"]]);
  assert.equal(parse("23 Dec 2026 Boots £7.40","pdf",2026,true,"GB").transactions[0].amount,7.4);
  assert.equal(parse("Date,Description,Amount\n03/04/26,Whole Foods,$5","csv").transactions[0].date,"2026-03-04");
  assert.throws(()=>parse("Date,Description,Amount\n03/04/26,Tesco,£5","csv"),/Currency mismatch/);
});
test("all categories retained at zero savings, including refunds, and mixed currencies blocked",()=>{
  const state=emptyLedger();
  const input={region:"GB",card:{name:"A"},categoryRates:Object.fromEntries(CATEGORIES.map(c=>[c,1])),transactions:CATEGORIES.map((category,i)=>({merchant:"Merchant "+i,date:"2026-02-01",category,amount:i?1:-1}))};
  ledgerRequest(state,"POST","/api/statements/import",input);
  assert.equal(merchantOffers(state.transactions,0).length,CATEGORIES.length);
  assert.equal(merchantOffers(state.transactions,3).length,CATEGORIES.length);
  assert.throws(()=>ledgerRequest(state,"POST","/api/statements/import",{...input,region:"US"}),/separate guest/);
});
test("location validation and ranking exclude out-of-range or anonymous places",()=>{
  assert.equal(locationInput("US","75070-1234").value,"75070");
  assert.equal(locationInput("GB","sw1a 1aa").value,"SW1A1AA");
  assert.equal(locationInput("IN","560001").postal,true);
  assert.throws(()=>locationInput("IN","75070"));
  const rows=nearby({lat:0,lon:0},[0.012,0.003,0.6,0.003].map((lat,i)=>({type:"way",id:i,center:{lat,lon:0},tags:{name:i===3?"":"Store "+i}})),3);
  assert.deepEqual(rows.map(x=>x.name),["Store 1","Store 0"]);
});
test("search only sends location and map filters, handles all categories and empty responses",async t=>{
  const calls:string[]=[];
  t.mock.method(globalThis,"fetch",async(url:string,options:RequestInit)=>{
    calls.push(url+" "+String(options.body));
    if(url.includes("postcodes.io"))return Response.json({result:{latitude:51.5,longitude:-0.1,admin_district:"London"}});
    if(url.includes("india-pincode-api"))return Response.json({district:"Bengaluru",offices:[{latitude:12.98,longitude:77.59,officeName:"Office",deliveryStatus:"Delivery"}]});
    if(url.includes("zippopotam"))return Response.json({places:[{"place name":"Area",latitude:"12.9",longitude:"77.6"}]});
    return Response.json({elements:[]});
  });
  for(const category of CATEGORIES){
    assert.ok(kinds[category].length);
    assert.deepEqual((await discover("GB","SW1A 1AA",category,3)).places,[]);
  }
  await discover("IN","560001","Dining",1);
  await discover("US","75070","Groceries",1);
  assert.ok(calls.some(x=>x.includes("/pincodes/560001.json")));
  assert.ok(calls.some(x=>x.includes("/us/75070")));
  assert.ok(calls.filter(x=>x.includes("overpass")).every(x=>!x.includes("SW1A")&&x.includes("around")));
});
test("UK card payment descriptions and Indian DR markers preserve spend",()=>{
  const uk=parse("Date,Description,Debit Amount\n24/12/2026,Card Payment to Tesco,42.99","csv",2026,true,"GB");
  assert.equal(uk.transactions[0].category,"Groceries");
  const inr=parse("Txn Date,Particulars,Amount (INR)\n14-Dec-2026,UPI-SWIGGY,Rs. 125.00 DR\n16-Dec-2026,UPI-SWIGGY,25.00 CR","csv",2026,true,"IN");
  assert.deepEqual(inr.transactions.map(t=>t.amount),[125,-25]);
});
