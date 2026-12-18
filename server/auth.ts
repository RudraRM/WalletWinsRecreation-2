import type { Express } from "express";
import { DatabaseStorage } from "./storage";

export function installAuth(app: Express) {
  const url = process.env.SUPABASE_URL?.trim().replace(/\/+$/, "");
  const key = process.env.SUPABASE_PUBLISHABLE_KEY?.trim();
  const configured = url && key?.startsWith("sb_publishable_") &&
    (/^https:\/\/[\w.-]+$/.test(url) || /^http:\/\/127\.0\.0\.1:\d+$/.test(url));

  app.get("/api/auth/config", (_req, res) => {
    res.json(configured ? { url, key, desktop: !!process.env.POCKET_PERKS_DESKTOP_TOKEN } : {});
  });
  app.use("/api", async (req, res, next) => {
    res.set("Cache-Control", "no-store");
    if (!configured || !key) {
      res.status(503).json({ message: "Configure Supabase Auth first." });
      return;
    }
    const authorization = req.get("authorization");
    if (!authorization || !/^Bearer \S+$/i.test(authorization)) {
      res.status(401).json({ message: "Sign in first." });
      return;
    }
    try {
      const result = await fetch(url + "/auth/v1/user", {
        headers: { apikey: key, authorization }, signal: AbortSignal.timeout(10000), redirect: "error",
      });
      if (!result.ok) {
        res.status(result.status >= 500 ? 503 : 401).json({ message: "Could not verify session." });
        return;
      }
      const user = await result.json();
      if (typeof user.id !== "string" || !user.id || user.is_anonymous) {
        res.status(401).json({ message: "Account required." });
        return;
      }
      res.locals.owner = user.id;
      res.locals.storage = new DatabaseStorage(user.id);
    } catch {
      res.status(503).json({ message: "Sign-in service unavailable." });
      return;
    }
    next();
  });
}
