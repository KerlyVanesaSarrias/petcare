# Convierte cada .svg de esta carpeta en .png (a doble resolución) con Edge en modo headless.
$here = Split-Path -Parent $MyInvocation.MyCommand.Path
$edge = "${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe"
Get-ChildItem -Path $here -Filter *.svg | ForEach-Object {
  [xml]$svg = Get-Content $_.FullName -Raw -Encoding UTF8
  $w = $svg.svg.width; $h = $svg.svg.height
  $png = [IO.Path]::ChangeExtension($_.FullName, '.png')
  $uri = ([Uri]$_.FullName).AbsoluteUri
  & $edge --headless=new --disable-gpu --hide-scrollbars --force-device-scale-factor=2 "--window-size=$w,$h" "--screenshot=$png" $uri 2>$null | Out-Null
  Write-Output "$($_.Name) -> $(Split-Path -Leaf $png)"
}
