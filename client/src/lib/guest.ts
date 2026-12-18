import { emptyLedger, ledgerRequest, recalculate, type Ledger } from "@shared/ledger";

// One document only. Never serialize the guest ledger to browser storage.
let guestLedger: Ledger | null = null;
export const isGuest = () => guestLedger !== null;
export function startGuest() { guestLedger = emptyLedger(); }
export function endGuest() { guestLedger = null; }

export function guestRequest(method: string, path: string, body?: unknown): Response {
  if (!guestLedger) throw new Error("Guest session ended.");
  // Keep partial changes out of the live ledger if validation fails.
  const state = structuredClone(guestLedger);
  recalculate(state);
  const result = ledgerRequest(state, method, path, body);
  if (!(result as any)?.reviewRequired) guestLedger = state;
  return Response.json(result, { headers: { "Cache-Control": "no-store" } });
}
