param([Parameter(Mandatory = $true)][int]$Variant)

$ErrorActionPreference = "Stop"
Add-Type -AssemblyName System.Drawing

$root = Split-Path $PSScriptRoot -Parent
$scriptDir = Join-Path $root "scripts\icons"
$renderDir = Join-Path $scriptDir "render"
$res = Join-Path $root "android\app\src\main\res"
$pub = Join-Path $root "public"

$fullSrc = [System.Drawing.Bitmap]::FromFile((Join-Path $renderDir "full-$Variant.png"))
$fgSrc = [System.Drawing.Bitmap]::FromFile((Join-Path $renderDir "fg-$Variant.png"))
$bgSrc = [System.Drawing.Bitmap]::FromFile((Join-Path $renderDir "bg-$Variant.png"))

function Save-IconBitmap($src, [string]$dst, [int]$size, [string]$mode) {
    $bmp = New-Object System.Drawing.Bitmap($size, $size, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
    $g = [System.Drawing.Graphics]::FromImage($bmp)
    $g.CompositingQuality = [System.Drawing.Drawing2D.CompositingQuality]::HighQuality
    $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
    $g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
    $g.Clear([System.Drawing.Color]::Transparent)

    if ($mode -eq 'round' -or $mode -eq 'circle') {
        $p = New-Object System.Drawing.Drawing2D.GraphicsPath
        if ($mode -eq 'circle') {
            $p.AddEllipse(0, 0, $size, $size)
        } else {
            $d = [int]($size * 0.225 * 2)
            $p.AddArc(0, 0, $d, $d, 180, 90)
            $p.AddArc($size - $d, 0, $d, $d, 270, 90)
            $p.AddArc($size - $d, $size - $d, $d, $d, 0, 90)
            $p.AddArc(0, $size - $d, $d, $d, 90, 90)
            $p.CloseFigure()
        }
        $g.SetClip($p)
        $g.DrawImage($src, 0, 0, $size, $size)
        $g.ResetClip()
        $p.Dispose()
    } else {
        $g.DrawImage($src, 0, 0, $size, $size)
    }
    $g.Dispose()
    $bmp.Save($dst, [System.Drawing.Imaging.ImageFormat]::Png)
    $bmp.Dispose()
}

function Save-ScaledCenter($src, [string]$dst, [int]$canvasSize, [double]$scale) {
    $bmp = New-Object System.Drawing.Bitmap($canvasSize, $canvasSize, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
    $g = [System.Drawing.Graphics]::FromImage($bmp)
    $g.CompositingQuality = [System.Drawing.Drawing2D.CompositingQuality]::HighQuality
    $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
    $g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
    $g.Clear([System.Drawing.Color]::Transparent)
    $s = [int][math]::Round($canvasSize * $scale)
    $off = [int](($canvasSize - $s) / 2)
    $g.DrawImage($src, $off, $off, $s, $s)
    $g.Dispose()
    $bmp.Save($dst, [System.Drawing.Imaging.ImageFormat]::Png)
    $bmp.Dispose()
}

$adaptive = @{ 'mipmap-mdpi'=108; 'mipmap-hdpi'=162; 'mipmap-xhdpi'=216; 'mipmap-xxhdpi'=324; 'mipmap-xxxhdpi'=432 }
foreach ($k in $adaptive.Keys) {
    $dir = Join-Path $res $k
    New-Item -ItemType Directory -Path $dir -Force | Out-Null
    # 0.86 keeps symbol within Android adaptive safe circle (r <= 30.5%)
    Save-ScaledCenter $fgSrc (Join-Path $dir "ic_launcher_foreground.png") $adaptive[$k] 0.86
    Save-IconBitmap $bgSrc (Join-Path $dir "ic_launcher_background.png") $adaptive[$k] 'stretch'
}

$legacy = @{ 'mipmap-mdpi'=48; 'mipmap-hdpi'=72; 'mipmap-xhdpi'=96; 'mipmap-xxhdpi'=144; 'mipmap-xxxhdpi'=192 }
foreach ($k in $legacy.Keys) {
    $dir = Join-Path $res $k
    Save-IconBitmap $fullSrc (Join-Path $dir "ic_launcher.png") $legacy[$k] 'round'
    Save-IconBitmap $fullSrc (Join-Path $dir "ic_launcher_round.png") $legacy[$k] 'circle'
}

$splashIconDir = Join-Path $res "drawable-nodpi"
New-Item -ItemType Directory -Path $splashIconDir -Force | Out-Null
Save-ScaledCenter $fgSrc (Join-Path $splashIconDir "splash_icon.png") 512 0.82

Get-ChildItem $res -Recurse -Filter "splash.png" | ForEach-Object {
    $old = [System.Drawing.Bitmap]::FromFile($_.FullName)
    $w = $old.Width; $h = $old.Height
    $old.Dispose()
    $bmp = New-Object System.Drawing.Bitmap($w, $h, [System.Drawing.Imaging.PixelFormat]::Format24bppRgb)
    $g = [System.Drawing.Graphics]::FromImage($bmp)
    $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
    $g.Clear([System.Drawing.Color]::FromArgb(246, 247, 251))
    $s = [int]([math]::Min($w, $h) * 0.34)
    $g.DrawImage($fgSrc, [int](($w - $s)/2), [int](($h - $s)/2), $s, $s)
    $g.Dispose()
    $bmp.Save($_.FullName, [System.Drawing.Imaging.ImageFormat]::Png)
    $bmp.Dispose()
}

Save-IconBitmap $fullSrc (Join-Path $pub "icon-192.png") 192 'round'
Save-IconBitmap $fullSrc (Join-Path $pub "icon-512.png") 512 'round'
Save-IconBitmap $fullSrc (Join-Path $pub "icon-maskable-512.png") 512 'stretch'
Save-IconBitmap $fullSrc (Join-Path $pub "apple-touch-icon.png") 180 'stretch'
$svgText = [System.IO.File]::ReadAllText((Join-Path $scriptDir "icon-$Variant.svg"), [System.Text.Encoding]::UTF8)
[System.IO.File]::WriteAllText((Join-Path $pub "icon.svg"), $svgText, (New-Object System.Text.UTF8Encoding($false)))

$fullSrc.Dispose(); $fgSrc.Dispose(); $bgSrc.Dispose()
Write-Output "Applied icon variant $Variant to Android res and web public/"
