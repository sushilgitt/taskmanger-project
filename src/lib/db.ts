import { Pool } from "pg";

// Reuse one pool across hot reloads in development.
const globalForPg = globalThis as unknown as { pgPool?: Pool };

export const pool =
  globalForPg.pgPool ??
  new Pool({
    connectionString: process.env.DATABASE_URL,
    max: 10,
    // Use the taskflow schema so queries never touch other tables in the same database.
    options: "-c search_path=taskflow",
  });

if (process.env.NODE_ENV !== "production") {
  globalForPg.pgPool = pool;
}
