@echo off
setlocal
cd /d "%~dp0"
if exist "serve.cjs" (
  node serve.cjs --open
) else (
  if not exist "Builds\UnityWeb\index.html" call npm run build
  if not exist "Builds\UnityWeb\index.html" exit /b 1
  node scripts\serve.cjs --open
)
if errorlevel 1 pause
