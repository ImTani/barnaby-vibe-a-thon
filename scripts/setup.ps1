# One-command setup from a fresh clone (PowerShell 7 or Windows PowerShell 5.1):
#
#   .\scripts\setup.ps1 [-Voice] [-Reset] [-DryRun]
#
#   -Voice    also the voice runtime, Kokoro's model files and spaCy's English model (about 1.5 GB in all)
#   -Reset    recreate the demo world even if it exists (scripts/demo_reset.py; stop `barnaby serve` first)
#   -DryRun   check the prerequisites and print what would run, changing nothing
#
# Idempotent: every step checks first and skips what is already in place, so a second run changes nothing.
# Everything lands inside the repo: uv fetches the pinned Python (.python-version) into .cache\uv-python,
# packages go to .cache\, venvs next to their pyproject, Node packages to node_modules\. Nothing is installed
# system-wide and PATH is never touched. Mirrors scripts/setup.sh.
[CmdletBinding()]
param([switch]$Voice, [switch]$Reset, [switch]$DryRun)
$ErrorActionPreference = 'Continue'   # native tools report through exit codes, checked below

Set-Location (Split-Path -Parent $PSScriptRoot)
. "$PSScriptRoot\env.ps1"

$UvFloor = [version]'0.13.6'   # the first uv that ships CPython 3.14.10, the interpreter this setup was verified on
$KokoroUrl = 'https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0'
$SpacyWheel = 'https://github.com/explosion/spacy-models/releases/download/en_core_web_sm-3.8.0/en_core_web_sm-3.8.0-py3-none-any.whl'

function Step($text) { Write-Host "`n== $text" }
function Ok($text) { Write-Host "   ok: $text" }
function Stop-Setup($text) { Write-Host "`nSetup stopped: $text" -ForegroundColor Red; exit 1 }
function Invoke-Step {
  param([Parameter(Mandatory)][string]$Exe, [string[]]$Arguments = @())   # call with an array: Invoke-Step uv @('sync', ...)
  Write-Host "   + $Exe $($Arguments -join ' ')"
  if ($DryRun) { return }
  & $Exe @Arguments
  if ($LASTEXITCODE) { Stop-Setup "$Exe $($Arguments -join ' ') exited with $LASTEXITCODE." }
}
function Get-VenvPython($venv) {
  foreach ($p in "$venv\Scripts\python.exe", "$venv/bin/python") { if (Test-Path $p) { return $p } }
  return "$venv\Scripts\python.exe"
}
function Get-FileSize($path) { if (Test-Path $path) { (Get-Item $path).Length } else { 0 } }

$Py = (Get-Content .python-version -Raw).Trim()

Step 'Prerequisites'
if (-not (Get-Command git -ErrorAction SilentlyContinue)) { Stop-Setup "Git isn't installed. Get it from https://git-scm.com/downloads." }
Ok (git --version)
if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
  Stop-Setup "Node.js isn't installed. Install the current LTS (Node 26) from https://nodejs.org/en/download, then run this again."
}
$NodeVersion = (node -p 'process.versions.node').Trim()
$NodeFloor = [int]([regex]::Match((Get-Content package.json -Raw | ConvertFrom-Json).engines.node, '\d+').Value)
if ([int]($NodeVersion.Split('.')[0]) -lt $NodeFloor) {
  Stop-Setup ("Node.js $NodeVersion is too old: Barnaby needs Node $NodeFloor or later, and Node 26 LTS is recommended.`n" +
    "Get the LTS from https://nodejs.org/en/download, or with a version manager: nvm install 26 (this repo's .nvmrc says 26).")
}
Ok "Node.js $NodeVersion (needs $NodeFloor or later; 26 LTS recommended)"
if (-not (Get-Command uv -ErrorAction SilentlyContinue)) {
  Stop-Setup "uv isn't installed. Install it from https://docs.astral.sh/uv/getting-started/installation/, then run this again."
}
$UvVersion = ((uv --version) -split ' ')[1]
if ([version]$UvVersion -ge $UvFloor) { Ok "uv $UvVersion" }
else {
  Write-Host "   note: uv $UvVersion is older than $UvFloor, so it may fetch an older Python $Py patch than the one verified (3.14.10)."
  Write-Host '         `uv self update` gets the current uv.'
}

Step "Python $Py (repo-local, in .cache\uv-python)"
$Found = uv python find --system --managed-python $Py 2>$null
if ($LASTEXITCODE -eq 0 -and $Found) { Ok $Found } else { Invoke-Step uv @('python', 'install', $Py) }

Step 'Synapse CLI (npm ci)'
$null = npm ls --depth=0 2>&1
if ((Test-Path node_modules\@2ndbrainlabs-ai\synapse-cli\dist\index.js) -and $LASTEXITCODE -eq 0) { Ok 'node_modules matches package-lock.json' }
else { Invoke-Step npm @('ci') }

Step 'Core runtime (.venv)'
Invoke-Step uv @('sync', '--locked', '--compile-bytecode', '--python', $Py)

Step "MCP runtime for Synapse's generated servers (runtime\mcp-servers\.venv)"
Invoke-Step uv @('sync', '--locked', '--compile-bytecode', '--directory', 'runtime/mcp-servers')

Step "The demo shop's runtime (runtime\legacy\.venv)"
$Legacy = 'runtime\legacy\.venv'
$LegacyPy = Get-VenvPython $Legacy
$Have = if (Test-Path $LegacyPy) { & $LegacyPy -c 'import sys; print(*sys.version_info[:2], sep=chr(46))' 2>$null } else { '' }
if ($Have -eq $Py) { Ok "$Legacy (Python $Have)" }
else {
  if (Test-Path $Legacy) {
    Write-Host "   + Remove-Item -Recurse -Force $Legacy"
    if (-not $DryRun) { Remove-Item -Recurse -Force $Legacy -ErrorAction Stop }
  }
  Invoke-Step uv @('venv', $Legacy, '--python', $Py)
}
Invoke-Step uv @('pip', 'install', '--python', $Legacy, '-r', 'systems/spokes-and-sprockets/requirements.txt')

if ($Voice) {
  Step 'Voice runtime (runtime\voice\.venv)'
  # --inexact keeps spaCy's English model, which isn't in the lock (it comes from a GitHub release, below)
  Invoke-Step uv @('sync', '--locked', '--inexact', '--compile-bytecode', '--directory', 'runtime/voice')
  $VoicePy = Get-VenvPython 'runtime\voice\.venv'
  $HasModel = $false
  if (Test-Path $VoicePy) {
    # (no double quotes in -c: Windows PowerShell 5.1 drops them from native arguments)
    & $VoicePy -c 'import importlib.util, sys; sys.exit(importlib.util.find_spec(sys.argv[1]) is None)' en_core_web_sm 2>$null
    $HasModel = $LASTEXITCODE -eq 0
  }
  if ($HasModel) { Ok 'spaCy en_core_web_sm' } else { Invoke-Step uv @('pip', 'install', '--python', 'runtime/voice/.venv', $SpacyWheel) }

  Step 'Kokoro model files (models\kokoro)'
  New-Item -ItemType Directory -Force models\kokoro -ErrorAction Stop | Out-Null
  foreach ($file in @(@{ Name = 'kokoro-v1.0.onnx'; Size = 325532387 }, @{ Name = 'voices-v1.0.bin'; Size = 28214398 })) {
    $dest = "models\kokoro\$($file.Name)"
    if ((Get-FileSize $dest) -eq $file.Size) { Ok "$dest ($($file.Size) bytes)"; continue }
    Write-Host "   + download $KokoroUrl/$($file.Name) -> $dest"
    if ($DryRun) { continue }
    $ProgressPreference = 'SilentlyContinue'      # Invoke-WebRequest is many times slower with the progress bar
    Invoke-WebRequest -Uri "$KokoroUrl/$($file.Name)" -OutFile "$dest.part" -ErrorAction Stop
    $got = Get-FileSize "$dest.part"
    if ($got -ne $file.Size) { Stop-Setup "$($file.Name) downloaded as $got bytes, expected $($file.Size). Run this again to retry." }
    Move-Item -Force "$dest.part" $dest -ErrorAction Stop
  }
}

Step 'Demo world (.demo\spokes-and-sprockets)'
$CorePy = Get-VenvPython '.venv'
if (-not $Reset -and (Test-Path .demo\spokes-and-sprockets\.git) -and (Test-Path .demo\spokes-and-sprockets\shop.db)) {
  Ok 'exists (-Reset recreates it)'
} else { Invoke-Step $CorePy @('scripts/demo_reset.py') }

if ($DryRun) { Write-Host "`nDry run complete: nothing was changed." } else { Write-Host "`nSetup complete." }
Write-Host "`nNext:`n  $CorePy -m barnaby serve`n  then open http://127.0.0.1:8700 and add a model key in Settings > Brain."
if (-not $Voice) { Write-Host '  For voice, run this again with -Voice.' }
