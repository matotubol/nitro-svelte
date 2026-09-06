param([string]$ExportRoot = 'C:/Users/mato/Desktop/habbo-decomp/out')
Add-Type -AssemblyName System.Drawing
$mapping = Get-Content -Raw -LiteralPath (Join-Path $ExportRoot 'scripts/scripts/HabboWindowManagerCom.as')
function Open-Atlas([string]$symbol) {
    $match = [regex]::Match($mapping, 'public static var ' + $symbol + ':Class = [^;]*?(\w+\$[^;§]+)')
    if (!$match.Success) { throw "Missing atlas mapping: $symbol" }
    $name = $match.Groups[1].Value
    $path = Get-ChildItem -LiteralPath (Join-Path $ExportRoot 'images') | Where-Object { $_.Name.EndsWith($name + '.png') }
    if (@($path).Count -ne 1) { throw "Expected one atlas: $name" }
    return [System.Drawing.Bitmap]::FromFile($path.FullName)
}
$icons = Open-Atlas 'habbo_icons_png'
try {
    [xml]$xml = Get-Content -Raw -LiteralPath (Join-Path $ExportRoot 'binaryData/2528_habbo_skin_icon_set_xml$70c232c67195c1e7eca21666000b39f51214385630.xml')
    foreach ($id in @(4,5,6,7,8,21,22)) {
        $template = $xml.skin.templates.template | Where-Object { $_.name -eq "icon_$id" }
        $r = $template.entities.entity.region.Rectangle
        $result = $icons.Clone([System.Drawing.Rectangle]::new([int]$r.x,[int]$r.y,[int]$r.width,[int]$r.height),[System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
        try { $result.Save((Join-Path $PSScriptRoot "../../public/assets/images/layouts/avatar_menu_icon_$id.png"),[System.Drawing.Imaging.ImageFormat]::Png) }
        finally { $result.Dispose() }
    }
} finally { $icons.Dispose() }
$buttons = Open-Atlas 'habbo_blue_skin_png'
try {
    [xml]$xml = Get-Content -Raw -LiteralPath (Join-Path $PSScriptRoot 'sources/avatarMenuButtonSkin.xml')
    foreach ($state in $xml.skin.states.state) {
        $template = $xml.skin.templates.template | Where-Object { $_.name -eq $state.template }
        $result = [System.Drawing.Bitmap]::new(11,24)
        try {
            $draw = [System.Drawing.Graphics]::FromImage($result)
            try {
                $draw.CompositingMode = [System.Drawing.Drawing2D.CompositingMode]::SourceCopy
                $targetY = 0
                foreach ($row in @('top','mid','btm')) {
                    $targetX = 0
                    foreach ($column in @('left','center','right')) {
                        $piece = $template.entities.entity | Where-Object { $_.name -eq ($row+'_'+$column) }
                        $r = $piece.region.Rectangle
                        $draw.DrawImage($buttons,[System.Drawing.Rectangle]::new($targetX,$targetY,[int]$r.width,[int]$r.height),[int]$r.x,[int]$r.y,[int]$r.width,[int]$r.height,[System.Drawing.GraphicsUnit]::Pixel)
                        $targetX += [int]$r.width
                    }
                    $targetY += [int]$r.height
                }
            } finally { $draw.Dispose() }
            $result.Save((Join-Path $PSScriptRoot ('../../public/assets/images/buttonthick/3-'+$state.name+'.png')),[System.Drawing.Imaging.ImageFormat]::Png)
        } finally { $result.Dispose() }
    }
} finally { $buttons.Dispose() }
$pointers = Open-Atlas 'habbo_skin_ubuntu_png'
try {
    foreach ($direction in @('up','down')) {
        $source = Get-ChildItem -LiteralPath (Join-Path $ExportRoot 'binaryData') | Where-Object { $_.Name -match ('_habbo_skin_bubble_pointer_'+$direction+'_xml\$') }
        if (@($source).Count -ne 1) { throw "Expected one pointer skin: $direction" }
        [xml]$xml = Get-Content -Raw -LiteralPath $source.FullName
        $r = $xml.skin.templates.template.entities.entity.region.Rectangle
        $result = $pointers.Clone([System.Drawing.Rectangle]::new([int]$r.x,[int]$r.y,[int]$r.width,[int]$r.height),[System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
        try { $result.Save((Join-Path $PSScriptRoot ('../../public/assets/images/bubblepointer'+$direction+'.png')),[System.Drawing.Imaging.ImageFormat]::Png) }
        finally { $result.Dispose() }
    }
} finally { $pointers.Dispose() }
$roomMapping = Get-Content -Raw -LiteralPath (Join-Path $ExportRoot 'scripts/scripts/HabboRoomUICom.as')
[xml]$ownMenu = Get-Content -Raw -LiteralPath (Join-Path $PSScriptRoot 'sources/ownAvatarMenu.xml')
foreach ($bitmap in $ownMenu.SelectNodes('//*[@name="signs_grid"]//bitmap')) {
    $symbol = $bitmap.name
    $match = [regex]::Match($roomMapping, 'public static var ' + $symbol + ':Class = [^;]*?(\w+\$[^;§]+)')
    if (!$match.Success) { throw "Missing sign mapping: $symbol" }
    $name = $match.Groups[1].Value
    $path = Get-ChildItem -LiteralPath (Join-Path $ExportRoot 'images') | Where-Object { $_.Name.EndsWith($name + '.png') }
    if (@($path).Count -ne 1) { throw "Expected one sign asset: $name" }
    Copy-Item -LiteralPath $path.FullName -Destination (Join-Path $PSScriptRoot ('../../public/assets/images/layouts/'+$symbol+'.png'))
}
