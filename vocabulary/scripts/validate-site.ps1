[CmdletBinding()]
param()

$ErrorActionPreference = 'Stop'
$siteRoot = [System.IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
$repoRoot = [System.IO.Path]::GetFullPath((Join-Path $siteRoot '..'))

Push-Location $repoRoot
try {
  node --check .\vocabulary\app.js
  if ($LASTEXITCODE -ne 0) { throw 'app.js validation failed.' }
  node --check .\vocabulary\sw.js
  if ($LASTEXITCODE -ne 0) { throw 'sw.js validation failed.' }

  $html = Get-Content -LiteralPath (Join-Path $siteRoot 'index.html') -Raw
  $app = Get-Content -LiteralPath (Join-Path $siteRoot 'app.js') -Raw
  foreach ($requiredId in @('controlDrawer', 'quickControls', 'fullscreenButton', 'pronunciationButton', 'masteredButton')) {
    if ($html -notmatch "id=`"$requiredId`"") { throw "Missing required interface element: $requiredId." }
  }
  foreach ($requiredExportField in @('recognition', 'familiarity_level_0_to_3', 'pronunciation', 'last_decision')) {
    if (-not $app.Contains($requiredExportField)) { throw "Missing CSV field: $requiredExportField." }
  }

  $accounts = Get-Content -LiteralPath (Join-Path $siteRoot 'config\accounts.json') -Raw | ConvertFrom-Json
  if (@($accounts.accounts).Count -lt 1) { throw 'At least one enabled account is required.' }
  $duplicateUsers = @($accounts.accounts | Group-Object username | Where-Object Count -gt 1)
  if ($duplicateUsers.Count -gt 0) { throw 'Duplicate usernames found in accounts.json.' }
  foreach ($account in $accounts.accounts) {
    if (-not $account.username -or -not $account.salt -or -not $account.verifier -or -not $account.fallbackVerifier) {
      throw 'An account is missing a username or password verifier.'
    }
  }

  $manifest = @(Get-Content -LiteralPath (Join-Path $siteRoot 'data\manifest.json') -Raw | ConvertFrom-Json)
  if ($manifest.Count -ne 11) { throw "Expected 11 word lists, found $($manifest.Count)." }
  for ($index = 0; $index -lt $manifest.Count; $index += 1) {
    $expectedPrefix = ($index + 1).ToString('00')
    if (-not $manifest[$index].id.StartsWith($expectedPrefix)) {
      throw "Word-list order is invalid at position $($index + 1)."
    }
    $datasetPath = Join-Path $siteRoot $manifest[$index].file.Replace('/', '\')
    $dataset = @(Get-Content -LiteralPath $datasetPath -Raw | ConvertFrom-Json)
    if ($dataset.Count -ne $manifest[$index].count) {
      throw "Count mismatch for $($manifest[$index].id)."
    }
  }

  Write-Host "Validation passed: $($accounts.accounts.Count) account(s), 11 ordered word lists."
} finally {
  Pop-Location
}
