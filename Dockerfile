# HI-TECH College portal — single container: Vite build served by the Express API.
FROM node:22-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
# Full install on purpose: the server starts through `tsx`, which is a devDependency.
RUN npm ci --legacy-peer-deps
COPY . .
RUN npm run build

FROM node:22-slim
WORKDIR /app
ENV NODE_ENV=production PORT=8080
# pg_dump / pg_restore for the admin backup service
RUN apt-get update && apt-get install -y --no-install-recommends postgresql-client && rm -rf /var/lib/apt/lists/*
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY package.json server.ts tsconfig.json firebase-applet-config.json ./
COPY server ./server
COPY src ./src
# Local JSON store / uploads (only used when PostgreSQL is not configured). Mount a volume here if you rely on it.
RUN mkdir -p /app/.data && chown -R node:node /app/.data
USER node
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=10s --start-period=60s CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||8080)+'/api/ready').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["npx", "tsx", "server.ts"]
