# PianoMaster — Génération de l'icône (PNG + ICO multi-tailles) sans outil externe.
# Usage : powershell -ExecutionPolicy Bypass -File .\generer-icone.ps1
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
$racine = Resolve-Path (Join-Path $PSScriptRoot '..\..')
$sortiePng = Join-Path $racine 'src\UI\Icons\pianomaster.png'
$sortieIco = Join-Path $racine 'ressources\Icons\pianomaster.ico'
New-Item -ItemType Directory -Force (Split-Path $sortieIco), (Split-Path $sortiePng) | Out-Null

function Dessiner([int]$taille) {
  $bmp = New-Object System.Drawing.Bitmap $taille, $taille
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.SmoothingMode = 'AntiAlias'
  $g.Clear([System.Drawing.Color]::Transparent)
  $s = $taille / 48.0
  $rect = New-Object System.Drawing.RectangleF (2 * $s), (2 * $s), (44 * $s), (44 * $s)
  $r = 13 * $s
  $chemin = New-Object System.Drawing.Drawing2D.GraphicsPath
  $chemin.AddArc($rect.X, $rect.Y, 2 * $r, 2 * $r, 180, 90)
  $chemin.AddArc($rect.Right - 2 * $r, $rect.Y, 2 * $r, 2 * $r, 270, 90)
  $chemin.AddArc($rect.Right - 2 * $r, $rect.Bottom - 2 * $r, 2 * $r, 2 * $r, 0, 90)
  $chemin.AddArc($rect.X, $rect.Bottom - 2 * $r, 2 * $r, 2 * $r, 90, 90)
  $chemin.CloseFigure()
  $degrade = New-Object System.Drawing.Drawing2D.LinearGradientBrush $rect, ([System.Drawing.Color]::FromArgb(255, 139, 92, 246)), ([System.Drawing.Color]::FromArgb(255, 34, 211, 238)), 45.0
  $g.FillPath($degrade, $chemin)
  $blanc = New-Object System.Drawing.Pen ([System.Drawing.Color]::FromArgb(245, 255, 255, 255)), (3.6 * $s)
  $blanc.StartCap = 'Round'; $blanc.EndCap = 'Round'
  foreach ($b in @(@(10, 21), @(17, 16), @(24, 12), @(31, 18), @(38, 24))) { $g.DrawLine($blanc, [float]($b[0] * $s), [float](34 * $s), [float]($b[0] * $s), [float]($b[1] * $s)) }
  $socle = New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::FromArgb(230, 255, 255, 255))
  $g.FillRectangle($socle, [float](9 * $s), [float](35 * $s), [float](30 * $s), [float](4 * $s))
  $g.Dispose()
  return $bmp
}

$tailles = 256, 128, 64, 48, 32, 16
$images = @()
foreach ($t in $tailles) {
  $bmp = Dessiner $t
  $ms = New-Object System.IO.MemoryStream
  $bmp.Save($ms, [System.Drawing.Imaging.ImageFormat]::Png)
  if ($t -eq 256) { $bmp.Save($sortiePng, [System.Drawing.Imaging.ImageFormat]::Png) }
  $bmp.Dispose()
  $images += , @($t, $ms.ToArray())
}
# ICO : en-tête + répertoire + images PNG
$fs = [System.IO.File]::Create($sortieIco)
$bw = New-Object System.IO.BinaryWriter $fs
$bw.Write([UInt16]0); $bw.Write([UInt16]1); $bw.Write([UInt16]$images.Count)
$offset = 6 + 16 * $images.Count
foreach ($img in $images) {
  $t = $img[0]; $data = $img[1]
  $bw.Write([byte]($(if ($t -ge 256) { 0 } else { $t }))); $bw.Write([byte]($(if ($t -ge 256) { 0 } else { $t })))
  $bw.Write([byte]0); $bw.Write([byte]0); $bw.Write([UInt16]1); $bw.Write([UInt16]32)
  $bw.Write([UInt32]$data.Length); $bw.Write([UInt32]$offset)
  $offset += $data.Length
}
foreach ($img in $images) { $bw.Write([byte[]]$img[1]) }
$bw.Close()
Write-Host "Icône générée : $sortiePng et $sortieIco" -ForegroundColor Green
