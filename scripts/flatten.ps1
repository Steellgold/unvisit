# Rewrites the store screenshots and promo tiles as 24-bit PNG (no alpha). The icon keeps its transparency.
Add-Type -AssemblyName System.Drawing
$root = Split-Path $PSScriptRoot
foreach ($file in Get-ChildItem "$root\store" -Recurse -Filter *.png | Where-Object Name -NotLike 'icon-*') {
  $source = [System.Drawing.Bitmap]::new([System.IO.MemoryStream]::new([System.IO.File]::ReadAllBytes($file.FullName)))
  $target = [System.Drawing.Bitmap]::new($source.Width, $source.Height, [System.Drawing.Imaging.PixelFormat]::Format24bppRgb)
  $graphics = [System.Drawing.Graphics]::FromImage($target)
  $graphics.DrawImage($source, 0, 0, $source.Width, $source.Height)
  $graphics.Dispose(); $source.Dispose()
  $target.Save($file.FullName, [System.Drawing.Imaging.ImageFormat]::Png)
  $target.Dispose()
}
