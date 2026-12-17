# Lokale Installation im ignorierten Werkzeugordner. Eigene Editor-Änderungen erhalten.
param([switch]$Install)
$ErrorActionPreference = 'Stop'
Set-Location (Split-Path $PSScriptRoot)
$version = 'c2bf0abcea447d7e506d31bfe22a854b288f0cef'
if (!(Test-Path _tools/humanoit)) {
    git clone --no-checkout https://github.com/azakhary/humanoit.git _tools/humanoit
    if ($LASTEXITCODE) { throw 'Download fehlgeschlagen' }
    git -C _tools/humanoit checkout --detach $version
    if ($LASTEXITCODE) { throw 'Version fehlt' }
    $Install = $true
}
Set-Location _tools/humanoit
if ((git rev-parse HEAD) -ne $version) { throw 'Abweichende Humanoit-Version. Bitte zuerst die Kompatibilität prüfen.' }
if ($Install -or !(Test-Path node_modules/three/build/three.module.js)) {
    npm.cmd ci --no-audit --no-fund
    if ($LASTEXITCODE) { throw 'Installation fehlgeschlagen' }
}
Push-Location ../..
try {
    node scripts/export/ghoul-probe.mjs
    if ($LASTEXITCODE) { throw 'Prüfmodell fehlt' }
} finally { Pop-Location }
npm.cmd run dev
