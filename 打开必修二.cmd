@echo off
setlocal
powershell.exe -NoProfile -File "%~dp0Open-Fieldbook.ps1" -Volume 2 %*
if errorlevel 1 pause
endlocal
