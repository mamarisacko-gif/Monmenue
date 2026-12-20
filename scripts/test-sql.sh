#!/usr/bin/env bash
# Applique la migration et le seed sur un PostgreSQL 16 jetable, puis exécute les tests RLS.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
PGBIN="${PGBIN:-/usr/lib/postgresql/16/bin}"
DATA="$(mktemp -d)"
PORT="${PGPORT_TEST:-55432}"
cleanup() { "$PGBIN/pg_ctl" -D "$DATA" -m immediate stop >/dev/null 2>&1 || true; rm -rf "$DATA"; }
trap cleanup EXIT
if [ "$(id -u)" = "0" ]; then RUN="runuser -u postgres --"; chown postgres "$DATA"; else RUN=""; fi
$RUN "$PGBIN/initdb" -D "$DATA" -U postgres -A trust >/dev/null
$RUN "$PGBIN/pg_ctl" -D "$DATA" -o "-p $PORT -k /tmp" -l "$DATA/log" start >/dev/null
for _ in $(seq 1 30); do "$PGBIN/pg_isready" -h /tmp -p "$PORT" >/dev/null 2>&1 && break; sleep 0.3; done
PSQL=(psql -h /tmp -p "$PORT" -U postgres -v ON_ERROR_STOP=1 -q)
"${PSQL[@]}" -c 'create database monmenu_test'
"${PSQL[@]}" -d monmenu_test -f "$ROOT/supabase/tests/supabase_stub.sql"
"${PSQL[@]}" -d monmenu_test -f "$ROOT/supabase/migrations/20261218000001_schema.sql"
"${PSQL[@]}" -d monmenu_test -f "$ROOT/supabase/migrations/20261219000001_hardening.sql"
"${PSQL[@]}" -d monmenu_test -f "$ROOT/supabase/migrations/20261219000002_advisors.sql"
"${PSQL[@]}" -d monmenu_test -f "$ROOT/supabase/migrations/20261219000003_grants.sql"
"${PSQL[@]}" -d monmenu_test -f "$ROOT/supabase/migrations/20261220000001_contact.sql"
"${PSQL[@]}" -d monmenu_test -f "$ROOT/supabase/migrations/20261220000002_phase2.sql"
"${PSQL[@]}" -d monmenu_test -f "$ROOT/supabase/migrations/20261221000001_phase3_roles.sql"
"${PSQL[@]}" -d monmenu_test -f "$ROOT/supabase/migrations/20261221000002_phase3.sql"
"${PSQL[@]}" -d monmenu_test -f "$ROOT/supabase/seed.sql"
"${PSQL[@]}" -d monmenu_test -f "$ROOT/supabase/tests/rls_test.sql"
