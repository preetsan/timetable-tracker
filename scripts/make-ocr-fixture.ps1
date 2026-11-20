Add-Type -AssemblyName System.Drawing

$width = 900
$height = 320
$bmp = New-Object System.Drawing.Bitmap $width, $height
$g = [System.Drawing.Graphics]::FromImage($bmp)
$g.Clear([System.Drawing.Color]::White)
$g.TextRenderingHint = [System.Drawing.Text.TextRenderingHint]::ClearTypeGridFit
$font = New-Object System.Drawing.Font "Arial", 28
$brush = [System.Drawing.Brushes]::Black

$lines = @(
  "Maths 08:00-09:30 Vectors chapter",
  "Chem 10:00-11:00 Organic mechanisms",
  "GP 14:00-15:00 Essay outline"
)

$y = 40
foreach ($line in $lines) {
  $g.DrawString($line, $font, $brush, 40, $y)
  $y += 70
}

$outDir = Join-Path $PSScriptRoot "..\fixtures"
New-Item -ItemType Directory -Force -Path $outDir | Out-Null
$outPath = Join-Path $outDir "sample-timetable.png"
$bmp.Save($outPath, [System.Drawing.Imaging.ImageFormat]::Png)

$g.Dispose()
$bmp.Dispose()
$font.Dispose()

Write-Output $outPath
