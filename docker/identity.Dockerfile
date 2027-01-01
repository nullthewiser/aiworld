# Sign-in server. Optional secret "ca": an extra certificate bundle for proxied networks.
FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build

WORKDIR /src
COPY services/shared shared
COPY services/identity identity
RUN --mount=type=secret,id=ca,required=false sh -c 'if [ -f /run/secrets/ca ]; then export SSL_CERT_FILE=/run/secrets/ca; fi; dotnet publish identity -c Release -o /out'

# Chiseled: distroless, no shell or package manager, non-root.
FROM mcr.microsoft.com/dotnet/aspnet:10.0-noble-chiseled

WORKDIR /app
COPY --from=build /out .
ENV ASPNETCORE_HTTP_PORTS=8080
USER $APP_UID
ENTRYPOINT ["dotnet", "Identity.dll"]
