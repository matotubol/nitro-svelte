param([string]$ExportRoot = 'C:/Users/mato/Desktop/habbo-decomp/out')

# HabboFriendBarCom.find_friends_icon_png and new_bar.xml's browse background.
# Keep exported symbol identities, rather than depending on SWF numeric indices.
$assets = @{
    'add_friends_icon_png$91457c50a277fa2117d2b26eefee9ca8-1933595495.png' = 'find-friends.png'
    'friends_browse_bg_png$353a88fba0e91160a13ab55e0c5a02bf-1810744740.png' = 'browse-background.png'
}
$images = Get-ChildItem -LiteralPath (Join-Path $ExportRoot 'images')
foreach ($asset in $assets.GetEnumerator()) {
    $matches = @($images | Where-Object { $_.Name.EndsWith($asset.Key) })
    if ($matches.Count -ne 1) { throw "Expected one exported friend bar asset: $($asset.Key)" }
    Copy-Item -LiteralPath $matches[0].FullName -Destination (Join-Path $PSScriptRoot "../../public/assets/flash/friends/$($asset.Value)")
}
