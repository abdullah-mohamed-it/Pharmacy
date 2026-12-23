# Stage 1: Build the Angular production bundle (dist/)
FROM node:22-alpine AS builder

WORKDIR /app

COPY package.json ./
RUN npm install --no-audit --no-fund

COPY angular.json tsconfig.json tsconfig.app.json .postcssrc.json firebase-applet-config.json ./
COPY public ./public
COPY src ./src

RUN npm run build

# Stage 2: Minimal production runtime (Express + tsx + PostgreSQL)
FROM node:22-alpine AS runner

ENV NODE_ENV=production \
    PORT=3000

WORKDIR /app

COPY --chown=node:node package.json ./
RUN npm install --omit=dev --no-audit --no-fund && chown -R node:node /app/node_modules

COPY --from=builder --chown=node:node /app/dist ./dist
COPY --chown=node:node server.ts firebase-applet-config.json ./
COPY --chown=node:node src/db ./src/db
COPY --chown=node:node src/middleware ./src/middleware
COPY --chown=node:node src/lib ./src/lib
COPY --chown=node:node deploy/postgres-init.sql ./deploy/postgres-init.sql

USER node

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:' + (process.env.PORT || 3000) + '/api/health').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

# Run tsx directly so Docker/Dokploy stop signals (SIGTERM) reach the Node process cleanly
CMD ["./node_modules/.bin/tsx", "server.ts"]
