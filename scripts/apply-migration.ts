/**
 * Apply migration to the Supabase database.
 *
 * Usage:
 *   SUPABASE_DB_PASSWORD="your-password" npx tsx scripts/apply-migration.ts
 *
 * Get the password from: Supabase Dashboard → Project Settings → Database → Database password
 */
import { readFileSync } from "fs";
import { createClient } from "@supabase/supabase-js";
import { resolve } from "path";

const MIGRATION_FILE = resolve(
  __dirname,
  "../supabase/migrations/20260727040000_appointments_invoices_treatments.sql"
);

async function main() {
  const supabaseUrl = process.env.SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !serviceRoleKey) {
    console.error("Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in environment");
    process.exit(1);
  }

  const sql = readFileSync(MIGRATION_FILE, "utf-8");

  // Use service role client to execute via pg-query trick
  // Since supabase-js can't run raw SQL, we'll use fetch to the SQL endpoint
  const response = await fetch(`${supabaseUrl}/rest/v1/rpc/`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      apikey: serviceRoleKey,
      Authorization: `Bearer ${serviceRoleKey}`,
    },
    body: JSON.stringify({ query: sql }),
  });

  if (!response.ok) {
    const text = await response.text();
    console.error("Migration failed:", text);
    process.exit(1);
  }

  console.log("Migration applied successfully!");
}

main().catch(console.error);
