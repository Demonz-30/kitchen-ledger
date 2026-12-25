param(
  [Parameter(Mandatory = $true)]
  [string]$Repository
)

$ErrorActionPreference = 'Stop'
$gh = Get-Command gh -ErrorAction Stop
$credentialFile = Join-Path $env:USERPROFILE '.gradle\kitchen-ledger-release.properties'
$keystoreFile = Join-Path $env:USERPROFILE '.android\KitchenLedgerRelease\kitchen-ledger-release.p12'
if (-not (Test-Path -LiteralPath $credentialFile) -or -not (Test-Path -LiteralPath $keystoreFile)) {
  throw 'The expected private local signing files are unavailable.'
}

$privacy = & $gh.Source api "repos/$Repository" --jq '.private'
if ($LASTEXITCODE -ne 0 -or $privacy.Trim() -ne 'true') {
  throw 'Refusing to configure signing secrets unless the source repository is private.'
}

$values = @{}
foreach ($line in Get-Content -LiteralPath $credentialFile) {
  $separator = $line.IndexOf('=')
  if ($separator -gt 0) { $values[$line.Substring(0, $separator)] = $line.Substring($separator + 1) }
}
$required = @(
  'kitchenLedgerReleaseStorePassword',
  'kitchenLedgerReleaseKeyAlias',
  'kitchenLedgerReleaseKeyPassword'
)
foreach ($name in $required) {
  if (-not $values[$name]) { throw "Missing local signing property: $name" }
}

$keystoreBase64 = [Convert]::ToBase64String([IO.File]::ReadAllBytes($keystoreFile))
$secrets = [ordered]@{
  ANDROID_KEYSTORE_BASE64 = $keystoreBase64
  ANDROID_KEYSTORE_PASSWORD = $values['kitchenLedgerReleaseStorePassword']
  ANDROID_KEY_ALIAS = $values['kitchenLedgerReleaseKeyAlias']
  ANDROID_KEY_PASSWORD = $values['kitchenLedgerReleaseKeyPassword']
}
foreach ($name in $secrets.Keys) {
  $secrets[$name] | & $gh.Source secret set $name --repo $Repository
  if ($LASTEXITCODE -ne 0) { throw "GitHub rejected secret configuration for $name." }
  Write-Output "Configured Actions secret: $name"
}
$keystoreBase64 = $null
$values.Clear()
$secrets.Clear()
