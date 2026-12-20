@echo off
chcp 65001 >nul
cd /d "%~dp0"
where python >nul 2>nul
if errorlevel 1 (
  echo Python not found. Install Python 3, or run: node ai-proxy.js
  pause
  exit /b 1
)
python "%~dp0ai-proxy.py"
pause
