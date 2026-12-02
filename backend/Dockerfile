# ==============================================================================
# Multi-Stage Dockerfile for School Management SaaS Backend (Express + TypeScript + Prisma)
# ==============================================================================

# --- Stage 1: Build & Compile TypeScript ---
FROM node:22-alpine AS builder

WORKDIR /app

# Install OpenSSL (required for Prisma Query Engine)
RUN apk add --no-cache openssl

# Install dependencies, including devDependencies (esbuild via tsx bundles the seeder).
# --include=dev matters: hosts like Coolify pass NODE_ENV=production as a build arg,
# which would otherwise make npm skip devDependencies here.
COPY package*.json ./
COPY prisma.config.ts ./
COPY prisma ./prisma/
RUN npm ci --include=dev

# Generate Prisma Client
RUN npx prisma generate

# Copy application source & compile TypeScript to dist/
COPY tsconfig.json ./
COPY src ./src/
RUN npm run build

# Bundle the TypeScript seeder into plain JS so the runtime image doesn't need tsx.
# Packages stay external; only the local src/ imports (db client, env) are bundled in.
RUN npx --no-install esbuild prisma/seed.ts --bundle --platform=node --target=node22       --packages=external --outfile=dist/seed.js

# --- Stage 2: Production Container ---
FROM node:22-alpine AS runner

WORKDIR /app

# Install OpenSSL and utilities for healthcheck & database operations
RUN apk add --no-cache openssl curl

ENV NODE_ENV=production
ENV PORT=5000

COPY package*.json ./
COPY prisma.config.ts ./
COPY prisma ./prisma/

# Install production dependencies only (Prisma CLI is a runtime dependency for db push)
RUN npm ci --omit=dev && npm cache clean --force

# Copy generated Prisma Client artifacts & compiled JavaScript from builder
COPY --from=builder /app/node_modules/.prisma ./node_modules/.prisma
COPY --from=builder /app/node_modules/@prisma/client ./node_modules/@prisma/client
COPY --from=builder /app/dist ./dist

# Copy entrypoint startup script
COPY docker-entrypoint.sh ./
RUN chmod +x docker-entrypoint.sh && mkdir -p uploads

EXPOSE 5000

ENTRYPOINT ["./docker-entrypoint.sh"]
CMD ["node", "dist/server.js"]
