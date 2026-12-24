# Stage 1: Build the Angular production bundle (dist/)
FROM node:22-alpine AS builder

WORKDIR /app

COPY package.json ./
RUN npm install --no-audit --no-fund

COPY angular.json tsconfig.json tsconfig.app.json .postcssrc.json firebase-applet-config.json ./
COPY public ./public
COPY src ./src

RUN npm run build

# Stage 2: Minimal production runtime (Node.js 22 + built-in node:sqlite, zero DB packages)
FROM node:22-alpine AS runner

ENV NODE_ENV=production \
    PORT=3000 \
    SQLITE_DB_PATH=/app/data/artech-pharmacy.sqlite \
    NODE_OPTIONS="--no-warnings=ExperimentalWarning"

WORKDIR /app

COPY --chown=node:node package.json ./
RUN npm install --omit=dev --no-audit --no-fund && \
    mkdir -p /app/data && \
    chown -R node:node /app/node_modules /app/data

COPY --from=builder --chown=node:node /app/dist ./dist
COPY --chown=node:node server.ts firebase-applet-config.json ./
COPY --chown=node:node src/db ./src/db
COPY --chown=node:node src/middleware ./src/middleware
COPY --chown=node:node src/lib ./src/lib

VOLUME ["/app/data"]

USER node

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:' + (process.env.PORT || 3000) + '/api/health').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

# Run tsx directly so Docker/Dokploy stop signals (SIGTERM) close SQLite cleanly
CMD ["./node_modules/.bin/tsx", "server.ts"]
