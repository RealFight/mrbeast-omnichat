@echo off
cd /d "%~dp0"
powershell -NoProfile -ExecutionPolicy Bypass -Command ^
  "if (Test-Path '%~dp0server.pid') { " ^
  "  $pidVal = Get-Content '%~dp0server.pid'; " ^
  "  Stop-Process -Id $pidVal -Force -ErrorAction SilentlyContinue; " ^
  "  Remove-Item '%~dp0server.pid' -ErrorAction SilentlyContinue; " ^
  "  Write-Host 'Stopped background server (PID:' $pidVal ')'; " ^
  "} else { " ^
  "  $conn = Get-NetTCPConnection -LocalPort 3000 -State Listen -ErrorAction SilentlyContinue; " ^
  "  if ($conn) { Stop-Process -Id $conn.OwningProcess -Force; Write-Host 'Stopped process on port 3000 (PID:' $conn.OwningProcess ')' } " ^
  "  else { Write-Host 'No server running on port 3000.' } " ^
  "}"
