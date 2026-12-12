#!/bin/sh
set -e

# Photos used to live in /app/public/uploads (old doener-uploads volume, now
# mounted at /legacy-uploads). Move them onto the data volume once.
UPLOAD_DIR="${UPLOAD_DIR:-/data/uploads}"
mkdir -p "$UPLOAD_DIR"
if [ -d /legacy-uploads ] && [ -n "$(ls -A /legacy-uploads 2>/dev/null | grep -v '^.gitkeep$')" ]; then
  echo "→ Migrating photos from /legacy-uploads to $UPLOAD_DIR…"
  for f in /legacy-uploads/*; do
    [ -f "$f" ] || continue
    name="$(basename "$f")"
    [ "$name" = ".gitkeep" ] && continue
    if [ ! -e "$UPLOAD_DIR/$name" ]; then
      cp -p "$f" "$UPLOAD_DIR/$name" && rm -f "$f"
    fi
  done
fi

# Apply pending migrations against the mounted SQLite volume.
echo "→ Running prisma migrate deploy…"
node node_modules/prisma/build/index.js migrate deploy

# Accounts are never created from env vars. On an empty database, create the
# first one with ./users.sh create --name … --email … (everyone else via invite).

echo "→ Starting Next.js server on port ${PORT:-3000}…"
exec node server.js
