# PianoMaster — Désinstallation (vos données sont CONSERVÉES par défaut : %APPDATA%\PianoMaster)
# Option : -SupprimerDonnees pour effacer aussi la bibliothèque, la progression, les paramètres et les sauvegardes.
param([string]$Cible = (Join-Path $env:LOCALAPPDATA 'Programs\PianoMaster'), [switch]$SupprimerDonnees, [string]$NomCle = 'PianoMaster', [switch]$SansRaccourcis)
$ErrorActionPreference = 'Continue'
# 2.1.0 : ne supprime que le dossier d'une installation de PianoMaster (jamais un dossier étranger ni une version portable)
if (-not (Test-Path (Join-Path $Cible 'PianoMaster.exe')) -or (Test-Path (Join-Path $Cible 'PianoMaster-portable.txt'))) { Write-Host "Aucune installation de PianoMaster dans $Cible : rien n'a été supprimé."; exit 1 }
Get-Process PianoMaster -ErrorAction SilentlyContinue | Where-Object { $_.Path -like "$Cible*" } | Stop-Process -Force
if (-not $SansRaccourcis) {
  Remove-Item (Join-Path ([Environment]::GetFolderPath('Desktop')) 'PianoMaster.lnk') -Force -ErrorAction SilentlyContinue
  Remove-Item (Join-Path ([Environment]::GetFolderPath('Programs')) 'PianoMaster') -Recurse -Force -ErrorAction SilentlyContinue
}
# inscription dans « Applications installées » (1.5) : retirée seulement si elle désigne bien ce dossier
$cle = "HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\$NomCle"
if ((Get-ItemProperty $cle -ErrorAction SilentlyContinue).InstallLocation -eq $Cible) { Remove-Item $cle -Force -ErrorAction SilentlyContinue }
if ($SupprimerDonnees) { Remove-Item (Join-Path $env:APPDATA 'PianoMaster') -Recurse -Force -ErrorAction SilentlyContinue }
# Le dossier du programme est supprimé après la fermeture de ce script (il peut s'y trouver)
Start-Process powershell.exe -WindowStyle Hidden -ArgumentList "-NoProfile -Command Start-Sleep 2; Remove-Item -LiteralPath '$Cible' -Recurse -Force"
Write-Host 'PianoMaster a été désinstallé.' -ForegroundColor Green
if (-not $SupprimerDonnees) { Write-Host "Vos données sont conservées dans $(Join-Path $env:APPDATA 'PianoMaster')." }
