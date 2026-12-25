@echo off
title Fatoortak Bi Eidak - Local Launcher
cd /d "%~dp0"
echo Starting Fatoortak Bi Eidak on http://127.0.0.1:4173 ...
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0start-windows.ps1"
pause
