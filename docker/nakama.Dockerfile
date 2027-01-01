# Nakama with our game module built in.
FROM node:24-slim AS build
WORKDIR /app
ENV ELECTRON_SKIP_BINARY_DOWNLOAD=1
COPY . .
RUN --mount=type=secret,id=ca,required=false sh -c 'if [ -f /run/secrets/ca ]; then export NODE_EXTRA_CA_CERTS=/run/secrets/ca; fi; npm ci && npm run build -w apps/backend'

FROM registry.heroiclabs.com/heroiclabs/nakama:3.43.0
COPY --from=build /app/apps/backend/dist /nakama/modules
