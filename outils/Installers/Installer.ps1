# PianoMaster — Installation pour l'utilisateur courant (aucun droit administrateur nécessaire)
# Copie l'application dans %LOCALAPPDATA%\Programs\PianoMaster et crée les raccourcis Bureau + menu Démarrer.
# Options : -Cible <dossier> (autre emplacement), -SansRaccourcis (essai sans toucher au Bureau ni au menu Démarrer),
# -SansRegistre (pas d'inscription dans « Applications installées »), -NomCle (nom de cette inscription, essais).
param([string]$Cible = (Join-Path $env:LOCALAPPDATA 'Programs\PianoMaster'), [switch]$SansRaccourcis, [switch]$SansRegistre, [string]$NomCle = 'PianoMaster')
$ErrorActionPreference = 'Stop'
$ici = $PSScriptRoot
if (-not (Test-Path (Join-Path $ici 'PianoMaster.exe'))) { throw 'PianoMaster.exe introuvable à côté de ce script.' }
if ((Resolve-Path $ici).Path -ne $Cible) {
  Get-Process PianoMaster -ErrorAction SilentlyContinue | Where-Object { $_.Path -like "$Cible*" } | Stop-Process -Force
  # 2.1.0 : un dossier existant n'est remplacé que s'il contient déjà PianoMaster (jamais un dossier étranger désigné par erreur)
  if ((Test-Path $Cible) -and (Get-ChildItem -LiteralPath $Cible -Force | Select-Object -First 1) -and -not (Test-Path (Join-Path $Cible 'PianoMaster.exe'))) { throw "Le dossier $Cible contient d'autres fichiers : choisissez un dossier vide ou une installation de PianoMaster." }
  if (Test-Path (Join-Path $Cible 'PianoMaster-portable.txt')) { throw "$Cible contient une version portable et ses données : choisissez un autre dossier." }
  if (Test-Path $Cible) { Remove-Item $Cible -Recurse -Force }
  New-Item -ItemType Directory -Force $Cible | Out-Null
  Copy-Item (Join-Path $ici '*') $Cible -Recurse -Force
}
$exe = Join-Path $Cible 'PianoMaster.exe'
$ico = Join-Path $Cible 'pianomaster.ico'
if (-not $SansRaccourcis) {
  $shell = New-Object -ComObject WScript.Shell
  $menu = Join-Path ([Environment]::GetFolderPath('Programs')) 'PianoMaster'
  New-Item -ItemType Directory -Force $menu | Out-Null
  foreach ($lnk in @((Join-Path ([Environment]::GetFolderPath('Desktop')) 'PianoMaster.lnk'), (Join-Path $menu 'PianoMaster.lnk'))) {
    $s = $shell.CreateShortcut($lnk)
    $s.TargetPath = $exe
    $s.WorkingDirectory = $Cible
    $s.IconLocation = "$ico,0"
    $s.Description = 'PianoMaster — Créé par Jessy Piacentini, édité par Piacentini Labs. Apprentissage du piano assisté par MIDI.'
    $s.Save()
  }
  $u = $shell.CreateShortcut((Join-Path $menu 'Désinstaller PianoMaster.lnk'))
  $u.TargetPath = 'powershell.exe'
  $u.Arguments = "-ExecutionPolicy Bypass -File `"$(Join-Path $Cible 'Desinstaller.ps1')`""
  $u.IconLocation = "$ico,0"
  $u.Save()
}
if (-not $SansRegistre) {
  # 1.5 : inscription dans Paramètres › Applications › Applications installées (clé de l'utilisateur, sans droit
  # administrateur) : PianoMaster s'y désinstalle comme les autres logiciels. Les données ne sont jamais supprimées.
  $version = '?'
  try { $version = (Get-Content (Join-Path $Cible 'resources\app\package.json') -Raw -Encoding UTF8 | ConvertFrom-Json).version } catch { }
  $cle = "HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\$NomCle"
  New-Item -Path $cle -Force | Out-Null
  $taille = [int]((Get-ChildItem $Cible -Recurse -File | Measure-Object Length -Sum).Sum / 1KB)
  $valeurs = @{
    DisplayName = 'PianoMaster'; DisplayVersion = $version; Publisher = 'Piacentini Labs'; DisplayIcon = "$ico,0"; InstallLocation = $Cible
    UninstallString = "powershell.exe -ExecutionPolicy Bypass -File `"$(Join-Path $Cible 'Desinstaller.ps1')`" -Cible `"$Cible`" -NomCle `"$NomCle`""
  }
  foreach ($k in $valeurs.Keys) { New-ItemProperty -Path $cle -Name $k -Value $valeurs[$k] -PropertyType String -Force | Out-Null }
  foreach ($k in 'NoModify', 'NoRepair') { New-ItemProperty -Path $cle -Name $k -Value 1 -PropertyType DWord -Force | Out-Null }
  New-ItemProperty -Path $cle -Name 'EstimatedSize' -Value $taille -PropertyType DWord -Force | Out-Null
}
Write-Host "PianoMaster est installé dans $Cible" -ForegroundColor Green
Write-Host "Vos données (progression, bibliothèque, paramètres) sont dans $(Join-Path $env:APPDATA 'PianoMaster') : une mise à jour ou une désinstallation ne les efface pas." -ForegroundColor Green
if (-not $SansRaccourcis) { Write-Host 'Raccourcis créés : Bureau et menu Démarrer.' -ForegroundColor Green }
