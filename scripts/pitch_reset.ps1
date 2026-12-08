# Fresh demo for the pitch: Barnaby forgets every system, the Ghar & Co. services are reseeded with a clean history,
# then Barnaby serves on http://127.0.0.1:8700. Stop a running `serve` first (Ctrl+C in its tab).
#   .\scripts\pitch_reset.ps1
$ErrorActionPreference = "Stop"
. (Join-Path $PSScriptRoot "env.ps1")
$root = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
$py = Join-Path $root ".venv\Scripts\python.exe"
Push-Location $root
try {
  & $py scripts\demo_reset.py | Out-Null       # clears Barnaby's registry and generated servers (and resets the shop)
  & $py scripts\ghar_reset.py
  Write-Host "Reset done. Starting Barnaby on http://127.0.0.1:8700 ..."
  # His voice service is a separate process that `serve` doesn't start: start it once Barnaby answers (the same as
  # Settings > Voice service > Start). It goes when Barnaby stops.
  # A thread job, so its one line reaches this console while serve runs in front.
  $voice = Start-ThreadJob {
    for ($i = 0; $i -lt 60; $i++) {
      try { Invoke-WebRequest -UseBasicParsing -TimeoutSec 2 "http://127.0.0.1:8700/api/state" | Out-Null; break } catch { Start-Sleep 1 }
    }
    try {
      $r = Invoke-RestMethod -Method Post -TimeoutSec 120 -Headers @{ Origin = "http://127.0.0.1:8700" } `
        -ContentType "application/json" -Body "{}" "http://127.0.0.1:8700/api/voice/start"
      $msg = if ($r.ok) { "Voice service running." } else { "Voice service didn't start: $($r.error)" }
    } catch { $msg = "Voice service didn't start: $($_.Exception.Message) Start it in Settings > Voice service." }
    [Console]::WriteLine(">> $msg")
  }
  & $py -m barnaby serve
} finally {
  if ($voice) { Remove-Job $voice -Force -ErrorAction SilentlyContinue }
  Pop-Location
}
