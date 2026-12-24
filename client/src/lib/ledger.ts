import {regions} from "@shared/regions";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { apiRequest, queryClient } from "./queryClient";
import { emptyLedger, filtered, type Ledger, type Row } from "@shared/ledger";
export function useLedger() {
  return useQuery<Ledger>({queryKey:["/api/ledger"]});
}
export async function changeLedger(method:string,path:string,body?:unknown) {
  const result=await (await apiRequest(method,path,body)).json();
  await queryClient.invalidateQueries();
  return result;
}
export function useRange(ledger:Ledger=emptyLedger()) {
  const [from,setFrom]=useState(""),[to,setTo]=useState("");
  const invalid=!!(from&&to&&from>to);
  return {from,to,setFrom,setTo,invalid,state:invalid?filtered(ledger):filtered(ledger,from,to)};
}
function csvCell(value:unknown) {
  let raw=String(value??"");
  if(/^[=+@\t\r]/.test(raw)||(/^-/ .test(raw)&&!/^-[\d.]+$/.test(raw))) raw="'"+raw;
  return '"'+raw.replaceAll('"','""')+'"';
}
export function exportRows(rows:Row[],state:Ledger) {
  const lines=[["Date","Merchant","Category","Amount","Currency","Card","Estimated rewards","Reward status"],
    ...rows.map(t=>[t.date.slice(0,10),t.merchant,t.category,t.amount,regions[state.region??"US"].currency,state.cards.find(c=>c.id===t.cardId)?.name,t.refundPending?"":t.rewardsEarned,t.refundPending?"Pending refund match":"Estimated"])];
  const blob=new Blob(["\ufeff"+lines.map(row=>row.map(csvCell).join(",")).join("\r\n")],{type:"text/csv;charset=utf-8"});
  const url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download="Pocket-Perks-transactions.csv";a.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
}
