# Run from the repo root in PowerShell 7 after the standard WebView2 smoke test.
# Only sample the example process and its own WebView2 children.
$ErrorActionPreference = 'Stop'
$exe = Resolve-Path 'src-tauri/target/debug/examples/webview_smoke.exe'
$log = [IO.Path]::GetTempFileName()
$before = $env:MELO_SNOW_TEST
try {
    $env:MELO_SNOW_TEST = '1'
    $app = Start-Process -FilePath $exe -WindowStyle Hidden -RedirectStandardOutput $log -PassThru
    $last = ''
    while (!$app.HasExited) {
        Start-Sleep -Milliseconds 100
        $name = Get-Content $log | Select-Object -Last 1
        if (!$name -or $name -notlike 'PHASE *' -or $name -eq $last) { continue }
        $last = $name
        $ids = @($app.Id)
        $views = Get-Process msedgewebview2 -ErrorAction SilentlyContinue
        for ($i = 0; $i -lt 3; $i++) {
            $ids += @($views | Where-Object {
                $_.Parent.Id -in $ids -and $_.Id -notin $ids
            } | Select-Object -ExpandProperty Id)
        }
        $cpu = (Get-Process -Id $ids | Measure-Object CPU -Sum).Sum
        $timer = [Diagnostics.Stopwatch]::StartNew()
        Start-Sleep -Milliseconds 3000
        $processes = Get-Process -Id $ids
        $delta = ($processes | Measure-Object CPU -Sum).Sum - $cpu
        $pct = 100 * $delta / $timer.Elapsed.TotalSeconds / [Environment]::ProcessorCount
        [pscustomobject]@{
            Phase = $name
            Processes = $ids.Count
            CPUPercent = [Math]::Round($pct, 2)
            WorkingSetMiB = [Math]::Round(($processes | Measure-Object WorkingSet64 -Sum).Sum / 1MB, 1)
        }
    }
    $result = Get-Content $log | Select-Object -Last 1
    Write-Output $result
    if ($app.ExitCode -ne 0 -or $result -notlike 'MELO_SMOKE *') { throw 'Snow test failed' }
} finally {
    $env:MELO_SNOW_TEST = $before
    Remove-Item -LiteralPath $log -ErrorAction SilentlyContinue
}
