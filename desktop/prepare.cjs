const fs = require("node:fs");
const { parseEnv } = require("node:util");
const { Resvg } = require("@resvg/resvg-js");
const root = "../";
fs.mkdirSync("generated", {recursive: true});
const svg = fs.readFileSync(root + "client/public/pocket-perks.svg");
const image = new Resvg(svg, {fitTo: {mode:"width", value:1024}});
fs.writeFileSync("generated/icon.png", image.render().asPng());

// Only explicitly public Supabase settings may enter a distributable.
const env = fs.existsSync(root + ".env.local") ? parseEnv(fs.readFileSync(root + ".env.local","utf8")) : {};
const url = (process.env.SUPABASE_URL || env.SUPABASE_URL || "").trim().replace(/\/+$/, "");
const key = (process.env.SUPABASE_PUBLISHABLE_KEY || env.SUPABASE_PUBLISHABLE_KEY || "").trim();
const config = /^https:\/\/[\w.-]+$/.test(url) && /^sb_publishable_[\w-]+$/.test(key) ? {url,key} : {};
fs.writeFileSync("generated/public.json", JSON.stringify(config));
console.log(config.url ? "Public Supabase configuration included" : "Guest-only build");
