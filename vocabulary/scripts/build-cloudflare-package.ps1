[CmdletBinding()]
param()

$ErrorActionPreference = 'Stop'
$vocabularyRoot = [System.IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
$repositoryRoot = [System.IO.Path]::GetFullPath((Join-Path $vocabularyRoot '..'))
$deployRoot = [System.IO.Path]::GetFullPath((Join-Path $repositoryRoot 'deploy\word.rongheng.li'))
$siteRoot = Join-Path $deployRoot 'site'
$archivePath = Join-Path $deployRoot 'word-rongheng-li.zip'

if (-not $deployRoot.StartsWith($repositoryRoot, [System.StringComparison]::OrdinalIgnoreCase)) {
  throw 'Deployment output must remain inside the repository.'
}

if (Test-Path -LiteralPath $deployRoot) {
  Remove-Item -LiteralPath $deployRoot -Recurse -Force
}

New-Item -ItemType Directory -Path $siteRoot | Out-Null
New-Item -ItemType Directory -Path (Join-Path $siteRoot 'config') | Out-Null
New-Item -ItemType Directory -Path (Join-Path $siteRoot 'data') | Out-Null

$runtimeFiles = @(
  'index.html',
  'styles.css',
  'app.js',
  'sw.js',
  'manifest.webmanifest',
  'ATTRIBUTIONS.md',
  'LICENSE'
)

foreach ($file in $runtimeFiles) {
  Copy-Item -LiteralPath (Join-Path $vocabularyRoot $file) -Destination (Join-Path $siteRoot $file)
}

Copy-Item -LiteralPath (Join-Path $vocabularyRoot 'config\accounts.json') -Destination (Join-Path $siteRoot 'config\accounts.json')
Copy-Item -LiteralPath (Join-Path $vocabularyRoot 'data\manifest.json') -Destination (Join-Path $siteRoot 'data\manifest.json')
Get-ChildItem -LiteralPath (Join-Path $vocabularyRoot 'data') -Filter '*.json' |
  Where-Object { $_.Name -match '^(0[1-9]|1[01])-.*\.json$' } |
  ForEach-Object {
  Copy-Item -LiteralPath $_.FullName -Destination (Join-Path $siteRoot 'data' $_.Name)
}

Compress-Archive -Path (Join-Path $siteRoot '*') -DestinationPath $archivePath -CompressionLevel Optimal
Write-Host "Cloudflare Workers Static Assets package created: $archivePath"
