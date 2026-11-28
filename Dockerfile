# Production image: both static builds (cs + en) served by unprivileged nginx on :8080.
# Runs behind edge-nginx (nettio-platform) on the shared "edge" network. See infra/README.md.

FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --ignore-scripts
COPY astro.config.ts tsconfig.json ./
COPY public public
COPY src src
RUN npm run build

FROM nginxinc/nginx-unprivileged:1.27-alpine
COPY infra/web/nginx.conf /etc/nginx/conf.d/default.conf
COPY infra/web/security-headers.conf /etc/nginx/snippets/security-headers.conf
COPY infra/dns/mta-sts.txt /usr/share/nginx/mta-sts/.well-known/mta-sts.txt
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=5s CMD wget -qO- http://127.0.0.1:8080/healthz >/dev/null || exit 1
