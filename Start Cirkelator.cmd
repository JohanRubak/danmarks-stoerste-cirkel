@echo off
title Cirkelator
cd /d "%~dp0"
if not exist "local\start.cmd" goto unpack
rem /k keeps the window open whatever happens, so that an error can be read.
cmd /k local\start.cmd
exit
:unpack
echo.
echo   Zip-filen skal pakkes ud. Brug "Udpak alle" i Windows,
echo   og start filen igen fra den nye mappe.
echo.
pause
exit
