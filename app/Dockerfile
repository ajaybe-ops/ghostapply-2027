# Web image — runs the production Next.js server.
# Build from the repository root:
#   docker build -f app/Dockerfile -t ghostapply-web .
FROM node:20-bookworm-slim AS deps
RUN corepack enable && corepack prepare pnpm@11.9.0 --activate
WORKDIR /repo
COPY package.json pnpm-workspace.yaml .npmrc ./
COPY app/package.json app/
COPY packages/shared/package.json packages/shared/
RUN pnpm install --no-frozen-lockfile

FROM node:20-bookworm-slim AS builder
RUN corepack enable && corepack prepare pnpm@11.9.0 --activate
WORKDIR /repo
COPY --from=deps /repo/node_modules ./node_modules
COPY --from=deps /repo/app/node_modules ./app/node_modules
COPY . .
# NEXT_PUBLIC_* values are inlined at build time — pass them as build args.
ARG NEXT_PUBLIC_SUPABASE_URL
ARG NEXT_PUBLIC_SUPABASE_ANON_KEY
ARG NEXT_PUBLIC_APP_URL=http://localhost:3000
ENV NEXT_PUBLIC_SUPABASE_URL=$NEXT_PUBLIC_SUPABASE_URL \
    NEXT_PUBLIC_SUPABASE_ANON_KEY=$NEXT_PUBLIC_SUPABASE_ANON_KEY \
    NEXT_PUBLIC_APP_URL=$NEXT_PUBLIC_APP_URL \
    NEXT_TELEMETRY_DISABLED=1
RUN pnpm --filter @ghostapply/web build

FROM node:20-bookworm-slim AS runner
RUN corepack enable && corepack prepare pnpm@11.9.0 --activate
WORKDIR /repo
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1
COPY --from=builder /repo ./
USER node
EXPOSE 3000
CMD ["pnpm", "--filter", "@ghostapply/web", "start"]
