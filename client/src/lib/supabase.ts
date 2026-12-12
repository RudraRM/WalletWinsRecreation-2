import { createClient } from "@supabase/supabase-js";

export const client = fetch("/api/auth/config", { cache: "no-store" })
  .then(response => response.json())
  .then(({ url, key }) => url && key ? createClient(url, key) : null)
  .catch(() => null);

export async function authHeaders(): Promise<Record<string,string>> {
  const api = await client;
  const session = (await api?.auth.getSession())?.data.session;
  if (!session) throw new Error("Please sign in again.");
  return { Authorization: "Bearer " + session.access_token };
}
