#!/bin/sh
# Adds Node 24, the Docker client and the PowerShell modules to a .NET SDK image (which already has pwsh).
set -eu
apt-get update
apt-get install -y ca-certificates curl gnupg docker.io
curl -fsSL https://deb.nodesource.com/gpgkey/nodesource-repo.gpg.key | gpg --dearmor -o /usr/share/keyrings/nodesource.gpg
echo 'deb [signed-by=/usr/share/keyrings/nodesource.gpg] https://deb.nodesource.com/node_24.x nodistro main' > /etc/apt/sources.list.d/nodesource.list
apt-get update
apt-get install -y nodejs
pwsh -NoProfile -Command "Install-Module Pester -MinimumVersion 5.5 -Force -Scope AllUsers; Install-Module PSScriptAnalyzer -Force -Scope AllUsers"
