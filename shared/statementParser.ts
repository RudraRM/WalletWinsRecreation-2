import { type Region, regions } from "./regions.ts";
import { categorize } from "./categorizer.ts";

export interface ImportedTransaction {
  id: string;
  date: string;
  merchant: string;
  category: string;
  amount: number;
  paymentMode: "physical";
  refundOf?: string | null;
}

function normalizeHeader(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9]/g, "");
}

function parseAmount(value: string) {
  const clean = value.replace(/\s/g,"").replace(/(CR|DR)$/i,"")
    .replace(/^([+(-]?)(?:USD|GBP|INR|Rs\.?|[$£₹])/i,"$1").replace(/(?:USD|GBP|INR)$/i,"");
  if (!/^(?:[+-]?\d[\d,]*(?:\.\d{1,2})?|\(\d[\d,]*(?:\.\d{1,2})?\))$/.test(clean)) return null;
  if(clean.includes(",")&&!/^(?:\d{1,3}(?:,\d{3})+|\d{1,2}(?:,\d{2})+,\d{3})(?:\.\d{1,2})?$/.test(clean.replace(/[()+-]/g,"")))return null;
  const amount = Number(clean.replace(/,/g, "").replace(/^\(/, "-").replace(/\)$/, ""));
  return Number.isFinite(amount) ? amount : null;
}

function parseDelimited(text: string, delimiter: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let inQuotes = false;

  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];
    if (char === '"') {
      if (inQuotes && text[i + 1] === '"') {
        cell += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (!inQuotes && char === delimiter) {
      row.push(cell.trim());
      cell = "";
    } else if (!inQuotes && (char === "\n" || char === "\r")) {
      if (char === "\r" && text[i + 1] === "\n") i += 1;
      row.push(cell.trim());
      if (row.some((value) => value.length > 0)) rows.push(row);
      row = [];
      cell = "";
    } else {
      cell += char;
    }
  }

  row.push(cell.trim());
  if (row.some((value) => value.length > 0)) rows.push(row);
  return rows;
}

function normalizeDate(value: string, region:Region="US") {
  value=value.trim().replace(/(?:T| )\d{2}:\d{2}(?::\d{2})?(?:\.\d+)?Z?$/,"").replace(/^(\d{1,2})[ ./\-]([a-z]{3,9})[ ./\-](\d{2,4})$/i,(_,d,m,y)=>{
    const month="jan feb mar apr may jun jul aug sep oct nov dec".split(" ").indexOf(m.slice(0,3).toLowerCase())+1;
    return (y.length===2?"20"+y:y)+"-"+String(month).padStart(2,"0")+"-"+d.padStart(2,"0");
  }).replaceAll(".","/");
  const iso = value.match(/^(\d{4})-?(\d{2})-?(\d{2})(?:\d.*)?$/);
  const us = value.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{2}|\d{4})$/);
  const year = iso?.[1] ?? us?.[3];
  if (!year) return null;
  const month = iso?.[2] ?? us![region==="US"?1:2].padStart(2, "0");
  const day = iso?.[3] ?? us![region==="US"?2:1].padStart(2, "0");
  const date = [year.length === 2 ? "20" + year : year, month, day].join("-");
  const parsed = new Date(date + "T00:00:00Z");
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().startsWith(date) ? date : null;
}

const excluded = /\b(?:pmt|online pmt|payments?|auto\s*pay|refunds?|returns?|credits?|transfers?|xfer|cash advance|cash\s*back|interest|fees?|deposits?|reversals?|rewards redemption|pending|balance|totals?|subtotal|page|adjustments?)\b/i;
const purchase = /\b(?:sale|debit|purchase|charge|pos)\b/i;

interface Candidate {
  date: string;
  merchant: string;
  amount: number;
  category?: string;
  type: string;
  refund?: boolean;
}

// Use explicit transaction types first. For unlabelled rows, infer one
// convention for the whole table, never take absolute values up front.
function purchases(rows: Candidate[], defaultSign?: number, includeRefunds = false) {
  let votes = 0;
  let hint = 0;
  for (const row of rows) {
    if (purchase.test(row.type) && !excluded.test(row.type)) hint = Math.sign(row.amount);
    else if (/\b(?:payments?|autopay|refund|credit)\b/i.test(row.type + " " + row.merchant)) {
      hint = -Math.sign(row.amount);
    } else if (!excluded.test(row.merchant)) votes += Math.sign(row.amount);
  }
  const sign = hint || defaultSign || (votes < 0 ? -1 : 1);
  return rows.flatMap(row => {
    const description=row.merchant.replace(/^(?:(?:contactless|debit|visa) )?card payment (?:to )?/i,"");
    if (/\b(?:payments?|autopay|transfers?|deposits?|fees?|interest|salary|payroll)\b/i.test(row.type+" "+description)) return [];
    if (row.refund || /refund|return|credit/i.test(row.type+" "+row.merchant)) return includeRefunds ? [{...row,amount:-Math.abs(row.amount),refund:true}] : [];
    if (!excluded.test(description) && !excluded.test(row.type) && (purchase.test(row.type)||Math.sign(row.amount)===sign)) return [row];
    return [];
  });
}

function csvTransactions(text: string, skipped: string[], includeRefunds:boolean, region:Region) {
  const lines = text.split(/\r\n?|\n/);
  for (let index = 0; index < lines.length; index++) {
    const line = lines[index];
    if (!/date/i.test(line)) continue;
    for (const delimiter of [",", "\t", ";"]) {
      if (!line.includes(delimiter)) continue;
      const headers = parseDelimited(line, delimiter)[0]?.map(normalizeHeader) ?? [];
      const column = (...names: string[]) => names.map(name=>headers.indexOf(name)).find(i=>i>=0)??-1;
      const date = column("date", "transactiondate", "posteddate", "postingdate", "transdate", "postdate", "bookingdate","txndate","transactiondt","valuedate");
      const merchant = column("merchant", "merchantname", "payee", "description", "name", "transactiondescription", "details", "narrative","narration","particulars","transactiondetails","transactionremarks","detailsdescription","remarks","reference");
      const memo = column("memo");
      const amount = column("amount", "transactionamount", "amountusd","amountinr","amountgbp","amountinrs","amountinrsinr","transactionamountinr");
      const debit = column("debit", "withdrawal", "charge", "debits", "withdrawals", "debitamount", "moneyout","withdrawalamt","withdrawalamount","debitinr","paidout","debitamountinr","withdrawalamtinr","withdrawaldr","withdrawaldrinr","withdrawalinr","withdrawalamountinr");
      const credit = column("credit", "creditamount", "moneyin","depositamt","depositamount","creditinr","paidin","creditamountinr","depositamtinr","depositcr","depositcrinr","depositinr","depositamountinr");
      if (date < 0 || Math.max(merchant, memo) < 0 || Math.max(amount, debit) < 0) continue;
      const currencyIndex=column("currency","currencycode","accountcurrency");
      const status = column("status");
      const type = column("type", "transactiontype", "transaction", "debitcredit","drcr","crdr","debitcreditindicator");
      const category = column("category", "transactioncategory", "spendingcategory");
      const rows: Candidate[] = [];
      for (const cells of parseDelimited(lines.slice(index + 1).join("\n"), delimiter)) {
        const day = normalizeDate(cells[date] ?? "",region);
        const name = cells[merchant] || cells[memo];
        const currency=cells[currencyIndex]?.trim();
        if(currency && currency.toUpperCase()!==regions[region].currency)throw new Error("Currency mismatch. Choose a file with billed amounts in "+regions[region].currency+".");
        const raw = cells[debit >= 0 ? debit : amount] ?? "";
        const marker = (raw.match(/(cr|dr)$/i)?.[1] || cells[type] || "").trim();
        const kind = /^(cr|c)$/i.test(marker) ? "credit" : /^(dr|d)$/i.test(marker) ? "debit" : marker;
        let value = parseAmount(raw);
        const creditValue = parseAmount(cells[credit] ?? "");
        if (creditValue) value = -Math.abs(creditValue);
        if (/pending|declined|cancelled/i.test(cells[status] ?? "")) continue;
        if (!day || !name || !value) {skipped.push(cells.join(" | "));continue;}
        rows.push({ date: day, merchant: name, amount: value, category: cells[category],
          type: creditValue ? "credit" : debit >= 0 ? "debit " + kind : kind });
      }
      const bofa = /bank of america|bofa/i.test(lines.slice(0, index).join("\n"))
        || (headers.includes("payee") && headers.includes("posteddate"));
      return purchases(rows, bofa && rows.some(row => row.amount < 0) ? -1 : undefined, includeRefunds);
    }
  }
  throw new Error("Include Date, Description or Payee, and Amount or Debit columns.");
}

function ofxTransactions(text: string, skipped:string[], includeRefunds:boolean) {
  const rows: Candidate[] = [];
  for (const block of text.split(/<STMTTRN>/i).slice(1)) {
    const body = block.split(/<\/(?:STMTTRN|BANKTRANLIST)>/i, 1)[0];
    const read = (tag: string) => body.match(new RegExp("<" + tag + ">\\s*([^<\\r\\n]+)", "i"))?.[1].trim() ?? "";
    const amount = parseAmount(read("TRNAMT"));
    const date = normalizeDate(read("DTPOSTED"));
    const type = read("TRNTYPE");
    const merchant = (read("NAME") || read("MEMO")).replace(/&amp;/gi, "&");
    if (!date || !merchant || !amount) {skipped.push(body.slice(0,180));continue;}
    if(includeRefunds && amount>0 && /credit|refund|return/i.test(type+" "+merchant) && !/payment|deposit|transfer/i.test(merchant)) {
      rows.push({date,merchant,amount:-amount,type,refund:true});continue;
    }
    if(amount>=0 || !/^(?:debit|pos|purchase|sale|other)?$/i.test(type)) continue;
    if (excluded.test(merchant) || excluded.test(read("MEMO"))) continue;
    rows.push({ date, merchant, amount, type });
  }
  return rows;
}

function textTransactions(text: string, fallbackYear: number, skipped:string[], includeRefunds:boolean, region:Region) {
  const fullDates = Array.from(text.matchAll(/\b(\d{1,2})\/\d{1,2}\/(20\d\d)\b/g));
  const end = fullDates.slice(0, 2).sort((a, b) => Number(b[2]) - Number(a[2]))[0];
  const year = Number(end?.[2] ?? text.match(/\b20\d{2}\b/)?.[0] ?? fallbackYear);
  const rows: Candidate[] = [];
  let skip = false;
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim().replace(/\s+/g, " ");
    if (/^(?:payments?|credits?|fees|interest charged)(?: and (?:other )?credits?)?$/i.test(line)) skip = true;
    if (/^(?:new )?(?:purchases|transactions|charges|sales)(?: and adjustments)?$/i.test(line)) skip = false;
    if (skip && !includeRefunds) continue;
    const match = line.replace(/^(\d{1,2})[.\-](\d{1,2})[.\-](\d{2,4})\b/g,"$1/$2/$3").match(/^(\d{1,2}[ /-][A-Za-z]{3,9}[ /-]\d{2,4}|\d{4}-\d\d-\d\d|\d{1,2}\/\d{1,2}(?:\/(?:\d{2}|\d{4}))?) (?:\d{1,2}\/\d{1,2}(?:\/\d{2,4})? )?(.+?) ([-+($£₹]* *(?:(?:INR|USD|GBP|Rs\.?) *)?-?\d[\d,]*\.\d{2}\)?)(?: *(CR|DR))?$/i);
    if (!match) {
      if (/^\d{1,4}[/-]\d/.test(line)) skipped.push(line);
      continue;
    }
    const [, stamp, merchant, money, type] = match;
    if (/\d\.\d{2}$/.test(merchant)) {skipped.push(line);continue;}
    if(type?.toUpperCase()==="CR" && !includeRefunds) continue;
    const rollover = region==="US" && stamp.startsWith("12/") && Number(end?.[1]) === 1;
    const date = normalizeDate(stamp.split("/").length === 2 ? stamp + "/" + (year - Number(rollover)) : stamp,region);
    const amount = parseAmount(money);
    if (date && amount) rows.push({ date, merchant, amount, type: type?.toUpperCase()==="CR" ? "credit" : type ? "debit" : "" });
    else skipped.push(line);
  }
  return purchases(rows,undefined,includeRefunds);
}

export function readStructuredStatement(text: string, extension: string, fallbackYear = new Date().getUTCFullYear(), includeRefunds = false, region:Region="US") {
  const marks = new Set(Array.from(text.matchAll(/(?:<CURDEF>\s*|\bAmount\s*\(?)(USD|INR|GBP)\b|([$£₹])\s*\d|\b(USD|INR|GBP)\s+\d/gi),m=>
    m[2] ? (m[2]==="£"?"GBP":m[2]==="₹"?"INR":"USD") : (m[1]||m[3]).toUpperCase()));
  if(Array.from(marks).some(code=>code!==regions[region].currency)) throw new Error("Currency mismatch. Select the statement country or export only billed amounts in "+regions[region].currency+".");
  const cardName = text.match(/^[ \t]*card (?:name|product)[ \t]*:[ \t]*([^\r\n]{1,100})$/im)?.[1].trim()
    || text.match(/\b(?:Bilt Mastercard|Costco Anywhere Visa(?: Card)?(?: by Citi)?)\b/i)?.[0] || null;
  const skippedLines:string[]=[];
  const format = extension.toLowerCase();
  const rows = format === "csv" ? csvTransactions(text,skippedLines,includeRefunds,region)
    : format === "ofx" || format === "qfx" ? ofxTransactions(text,skippedLines,includeRefunds)
    : textTransactions(text, fallbackYear,skippedLines,includeRefunds,region);
  if (!rows.length) throw new Error("No posted purchases found. Try a CSV or OFX export with transaction dates and amounts.");
  if (rows.length > 5000) throw new Error("Split the statement into files of 5,000 purchases or fewer.");
  const transactions: ImportedTransaction[] = rows.map((row, index) => ({
    id: `row-${index}`,
    date: row.date,
    merchant: row.merchant,
    amount: row.refund ? -Math.abs(row.amount) : Math.abs(row.amount),
    category: categorize(row.merchant, row.category),
    paymentMode: "physical",
  }));
  const warnings = [
    ...(skippedLines.length ? [skippedLines.length+" rows could not be read. Review the lines below."] : []),
    ...(!["ofx","qfx"].includes(format) ? ["Purchase signs are inferred from the export. Check charges and credits against the statement."] : []),
    ...(!["csv","ofx","qfx"].includes(format) ? ["PDF layouts may contain unread rows. Verify the purchase total against your statement.","Short dates use the statement period or the current UTC year. Check each date."] : []),
    ...(transactions.some(t=>t.amount<0) ? ["Refunds are matched automatically when possible. Unmatched refunds can be reviewed later without blocking import."] : []),
  ];
  return { cardName, transactions, warnings, skippedLines };
}
