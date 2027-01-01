BeforeAll {
    Import-Module "$PSScriptRoot/../../cost.psm1" -Force
    $script:model = @'
{ "checked": "2027-01-01",
  "measured": { "players": 100, "requestsPerSecond": 50, "p95Ms": 20, "responseKiB": 1, "machine": "test" },
  "assumed": { "requestsPerPlayerSecond": 0.5, "shareOfDailyPlayersOnlineAtPeak": 0.1 },
  "plans": [
    { "vendor": "B", "plan": "big", "vcpu": 4, "gb": 8, "usd": 50, "transferGB": 1000, "note": "", "source": "https://b" },
    { "vendor": "A", "plan": "small", "vcpu": 2, "gb": 4, "usd": 10, "transferGB": 0, "note": "extra", "source": "https://a" } ] }
'@ | ConvertFrom-Json
}

Describe 'Get-CostProjection' {
    It 'orders by price and works out players, cost and traffic' {
        $rows = Get-CostProjection -Model $script:model
        $rows[0].Vendor | Should -Be 'A'
        $rows[0].DailyPlayers | Should -Be 1000
        $rows[0].PerPlayer | Should -Be 0.01
        $rows[0].TrafficGB | Should -Be 124
        $rows.Included | Should -Be @($false, $true)
    }
}

Describe 'ConvertTo-CostPage' {
    It 'shows every plan and what is not covered' {
        $page = ConvertTo-CostPage -Model $script:model
        $page | Should -Match '\| \[A\]\(https://a\) \| small \(2 vCPU, 4 GB\) \| 10.00 \| 0.0100 \| no \| extra \|'
        $page | Should -Match 'do not cover'
    }
}
