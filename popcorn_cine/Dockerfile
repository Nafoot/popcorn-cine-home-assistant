FROM node:24-alpine

ARG BUILD_VERSION=dev
LABEL \
  io.hass.version="${BUILD_VERSION}" \
  io.hass.type="app" \
  io.hass.arch="aarch64|amd64" \
  org.opencontainers.image.title="Popcorn Ciné" \
  org.opencontainers.image.source="https://github.com/Nafoot/popcorn-cine-home-assistant" \
  org.opencontainers.image.licenses="MIT"

ENV NODE_ENV=production NODE_NO_WARNINGS=1
WORKDIR /opt/popcorn
COPY app/ ./

CMD ["node", "server.mjs"]
