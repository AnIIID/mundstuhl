# Lokale Installation im ignorierten Werkzeugordner. Eigene Editor-Änderungen erhalten.
param([switch]$Install, [switch]$NoOpen)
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
    if ($Install -or !(Test-Path _tools/ghoul-probe.glb)) {
        node scripts/export/ghoul-probe.mjs
        if ($LASTEXITCODE) { throw 'Prüfmodell fehlt' }
    }
} finally { Pop-Location }

# Das Web-Build allein stellt keinen Companion bereit. Bestehende Dienste
# erst prüfen, damit ein zweiter Aufruf weder neu baut noch Sitzungen trennt.
$origin = 'http://localhost:5848'
function Start-HumanoitService($Name, $Port, $Entry, [scriptblock]$Ready) {
    $listeners = [Net.NetworkInformation.IPGlobalProperties]::GetIPGlobalProperties().GetActiveTcpListeners()
    if ($Port -in $listeners.Port) {
        if (!(& $Ready)) { throw "Port $Port belegt. $Name konnte nicht verifiziert werden." }
    } else {
        Write-Host "Starte $Name ..."
        $log = Join-Path (Get-Location) "../humanoit-$Name"
        $process = Start-Process -FilePath (Get-Command node.exe).Source -ArgumentList $Entry `
            -WorkingDirectory (Get-Location).Path -WindowStyle Hidden -PassThru `
            -RedirectStandardOutput "$log.log" -RedirectStandardError "$log.err"
        $deadline = [DateTime]::UtcNow.AddMinutes(3)
        while (!(& $Ready)) {
            if ($process.HasExited -or [DateTime]::UtcNow -gt $deadline) {
                throw "$Name auf Port $Port nicht bereit. Siehe $log.err"
            }
            Start-Sleep -Milliseconds 500
        }
    }
    Write-Host "$Name auf Port $Port bereit."
}

Start-HumanoitService Companion 5868 'companion/main.mjs' {
    try {
        $status = Invoke-RestMethod 'http://127.0.0.1:5868/v1/status?feature=connection' `
            -Headers @{Origin=$origin} -TimeoutSec 2 -MaximumRedirection 0
        $status.service -eq 'humanoit-companion' -and $status.protocol -eq 1
    } catch { $false }
}
Start-HumanoitService Editor 5848 'scripts/start-editor.mjs' {
    try {
        $page = Invoke-WebRequest 'http://127.0.0.1:5848/editor' -TimeoutSec 2 -MaximumRedirection 0
        $page.Content -ceq (Get-Content -Raw -LiteralPath 'output/web/editor.html')
    } catch { $false }
}
Write-Host "$origin/editor"
if (!$NoOpen) { Start-Process "$origin/editor" }
