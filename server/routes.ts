import { installAuth } from "./auth";
import type { Express } from "express";
import type { Server } from "http";
import { db } from "./db";
import { sql } from "drizzle-orm";
import { DatabaseStorage } from "./storage";
import { emptyLedger, ledgerRequest, recalculate, type Ledger } from "../shared/ledger";

export async function registerRoutes(httpServer:Server,app:Express):Promise<Server> {
  installAuth(app);
  app.use("/api",async(req,res)=>{
    try {
      const owner=String(res.locals.owner);
      const result=await db.transaction(async tx=>{
        // Each account gets its own row lock. Legacy tables are read only during the first migration.
        await tx.execute(sql`INSERT INTO wallet_ledgers(owner_id,payload) VALUES (${owner}, '') ON CONFLICT (owner_id) DO NOTHING`);
        const locked:any=await tx.execute(sql`SELECT payload FROM wallet_ledgers WHERE owner_id=${owner} FOR UPDATE`);
        const raw=locked.rows[0].payload;
        let state:Ledger;
        if(raw) state=JSON.parse(raw);
        else {
          const legacy=new DatabaseStorage(owner,tx);
          state=emptyLedger();
          state.cards=await legacy.getCards();
          state.categories=await legacy.getCategories();
          state.rewards=await legacy.getRewards();state.insights=await legacy.getInsights();
          state.transactions=(await legacy.getTransactions()).map(t=>({...t,date:t.date.toISOString(),importId:"legacy-"+t.cardId}));
          state.batches=state.cards.map(c=>({id:"legacy-"+c.id,name:"Earlier imports — "+c.name,cardId:c.id,
            createdAt:new Date().toISOString(),count:state.transactions.filter(t=>t.cardId===c.id).length}));
          recalculate(state);
        }
        const value=ledgerRequest(state,req.method,"/api"+req.path,req.body);
        if(!raw || (req.method!=="GET" && !(value as any)?.reviewRequired)) {
          await tx.execute(sql`UPDATE wallet_ledgers SET payload=${JSON.stringify(state)} WHERE owner_id=${owner}`);
        }
        return value;
      });
      res.json(result);
    } catch(error) {
      const message=error instanceof Error?error.message:"Request failed.";
      console.error("Ledger request failed",error);
      res.status(400).json({message});
    }
  });
  return httpServer;
}
