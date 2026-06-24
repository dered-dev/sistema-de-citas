#!/usr/bin/env bash
# Corre migraciones SQL contra la base de Supabase usando psql.
#
# Uso:
#   bash supabase/migrate.sh                 # corre migrate-all.sql (todo, idempotente)
#   bash supabase/migrate.sh services.sql    # corre un archivo específico
#   bash supabase/migrate.sh a.sql b.sql     # corre varios en orden
#
# Requisitos:
#   - SUPABASE_DB_URL en .env.local (conexión directa a Postgres; gitignored).
#   - psql (libpq).  Instálalo con:  brew install libpq
set -euo pipefail

cd "$(dirname "$0")/.."

# Localiza psql (libpq es keg-only en Homebrew, no entra al PATH por defecto).
PSQL="$(command -v psql || true)"
if [ -z "$PSQL" ] && command -v brew >/dev/null 2>&1; then
  PSQL="$(brew --prefix libpq 2>/dev/null)/bin/psql"
fi
if [ ! -x "$PSQL" ]; then
  echo "✗ psql no encontrado. Instálalo con: brew install libpq" >&2
  exit 1
fi

# Lee la cadena de conexión sin imprimirla.
if [ ! -f .env.local ]; then echo "✗ falta .env.local" >&2; exit 1; fi
DB_URL="$(grep '^SUPABASE_DB_URL=' .env.local | cut -d= -f2- || true)"
if [ -z "$DB_URL" ]; then
  echo "✗ falta SUPABASE_DB_URL en .env.local" >&2
  exit 1
fi

# Archivos a correr: argumentos, o migrate-all.sql por defecto.
FILES=("$@")
if [ ${#FILES[@]} -eq 0 ]; then FILES=("migrate-all.sql"); fi

for f in "${FILES[@]}"; do
  path="supabase/$f"
  [ -f "$f" ] && path="$f"   # acepta ruta completa también
  if [ ! -f "$path" ]; then echo "✗ no existe: $path" >&2; exit 1; fi
  echo "===== $path ====="
  "$PSQL" "$DB_URL" -v ON_ERROR_STOP=1 -f "$path"
done

echo "✓ Migraciones aplicadas."
