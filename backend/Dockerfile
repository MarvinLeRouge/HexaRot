# ─── base ────────────────────────────────────────────────────────────────
FROM node:26-alpine AS base
# Security fixes published since the base image was built
RUN apk upgrade --no-cache
WORKDIR /app

# ─── dev — hot reload via nest start --watch ───────────────────────────────
FROM base AS dev
COPY package*.json ./
COPY prisma ./prisma
# npm is only needed to install, and the packages it bundles carry unfixed CVEs
RUN npm ci \
  && rm -rf /usr/local/lib/node_modules/npm /usr/local/bin/npm /usr/local/bin/npx
ENV PATH=/app/node_modules/.bin:$PATH
COPY . .
USER node
CMD ["nest", "start", "--watch"]

# ─── build — compile TypeScript to dist/ ───────────────────────────────────
FROM base AS build
COPY package*.json ./
COPY prisma ./prisma
RUN npm ci
COPY . .
RUN npm run build

# ─── production — minimal runtime image ────────────────────────────────────
FROM base AS production
ENV NODE_ENV=production
COPY package*.json ./
COPY prisma ./prisma
# npm is not needed at runtime, and the packages it bundles carry unfixed CVEs
RUN npm ci --omit=dev \
  && rm -rf /usr/local/lib/node_modules/npm /usr/local/bin/npm /usr/local/bin/npx
# `prisma db seed` runs `tsx`, which npx used to put on the PATH
ENV PATH=/app/node_modules/.bin:$PATH
COPY --from=build /app/dist ./dist
COPY prisma.config.ts ./prisma.config.ts
EXPOSE 3000
USER node
CMD ["node", "dist/src/main"]
