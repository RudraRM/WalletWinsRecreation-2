import { createClient } from "@supabase/supabase-js";

// Remove only keys used by earlier Pocket Perks versions on this origin.
function removeLegacyKeys(storage: "localStorage" | "sessionStorage", keys: string[]) {
  try {
    for (const key of keys) window[storage].removeItem(key);
  } catch {
    // Storage can be disabled entirely. The app does not depend on it.
  }
}
removeLegacyKeys("sessionStorage", ["walletwins.guest", "walletwins.guest-data", "walletwins.recovery"]);
removeLegacyKeys("localStorage", ["walletwins-theme"]);

// Desktop ports change on every launch. Use the project's configured
// HTTPS Site URL for email links instead of a transient loopback address.
export let emailCallback: string | undefined = location.origin + "/login";

export const client = fetch("/api/auth/config", { cache: "no-store" })
  .then(response => response.json())
  .then(({ url, key, desktop }) => {
    if (desktop) emailCallback = undefined;
    if (!url || !key) return null;
    const legacy = "sb-" + new URL(url).hostname.split(".")[0] + "-auth-token";
    removeLegacyKeys("localStorage", [legacy, legacy + "-code-verifier", legacy + "-user"]);
    return createClient(url, key, {
      auth: { persistSession: false },
      global: { fetch: (input, init) => fetch(input, { ...init, cache: "no-store" }) },
    });
  })
  .catch(() => null);

export async function authHeaders(): Promise<Record<string,string>> {
  const api = await client;
  const session = (await api?.auth.getSession())?.data.session;
  if (!session) throw new Error("Please sign in again.");
  return { Authorization: "Bearer " + session.access_token };
}
