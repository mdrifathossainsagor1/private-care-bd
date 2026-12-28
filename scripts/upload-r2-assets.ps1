param(
  [string]$BucketName = 'private-care-bd-media',
  [switch]$Local
)

$ErrorActionPreference = 'Stop'
$imageDirectory = Join-Path $PSScriptRoot '..\src\assets\images'
$images = Get-ChildItem -LiteralPath $imageDirectory -File

foreach ($image in $images) {
  $contentType = switch ($image.Extension.ToLowerInvariant()) {
    '.jpg' { 'image/jpeg' }
    '.jpeg' { 'image/jpeg' }
    '.png' { 'image/png' }
    '.webp' { 'image/webp' }
    default { throw "Unsupported image type: $($image.Name)" }
  }

  $objectKey = "product-media/$($image.Name)"
  $storageMode = if ($Local) { '--local' } else { '--remote' }
  npx wrangler r2 object put "$BucketName/$objectKey" --file $image.FullName --content-type $contentType $storageMode
  if ($LASTEXITCODE -ne 0) {
    throw "R2 upload failed for $($image.Name)"
  }
}
