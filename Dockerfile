# syntax=docker/dockerfile:1

ARG NODE_VERSION=22

# Everything that runs Node happens on the build machine's own architecture
# ($BUILDPLATFORM). The output is plain JavaScript and the production dependencies
# have no native code, so the runtime image for any architecture only copies files.
# This keeps multi-arch builds fast and avoids running Node under QEMU emulation.

# ---- dependencies -----------------------------------------------------------
FROM --platform=$BUILDPLATFORM node:${NODE_VERSION}-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

# ---- build ------------------------------------------------------------------
FROM deps AS build
COPY . .
ARG BUILD_NUMBER=dev
ARG GIT_SHA=unknown
ARG BUILD_DATE
ENV BUILD_NUMBER=${BUILD_NUMBER} GIT_SHA=${GIT_SHA} BUILD_DATE=${BUILD_DATE}
RUN npm run build && npm prune --omit=dev --no-audit --no-fund
# Guard: a production dependency with a native addon would be built for the wrong
# architecture here. Fail loudly instead of shipping a broken image.
RUN if find node_modules -name '*.node' | grep -q .; then \
      echo 'A production dependency contains a native addon; build it per platform.' >&2; exit 1; \
    fi

# ---- runtime ----------------------------------------------------------------
FROM node:${NODE_VERSION}-alpine AS runtime
ARG BUILD_NUMBER=dev
ARG GIT_SHA=unknown
LABEL org.opencontainers.image.title="Fairbarn" \
      org.opencontainers.image.description="Livestock show and youth auction manager for county fairs" \
      org.opencontainers.image.licenses="AGPL-3.0-or-later" \
      org.opencontainers.image.source="https://github.com/lobojoel2003/Fairbarn" \
      org.opencontainers.image.revision="${GIT_SHA}"
WORKDIR /app
ENV NODE_ENV=production \
    PORT=3000 \
    HOST=0.0.0.0 \
    MIGRATE_ON_START=true
COPY --from=build --chown=node:node /app/package.json ./package.json
COPY --from=build --chown=node:node /app/node_modules ./node_modules
COPY --from=build --chown=node:node /app/build ./build
COPY --from=build --chown=node:node /app/drizzle ./drizzle
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD wget -qO- http://127.0.0.1:3000/api/health >/dev/null || exit 1
CMD ["node", "build"]
