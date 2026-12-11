#!/usr/bin/env bash
# Testa as migrações e as regras do link da cliente num Postgres local descartável.
set -euo pipefail
cd "$(dirname "$0")/.."
DB=a3m_teste
sudo pg_ctlcluster 16 main start 2>/dev/null || true
sudo -u postgres dropdb --if-exists $DB >/dev/null
sudo -u postgres createdb $DB
run() { sudo -u postgres psql -q -v ON_ERROR_STOP=1 -d $DB -f "$1"; }
run supabase/tests/stub_supabase.sql
for f in supabase/migrations/*.sql; do run "$f"; done
run supabase/tests/test_fluxo.sql
