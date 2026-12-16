// Local development only: runs a throwaway Postgres on port 5434 with data in ./.local-pg
// Production uses the postgres container from deploy/docker-compose.yml.
import EmbeddedPostgres from "embedded-postgres";
import { existsSync } from "node:fs";

const databaseDir = new URL("../.local-pg", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1");
const fresh = !existsSync(databaseDir);

const pg = new EmbeddedPostgres({
  databaseDir,
  user: "monojog",
  password: "monojog",
  port: 5434,
  persistent: true,
  initdbFlags: ["--encoding=UTF8", "--locale=C"],
  onLog: process.env.DB_DEBUG ? console.log : () => {},
  onError: (e) => console.error(String(e)),
});

if (fresh) await pg.initialise();
await pg.start();
if (fresh) await pg.createDatabase("monojog");
console.log("Local Postgres running on localhost:5434 (db/user/password: monojog). Ctrl-C to stop.");

const stop = async () => {
  await pg.stop();
  process.exit(0);
};
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
