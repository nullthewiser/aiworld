# Lua 5.1 (what LuaJIT in Luanti speaks) with pinned test tools. Optional secret "ca" for proxied networks.
FROM debian:trixie-slim
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates gcc libc6-dev liblua5.1-dev lua5.1 luarocks make unzip \
 && rm -rf /var/lib/apt/lists/*
RUN --mount=type=secret,id=ca,required=false \
    if [ -f /run/secrets/ca ]; then export SSL_CERT_FILE=/run/secrets/ca CURL_CA_BUNDLE=/run/secrets/ca; fi; \
    luarocks --lua-version 5.1 install busted 2.2.0-1 && luarocks --lua-version 5.1 install luacov 0.16.0-1
USER nobody
