#requires -Version 7
<#
.SYNOPSIS
Installs the Helm chart into a throwaway k3d cluster and plays through it. Needs docker, kubectl, helm.
#>
[CmdletBinding()]
param([string] $Cluster = 'aiworld-e2e')
$ErrorActionPreference = 'Stop'
$PSNativeCommandUseErrorActionPreference = $true
Set-Location (Resolve-Path "$PSScriptRoot/..")

if (-not (Get-Command k3d -ErrorAction SilentlyContinue)) {
    $arch = [System.Runtime.InteropServices.RuntimeInformation]::OSArchitecture -eq 'Arm64' ? 'arm64' : 'amd64'
    $base = 'https://github.com/k3d-io/k3d/releases/download/v5.9.0'
    $tools = New-Item -ItemType Directory -Force (Join-Path ([IO.Path]::GetTempPath()) 'k3d')
    Invoke-WebRequest "$base/k3d-linux-$arch" -OutFile "$tools/k3d"
    $line = ((Invoke-WebRequest "$base/checksums.txt").Content | ForEach-Object { [Text.Encoding]::UTF8.GetString([byte[]] $_) }) -join ''
    $expected = ($line -split "`n" | Where-Object { $_ -match "k3d-linux-$arch$" }) -split '\s+' | Select-Object -First 1
    if ((Get-FileHash "$tools/k3d" -Algorithm SHA256).Hash -ne $expected) { throw 'k3d checksum mismatch' }
    chmod +x "$tools/k3d"
    $env:PATH = "$tools$([IO.Path]::PathSeparator)$env:PATH"
}

$forward = $null
try {
    k3d cluster create $Cluster --no-lb --k3s-arg '--disable=traefik@server:0' --wait
    kubectl apply -f https://github.com/cert-manager/cert-manager/releases/download/v1.22.0/cert-manager.yaml
    kubectl -n cert-manager rollout status deploy/cert-manager-webhook --timeout=5m
    foreach ($name in 'gateway', 'identity', 'nakama') {
        $image = "ghcr.io/nullthewiser/aiworld/${name}:latest"
        docker build -q -f "docker/$name.Dockerfile" -t $image .
        k3d image import -c $Cluster $image
    }
    kubectl create namespace aiworld
    helm upgrade --install aw deploy/helm/aiworld -n aiworld --set devLogin=true --set adminSubjects=dev:admin --wait --timeout 8m
    $forward = Start-Process kubectl -ArgumentList '-n', 'aiworld', 'port-forward', 'svc/edge', '8080:8080' -PassThru
    $ready = $false
    for ($i = 0; $i -lt 60 -and -not $ready; $i++) {
        try { $null = Invoke-WebRequest http://localhost:8080/health; $ready = $true } catch { Start-Sleep -Seconds 2 }
    }
    npm run test:stack
}
catch {
    $PSNativeCommandUseErrorActionPreference = $false
    $pods = kubectl -n aiworld get pods --no-headers 2>&1
    $logs = foreach ($app in 'edge', 'nakama', 'identity', 'gateway') { "[$app] " + (kubectl -n aiworld logs "deploy/$app" --all-containers --tail=3 2>&1 | Out-String) }
    Write-Output ("::error::" + (("$_ | $($pods -join ';') | $($logs -join ' ')") -replace '\s+', ' '))
    exit 1
}
finally {
    $PSNativeCommandUseErrorActionPreference = $false
    if ($forward) { Stop-Process -Id $forward.Id -ErrorAction SilentlyContinue }
    k3d cluster delete $Cluster
}
