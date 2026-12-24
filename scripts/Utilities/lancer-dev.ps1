# PianoMaster — Lancement des SOURCES en développement (sans construire l'exécutable)
# Usage (depuis n'importe quel dossier) :
#   powershell -ExecutionPolicy Bypass -File "<dossier PianoMaster>\scripts\Utilities\lancer-dev.ps1" [-PortCDP 9444] [-Donnees <dossier>]
#
# 2.1 : la version précédente cherchait Electron dans node_modules (absent : le projet n'utilise pas npm) et échouait
# toujours. Désormais :
#   - tous les chemins sont déduits de l'emplacement de CE script (jamais du dossier courant du terminal) ;
#   - Electron vient de l'archive officielle outils\Electron\v44.13.3 (empreinte vérifiée contre SHASUMS256.txt),
#     décompressée une seule fois dans .dev\electron-dev ; resources\app y est une jonction vers src ;
#   - les données sont TOUJOURS isolées (par défaut .dev\essai) : vos données personnelles ne sont jamais
#     ouvertes. Une version candidate refuse d'ailleurs elle-même d'ouvrir %APPDATA%\PianoMaster.
param([int]$PortCDP = 0, [string]$Donnees = '')
$ErrorActionPreference = 'Stop'
$racine = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path
$zip = Join-Path $racine 'outils\Electron\v44.13.3\electron-v44.13.3-win32-x64.zip'
$sums = Join-Path $racine 'outils\Electron\v44.13.3\SHASUMS256.txt'
$dev = Join-Path $racine '.dev\electron-dev'
$exe = Join-Path $dev 'electron.exe'
if (-not (Test-Path $exe)) {
  if (-not (Test-Path $zip)) { throw "Archive Electron introuvable : $zip" }
  $attendu = (Select-String -Path $sums -Pattern 'electron-v44\.13\.3-win32-x64\.zip').Line.Split(' ')[0]
  $obtenu = (Get-FileHash $zip -Algorithm SHA256).Hash.ToLower()
  if ($attendu -ne $obtenu) { throw "Empreinte de l'archive Electron non conforme : $obtenu (attendu $attendu)" }
  Write-Host "Décompression d'Electron (une seule fois) dans $dev"
  Expand-Archive -LiteralPath $zip -DestinationPath $dev
}
$app = Join-Path $dev 'resources\app'
if (-not (Test-Path $app)) { New-Item -ItemType Junction -Path $app -Target (Join-Path $racine 'src') | Out-Null }
if (-not $Donnees) { $Donnees = Join-Path $racine '.dev\essai' }
New-Item -ItemType Directory -Force $Donnees | Out-Null
$env:PIANOMASTER_HOME = (Resolve-Path $Donnees).Path
if ($PortCDP) { $env:PIANOMASTER_CDP_PORT = "$PortCDP"; $env:PIANOMASTER_ALLOW_REMOTE_DEBUG = '1' }
Write-Host "PianoMaster (sources) : données d'essai dans $env:PIANOMASTER_HOME ; journaux dans $env:PIANOMASTER_HOME\Journaux"
Start-Process $exe
