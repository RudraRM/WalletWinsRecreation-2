import "./env";
import express, { type Request, Response, NextFunction } from "express";
import { registerRoutes } from "./routes";
import { serveStatic } from "./static";
import { createServer } from "http";

import { initializeDatabase } from "./db";

const app = express();
const httpServer = createServer(app);

// The desktop wrapper injects a per-launch capability only on its own origin.
const desktopToken = process.env.POCKET_PERKS_DESKTOP_TOKEN;
if (desktopToken) {
  app.use((req, res, next) => {
    if (req.get("x-pocket-perks") !== desktopToken ||
        req.get("host") !== "127.0.0.1:" + req.socket.localPort) {
      res.sendStatus(403);
      return;
    }
    res.set("X-Frame-Options", "DENY");
    next();
  });
}

// Apply before body parsing so even errors and unauthorized responses are private.
app.disable("etag");
app.use((_req, res, next) => {
  res.set("Cache-Control", "private, no-store");
  next();
});

declare module "http" {
  interface IncomingMessage {
    rawBody: unknown;
  }
}

app.use(
  express.json({
    limit: "2mb",
    verify: (req, _res, buf) => {
      req.rawBody = buf;
    },
  }),
);

app.use(express.urlencoded({ extended: false }));

export function log(message: string, source = "express") {
  const formattedTime = new Date().toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
  });

  console.log(`${formattedTime} [${source}] ${message}`);
}

app.use((req, res, next) => {
  const start = Date.now();
  const path = req.path;
  res.on("finish", () => {
    const duration = Date.now() - start;
    if (path.startsWith("/api")) {
      log(`${req.method} ${path} ${res.statusCode} in ${duration}ms`);
    }
  });

  next();
});

export async function startServer() {
  await initializeDatabase();
  await registerRoutes(httpServer, app);

  app.use((err: any, _req: Request, res: Response, next: NextFunction) => {
    const status = err.status || err.statusCode || 500;
    const message = err.message || "Internal Server Error";

    console.error("Internal Server Error:", err);

    if (res.headersSent) {
      return next(err);
    }

    return res.status(status).json({ message });
  });

  // importantly only setup vite in development and after
  // setting up all the other routes so the catch-all route
  // doesn't interfere with the other routes
  if (process.env.NODE_ENV === "production") {
    serveStatic(app);
  } else {
    const { setupVite } = await import("./vite");
    await setupVite(httpServer, app);
  }

  const port = parseInt(process.env.PORT || "5173", 10);
  await new Promise<void>((resolve, reject) => {
    httpServer.once("error", reject);
    httpServer.listen(
    {
      port,
      host: process.env.HOST || (process.env.NODE_ENV === "production" ? "0.0.0.0" : "127.0.0.1"),
    },
    () => {
      httpServer.off("error", reject);
      const address = httpServer.address();
      log(`Pocket Perks listening on port ${typeof address === "object" && address ? address.port : port}`);
      resolve();
    });
  });
  return httpServer;
}

if (!desktopToken) void startServer();

export { closeDatabase } from "./db";
