$ErrorActionPreference = 'Stop'
if (!(Get-Command node.exe -ErrorAction SilentlyContinue)) {
    throw 'Install the Windows version of Node.js 22 or newer, then try again.'
}
& node.exe (Join-Path $PSScriptRoot 'install.mjs') @args
exit $LASTEXITCODE
