# Gateway plus the built web app. Optional secret "ca" for proxied networks.
FROM node:24-slim AS web
WORKDIR /app
ENV ELECTRON_SKIP_BINARY_DOWNLOAD=1
COPY . .
RUN --mount=type=secret,id=ca,required=false sh -c 'if [ -f /run/secrets/ca ]; then export NODE_EXTRA_CA_CERTS=/run/secrets/ca; fi; npm ci && npm run build -w apps/web'

FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src
COPY services/shared shared
COPY services/gateway gateway
RUN --mount=type=secret,id=ca,required=false sh -c 'if [ -f /run/secrets/ca ]; then export SSL_CERT_FILE=/run/secrets/ca; fi; dotnet publish gateway -c Release -o /out'

# Chiseled: distroless, no shell or package manager, non-root.
FROM mcr.microsoft.com/dotnet/aspnet:10.0-noble-chiseled
WORKDIR /app
COPY --from=build /out .
COPY --from=web /app/apps/web/dist wwwroot
ENV ASPNETCORE_HTTP_PORTS=8080
USER $APP_UID
ENTRYPOINT ["dotnet", "Gateway.dll"]
