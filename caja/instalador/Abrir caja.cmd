@echo off
chcp 65001 >nul
title Caja de Ciber - no cierres esta ventana
set "DATA_DIR=%APPDATA%\Ciber Caja"
set "OPEN_BROWSER=1"
"%~dp0node.exe" "%~dp0servidor\main.mjs"
if errorlevel 1 pause
