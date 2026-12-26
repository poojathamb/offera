param([string]$ServerPath)
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$cache = Join-Path $root '.local/redis-runtime'
if (-not $ServerPath -and (Test-Path (Join-Path $root '.local/redis/memurai.exe'))) {
  $ServerPath = Join-Path $root '.local/redis/memurai.exe'
}
if (-not $ServerPath) {
  $command = Get-Command redis-server,memurai -ErrorAction SilentlyContinue | Select-Object -First 1
  if ($command) { $ServerPath = $command.Source }
}
if (-not $ServerPath -or -not (Test-Path -LiteralPath $ServerPath)) {
  throw 'Install Redis or Memurai for development, or pass -ServerPath to its executable.'
}
if (Get-NetTCPConnection -LocalPort 6379 -State Listen -ErrorAction SilentlyContinue) {
  throw 'Port 6379 is already in use. Check the existing service before starting another.'
}
New-Item -ItemType Directory -Force -Path $cache | Out-Null
$config = Join-Path $cache 'local.conf'
[IO.File]::WriteAllText($config, "bind 127.0.0.1`r`nport 6379`r`nprotected-mode yes`r`nsave `"`"`r`nappendonly no`r`n")
$process = Start-Process -FilePath $ServerPath -ArgumentList "`"$config`"" -WorkingDirectory $cache -WindowStyle Hidden -RedirectStandardOutput (Join-Path $cache 'server.log') -RedirectStandardError (Join-Path $cache 'server-error.log') -PassThru
Start-Sleep -Seconds 2
if ($process.HasExited) { throw "Redis-compatible server exited. See $cache\server-error.log." }
Write-Output "Local Redis-compatible server started on 127.0.0.1:6379 (PID $($process.Id))."
