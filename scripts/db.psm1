# Backing up and restoring the local stack's databases. Docker is passed in, so tests can replace it.
Set-StrictMode -Version Latest

$script:Databases = @('nakama', 'identity')
$script:Compose = @('compose', '-f', 'infra/stack/compose.yaml', '--env-file', 'infra/stack/.env')

function Invoke-Compose {
    param([scriptblock] $Docker, [string[]] $Command)
    & $Docker ($script:Compose + $Command)
}

function Backup-StackDatabase {
    <#
    .SYNOPSIS
    Writes one dump per database into a new time-stamped folder and returns its path.
    #>
    [CmdletBinding()]
    [OutputType([string])]
    param([Parameter(Mandatory)] [scriptblock] $Docker, [string] $Root = 'backups', [datetime] $Now = (Get-Date))
    $folder = Join-Path $Root $Now.ToUniversalTime().ToString('yyyyMMdd-HHmmss')
    New-Item -ItemType Directory -Force $folder | Out-Null
    foreach ($name in $script:Databases) {
        # Dumped to a file inside the container and copied out: a shell pipe would corrupt the binary format.
        Invoke-Compose $Docker @('exec', '-T', 'postgres', 'pg_dump', '-U', 'postgres', '-Fc', '-f', "/tmp/$name.dump", $name)
        Invoke-Compose $Docker @('cp', "postgres:/tmp/$name.dump", (Join-Path $folder "$name.dump"))
    }
    $folder
}

function Restore-StackDatabase {
    <#
    .SYNOPSIS
    Replaces the databases with the dumps in a folder. The services that use them are stopped meanwhile.
    #>
    [CmdletBinding(SupportsShouldProcess, ConfirmImpact = 'High')]
    param([Parameter(Mandatory)] [scriptblock] $Docker, [Parameter(Mandatory)] [string] $Folder)
    # Check every file first, so a half-complete backup changes nothing.
    foreach ($name in $script:Databases) {
        $file = Join-Path $Folder "$name.dump"
        if (-not (Test-Path -LiteralPath $file)) { throw "No backup of '$name' at $file" }
    }
    if (-not $PSCmdlet.ShouldProcess($Folder, 'Replace the databases')) { return }
    Invoke-Compose $Docker @('stop', 'gateway', 'identity', 'nakama')
    foreach ($name in $script:Databases) {
        Invoke-Compose $Docker @('cp', (Join-Path $Folder "$name.dump"), "postgres:/tmp/$name.dump")
        Invoke-Compose $Docker @('exec', '-T', 'postgres', 'pg_restore', '-U', 'postgres', '-d', $name, '--clean', '--if-exists', '--single-transaction', "/tmp/$name.dump")
    }
    Invoke-Compose $Docker @('up', '-d', '--wait')
}

Export-ModuleMember -Function Backup-StackDatabase, Restore-StackDatabase
