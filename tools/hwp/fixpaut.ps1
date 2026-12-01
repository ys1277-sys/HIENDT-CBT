# Edit text inside an .hwp without CreateAction / HParameterSet.
#
# Same round-trip as fixrt.ps1, but reads its own job file so the work in
# progress in fixrt.json is left alone.
#
# fixpaut.json : [{ "src": "...hwp", "hml": "...hml" }]
# step 1 (out) : hwp -> hml      step 2 (in) : hml -> hwp
#
# usage: fixpaut.ps1   (reads $env:FIXRT_STEP = 'out' | 'in')
$ErrorActionPreference = 'Continue'
$SP  = Split-Path -Parent $MyInvocation.MyCommand.Path
$log = Join-Path $SP 'fixpaut.log'
function W($m){ Add-Content -LiteralPath $log -Value ("[" + (Get-Date -Format 'HH:mm:ss') + "] " + $m) -Encoding UTF8 }

$step = $env:FIXRT_STEP
if (-not $step) { $step = 'out' }
Add-Content -LiteralPath $log -Value ('=== step ' + $step) -Encoding UTF8

$jobs = Get-Content -Raw -Encoding UTF8 (Join-Path $SP 'fixpaut.json') | ConvertFrom-Json
if ($jobs -isnot [array]) { $jobs = @($jobs) }

$exe = 'C:\Program Files (x86)\Hnc\Office 2018\HOffice100\Bin\Hwp.exe'
$srv = Start-Process -FilePath $exe -ArgumentList '-Automation' -PassThru -WindowStyle Hidden
W ('server pid ' + $srv.Id)
# 8 seconds was not enough on 2026-12-01 - the bind came back
# REGDB_E_CLASSNOTREG while the server was still starting up. 15 works.
Start-Sleep -Seconds 15

$hwp = $null
try {
  $hwp = New-Object -ComObject 'HWPFrame.HwpObject'
  W ('bound, Version = ' + $hwp.Version)

  foreach ($j in $jobs) {
    try {
      if ($step -eq 'out') {
        W ('--- out ' + $j.src)
        $ok = $hwp.Open($j.src, '', '')
        W ('  Open = ' + $ok)
        if (-not $ok) { continue }
        try { W ('  PageCount = ' + $hwp.PageCount) } catch {}
        if (Test-Path -LiteralPath $j.hml) { Remove-Item -LiteralPath $j.hml -Force }
        W ('  SaveAs hml = ' + $hwp.SaveAs($j.hml, 'HWPML2X', ''))
      } else {
        W ('--- in ' + $j.hml)
        $ok = $hwp.Open($j.hml, 'HWPML2X', '')
        W ('  Open = ' + $ok)
        if (-not $ok) { continue }
        try { W ('  PageCount = ' + $hwp.PageCount) } catch {}
        W ('  SaveAs hwp = ' + $hwp.SaveAs($j.src, 'HWP', ''))
      }
      try { $hwp.Clear(1) } catch { W ('  Clear: ' + $_.Exception.Message) }
    } catch { W ('  FAILED: ' + $_.Exception.Message) }
  }
} catch {
  W ('BIND FAILED: ' + $_.Exception.Message)
} finally {
  if ($hwp) { try { $hwp.Quit() } catch {}; try { [void][Runtime.InteropServices.Marshal]::ReleaseComObject($hwp) } catch {} }
  Start-Sleep -Seconds 2
  try { if (-not $srv.HasExited) { $srv.Kill() } } catch {}
}
W 'done'
