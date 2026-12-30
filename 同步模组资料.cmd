@echo off
setlocal
cd /d "%~dp0"
chcp 65001 >nul
if exist "D:\Application\Anaconda\python.exe" (
    "D:\Application\Anaconda\python.exe" -B -X utf8 "tools\build.py"
) else (
    py -3 -B -X utf8 "tools\build.py"
)
if errorlevel 1 (
    echo Refresh failed. Check Python, Pillow, Lua 5.1 and Git.
) else (
    echo Catalog updated. Reload the studio.
)
pause
