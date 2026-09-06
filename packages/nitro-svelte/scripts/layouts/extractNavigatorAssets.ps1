param([string]$ExportRoot = 'C:/Users/mato/Desktop/habbo-decomp/out')

# The old bubble bitmap is a rasterized 27x38 minimum-size layout. Its overlapping
# corners are unsuitable for CSS border-image. Crop the contiguous atlas artwork.
# habbo_skin_bubble_7_xml: top-left (300,15), right edge through x333,
# bottom-center (307,41,7,8). Keep the 7px top/sides and 8px bottom intact.
Add-Type -AssemblyName System.Drawing
$sourceFile = @(Get-ChildItem -LiteralPath (Join-Path $ExportRoot 'images') |
    Where-Object Name -Like '*habbo_skin_ubuntu_png*')
if ($sourceFile.Count -ne 1) { throw 'Expected exactly one Ubuntu skin atlas' }
$atlas = [System.Drawing.Bitmap]::new($sourceFile[0].FullName)
try {
    $bubble = $atlas.Clone([System.Drawing.Rectangle]::new(300, 15, 34, 34), $atlas.PixelFormat)
    try {
        $bubble.Save((Join-Path $PSScriptRoot '../../public/assets/images/bubble/7-sliced.png'), [System.Drawing.Imaging.ImageFormat]::Png)
    } finally { $bubble.Dispose() }
} finally { $atlas.Dispose() }
