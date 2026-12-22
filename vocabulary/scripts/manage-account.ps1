[CmdletBinding()]
param(
  [Parameter(Mandatory = $true)]
  [ValidatePattern('^[a-zA-Z0-9._-]{2,32}$')]
  [string]$Username,

  [string]$DisplayName = $Username
)

$ErrorActionPreference = 'Stop'
$configPath = [System.IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..\config\accounts.json'))
$normalizedUsername = $Username.Trim().ToLowerInvariant()
$securePassword = Read-Host "Password for $normalizedUsername" -AsSecureString
$passwordPointer = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($securePassword)

try {
  $plainPassword = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($passwordPointer)
  if ($plainPassword.Length -lt 4) {
    throw 'Password must contain at least four characters.'
  }

  $salt = [byte[]]::new(16)
  [Security.Cryptography.RandomNumberGenerator]::Fill($salt)
  $passwordBytes = [Text.Encoding]::UTF8.GetBytes($plainPassword)
  $verifier = [Security.Cryptography.Rfc2898DeriveBytes]::Pbkdf2(
    $passwordBytes,
    $salt,
    210000,
    [Security.Cryptography.HashAlgorithmName]::SHA256,
    32
  )
  $saltText = [Convert]::ToBase64String($salt)
  $fallbackVerifier = "$saltText`:$plainPassword"
  for ($round = 0; $round -lt 5000; $round += 1) {
    $fallbackBytes = [Text.Encoding]::UTF8.GetBytes($fallbackVerifier)
    $fallbackHash = [Security.Cryptography.SHA256]::HashData($fallbackBytes)
    $fallbackVerifier = [Convert]::ToHexString($fallbackHash).ToLowerInvariant()
  }

  $config = Get-Content -LiteralPath $configPath -Raw | ConvertFrom-Json
  $account = [pscustomobject]@{
    username = $normalizedUsername
    displayName = $DisplayName.Trim()
    enabled = $true
    iterations = 210000
    salt = $saltText
    verifier = [Convert]::ToBase64String($verifier)
    fallbackIterations = 5000
    fallbackVerifier = $fallbackVerifier
  }

  $remainingAccounts = @($config.accounts | Where-Object { $_.username -ne $normalizedUsername })
  $config.accounts = @($remainingAccounts + $account | Sort-Object username)
  $config | ConvertTo-Json -Depth 5 | Set-Content -LiteralPath $configPath -Encoding utf8
  Write-Host "Account '$normalizedUsername' was added or updated in $configPath"
  Write-Host 'Run validate-site.ps1, then commit and push the change to publish it.'
} finally {
  if ($passwordPointer -ne [IntPtr]::Zero) {
    [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($passwordPointer)
  }
  $plainPassword = $null
  $passwordBytes = $null
  $verifier = $null
  $fallbackVerifier = $null
}
