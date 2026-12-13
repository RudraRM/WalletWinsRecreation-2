// CI-only stand-in. The application never imports this server.
import { createServer } from "node:http";
const user = { id: "fixture-a", email: "test@example.com", aud: "authenticated", role: "authenticated" };
createServer((req,res) => {
  res.setHeader("Access-Control-Allow-Origin","http://127.0.0.1:5173");
  res.setHeader("Access-Control-Allow-Headers",req.headers["access-control-request-headers"] || "*");
  res.setHeader("Content-Type","application/json");
  res.setHeader("Access-Control-Allow-Methods","GET,POST,PUT,OPTIONS");
  if (req.method === "OPTIONS") return res.end();
  if (req.url.startsWith("/auth/v1/recover") || req.url.startsWith("/auth/v1/resend") || req.url.startsWith("/auth/v1/signup")) {
    let body="";req.on("data",chunk=>body+=chunk);req.on("end",()=>{
      if(body.includes("limited@example.com")) return res.writeHead(429).end(JSON.stringify({msg:"email rate limit exceeded",code:"over_email_send_rate_limit"}));
      res.end(req.url.startsWith("/auth/v1/signup")?JSON.stringify(user):"{}");
    });return;
  }
  if (req.url.startsWith("/auth/v1/token")) return res.end(JSON.stringify({
    access_token:"account-a", refresh_token:"refresh", expires_in:3600, token_type:"bearer", user
  }));
  if (req.url.startsWith("/auth/v1/logout")) return res.writeHead(204).end();
  const token = req.headers.authorization;
  if (token === "Bearer account-a") return res.end(JSON.stringify(user));
  if (token === "Bearer account-b") return res.end(JSON.stringify({...user,id:"fixture-b"}));
  res.writeHead(401).end("{}");
}).listen(54555,"127.0.0.1");
