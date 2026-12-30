@echo off
setlocal
cd /d "%~dp0"
if exist "D:\Application\Anaconda\pythonw.exe" (
    start "" "D:\Application\Anaconda\pythonw.exe" -B -X utf8 "tools\serve.py"
    exit /b
)
where py >nul 2>nul
if not errorlevel 1 (
    start "" /min py -3 -B -X utf8 "tools\serve.py"
    exit /b
)
start "" "index.html"
