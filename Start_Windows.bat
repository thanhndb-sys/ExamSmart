@echo off
cd /d "%~dp0"
where py >nul 2>&1
if %errorlevel% equ 0 (
  start "ExamSmart" http://localhost:8000
  py -3 -m http.server 8000 --bind 127.0.0.1
) else (
  start "ExamSmart" http://localhost:8000
  python -m http.server 8000 --bind 127.0.0.1
)
pause
