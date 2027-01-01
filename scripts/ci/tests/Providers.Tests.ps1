BeforeAll {
    $script:tool = "$PSScriptRoot/../providers.ps1"
}

Describe 'provider addresses' {
    BeforeEach {
        $script:list = 'TestDrive:/providers.json'
        Set-Content $list (@{
                cloud    = @{ kind = 'cloud'; url = 'https://cloud.test/v1' }
                platform = @{ kind = 'platform'; url = 'https://{region}.test/v1' }
                own      = @{ kind = 'platform'; url = 'https://{resource}.test/v1' }
                local    = @{ kind = 'local'; url = 'http://127.0.0.1:1/v1' }
            } | ConvertTo-Json)
        $script:web = @{ asked = [System.Collections.Generic.List[string]]::new(); status = 401 }
        Mock Invoke-WebRequest { $web.asked.Add("$Uri"); [pscustomobject]@{ StatusCode = $web.status } }
    }

    It 'accepts an address that refuses a call without a key, and asks only cloud ones' {
        $said = & $tool -List $list
        $web.asked | Sort-Object | Should -Be 'https://cloud.test/v1/chat/completions', 'https://us-east-1.test/v1/chat/completions'
        ($said -like 'skipped*own*').Count | Should -Be 1
    }
    It 'fails on an address with no chat endpoint' {
        $web.status = 404
        { & $tool -List $list } | Should -Throw '*No chat endpoint*cloud*'
    }
    It 'accepts "not found" from a chat call when the model list is there' {
        Mock Invoke-WebRequest { [pscustomobject]@{ StatusCode = "$Uri" -like '*/models' ? 401 : 404 } }
        (& $tool -List $list) -like 'there*unknown model*' | Should -HaveCount 2
    }
    It 'fails on an address that does not answer' {
        Mock Invoke-WebRequest { throw 'no such host' }
        { & $tool -List $list } | Should -Throw '*No chat endpoint*'
    }
}
