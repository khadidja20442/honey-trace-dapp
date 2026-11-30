@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js was not found. Install Node.js LTS, then reopen this window.
  pause
  exit /b 1
)
node "%~dp0scripts\start-local.cjs"
set "launcher_status=%errorlevel%"
echo.
pause
exit /b %launcher_status%

