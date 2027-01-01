#!/bin/sh
set -e

echo "🚀 [SchoolHub Backend] Initializing container..."

# Apply any database migrations that have not run yet.
# Fails the container on error (compose restarts it) instead of starting against an empty DB.
echo "📦 [Prisma] Applying database migrations..."
npx prisma migrate deploy

# Seed the super admin and demo school (skips schools that already exist). Off by default because the seed
# uses well-known demo passwords; docker-compose turns it on for local runs (SEED_ON_START=true).
if [ "${SEED_ON_START:-false}" = "true" ]; then
  echo "🌱 [Seed] Seeding platform admin and demo data..."
  node dist/seed.js || echo "⚠️ [Seed] Seeding failed, continuing without demo data."
fi

echo "✅ [SchoolHub Backend] Starting Application Server..."
exec "$@"
