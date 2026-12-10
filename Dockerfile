# Hosted CLIENT DEMO image (synthetic data only). See docs/CLIENT_DEMO_HOSTING.md.
# Requires Node 22.5+ for the built-in node:sqlite module used by the data layer.
FROM node:24-slim
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY . .
# Build-time flag only switches on the noindex header; the runtime opt-in below
# still needs a database path and demo passwords before anything is enabled.
ENV NEXT_TELEMETRY_DISABLED=1 NODE_ENV=production NGUNI_KUSH_CLIENT_DEMO=enabled
RUN npm run build

# Mount a persistent volume at /data. Passwords are supplied by the host as
# DEMO_CUSTOMER_PASSWORD and DEMO_REVIEWER_PASSWORD (never baked into the image).
ENV NGUNI_KUSH_DB_PATH=/data/nguni-kush-demo.sqlite NGUNI_KUSH_MEDIA_PATH=/data/media
VOLUME ["/data"]
EXPOSE 3000
CMD ["node", "scripts/demo-start.mjs"]
