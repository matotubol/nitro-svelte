param([Parameter(Mandatory = $true)][string]$ExportRoot)
$asset = Get-ChildItem -LiteralPath (Join-Path $ExportRoot 'images') -Filter '*_magnifier_png*.png' | Select-Object -First 1
if (-not $asset) { throw 'roomtools_magnifier artwork is missing from the export.' }
Copy-Item -LiteralPath $asset.FullName -Destination (Join-Path $PSScriptRoot '../../public/assets/flash/room/preview-magnifier.png')
