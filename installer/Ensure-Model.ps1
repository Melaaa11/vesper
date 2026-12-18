# Vesper installer dependency helper.
# Runs locally with Windows PowerShell 5.1+. Uses only the official Ollama CLI.
param(
  [string]$Ollama = '',
  [string]$Model = 'qwen3.5:4b',
  [switch]$Remove,
  [switch]$CheckOnly,
  [int]$StartTimeoutSeconds = 90
)

$ErrorActionPreference = 'Stop'
$base = 'http://127.0.0.1:11434'
$startedServer = $false
$serverProcess = $null

function Write-Info([string]$text) {
  [Console]::WriteLine('[Vesper] ' + $text)
}

function Get-Tags {
  try {
    return Invoke-RestMethod -Uri ($base + '/api/tags') -Method Get -TimeoutSec 3 -ErrorAction Stop
  } catch {
    return $null
  }
}

function Has-Model($tags) {
  if ($null -eq $tags -or $null -eq $tags.models) { return $false }
  foreach ($item in @($tags.models)) {
    if ($item.name -eq $Model) { return $true }
  }
  return $false
}

if ([string]::IsNullOrWhiteSpace($Ollama)) {
  $candidates = @(
    (Join-Path $env:LOCALAPPDATA 'Programs\Ollama\ollama.exe'),
    (Join-Path $env:ProgramFiles 'Ollama\ollama.exe')
  )
  foreach ($candidate in $candidates) {
    if (Test-Path -LiteralPath $candidate -PathType Leaf) { $Ollama = $candidate; break }
  }
  if ([string]::IsNullOrWhiteSpace($Ollama)) {
    $command = Get-Command 'ollama.exe' -ErrorAction SilentlyContinue
    if ($null -ne $command) { $Ollama = $command.Source }
  }
}
if ([string]::IsNullOrWhiteSpace($Ollama) -or -not (Test-Path -LiteralPath $Ollama -PathType Leaf)) {
  Write-Info 'Ollama executable was not found.'
  exit 11
}

Write-Info ('Ollama: ' + $Ollama)
$tags = Get-Tags
if ($null -eq $tags) {
  Write-Info 'Starting the local Ollama service...'
  try {
    $serverProcess = Start-Process -FilePath $Ollama -ArgumentList 'serve' -WindowStyle Hidden -PassThru
    $startedServer = $true
  } catch {
    # The tray application may already be starting the service at the same time.
  }
  $attempts = [Math]::Max(1, [int]($StartTimeoutSeconds * 2))
  for ($i = 0; $i -lt $attempts; $i++) {
    Start-Sleep -Milliseconds 500
    $tags = Get-Tags
    if ($null -ne $tags) { break }
  }
}

if ($null -eq $tags) {
  Write-Info ('Could not start the local Ollama service at ' + $base + '.')
  exit 12
}

$present = Has-Model $tags
if ($Remove) {
  if (-not $present) {
    Write-Info ('Model ' + $Model + ' is not installed; nothing to remove.')
  } else {
    Write-Info ('Removing model ' + $Model + '...')
    & $Ollama rm $Model
    if ($LASTEXITCODE -ne 0) {
      Write-Info ('ollama rm failed with exit code ' + $LASTEXITCODE + '.')
      exit 20
    }
    Write-Info ('Model ' + $Model + ' removed.')
  }
  if ($startedServer -and $null -ne $serverProcess) {
    try {
      if (-not $serverProcess.HasExited) { Stop-Process -Id $serverProcess.Id -Force -ErrorAction SilentlyContinue }
    } catch { }
  }
  exit 0
}

if ($present) {
  Write-Info ('Model ' + $Model + ' is already installed and ready.')
  if ($CheckOnly -and $startedServer -and $null -ne $serverProcess) {
    try { if (-not $serverProcess.HasExited) { Stop-Process -Id $serverProcess.Id -Force -ErrorAction SilentlyContinue } } catch { }
  }
  exit 0
}

if ($CheckOnly) {
  Write-Info ('Model ' + $Model + ' is not installed.')
  if ($startedServer -and $null -ne $serverProcess) {
    try { if (-not $serverProcess.HasExited) { Stop-Process -Id $serverProcess.Id -Force -ErrorAction SilentlyContinue } } catch { }
  }
  exit 2
}

Write-Info ('Downloading model ' + $Model + ' from the official Ollama registry.')
Write-Info 'The model is about 3.3 GB. Progress is shown by ollama pull below.'
& $Ollama pull $Model
$pullCode = $LASTEXITCODE
if ($pullCode -ne 0) {
  Write-Info ('ollama pull failed with exit code ' + $pullCode + '.')
  exit 13
}

$tags = Get-Tags
if (-not (Has-Model $tags)) {
  Write-Info ('The pull command finished, but model ' + $Model + ' is not listed by the local service.')
  exit 14
}

Write-Info ('Model ' + $Model + ' downloaded and verified by Ollama.')
exit 10
