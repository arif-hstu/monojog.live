// Entry point: one Node process serves the Next.js app and the /ws realtime socket.
// Runs with Node's built-in TypeScript type stripping (Node >= 22.18).
import { createServer } from "node:http";
import { existsSync } from "node:fs";
import next from "next";

if (existsSync(".env")) process.loadEnvFile(".env");

const dev = process.env.NODE_ENV !== "production";
const port = Number(process.env.PORT ?? 3000);
const hostname = process.env.HOST ?? "0.0.0.0";

const app = next({ dev, hostname, port });
const handle = app.getRequestHandler();
await app.prepare();

// Imported after prepare() so Next has loaded env files.
const { attachRealtime } = await import("./src/server/realtime.ts");
const { purgeInactive } = await import("./src/server/userData.ts");

const server = createServer((req, res) => {
  if (req.url === "/healthz") {
    res.writeHead(200, { "content-type": "text/plain" }).end("ok");
    return;
  }
  void handle(req, res);
});

attachRealtime(server, dev ? app.getUpgradeHandler() : undefined);

const retention = () => purgeInactive().catch((e) => console.error("[retention]", e));
setTimeout(retention, 60_000).unref();
setInterval(retention, 24 * 3600_000).unref();

server.listen(port, hostname, () => {
  console.log(`Monojog ready on http://${hostname === "0.0.0.0" ? "localhost" : hostname}:${port} (${dev ? "dev" : "production"})`);
});
