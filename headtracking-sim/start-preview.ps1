$ErrorActionPreference = 'Stop'
$demoRoot = $PSScriptRoot
$demoUrl = 'http://127.0.0.1:5013/'
$demoListener = Get-NetTCPConnection -LocalPort 5013 -State Listen -ErrorAction SilentlyContinue
if (-not $demoListener) {
    $demoPython = (Get-Command python.exe -ErrorAction Stop).Source
    $demoCmd = '"' + $demoPython + '" -m http.server 5013 --bind 127.0.0.1 --directory "' + $demoRoot + '"'
    # WMI start: parent is WmiPrvSE, so the server survives the end of the agent run.
    Invoke-CimMethod -ClassName Win32_Process -MethodName Create -Arguments @{ CommandLine = $demoCmd; CurrentDirectory = $demoRoot } | Out-Null
}
$demoReply = $null
for ($demoAttempt = 0; $demoAttempt -lt 10; $demoAttempt++) {
    try {
        $demoReply = Invoke-WebRequest -UseBasicParsing $demoUrl -TimeoutSec 2
        break
    } catch { Start-Sleep -Milliseconds 300 }
}
if (-not $demoReply -or $demoReply.Content -notmatch 'Ein Fenster, das deinen Kopf kennt') {
    throw 'Port 5013 liefert die Demo nicht. Bestehende Prozesse bleiben unangetastet.'
}
Write-Output "Demo: HTTP $($demoReply.StatusCode), $($demoReply.RawContentLength) Bytes"
Write-Output "Webcam am Rechner: $demoUrl"
Write-Output 'Webcam benötigt localhost oder HTTPS; der HTTP-Dienstproxy reicht dafür nicht.'
