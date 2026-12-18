import { loadEnvFile } from "node:process";

try {
  if (!process.env.POCKET_PERKS_DESKTOP_TOKEN) loadEnvFile(".env.local");
} catch (error) {
  if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
}
