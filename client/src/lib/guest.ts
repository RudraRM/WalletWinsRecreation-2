import { emptyLedger, ledgerRequest, recalculate, type Ledger } from "@shared/ledger";
const modeKey="walletwins.guest", dataKey="walletwins.guest-data";
export const isGuest=()=>sessionStorage.getItem(modeKey)==="yes";
export function startGuest(){sessionStorage.setItem(modeKey,"yes");}
export function endGuest(){sessionStorage.removeItem(modeKey);sessionStorage.removeItem(dataKey);}
export function guestRequest(method:string,path:string,body?:unknown):Response {
  const state:Ledger=JSON.parse(sessionStorage.getItem(dataKey)??"null")??emptyLedger();
  // Upgrade an existing temporary session without dropping its purchases.
  state.feedback??={};state.batches??=[];
  state.transactions=state.transactions.map(t=>({...t,importId:t.importId??"legacy-"+t.cardId}));
  for(const card of state.cards) {
    const id="legacy-"+card.id;
    if(state.transactions.some(t=>t.importId===id)&&!state.batches.some(b=>b.id===id))
      state.batches.push({id,name:"Earlier imports — "+card.name,cardId:card.id,count:state.transactions.filter(t=>t.importId===id).length,createdAt:new Date().toISOString()});
  }
  recalculate(state);
  const result=ledgerRequest(state,method,path,body);
  if(!(result as any)?.reviewRequired) sessionStorage.setItem(dataKey,JSON.stringify(state));
  return new Response(JSON.stringify(result),{headers:{"Content-Type":"application/json"}});
}
