$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.IO.Compression.FileSystem
$root = Split-Path -Parent $PSScriptRoot
$bundle = Join-Path $root 'Builds/UnityWeb'
$index = Get-Content -LiteralPath (Join-Path $bundle 'index.html') -Raw -Encoding UTF8
$files = @('index.html','questions.html','serve.cjs','START.cmd','Readme.txt')
$references = [regex]::Matches($index, '["''](Build/[^"'']+|(?:style|client)\.[a-f0-9]+\.(?:css|js))["'']')
if ($references.Count -ne 6) { throw 'Incomplete Unity package' }
$files += $references | ForEach-Object { $_.Groups[1].Value }
$files += Get-ChildItem -LiteralPath (Join-Path $bundle 'ThirdPartyLicenses') -File | ForEach-Object { 'ThirdPartyLicenses/' + $_.Name }
$destination = Join-Path $root 'Builds/FriendLens-Web.zip'
$temporary = $destination + '.' + [Guid]::NewGuid().ToString('N') + '.tmp'
$zip = [System.IO.Compression.ZipFile]::Open($temporary, 'Create')
try {
    foreach ($file in $files) {
        [System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip, (Join-Path $bundle $file), $file) | Out-Null
    }
} finally { $zip.Dispose() }
Move-Item -LiteralPath $temporary -Destination $destination -Force
Write-Output "Portable game: $destination"
