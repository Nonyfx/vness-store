import { Pool } from "pg";
import { drizzle } from "drizzle-orm/node-postgres";
import * as schema from "./schema.js";

export const pool = process.env.DATABASE_URL
  ? new Pool({ connectionString: process.env.DATABASE_URL, max: 5, idleTimeoutMillis: 30000, connectionTimeoutMillis: 5000 })
  : null;

export const db = pool ? drizzle(pool, { schema }) : null;
export const databaseConfigured = Boolean(pool);

export async function checkDatabaseConnection() {
  if (!pool) return false;
  try {
    await pool.query("SELECT 1");
    return true;
  } catch (error) {
    console.error("[v0] Neon database health check failed", error);
    return false;
  }
}
