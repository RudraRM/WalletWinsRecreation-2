import { useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { ChartNoAxesColumn, ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { categoryAdvice } from "@/lib/category-advice";
import { useLedger } from "@/lib/ledger";
import type { Transaction } from "@shared/schema";

const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const money = (cents: number) => usd.format(cents / 100);

export function CategoryOverview({ transactions }: { transactions: Transaction[] }) {
  const [selected, setSelected] = useState("");
  const totals = new Map<string, number>();
  for (const row of transactions) {
    totals.set(row.category, (totals.get(row.category) ?? 0) + Math.round(row.amount * 100));
  }
  const categories = Array.from(totals.keys()).sort((a,b) => totals.get(b)! - totals.get(a)!);
  const category = totals.has(selected) ? selected : categories[0];
  if (!category) return <Card className="p-6">No spending in this date range.</Card>;
  const total = totals.get(category)!;
  return (
    <Card data-testid="category-overview" className={`grid p-5 sm:p-8 w-full min-w-0 grid-cols-1 items-center gap-5 md:gap-8 ${total > 0 ? "md:grid-cols-3" : "md:grid-cols-2"}`}>
      <label className="block min-w-0 text-sm font-semibold">Category
        <select value={category} onChange={e => setSelected(e.target.value)}
          className="mt-2 block min-h-11 w-full rounded-xl border bg-card px-3 text-foreground">
          {categories.map(name => <option key={name}>{name}</option>)}
        </select>
      </label>
      <CategoryTotal key={JSON.stringify([category,total])} category={category}
        total={total} transactions={transactions}/>
    </Card>
  );
}

type Props = { category: string; total: number; transactions: Transaction[] };

function CategoryTotal({ category, total, transactions }: Props) {
  const [open, setOpen] = useState(false);
  return <>
    <div className="text-center" aria-live="polite">
      <span className="text-sm text-muted-foreground">{total < 0 ? "Net credit" : "Total spent"}</span>
      <p className="break-words text-3xl font-bold tracking-tight tabular-nums sm:text-5xl"
        data-testid="category-total">{money(Math.abs(total))}</p>
    </div>
    {total > 0 && <>
      <Button className="min-h-11 w-full rounded-full" aria-expanded={open}
        onClick={() => setOpen(!open)}>
        <ChartNoAxesColumn className="mr-2 h-4 w-4" aria-hidden/>
        {open ? "Hide chart" : "Optimize"}
      </Button>
      {open && <SavingsChart category={category} total={total} transactions={transactions}/>}
    </>}
  </>;
}

function SavingsChart({ category, total, transactions }: Props) {
  const [percent, setPercent] = useState(10);
  const [details, setDetails] = useState(false);
  const reduce = useReducedMotion();
  const { data } = useLedger();
  const savings = Math.round(total * percent / 100);
  const target = total - savings;
  const bars = [{label:"Current spending", amount:total}, {label:"Target spending", amount:target}];
  const purchases = transactions.filter(row => {
    const key = JSON.stringify([row.category, row.merchant.trim().toLowerCase()]);
    return row.category === category && row.amount > 0 &&
      !["irrelevant","necessary"].includes(data?.feedback[key] ?? "");
  });

  return <motion.div className="col-span-full min-w-0" initial={reduce ? false : {opacity:0,y:6}} animate={{opacity:1,y:0}}>
    <figure data-testid="savings-chart" className="space-y-4 rounded-2xl bg-muted/60 p-4 md:space-y-6 md:p-6">
      <figcaption className="text-sm font-semibold md:text-base">Savings goal</figcaption>
      <div className="grid grid-cols-3 gap-2 md:gap-4">
        {[5,10,15].map(value => <Button key={value} aria-pressed={percent === value}
          variant={percent === value ? "default" : "outline"} onClick={() => setPercent(value)}>
          {value}%
        </Button>)}
      </div>
      {bars.map(({label,amount}, i) => <div key={label}>
        <div className="mb-2 flex flex-wrap justify-between gap-1 text-sm">
          <span>{label}</span><strong className="tabular-nums">{money(amount)}</strong>
        </div>
        <div aria-hidden className="h-3 md:h-4 overflow-hidden rounded-full bg-foreground/10">
          <motion.div className={i ? "h-full rounded-full bg-emerald-500" : "h-full rounded-full bg-foreground/60"}
            initial={reduce ? false : {width:0}} animate={{width:100 * amount / total + "%"}}
            transition={{duration:reduce ? 0 : 0.35}}/>
        </div>
      </div>)}
      <p aria-live="polite" className="flex flex-wrap items-center justify-between gap-2 border-t pt-3 text-sm">
        Potential savings <strong className="text-xl tabular-nums text-emerald-700 dark:text-emerald-400">{money(savings)}</strong>
      </p>
    </figure>
    <Button variant="ghost" className="mt-2 w-full" aria-expanded={details} onClick={() => setDetails(!details)}>
      {details ? "See less" : "See more"}<ChevronDown aria-hidden className={"ml-2 h-4 w-4 " + (details ? "rotate-180" : "")}/>
    </Button>
    {details && <div data-testid="category-advice" className="grid grid-cols-1 gap-3 pt-3 text-sm leading-relaxed md:grid-cols-2 md:gap-5 md:text-base">
      <p className="col-span-full md:text-center">Spending {percent}% less on {category} over a similar period would leave you with {money(savings)} more after refunds.</p>
      {purchases.length > 0 && categoryAdvice(category,purchases).slice(0,2).map(tip =>
        <p key={tip} className="min-w-0 break-words rounded-xl bg-muted/60 p-3 md:p-5">{tip}</p>)}
    </div>}
  </motion.div>;
}
