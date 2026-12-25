import { Rewards } from "@/components/rewards";
import { RangeControls, LedgerManager } from "@/components/ledger-controls";
import { useLedger, useRange } from "@/lib/ledger";
import { summary as makeSummary } from "@shared/ledger";
import { DashboardMotion } from "@/components/dashboard-motion";
import { useState } from "react";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Brand } from "@/components/site-header";
import { motion, useReducedMotion } from "framer-motion";
import { SummaryCards } from "@/components/summary-cards";
import { CategoryOverview } from "@/components/category-overview";
import { Button } from "@/components/ui/button";
import { Link } from "wouter";
import { ArrowRight, FileText } from "lucide-react";
import type { DashboardSummary, CreditCard, RewardCategory, Transaction } from "@shared/schema";

export default function Dashboard() {
  const [tab,setTab] = useState("Overview");
  const [palette,setPalette] = useState(0);
  const [offers,setOffers] = useState<Record<string,[number,number]>>({});
  const tabs = ["Overview","Rewards","Manage"];
  const reduceMotion = useReducedMotion();
  const ledger=useLedger();
  const range=useRange(ledger.data);
  const summary=ledger.data?makeSummary(range.state):undefined;
  if(summary && tab==="Rewards") {
    for(const row of range.state.transactions) {
      if(row.amount>0 && offers[row.id]) summary.missedRewards+=Math.max(...offers[row.id]);
    }
  }
  const cards=ledger.data?range.state.cards:undefined;
  const transactions=ledger.data?range.state.transactions as unknown as Transaction[]:undefined;
  const summaryLoading=ledger.isLoading, cardsLoading=ledger.isLoading, categoriesLoading=ledger.isLoading, transactionsLoading=ledger.isLoading;

  return (
    <div className="min-h-screen bg-background">
      <motion.main
        initial={reduceMotion ? false : { opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, ease: "easeOut" }}
        className="workspace dashboard-workspace mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6"
      >
        <div>
          <div className="eyebrow">Wallet overview</div>
            <h1 className="text-2xl font-bold tracking-tight" data-testid="text-heading">
            Reward dashboard
          </h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            Your credit card rewards at a glance
          </p>
        </div>

        <RangeControls range={range}/>
        {range.state.transactions.some(t=>t.refundPending)&&<div role="note" className="rounded-xl border bg-accent/50 p-4 text-sm" data-testid="pending-refunds">
          Refund amounts are included in spending. Reward estimates are incomplete for {range.state.transactions.filter(t=>t.refundPending).length} unmatched refund(s).
          You can match them later under <strong>Manage → Edit saved transactions</strong>.
        </div>}
        {ledger.isError&&<p role="alert">Could not load your imports. Refresh or sign in again.</p>}
        {!cardsLoading && cards?.length === 0 ? (
          <div className="rounded-2xl border bg-card px-6 py-14 text-center sm:px-12">
            <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-600/10 text-[var(--leaf)]">
              <FileText className="h-7 w-7" />
            </div>
            <h2 className="text-xl font-semibold">Start with a sample statement</h2>
            <p className="mx-auto mt-2 max-w-lg text-sm leading-relaxed text-muted-foreground">
              Import a digital PDF, TXT, CSV, OFX, or QFX statement with fictional purchases. Pocket Perks will organize purchases and estimate rewards from the rates you provide.
            </p>
            <Link href="/onboard">
              <Button className="mt-6" data-testid="button-empty-upload">Upload a statement <ArrowRight className="h-4 w-4" /></Button>
            </Link>
          </div>
        ) : (
          <>
            <SummaryCards summary={summary} isLoading={summaryLoading} onSelect={() => {
              setTab("Rewards");
              requestAnimationFrame(() => document.getElementById("dashboard-tabs")?.scrollIntoView({block:"start"}));
            }} />
            <Tabs value={tab} onValueChange={setTab} id="dashboard-tabs">
              <TabsList aria-label="Dashboard views" className="grid h-auto grid-cols-3 rounded-xl">
                {tabs.map(name => <TabsTrigger key={name} value={name} className="rounded-lg px-1 py-3 text-xs sm:text-sm">{name}</TabsTrigger>)}
              </TabsList>
              <TabsContent value={tab} key={tab} className="mt-5">
              <DashboardMotion>
              {tab === "Manage" && <><h2 className="text-xl font-bold">Manage your data</h2><LedgerManager/></>}
              {tab === "Rewards" && ledger.data && <Rewards all={ledger.data} view={range.state} palette={palette} setPalette={setPalette} offers={offers} setOffers={setOffers}/>}
              {tab === "Overview" && transactions && <CategoryOverview transactions={transactions} />}
            </DashboardMotion>
            </TabsContent>
            </Tabs>
          </>
        )}
      </motion.main>

      <footer className="wrap flex flex-wrap items-center justify-between gap-5 border-t py-8">
        <Brand />
        <Link href="/onboard" className="text-xs text-muted-foreground hover:text-foreground">Import another statement</Link>
      </footer>
    </div>
  );
}
