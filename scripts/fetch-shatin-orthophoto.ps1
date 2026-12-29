# Fetch & stitch official Hong Kong Lands Department (CSDI / HK Map Service) Zoom 17
# aerial orthophoto tiles covering Sha Tin HKSM 麗豪線 & 新田圍線 into a single compact offline JPEG.
# Attribution: © Map from Lands Department, HKSAR Government (Open Data).
$ErrorActionPreference = "Stop"

Add-Type -AssemblyName System.Drawing

$repoDir = Split-Path -Parent $PSScriptRoot
$assetsDir = Join-Path $repoDir "src\renderer\assets"
New-Item -ItemType Directory -Force -Path $assetsDir | Out-Null

$outJpg = Join-Path $assetsDir "shatin-orthophoto.jpg"
$outJs  = Join-Path $assetsDir "shatin-orthophoto.js"

# Exact Sha Tin origin matching src/renderer/shatin-osm-routes.js
$lat0 = 22.38315
$lon0 = 114.21005
$mPerLat = 111320.0
$mPerLon = 111320.0 * [Math]::Cos($lat0 * [Math]::PI / 180.0)

# Coverage bbox covering full 麗豪線 & 新田圍線 (+padding around HKSM, City One, Regal Riverside, Sun Tin Wai)
$wantMinX = -2650.0
$wantMaxX = 240.0
$wantMinZ = -760.0
$wantMaxZ = 1460.0

$zoom = 17
$n = [Math]::Pow(2, $zoom)

function LonToTileX([double]$lon) {
  return [Math]::Floor((($lon + 180.0) / 360.0) * $n)
}
function LatToTileY([double]$lat) {
  $rad = $lat * [Math]::PI / 180.0
  return [Math]::Floor((1.0 - [Math]::Log([Math]::Tan($rad) + 1.0 / [Math]::Cos($rad)) / [Math]::PI) / 2.0 * $n)
}
function TileXToLon([double]$tx) {
  return ($tx / $n) * 360.0 - 180.0
}
function TileYToLat([double]$ty) {
  $rad = [Math]::Atan([Math]::Sinh([Math]::PI * (1.0 - 2.0 * $ty / $n)))
  return $rad * 180.0 / [Math]::PI
}

$minLon = $lon0 + ($wantMinX / $mPerLon)
$maxLon = $lon0 + ($wantMaxX / $mPerLon)
$maxLat = $lat0 - ($wantMinZ / $mPerLat)
$minLat = $lat0 - ($wantMaxZ / $mPerLat)

$tx0 = [int](LonToTileX $minLon)
$tx1 = [int](LonToTileX $maxLon)
$ty0 = [int](LatToTileY $maxLat)
$ty1 = [int](LatToTileY $minLat)

$cols = $tx1 - $tx0 + 1
$rows = $ty1 - $ty0 + 1
$total = $cols * $rows
$imgW = $cols * 256
$imgH = $rows * 256

Write-Host "Fetching HK LandsD Sha Tin Orthophoto (z=$zoom, X=$tx0..$tx1, Y=$ty0..$ty1 -> $total tiles, ${imgW}x${imgH}px)..."

$bmp = New-Object System.Drawing.Bitmap($imgW, $imgH, [System.Drawing.Imaging.PixelFormat]::Format24bppRgb)
$gfx = [System.Drawing.Graphics]::FromImage($bmp)
$gfx.Clear([System.Drawing.Color]::FromArgb(148, 163, 184))

$endpoints = @(
  "https://mapapi.hkmapservice.gov.hk/gs/api/v1.0.0/xyz/imagery/WGS84",
  "https://mapapi.geodata.gov.hk/gs/api/v1.0.0/xyz/imagery/WGS84"
)

$client = New-Object System.Net.Http.HttpClient
$client.Timeout = [TimeSpan]::FromSeconds(12)
$client.DefaultRequestHeaders.UserAgent.ParseAdd("HK-Bus-Turning-Simulator/2.3")

$okCount = 0
$failCount = 0
$activeEndpointIdx = 0

for ($ty = $ty0; $ty -le $ty1; $ty++) {
  for ($tx = $tx0; $tx -le $tx1; $tx++) {
    $tileLoaded = $false
    for ($try = 0; $try -lt $endpoints.Length -and -not $tileLoaded; $try++) {
      $ep = $endpoints[($activeEndpointIdx + $try) % $endpoints.Length]
      $url = "$ep/$zoom/$tx/$ty.png"
      try {
        $bytes = $client.GetByteArrayAsync($url).GetAwaiter().GetResult()
        if ($bytes -and $bytes.Length -gt 200) {
          $ms = New-Object System.IO.MemoryStream(,$bytes)
          $tileImg = [System.Drawing.Image]::FromStream($ms)
          $dx = ($tx - $tx0) * 256
          $dy = ($ty - $ty0) * 256
          $gfx.DrawImage($tileImg, $dx, $dy, 256, 256)
          $tileImg.Dispose()
          $ms.Dispose()
          $okCount++
          $tileLoaded = $true
          if ($try -gt 0) { $activeEndpointIdx = ($activeEndpointIdx + $try) % $endpoints.Length }
        }
      } catch {
        # Try fallback endpoint
      }
    }
    if (-not $tileLoaded) { $failCount++ }
  }
}

$client.Dispose()
$gfx.Dispose()

if ($okCount -lt [Math]::Floor($total * 0.8)) {
  Write-Warning "Only fetched $okCount/$total HK LandsD orthophoto tiles (failed=$failCount). Keeping offline fallback stub."
  $bmp.Dispose()
  exit 0
}

# Save high-quality compact JPEG (quality 82 -> ~0.9-1.4 MB for full 3km x 2.5km Sha Tin aerial map)
$jpegCodec = [System.Drawing.Imaging.ImageCodecInfo]::GetImageEncoders() | Where-Object { $_.MimeType -eq "image/jpeg" } | Select-Object -First 1
$encParams = New-Object System.Drawing.Imaging.EncoderParameters(1)
$encParams.Param[0] = New-Object System.Drawing.Imaging.EncoderParameter([System.Drawing.Imaging.Encoder]::Quality, [long]82)
$bmp.Save($outJpg, $jpegCodec, $encParams)
$bmp.Dispose()

# Exact local metric bounds of the stitched Web Mercator rectangle
$westLon  = TileXToLon $tx0
$eastLon  = TileXToLon ($tx1 + 1)
$northLat = TileYToLat $ty0
$southLat = TileYToLat ($ty1 + 1)

$boxMinX = [Math]::Round(($westLon - $lon0) * $mPerLon, 2)
$boxMaxX = [Math]::Round(($eastLon - $lon0) * $mPerLon, 2)
$boxMinZ = [Math]::Round(($lat0 - $northLat) * $mPerLat, 2)
$boxMaxZ = [Math]::Round(($lat0 - $southLat) * $mPerLat, 2)

$jsContent = @"
// Auto-generated during build from HK Lands Department Open Data Imagery API (Zoom $zoom)
// © Map from Lands Department, HKSAR Government
window.SHATIN_ORTHOPHOTO = {
  src: './assets/shatin-orthophoto.jpg',
  minX: $boxMinX,
  maxX: $boxMaxX,
  minZ: $boxMinZ,
  maxZ: $boxMaxZ,
  widthPx: $imgW,
  heightPx: $imgH,
  tilesOk: $okCount,
  tilesTotal: $total,
  credit: 'Map from Lands Department, HKSAR'
};
"@
Set-Content -Path $outJs -Value $jsContent -Encoding UTF8

$sizeKB = [Math]::Round((Get-Item $outJpg).Length / 1024.0, 1)
Write-Host "SUCCESS: Stitched $okCount/$total LandsD Sha Tin tiles -> $outJpg (${sizeKB} KB, X=[$boxMinX..$boxMaxX], Z=[$boxMinZ..$boxMaxZ])"
