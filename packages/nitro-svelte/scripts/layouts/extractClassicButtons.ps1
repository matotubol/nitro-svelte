param([string]$ExportRoot = 'C:/Users/mato/Desktop/habbo-decomp/out')
Add-Type -AssemblyName System.Drawing
$atlasPath = Join-Path $ExportRoot 'images/2253_habbo_skin_blue_png$87fbbf84559e7bad0222a9c697b1104d-1406111769.png'
$atlas = [System.Drawing.Bitmap]::FromFile($atlasPath)
try {
    $skins = @(
        @{ Family='button'; File='2487_habbo_skin_button_default_xml$e4edbd34ba895566e857625a34030a67652288870.xml' },
        @{ Family='buttonthick'; File='2187_habbo_skin_button_thick_xml$33c7702f66cf06e75581f1b68e46ecd81538926722.xml' }
    )
    foreach ($skin in $skins) {
        [xml]$xml = Get-Content -Raw -LiteralPath (Join-Path $ExportRoot ('binaryData/' + $skin.File))
        foreach ($state in $xml.skin.states.state) {
            $template = $xml.skin.templates.template | Where-Object { $_.name -eq $state.template }
            $pieces = @{}
            foreach ($entity in $template.entities.entity) { $pieces[$entity.name] = $entity.region.Rectangle }
            $cap = [int]$pieces['top_left'].width
            $result = [System.Drawing.Bitmap]::new(2*$cap+1,2*$cap+1)
            try {
                $draw = [System.Drawing.Graphics]::FromImage($result)
                try {
                    $draw.CompositingMode = [System.Drawing.Drawing2D.CompositingMode]::SourceCopy
                    $targetY=0
                    foreach ($row in @('top','mid','btm')) {
                        $targetX=0
                        foreach ($col in @('left','center','right')) {
                            $r=$pieces[$row+'_'+$col]
                            $destination=[System.Drawing.Rectangle]::new($targetX,$targetY,[int]$r.width,[int]$r.height)
                            $draw.DrawImage($atlas,$destination,[int]$r.x,[int]$r.y,[int]$r.width,[int]$r.height,[System.Drawing.GraphicsUnit]::Pixel)
                            $targetX += [int]$r.width
                        }
                        $targetY += [int]$pieces[$row+'_left'].height
                    }
                } finally { $draw.Dispose() }
                $output = Join-Path $PSScriptRoot ('../../public/assets/images/'+$skin.Family+'/0-'+$state.name+'.png')
                $result.Save($output,[System.Drawing.Imaging.ImageFormat]::Png)
            } finally { $result.Dispose() }
        }
    }
} finally { $atlas.Dispose() }

# The classic scrollbar body repeats its center scanline beneath the grip overlay.
foreach ($state in @('default', 'pressed')) {
    $sourcePath = Join-Path $PSScriptRoot "../../public/assets/images/scrollbarsliderbarvertical/0-$state.png"
    $source = [System.Drawing.Bitmap]::FromFile($sourcePath)
    try {
        $strip = $source.Clone([System.Drawing.Rectangle]::new(0,2,17,1),[System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
        try {
            $strip.Save((Join-Path $PSScriptRoot "../../public/assets/images/scrollbarsliderbarvertical/0-$state-fill.png"),[System.Drawing.Imaging.ImageFormat]::Png)
        } finally { $strip.Dispose() }
    } finally { $source.Dispose() }
}
