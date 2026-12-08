# Barnaby's stage show: the show server (127.0.0.1:9000), then two Chrome windows: the show (monitor 1, full screen)
# and the presenter view (a normal window: drag it to monitor 2). It never starts or stops Barnaby: start him first
# (serve, on :8700). The presenter view's pre-flight says whether he answers.
#   .\scripts\show.ps1            the show server only: open the show and presenter URLs in your own browser
#   .\scripts\show.ps1 -Browser   the show in kiosk mode (full screen on the main monitor, no browser UI; Alt+F4 closes)
#   .\scripts\show.ps1 -Window    the show in a normal window (rehearsal, or to share it in Meet as a tab; F: full screen)
#   .\scripts\show.ps1 -Default   both as new windows of your everyday Chrome (no profile of their own, no kiosk), so
#                                 Meet in that Chrome can share the show as a tab, sound and all. Its autoplay rule
#                                 holds sound until a first click: click the show once (pre-flight says when it's armed)
#   .\scripts\show.ps1 -NoBrowser the show server only (the default now; kept so old commands still work)
#   .\scripts\show.ps1 -Stop      stop the show server and both windows (Barnaby is left running)
# Each window is its own Chrome, with its own profile under .cache (chrome-show, chrome-presenter), so kiosk mode
# can't take the presenter view full screen too. The show's Chrome allows autoplay, so Barnaby's voice needs no click.
# The first time, it asks to use the microphone for the show page: rehearse once with -Window and allow it; the
# profile keeps the answer. To share the show in Meet as a tab (with its sound), Meet must run in the show's Chrome:
# use -Window and open Meet in that Chrome (Ctrl+N), or use -Default (the Chrome Meet already runs in).
# -Stop never closes your everyday Chrome: close the two -Default windows yourself.
param([switch]$Stop, [switch]$Browser, [switch]$Window, [switch]$Default, [switch]$NoBrowser, [int]$Port = 9000)
$ErrorActionPreference = "Stop"

$root    = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
$python  = Join-Path $root ".venv\Scripts\python.exe"
$server  = Join-Path $root "video\show\server.py"
$run     = Join-Path $root ".cache\show"
$pidFile = Join-Path $run "show.pid"
$showProfile      = Join-Path $root ".cache\chrome-show"
$presenterProfile = Join-Path $root ".cache\chrome-presenter"
$chrome  = @("C:\Program Files\Google\Chrome\Application\chrome.exe",
             "C:\Program Files (x86)\Google\Chrome\Application\chrome.exe",
             (Join-Path $env:LOCALAPPDATA "Google\Chrome\Application\chrome.exe")) | Where-Object { Test-Path $_ } | Select-Object -First 1

function Stop-Show {
  # the show server this script started (checked by its command line, so a reused PID is never touched)
  if (Test-Path $pidFile) {
    $procId = [int](Get-Content $pidFile -Raw)
    $p = Get-CimInstance Win32_Process -Filter "ProcessId=$procId" -ErrorAction SilentlyContinue
    if ($p -and $p.CommandLine -and $p.CommandLine.Contains("video\show\server.py")) { & taskkill.exe /PID $procId /T /F 2>&1 | Out-Null }
    Remove-Item $pidFile -ErrorAction SilentlyContinue
  }
  # only the two Chromes started with the show's own profiles
  Get-CimInstance Win32_Process -Filter "Name='chrome.exe'" -ErrorAction SilentlyContinue |
    Where-Object { $_.CommandLine -and ($_.CommandLine.Contains($showProfile) -or $_.CommandLine.Contains($presenterProfile)) } |
    ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }
}

Stop-Show
if ($Stop) { Write-Host "Stopped the show. Barnaby is still running."; return }

if (-not (Test-Path $python)) { throw "No $python. Run scripts\setup.ps1 first." }
$held = Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue
if ($held) { throw ":$Port is in use by PID $($held[0].OwningProcess). Stop it or pass -Port." }

New-Item -ItemType Directory -Force $run | Out-Null
$logOut = Join-Path $run "show.out.log"; $logErr = Join-Path $run "show.err.log"
$proc = Start-Process -FilePath $python -ArgumentList @("-u", "`"$server`"", $Port) -WindowStyle Hidden -PassThru `
  -RedirectStandardOutput $logOut -RedirectStandardError $logErr
Set-Content -Path $pidFile -Value $proc.Id -NoNewline

$ok = $false
for ($i = 0; $i -lt 40; $i++) {
  Start-Sleep -Milliseconds 250
  try { Invoke-WebRequest "http://127.0.0.1:$Port/api/now" -UseBasicParsing -TimeoutSec 2 | Out-Null; $ok = $true; break } catch { }
}
if (-not $ok) { Get-Content $logErr -ErrorAction SilentlyContinue | Select-Object -Last 20; throw "The show server didn't start (logs in $run)." }

try { Invoke-WebRequest "http://127.0.0.1:8700/api/state" -UseBasicParsing -TimeoutSec 2 | Out-Null }
catch { Write-Warning "Barnaby isn't answering at http://127.0.0.1:8700. Start him (serve); this script doesn't." }

$showUrl = "http://127.0.0.1:$Port/video/show/show.html"
$presenterUrl = "http://127.0.0.1:$Port/presenter"
if (($Browser -or $Window -or $Default) -and -not $NoBrowser) {   # opening windows is opt-in: your own browser has the mic allowed
  if (-not $chrome) { throw "Chrome not found; open $showUrl and $presenterUrl yourself." }
  if ($Default) {
    # your everyday Chrome, as it is: new windows in it (a running Chrome takes them over; flags that need a fresh
    # browser, such as autoplay or kiosk, would be ignored, so none are passed)
    Start-Process -FilePath $chrome -ArgumentList @("--new-window", $showUrl) | Out-Null
    Start-Sleep -Milliseconds 600
    Start-Process -FilePath $chrome -ArgumentList @("--new-window", $presenterUrl) | Out-Null
  } else {
    $common = @("--no-first-run", "--no-default-browser-check", "--disable-session-crashed-bubble", "--disable-infobars", "--disable-features=Translate")
    $showArgs = @("--user-data-dir=`"$showProfile`"", "--autoplay-policy=no-user-gesture-required") + $common
    $showArgs += $(if ($Window) { @("--new-window", "--window-size=1600,900") } else { @("--kiosk") })
    Start-Process -FilePath $chrome -ArgumentList ($showArgs + $showUrl) | Out-Null
    $presenterArgs = @("--user-data-dir=`"$presenterProfile`"", "--app=$presenterUrl", "--window-size=1280,860") + $common
    Start-Process -FilePath $chrome -ArgumentList $presenterArgs | Out-Null
  }
}

Write-Host ""
Write-Host "Show:      $showUrl"
Write-Host "Presenter: $presenterUrl   <- drag this window to monitor 2"
Write-Host "Keys (presenter view): Right, PageDown or Enter: next. Left or PageUp: back. B: blank. R: reset the timer."
Write-Host "Keys (show): next, back and B as above, and F for full screen. While a live view has focus, keys go to Barnaby"
Write-Host "      (Space is his hold-to-talk); click the show's bottom edge to give them back, or use the presenter view."
if ($Default -and -not $NoBrowser) {
  Write-Host "Everyday Chrome: click the show once to arm its sound, then F for full screen. Share its tab in Meet."
}
Write-Host "Stop:      .\scripts\show.ps1 -Stop$(if ($Default) { '   (the two windows in your Chrome stay: close them yourself)' })"
