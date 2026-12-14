// Applies db/schema.sql to the database in DATABASE_URL.
// Usage: npm run db:migrate
import { readFileSync } from "node:fs";
import { Client } from "pg";

const url = process.env.DATABASE_URL;
if (!url) {
  console.error("DATABASE_URL is not set. Copy .env.example to .env.local first.");
  process.exit(1);
}

const sql = readFileSync(new URL("../db/schema.sql", import.meta.url), "utf8");
const client = new Client({ connectionString: url });
await client.connect();
try {
  await client.query(sql);
  console.log("Database schema is up to date.");
} finally {
  await client.end();
}
