#!/bin/bash
# Apply database migration
#
# Prerequisites:
#   1. Get your database password from Supabase Dashboard → Project Settings → Database
#   2. Run:  SUPABASE_DB_PASSWORD="your-password" ./scripts/apply-migration.sh
#
# If SUPABASE_DB_PASSWORD is not set, you'll be prompted for it.

set -euo pipefail

MIGRATION_FILE="supabase/migrations/20260727040000_appointments_invoices_treatments.sql"
PROJECT_REF="lfocxayjlmepjrthlury"
REGION="eu-west-1"
POOLER_PORT="6543"

if [ ! -f "$MIGRATION_FILE" ]; then
  echo "Migration file not found: $MIGRATION_FILE"
  echo "Run this from the project root directory."
  exit 1
fi

if [ -z "${SUPABASE_DB_PASSWORD:-}" ]; then
  echo "Enter your Supabase database password"
  echo "(find it at Supabase Dashboard → Project Settings → Database)"
  read -s -p "Password: " SUPABASE_DB_PASSWORD
  echo
fi

echo "Applying migration: $(basename $MIGRATION_FILE)"
echo "Connecting to $PROJECT_REF ($REGION)..."

PGPASSWORD="$SUPABASE_DB_PASSWORD" psql \
  -h "aws-0-$REGION.pooler.supabase.com" \
  -p "$POOLER_PORT" \
  -U "postgres.$PROJECT_REF" \
  -d "postgres" \
  -f "$MIGRATION_FILE" \
  -v ON_ERROR_STOP=1

echo "Migration applied successfully!"
