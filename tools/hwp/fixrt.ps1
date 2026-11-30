# Edit text inside an .hwp without CreateAction / HParameterSet.
#
# This install does not expose the type library those need
# (TYPE_E_LIBNOTREGISTERED), but Open() and SaveAs() work. So the file is
# round-tripped through Hancom's XML form (HWPML2X / .hml), the text is
# replaced in the XML by Node, and the .hml is saved back as .hwp.
#
# fixrt.json : [{ "src": "...hwp", "hml": "...hml", "find": "...", "repl": "..." }]
# step 1 (out) : hwp -> hml      step 2 (in) : hml -> hwp
#
# usage: fixrt.ps1   (reads $env:FIXRT_STEP = 'out' | 'in')
$ErrorActionPreference = 'Continue'
$SP  = Split-Path -Parent $MyInvocation.MyCommand.Path
$log = Join-Path $SP 'fixrt.log'
function W($m){ Add-Content -LiteralPath $log -Value ("[" + (Get-Date -Format 'HH:mm:ss') + "] " + $m) -Encoding UTF8 }

$step = $env:FIXRT_STEP
if (-not $step) { $step = 'out' }
Add-Content -LiteralPath $log -Value ('=== step ' + $step) -Encoding UTF8

$jobs = Get-Content -Raw -Encoding UTF8 (Join-Path $SP 'fixrt.json') | ConvertFrom-Json
if ($jobs -isnot [array]) { $jobs = @($jobs) }

$exe = 'C:\Program Files (x86)\Hnc\Office 2018\HOffice100\Bin\Hwp.exe'
$srv = Start-Process -FilePath $exe -ArgumentList '-Automation' -PassThru -WindowStyle Hidden
W ('server pid ' + $srv.Id)
Start-Sleep -Seconds 8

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
