#!/bin/sh
set -e

# Apply pending migrations against the mounted SQLite volume.
echo "→ Running prisma migrate deploy…"
node node_modules/prisma/build/index.js migrate deploy

# Seed the two users on first boot (idempotent upsert).
echo "→ Seeding users (idempotent)…"
node node_modules/tsx/dist/cli.mjs prisma/seed.ts || echo "  (seed skipped/failed — continuing)"

echo "→ Starting Next.js server on port ${PORT:-3000}…"
exec node server.js
