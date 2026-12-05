@echo off
cd /d "%~dp0"
powershell -NoProfile -ExecutionPolicy Bypass -Command ^
  "$existing = Get-NetTCPConnection -LocalPort 3000 -State Listen -ErrorAction SilentlyContinue; " ^
  "if ($existing) { Write-Host 'MrBeast OmniChat is already running on http://localhost:3000 (PID:' $existing.OwningProcess ')'; exit 0 } " ^
  "$proc = Start-Process -FilePath 'node' -ArgumentList 'src/server.js' -WorkingDirectory '%~dp0' -WindowStyle Hidden -RedirectStandardOutput '%~dp0server.log' -RedirectStandardError '%~dp0server.err.log' -PassThru; " ^
  "Set-Content -Path '%~dp0server.pid' -Value $proc.Id; " ^
  "Write-Host 'Started MrBeast OmniChat in background at http://localhost:3000 (PID:' $proc.Id ')'"
