BeforeAll {
    Import-Module "$PSScriptRoot/../../db.psm1" -Force
    $script:calls = [System.Collections.Generic.List[string]]::new()
    $script:docker = { param($Arguments) $script:calls.Add(($Arguments | Select-Object -Skip 5) -join ' ') }
}

Describe 'database backup and restore' {
    BeforeEach { $script:calls.Clear() }
    It 'dumps both databases into a time-stamped folder' {
        $at = [datetime]::new(2027, 1, 2, 3, 4, 5, [System.DateTimeKind]::Utc)
        $folder = Backup-StackDatabase -Docker $script:docker -Root $TestDrive -Now $at
        Split-Path $folder -Leaf | Should -Be '20270102-030405'
        $script:calls.Count | Should -Be 4
        $script:calls[0] | Should -Be 'exec -T postgres pg_dump -U postgres -Fc -f /tmp/nakama.dump nakama'
    }
    It 'stamps the folder with the time now when none is given' {
        $folder = Backup-StackDatabase -Docker $script:docker -Root $TestDrive
        Split-Path $folder -Leaf | Should -Match '^\d{8}-\d{6}$'
    }
    It 'changes nothing when a dump is missing' {
        $folder = New-Item -ItemType Directory (Join-Path $TestDrive 'half')
        Set-Content (Join-Path $folder 'nakama.dump') 'x'
        { Restore-StackDatabase -Docker $script:docker -Folder $folder -Confirm:$false } | Should -Throw "*identity*"
        $script:calls.Count | Should -Be 0
    }
    It 'stops the services, restores, and starts them again' {
        $folder = New-Item -ItemType Directory (Join-Path $TestDrive 'full')
        'nakama', 'identity' | ForEach-Object { Set-Content (Join-Path $folder "$_.dump") 'x' }
        Restore-StackDatabase -Docker $script:docker -Folder $folder -Confirm:$false
        $script:calls[0] | Should -Be 'stop gateway identity nakama'
        $script:calls[-1] | Should -Be 'up -d --wait'
    }
    It 'only says what it would do with -WhatIf' {
        $folder = New-Item -ItemType Directory (Join-Path $TestDrive 'whatif')
        'nakama', 'identity' | ForEach-Object { Set-Content (Join-Path $folder "$_.dump") 'x' }
        Restore-StackDatabase -Docker $script:docker -Folder $folder -WhatIf
        $script:calls.Count | Should -Be 0
    }
}
