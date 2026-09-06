param([Parameter(Mandatory = $true)][string]$ExportRoot)
$ErrorActionPreference = 'Stop'
$assetSymbols = @('inventory_thumb_selected_outline', 'inventory_inventory_empty', 'inventory_download_icon', 'icons_close')
$manager = Get-Content -LiteralPath (Join-Path $ExportRoot 'scripts/scripts/HabboWindowManagerCom.as') -Raw
$outputDirectory = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '../../public/assets/images/layouts'))
foreach ($symbol in $assetSymbols) {
    $match = [regex]::Match($manager, 'public static var ' + [regex]::Escape($symbol) + ':Class = (?<asset>[^;]+);')
    if (!$match.Success) { throw "Missing asset symbol: $symbol" }
    $asset = $match.Groups['asset'].Value.Trim([char]0x00a7)
    $files = @(Get-ChildItem -LiteralPath (Join-Path $ExportRoot 'images') -File | Where-Object { $_.BaseName.EndsWith('_' + $asset) })
    if ($files.Count -ne 1) { throw "Expected one bitmap for $symbol, found $($files.Count)" }
    $name = if ($symbol -eq 'icons_close') { 'inventory_clear_filter' } else { $symbol }
    Copy-Item -LiteralPath $files[0].FullName -Destination (Join-Path $outputDirectory "$name.png")
}
