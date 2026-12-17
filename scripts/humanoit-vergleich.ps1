# Ein Durchgang im verbundenen ACC-Chrome. Ohne -Alle nur Front und Dreiviertelansicht.
param([ValidatePattern('^[a-z0-9-]+$')][string]$Runde='probe',[switch]$Alle,[switch]$Uebernehmen)
$ErrorActionPreference='Stop'
if ($Uebernehmen) { $Alle=$true }
Push-Location (Split-Path $PSScriptRoot)
$oldRun,$oldAll,$oldCurrent,$oldClay=$env:GH_RUN,$env:GH_ALL,$env:GH_CURRENT,$env:GH_CLAY
try {
    $env:GH_RUN=$Runde
    $env:GH_CURRENT=$null
    $env:GH_CLAY=$null
    $env:GH_ALL=if ($Alle) { '1' } else { $null }
    pwsh.exe -NoProfile -File scripts/humanoit.ps1 -NoOpen
    if ($LASTEXITCODE) { throw 'Editor nicht bereit' }
    node scripts/export/humanoit-figur.mjs
    if ($LASTEXITCODE) { throw 'Figur konnte nicht erzeugt werden' }
    node tests/humanoit-projektion.mjs
    if ($LASTEXITCODE) { throw 'Frontprojektion und Bildmarken prüfen' }
    $test=([Uri](Resolve-Path tests/humanoit-ansichten.mjs).Path).AbsoluteUri
    node "D:/Projekte/Tools/skills/browser-script/scripts/run.mjs" --acc --front --timeout 150000 $test
    if ($LASTEXITCODE) { throw 'Import und Aufnahme im Editor prüfen' }
    & _tools/venv/Scripts/python.exe -I tests/humanoit-abgleich.py $Runde
    if ($LASTEXITCODE) { throw 'Bildmessung fehlgeschlagen' }
    if ($Uebernehmen) {
        $env:GH_CURRENT='1'
        $env:GH_CLAY='1'
        $env:GH_RUN="$Runde-clay"
        node "D:/Projekte/Tools/skills/browser-script/scripts/run.mjs" --acc --front --timeout 150000 $test
        if ($LASTEXITCODE) { throw 'Clay-Aufnahme prüfen' }
        foreach ($view in 'front','dreiviertel','links','rechts','hinten') {
            Copy-Item -LiteralPath "_tools/$Runde-$view.png" -Destination "ergebnis/vergleich/ghoul-humanoit-$view.png"
            Copy-Item -LiteralPath "_tools/$Runde-clay-$view.png" -Destination "ergebnis/vergleich/ghoul-clay-$view.png"
        }
        $tafel=([Uri](Resolve-Path tests/humanoit-tafel.mjs).Path).AbsoluteUri
        node "D:/Projekte/Tools/skills/browser-script/scripts/run.mjs" --acc --new --front --timeout 60000 $tafel
        if ($LASTEXITCODE) { throw 'Vergleichsseite prüfen' }
    }
} finally {
    $env:GH_RUN,$env:GH_ALL,$env:GH_CURRENT,$env:GH_CLAY=$oldRun,$oldAll,$oldCurrent,$oldClay
    Pop-Location
}
