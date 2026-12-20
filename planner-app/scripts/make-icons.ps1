param([string]$OutDir = (Join-Path $PSScriptRoot '..\public'))

Add-Type -AssemblyName System.Drawing

function Get-RoundedRectPath([single]$x, [single]$y, [single]$w, [single]$h, [single]$r) {
  $path = New-Object System.Drawing.Drawing2D.GraphicsPath
  $d = $r * 2
  $path.AddArc($x, $y, $d, $d, 180, 90) | Out-Null
  $path.AddArc(($x + $w - $d), $y, $d, $d, 270, 90) | Out-Null
  $path.AddArc(($x + $w - $d), ($y + $h - $d), $d, $d, 0, 90) | Out-Null
  $path.AddArc($x, ($y + $h - $d), $d, $d, 90, 90) | Out-Null
  $path.CloseFigure() | Out-Null
  return $path
}

function New-Icon([int]$size, [string]$target) {
  $f = [single]$size / 128.0
  $bmp = New-Object System.Drawing.Bitmap($size, $size)
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality

  $bg = Get-RoundedRectPath ([single]0) ([single]0) ([single]$size) ([single]$size) ([single](28 * $f))
  $brush = New-Object System.Drawing.Drawing2D.LinearGradientBrush(
    (New-Object System.Drawing.PointF([single]0, [single]0)),
    (New-Object System.Drawing.PointF([single]$size, [single]$size)),
    ([System.Drawing.Color]::FromArgb(106, 169, 255)),
    ([System.Drawing.Color]::FromArgb(79, 124, 255)))
  $g.FillPath($brush, $bg)

  $cal = Get-RoundedRectPath ([single](28 * $f)) ([single](30 * $f)) ([single](72 * $f)) ([single](72 * $f)) ([single](14 * $f))
  $g.FillPath((New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(242, 246, 255))), $cal)

  $head = Get-RoundedRectPath ([single](28 * $f)) ([single](30 * $f)) ([single](72 * $f)) ([single](20 * $f)) ([single](14 * $f))
  $g.FillPath((New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(47, 95, 232))), $head)
  $g.FillRectangle((New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(47, 95, 232))), [single](28 * $f), [single](44 * $f), [single](72 * $f), [single](6 * $f))

  $white = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::White)
  $g.FillPath($white, (Get-RoundedRectPath ([single](46 * $f)) ([single](22 * $f)) ([single](8 * $f)) ([single](16 * $f)) ([single](4 * $f))))
  $g.FillPath($white, (Get-RoundedRectPath ([single](74 * $f)) ([single](22 * $f)) ([single](8 * $f)) ([single](16 * $f)) ([single](4 * $f))))

  $blue = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(79, 124, 255), [single](4 * $f))
  $blue.LineJoin = [System.Drawing.Drawing2D.LineJoin]::Round
  $blue.StartCap = [System.Drawing.Drawing2D.LineCap]::Round
  $blue.EndCap = [System.Drawing.Drawing2D.LineCap]::Round
  $g.DrawLines($blue, @(
    (New-Object System.Drawing.PointF([single](44 * $f), [single](66 * $f))),
    (New-Object System.Drawing.PointF([single](50 * $f), [single](72 * $f))),
    (New-Object System.Drawing.PointF([single](62 * $f), [single](58 * $f)))
  ))
  $g.DrawLines($blue, @(
    (New-Object System.Drawing.PointF([single](44 * $f), [single](84 * $f))),
    (New-Object System.Drawing.PointF([single](50 * $f), [single](90 * $f))),
    (New-Object System.Drawing.PointF([single](62 * $f), [single](76 * $f)))
  ))

  $g.FillRectangle((New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(201, 216, 255))), [single](68 * $f), [single](64 * $f), [single](20 * $f), [single](4 * $f))
  $g.FillRectangle((New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(219, 229, 255))), [single](68 * $f), [single](82 * $f), [single](16 * $f), [single](4 * $f))

  $bmp.Save($target, [System.Drawing.Imaging.ImageFormat]::Png)
  $g.Dispose(); $bmp.Dispose(); $brush.Dispose(); $white.Dispose(); $blue.Dispose(); $bg.Dispose(); $cal.Dispose(); $head.Dispose()
  Write-Output "Created $target"
}

if (!(Test-Path $OutDir)) { New-Item -ItemType Directory -Path $OutDir -Force | Out-Null }
New-Icon 192 (Join-Path $OutDir 'icon-192.png')
New-Icon 512 (Join-Path $OutDir 'icon-512.png')
New-Icon 180 (Join-Path $OutDir 'apple-touch-icon.png')
