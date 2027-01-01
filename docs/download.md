# Download

<div id="releases" aria-live="polite">
<p>Looking for the latest release. If nothing appears, see
<a href="https://github.com/nullthewiser/aiworld/releases">all releases on GitHub</a>.</p>
</div>

!!! warning "Not code signed yet"
    Installers are built by GitHub Actions from the public source, but are not signed with a publisher
    certificate. Windows and macOS will warn you. If you would rather not run them, build from source.

## Start playing
The desktop installer runs the game on your own computer: no account or server. For talking, install
[Ollama](https://ollama.com) and run `ollama pull llama3.2`. More in [local mode](local-mode.md).

## Check that a file is ours

The only official downloads are on the
[releases page of `nullthewiser/aiworld`](https://github.com/nullthewiser/aiworld/releases).
Each release carries a `SHA256SUMS` file. Compare your download with it:

=== "Windows (PowerShell)"

        Get-FileHash .\the-file-you-downloaded -Algorithm SHA256

=== "Linux"

        sha256sum --check --ignore-missing SHA256SUMS

=== "macOS"

        shasum -a 256 the-file-you-downloaded

A matching checksum shows the file was not damaged or swapped after the release was made. To also check that
GitHub Actions built it from this repository, use the [GitHub CLI](https://cli.github.com/):

    gh attestation verify the-file-you-downloaded --repo nullthewiser/aiworld

## Run it from source

    git clone https://github.com/nullthewiser/aiworld
    cd aiworld
    pwsh scripts/setup.ps1
    npm run stack

Then open <http://localhost:8080>. More in [getting started](getting-started.md).
