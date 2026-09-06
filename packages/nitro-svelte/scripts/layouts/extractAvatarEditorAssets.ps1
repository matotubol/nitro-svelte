param([Parameter(Mandatory = $true)][string]$ExportRoot)

$ErrorActionPreference = 'Stop'
$imageRoot = Join-Path $ExportRoot 'images'
$destination = [System.IO.Path]::GetFullPath((Join-Path $PSScriptRoot '../../public/assets/flash/avatareditor'))
$assets = @{
    '1977_icon_misc_misc_png*.png' = 'mc-selected-icon.png'
    '2774_icon_misc_misc_off_png*.png' = 'mc-icon.png'
    '2483_icon_misc_pets_png*.png' = 'pt-selected-icon.png'
    '2114_icon_misc_pets_off_png*.png' = 'pt-icon.png'
    '*_effects_fx_png*.png' = 'effects-icon.png'
    '*_ae_tabs_generic_png*.png' = 'generic-tab-icon.png'
    '*_ae_tabs_head_png*.png' = 'head-tab-icon.png'
    '*_ae_tabs_torso_png*.png' = 'torso-tab-icon.png'
    '*_ae_tabs_legs_png*.png' = 'legs-tab-icon.png'
    '*_ae_tabs_misc_png*.png' = 'misc-tab-icon.png'
    '*_ae_tabs_hotlooks_png*.png' = 'hotlooks-tab-icon.png'
    '*_ae_tabs_effects_png*.png' = 'effects-tab-icon.png'
    '*_ae_tabs_wardrobe_png*.png' = 'wardrobe-tab-icon.png'
}
# EffectsModel resolves fx_icon_<type>_png from the inventory's embedded assets.
$effectDestination = Join-Path $destination 'effects'
[System.IO.Directory]::CreateDirectory($effectDestination) | Out-Null
foreach ($effect in Get-ChildItem -LiteralPath $imageRoot -Filter '*_fx_icon_*_png*.png' -File) {
    if ($effect.Name -match '_fx_icon_(\d+)_png') {
        Copy-Item -LiteralPath $effect.FullName -Destination (Join-Path $effectDestination "$($Matches[1]).png")
    }
}
foreach ($entry in $assets.GetEnumerator()) {
    $matches = @(Get-ChildItem -LiteralPath $imageRoot -Filter $entry.Key -File)
    if ($matches.Count -ne 1) { throw "Expected one source asset for $($entry.Key)" }
    Copy-Item -LiteralPath $matches[0].FullName -Destination (Join-Path $destination $entry.Value)
}
