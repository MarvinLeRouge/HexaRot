# ─── base ────────────────────────────────────────────────────────────────
FROM node:26-alpine AS base
# Security fixes published since the base image was built
RUN apk upgrade --no-cache
WORKDIR /app

# ─── dev — Vite HMR ─────────────────────────────────────────────────────────
FROM base AS dev
COPY package*.json ./
# npm is only needed to install, and the packages it bundles carry unfixed CVEs
RUN npm ci \
  && rm -rf /usr/local/lib/node_modules/npm /usr/local/bin/npm /usr/local/bin/npx
ENV PATH=/app/node_modules/.bin:$PATH
COPY . .
EXPOSE 5173
# The dev server writes in node_modules (Vite cache), but never needs root
RUN chown node:node node_modules
USER node
CMD ["vite", "--host", "0.0.0.0"]

# ─── build — type-check and bundle static assets ───────────────────────────
FROM base AS build
ARG VITE_API_BASE_URL
ENV VITE_API_BASE_URL=$VITE_API_BASE_URL
# Error tracking: an empty DSN builds a bundle that reports nothing
ARG VITE_SENTRY_DSN=
ENV VITE_SENTRY_DSN=$VITE_SENTRY_DSN
ARG VITE_SENTRY_ENVIRONMENT=development
ENV VITE_SENTRY_ENVIRONMENT=$VITE_SENTRY_ENVIRONMENT
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

# ─── production — Nginx serving static assets ──────────────────────────────
FROM nginx:alpine AS production
# Security fixes published since the base image was built
RUN apk upgrade --no-cache
COPY --from=build /app/dist /usr/share/nginx/html
COPY nginx.conf /etc/nginx/conf.d/default.conf
EXPOSE 80
# nginx writes its cache and pid file there; Docker lets a non-root user listen on port 80
RUN chown -R nginx:nginx /var/cache/nginx /run
USER nginx
CMD ["nginx", "-g", "daemon off;"]
