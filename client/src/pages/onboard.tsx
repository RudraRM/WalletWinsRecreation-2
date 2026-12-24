import { formatMoney, regions, type Region } from "@shared/regions";
import { useAuth } from "@/lib/auth";
import { useLedger } from "@/lib/ledger";
import { duplicateRows, day } from "@shared/ledger";
import { useRef, useState } from "react";
import { useLocation } from "wouter";
import { useMutation } from "@tanstack/react-query";
import { motion, useReducedMotion } from "framer-motion";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { readStructuredStatement, type ImportedTransaction } from "@shared/statementParser";
import { CATEGORIES } from "@shared/categorizer";
import { readStatementText } from "@/lib/statement-text";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  FileText,
  Loader2,
  ShieldCheck,
  Trash2,
  UploadCloud,
} from "lucide-react";

const MAX_FILE_SIZE = 10 * 1024 * 1024;



export default function Onboard() {
  const { isGuest } = useAuth();
  const ledger=useLedger();
  const [choice,setChoice]=useState<Region>("US");
  const locked=ledger.data?.region ?? (ledger.data?.cards.length?"US":undefined);
  const region=locked??choice;
  const formatCurrency=(value:number)=>formatMoney(value,region);
  const [diagnostics,setDiagnostics]=useState<{warnings:string[];skippedLines:string[]}>({warnings:[],skippedLines:[]});
  const [decisions,setDecisions]=useState<Record<string,string>>({});
  const [expected,setExpected]=useState("");
  const [confirmed,setConfirmed]=useState(false);
  const [, navigate] = useLocation();
  const { toast } = useToast();
  const reduceMotion = useReducedMotion();
  const fileInput = useRef<HTMLInputElement>(null);
  const [step, setStep] = useState<"upload" | "review" | "done">("upload");
  const [fileName, setFileName] = useState("");
  const [debit,setDebit] = useState(false);
  const [cardName, setCardName] = useState("");
  const [transactions, setTransactions] = useState<ImportedTransaction[]>([]);
  const [categoryRates, setCategoryRates] = useState<Record<string, string>>({});
  const reading = useRef(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [importResult, setImportResult] = useState<{ importedCount: number; duplicateCount: number }>();

  const readFile = async (file?: File) => {
    if (!file || reading.current) return;
    const extension = file.name.split(".").pop()?.toLowerCase();
    if (!extension || !["csv", "ofx", "qfx", "txt", "pdf"].includes(extension)) {
      toast({ title: "Choose a supported statement", description: "Supported formats are Digital PDF, TXT, CSV, OFX, and QFX.", variant: "destructive" });
      return;
    }
    if (file.size > MAX_FILE_SIZE) {
      toast({ title: "Statement is too large", description: "Choose a statement under 10 MB.", variant: "destructive" });
      return;
    }

    reading.current = true;
    setAnalyzing(true);
    try {
      const text = await readStatementText(file, extension);
      const result=readStructuredStatement(text, extension, new Date().getUTCFullYear(), true,region);
      const { cardName: detectedName, transactions: parsed }=result;
      setDiagnostics(result);setDecisions({});setConfirmed(false);setExpected("");
      const categories = Array.from(new Set(parsed.map((transaction) => transaction.category)));
      setFileName(file.name);
      setDebit(false);setCardName(detectedName ?? "");
      setTransactions(parsed);
      const known=ledger.data?.cards.find(c=>c.name.toLowerCase()===(detectedName??"").toLowerCase());
      setCategoryRates(Object.fromEntries(categories.map(category=>[category,String(ledger.data?.categories.find(c=>c.cardId===known?.id&&c.category===category)?.rewardRate??known?.baseRate??1)])));
      setStep("review");
    } catch (error) {
      toast({
        title: "Couldn't read this statement",
        description: error instanceof Error ? error.message : "Check the file and try again.",
        variant: "destructive",
      });
    } finally {
      reading.current = false;
      setAnalyzing(false);
      if (fileInput.current) fileInput.current.value = "";
    }
  };

  const importMutation = useMutation({
    mutationFn: async () => {
      const rates = Object.fromEntries(Object.entries(categoryRates).map(([category, value]) => [category, Number(value)]));
      const response = await apiRequest("POST", "/api/statements/import", {
        region, card: { name: cardName.trim(), cardType: card?.cardType ?? (debit ? "Debit Card" : "Credit Card") },
        transactions: transactions.map(({ id, date, merchant, category, amount, refundOf }) => ({ clientId:id, date, merchant, category, amount, refundOf })),
        decisions:transactions.map(t=>decisions[t.id]),fileName,
        categoryRates: rates,
      });
      const result=await response.json();
      if(result.reviewRequired) throw new Error("Possible duplicates were found. Reload the review and choose Keep or Skip for each match.");
      return result as { importedCount: number; duplicateCount: number };
    },
    onSuccess: (result) => {
      setImportResult(result);
      toast({title:"Statement imported",description:`${result.importedCount} transactions added. Your dashboard is ready.`});
      setStep("done");
      navigate("/dashboard");
      [
        "/api/ledger",
        "/api/cards",
        "/api/transactions",
        "/api/categories",
        "/api/dashboard/summary",
        "/api/statements",
      ].forEach((queryKey) => queryClient.invalidateQueries({ queryKey: [queryKey] }));
    },
    onError: (error: Error) => {
      toast({
        title: "Statement import failed",
        description: error.message || "The server could not save this statement. Check the server logs for the database error.",
        variant: "destructive",
      });
    },
  });

  const updateTransaction = (id: string, field: "category", value: string) => {
    setTransactions((current) => current.map((transaction) =>
      transaction.id === id ? { ...transaction, [field]: value } : transaction,
    ));
    setConfirmed(false);
    if (!categoryRates[value]) setCategoryRates((current) => ({ ...current, [value]: (card?.cardType==="Debit Card" || (!card && debit)) ? "0" : "1" }));
  };

  const removeTransaction = (id: string) => {
    setTransactions((current) => current.filter((transaction) => transaction.id !== id));
  };

  const usedCategories = Array.from(new Set(transactions.map((transaction) => transaction.category)));
  const rateValuesValid = usedCategories.every((category) => {
    const value = categoryRates[category] ?? "";
    const rate = Number(value);
    return value.trim() !== "" && Number.isFinite(rate) && rate >= 0 && rate <= 100;
  });
  const card=ledger.data?.cards.find(c=>c.name.toLowerCase()===cardName.trim().toLowerCase());
  const prior=ledger.data?.transactions.filter(t=>t.cardId===card?.id)??[];
  const matches=duplicateRows(prior,transactions);
  const resolved=matches.every((match,i)=>!match||["keep","skip"].includes(decisions[transactions[i].id]));
  const validRows=transactions.every(t=>{try{day(t.date);return !!t.merchant.trim()&&Number.isFinite(t.amount)&&t.amount!==0;}catch{return false;}});
  const canImport = resolved && validRows && confirmed && !ledger.isLoading && !ledger.isError && cardName.trim().length > 0 && transactions.length > 0 && rateValuesValid;
  const totalSpend = transactions.reduce((total, transaction) => total + Math.max(0,transaction.amount), 0);
  const mismatch=expected!==""&&Math.abs(Number(expected)-totalSpend)>.009;

  return (
    <div className="min-h-screen bg-background">
      <motion.main
        initial={reduceMotion ? false : { opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, ease: "easeOut" }}
        className="mx-auto max-w-4xl px-4 py-8 sm:px-6 lg:py-12"
      >
        <div className="mb-8 text-center">
          <p className="mb-2 text-xs font-semibold uppercase tracking-[0.18em] text-[var(--leaf)]">Statement import</p>
          <h1 className="text-3xl font-bold tracking-tight" data-testid="text-onboard-heading">
            {step === "upload" ? "Upload a bank statement" : step === "review" ? "Review before importing" : "Statement imported"}
          </h1>
          <p className="mx-auto mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground">
            {step === "upload"
              ? "Your browser reads the file and sorts purchases by category."
              : step === "review"
                ? "Check the parsed transactions and set the earn rate for each category before saving."
                : "Your imported purchases are now available in the dashboard."}
          </p>
        </div>

        <div className="mb-7 flex items-center gap-2" aria-label="Import progress">
          {["Upload", "Review", "Complete"].map((label, index) => {
            const current = step === "upload" ? 0 : step === "review" ? 1 : 2;
            const complete = index < current;
            return (
              <div className="flex flex-1 items-center gap-2" key={label}>
                <div className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold ${index <= current ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"}`}>
                  {complete ? <CheckCircle2 className="h-4 w-4" /> : index + 1}
                </div>
                <span className={`hidden text-xs font-medium sm:inline ${index === current ? "text-foreground" : "text-muted-foreground"}`}>{label}</span>
                {index < 2 && <div className={`h-0.5 flex-1 rounded-full ${complete ? "bg-emerald-500" : "bg-muted"}`} />}
              </div>
            );
          })}
        </div>

        <motion.div key={step} initial={{opacity:0,y:12}} animate={{opacity:1,y:0}} transition={{duration:.3}}>
        {step === "upload" && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg"><UploadCloud className="h-5 w-5 text-[var(--leaf)]" /> Statement file</CardTitle>
            </CardHeader>
            <CardContent>
              <label className="block text-sm font-medium">Statement country
                <select className="mt-2 block w-full rounded-xl border bg-background p-3" value={region} disabled={!!locked||analyzing}
                  onChange={event=>setChoice(event.target.value as Region)}>
                  {Object.entries(regions).map(([code,r])=><option key={code} value={code}>{r.name} · {r.currency}</option>)}
                </select>
              </label>
              <p className="my-3 text-sm text-muted-foreground">Dates use {region==="US"?"month/day/year":"day/month/year"} or ISO format. {locked?"Start a new guest session for a different currency.":"Choose the billing currency before importing. Each wallet uses one currency."}</p>
              <button
                type="button"
                onClick={() => fileInput.current?.click()}
                onDragOver={(event) => { event.preventDefault(); setDragging(true); }}
                onDragLeave={() => setDragging(false)}
                onDrop={(event) => { event.preventDefault(); setDragging(false); void readFile(event.dataTransfer.files[0]); }}
                className={`flex min-h-56 w-full flex-col items-center justify-center rounded-xl border-2 border-dashed px-6 py-10 text-center transition-colors ${dragging ? "border-emerald-600 bg-emerald-600/5" : "border-border hover:border-emerald-600/50 hover:bg-muted/30"}`}
                data-testid="dropzone-statement"
                data-drag={dragging}
                disabled={analyzing}
              >
                <span className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-600/10 text-[var(--leaf)]">
                  <FileText className="h-7 w-7" />
                </span>
                <span className="font-semibold">Drop your statement here</span>
                <span className="mt-1 text-sm text-muted-foreground">{analyzing ? "Reading and analyzing your statement…" : "Digital PDF, TXT, CSV, OFX, QFX · up to 10 MB"}</span>
                <span className="mt-5 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground">Choose file</span>
              </button>
              <input
                ref={fileInput}
                type="file"
                disabled={analyzing}
                accept=".csv,.ofx,.qfx,.pdf,.txt"
                className="sr-only"
                onChange={(event) => { void readFile(event.currentTarget.files?.[0]); event.currentTarget.value = ""; }}
                data-testid="input-statement-file"
              />
              <div className="mt-5 flex items-start gap-3 rounded-lg border bg-muted/40 p-4">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                <p className="text-xs leading-relaxed text-muted-foreground">
                  Your file is read locally. Check dates, amounts and missing rows before importing.
                </p>
              </div>
            </CardContent>
          </Card>
        )}

        {step === "review" && (
          <div className="space-y-5">
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-lg"><FileText className="h-5 w-5 text-[var(--leaf)]" /> Statement details</CardTitle>
              </CardHeader>
              <CardContent className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2 sm:col-span-2">
                  <Label htmlFor="cardName">Card name</Label>
                  <Input autoComplete="off" id="cardName" value={cardName} list="known-cards" onChange={(event) => {
                    setCardName(event.target.value);setConfirmed(false);
                    const known=ledger.data?.cards.find(c=>c.name.toLowerCase()===event.target.value.trim().toLowerCase());
                    if(!known && card) setCategoryRates(Object.fromEntries(usedCategories.map(category=>[category,debit?"0":"1"])));
                    if(known) setCategoryRates(Object.fromEntries(usedCategories.map(category=>[category,String(ledger.data?.categories.find(c=>c.cardId===known.id&&c.category===category)?.rewardRate??known.baseRate??0)])));
                  }} maxLength={100} placeholder="Enter your card name if the statement omits it" data-testid="input-card-name" />
                  {!card && <label className="flex items-center gap-2 text-sm">
                    Card type<select className="rounded-lg border bg-background p-2" value={debit?"debit":"credit"} onChange={event=>{
                      const checked=event.target.value==="debit";
                      setDebit(checked);
                      setConfirmed(false);
                      setCategoryRates(Object.fromEntries(usedCategories.map(category=>[category,checked?"0":"1"])));
                    }}><option value="credit">Credit card</option><option value="debit">Debit card (start at 0%)</option></select>
                  </label>}
                  <datalist id="known-cards">{ledger.data?.cards.map(c=><option key={c.id} value={c.name}/>)}</datalist>
                </div>
                <p className="text-xs leading-relaxed text-muted-foreground sm:col-span-2">
                  {fileName} · {transactions.length} transactions · {formatCurrency(totalSpend)} total spend
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-lg">Reward rates by category</CardTitle>
                <p className="text-xs leading-relaxed text-muted-foreground">New credit cards start at 1%. Use 0% for non-rewards cards. Changing an existing category rate recalculates all imported history for that card. Set your card's actual earn rate for each category; transaction files generally do not include rewards data.</p>
              </CardHeader>
              <CardContent className="grid gap-3 sm:grid-cols-2">
                {Object.entries(categoryRates).map(([category, rate]) => (
                  <div className="flex items-center justify-between gap-3 rounded-lg border p-3" key={category}>
                    <Label htmlFor={`rate-${category}`} className="truncate">{category}</Label>
                    <div className="relative w-28 shrink-0">
                      <Input autoComplete="off"
                        id={`rate-${category}`}
                        type="number"
                        min="0"
                        max="100"
                        step="0.1"
                        value={rate}
                        onChange={(event) => setCategoryRates((current) => ({ ...current, [category]: event.target.value }))}
                        className="pr-7 text-right"
                        aria-label={`${category} earn rate percent`}
                      />
                      <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">%</span>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between gap-3">
                  <CardTitle className="text-lg">Review transactions</CardTitle>
                  <span className="text-xs text-muted-foreground">{transactions.length} rows</span>
                </div>
                <p data-testid="review-privacy" className="mt-2 rounded-xl bg-muted/60 p-3 text-sm leading-relaxed">
                  Pocket Perks reads your statement in memory and doesn’t save your bank details in browser storage or the browser cache.{" "}
                  {isGuest
                    ? "Guest imports disappear when you refresh, close this page or end the session."
                    : "Confirmed transactions, card details and rates are saved to your account."}
                </p>
              </CardHeader>
              <CardContent>
                <div className="max-h-[28rem] space-y-2 overflow-y-auto pr-1">
                  {transactions.map((transaction, index) => (
                    <div className="review-line grid grid-cols-[1fr_auto_auto] items-center gap-3 rounded-lg border p-3" key={transaction.id}>
                      <div className="min-w-0">
                        <label className="block text-xs text-muted-foreground" htmlFor={"merchant-"+transaction.id}>Merchant name</label>
                        <Input autoComplete="off" id={"merchant-"+transaction.id} aria-label={"Merchant row "+(index+1)} maxLength={200}
                          value={transaction.merchant} placeholder="Enter merchant name"
                          onChange={e=>{setConfirmed(false);setTransactions(rows=>rows.map(t=>t.id===transaction.id?{...t,merchant:e.target.value}:t));}}/>
                        <p className="mt-0.5 text-xs text-muted-foreground">{new Date(`${transaction.date}T12:00:00`).toLocaleDateString(regions[region].locale)}</p>
                      </div>
                      <Select value={transaction.category} onValueChange={(value) => updateTransaction(transaction.id, "category", value)}>
                        <SelectTrigger className="h-auto min-h-11 w-44 py-2 [&>span]:line-clamp-none [&>span]:min-w-0 [&>span]:truncate [&>span]:leading-6" aria-label={`Category for ${transaction.merchant}`}><SelectValue /></SelectTrigger>
                        <SelectContent>{CATEGORIES.map((category) => <SelectItem key={category} value={category}>{category}</SelectItem>)}</SelectContent>
                      </Select>
                      <div className="flex items-center gap-1">
                        <Input autoComplete="off" aria-label={"Amount row "+(index+1)} type="number" step=".01" className="w-24" value={transaction.amount} onChange={e=>{setConfirmed(false);setTransactions(rows=>rows.map(t=>t.id===transaction.id?{...t,amount:Number(e.target.value)}:t));}}/>
                        <Button size="icon" variant="ghost" onClick={() => removeTransaction(transaction.id)} aria-label={`Remove ${transaction.merchant}`} data-testid={`button-remove-transaction-${index}`}>
                          <Trash2 className="h-4 w-4 text-muted-foreground" />
                        </Button>
                      </div>
                      {matches[index]&&<label className="col-span-full text-xs">Possible match in earlier imports
                        <select aria-label={"Duplicate row "+(index+1)} value={decisions[transaction.id]??""} onChange={e=>setDecisions(d=>({...d,[transaction.id]:e.target.value}))} className="ml-2 min-h-11 rounded-lg border bg-background p-2">
                          <option value="">Choose an action</option><option value="keep">Keep legitimate repeat</option><option value="skip">Skip already imported row</option>
                        </select>
                      </label>}
                      {transaction.amount<0&&<details className="col-span-full text-xs">
                        <summary className="min-h-11 cursor-pointer py-3">Refund — handled automatically. Match manually (optional)</summary>
                        <select aria-label={"Refund row "+(index+1)} value={transaction.refundOf??""} className="block min-h-11 w-full border bg-background p-2" onChange={e=>setTransactions(rows=>rows.map(t=>t.id===transaction.id?{...t,refundOf:e.target.value}:t))}>
                          <option value="">Automatic match, or review later</option>
                          {transactions.filter(t=>t.amount>0&&t.date<=transaction.date).map(t=><option key={t.id} value={"pending:"+t.id}>{t.date} · {t.merchant} · {formatCurrency(t.amount)} (this file)</option>)}
                          {prior.filter(t=>t.amount>0&&t.date.slice(0,10)<=transaction.date).map(t=><option key={t.id} value={t.id}>{t.date.slice(0,10)} · {t.merchant} · {formatCurrency(t.amount)}</option>)}
                        </select>
                      </details>}
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>

            {transactions.some(t=>t.amount<0)&&<div role="note" className="rounded-xl border bg-accent/50 p-4 text-sm" data-testid="refund-help">
              <strong>Refunds are handled for you.</strong> We match clear purchases automatically. You can continue even if a refund has no match. Its amount is included in your spending, and its reward adjustment stays pending until matched.
            </div>}
            <Card><CardContent className="space-y-3 pt-6 text-sm">
              <h2 className="font-bold">Check extraction before saving</h2>
              {diagnostics.warnings.filter(w=>!w.includes("Credits need manual review")).map(w=><p key={w}>{w}</p>)}
              {diagnostics.skippedLines.length>0&&<details><summary>Unread rows ({diagnostics.skippedLines.length})</summary><pre className="max-h-48 overflow-auto whitespace-pre-wrap text-xs">{diagnostics.skippedLines.join("\n")}</pre></details>}
              <p>Purchases {formatCurrency(totalSpend)} · Refunds {formatCurrency(transactions.reduce((s,t)=>s+Math.min(0,t.amount),0))}</p>
              <label className="block">Statement purchase total (optional)<Input autoComplete="off" type="number" min="0" step=".01" value={expected} onChange={e=>{setExpected(e.target.value);setConfirmed(false);}}/></label>
              {mismatch&&<p role="alert">The purchase total differs from your statement. Correct the rows or confirm that you have reviewed the difference.</p>}
              <label className="flex items-start gap-2"><input type="checkbox" checked={confirmed} onChange={e=>setConfirmed(e.target.checked)}/>I checked the dates, amounts, credits and purchase total against my statement.</label>
            </CardContent></Card>
            <div className="flex flex-wrap gap-3">
              <Button variant="outline" onClick={() => setStep("upload")}><ArrowLeft className="h-4 w-4" /> Back</Button>
              {!canImport&&<p role="status" className="w-full text-sm">{
                !cardName.trim()?"Enter a card name above.":!validRows?"Check the dates, merchants and amounts above.":!resolved?"Choose Keep or Skip for possible duplicate rows.":!rateValuesValid?"Check the category reward rates above.":!confirmed?"Tick the review checkbox above to continue.":ledger.isError?"Reload the page to load your imports.":"Loading your existing imports…"
              }</p>}
              <Button className="flex-1" disabled={!canImport || importMutation.isPending} onClick={() => importMutation.mutate()} data-testid="button-submit-import">
                {importMutation.isPending ? <><Loader2 className="h-4 w-4 animate-spin" /> Importing statement...</> : <>Import and view dashboard <ArrowRight className="h-4 w-4" /></>}
              </Button>
            </div>
          </div>
        )}

        {step === "done" && importResult && (
          <Card>
            <CardContent className="p-8 text-center sm:p-12">
              <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-full bg-emerald-500/10 text-emerald-600">
                <CheckCircle2 className="h-8 w-8" />
              </div>
              <h2 className="text-2xl font-bold">Your statement is in</h2>
              <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">
                Imported {importResult.importedCount} purchases for <span className="font-semibold text-foreground">{cardName}</span>{importResult.duplicateCount > 0 ? `; skipped ${importResult.duplicateCount} duplicate rows.` : "."}
              </p>
              <div className="mt-7 flex flex-col justify-center gap-3 sm:flex-row">
                <Button onClick={() => navigate("/dashboard")} data-testid="button-go-dashboard">View dashboard <ArrowRight className="h-4 w-4" /></Button>
                <Button variant="outline" onClick={() => { setStep("upload"); setTransactions([]); setCategoryRates({}); setFileName(""); setImportResult(undefined); }}>Import another statement</Button>
              </div>
            </CardContent>
          </Card>
        )}
        </motion.div>
      </motion.main>
    </div>
  );
}
