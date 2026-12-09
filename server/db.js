// Connects to the Neon Postgres database.
// The connection strings live in .env.local (written by `neon init`).
// That file stays on the server: it is never sent to the browser.

import "./env.js";
import pg from "pg";

if (!process.env.DATABASE_URL) {
  console.error("DATABASE_URL is missing. Run `neon env pull` in this folder to create .env.local.");
  process.exit(1);
}

// DATABASE_URL is Neon's *pooled* connection: right for normal app queries.
// "verify-full" = always check Neon's certificate (what pg already does; saying
// it explicitly silences pg's warning about sslmode=require).
export const strictSsl = (url) => url.replace("sslmode=require", "sslmode=verify-full");

export const pool = new pg.Pool({
  connectionString: strictSsl(process.env.DATABASE_URL),
  max: 10
});

// Run several queries as one all-or-nothing transaction.
export async function withTransaction(work) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const result = await work(client);
    await client.query("COMMIT");
    return result;
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}
