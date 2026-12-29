@echo off
rem Called by "Start Cirkelator.cmd" in the folder above. Avoid ( ) blocks here: a stray bracket in a text ends them.
setlocal
set "V=v22.24.0"
set "ARCH=win-x64"
set "SUM=f691be7921d1e32d13307f3ed4ef16958d2ea36b69586c5a51043cbd220ca825"
if /i "%PROCESSOR_ARCHITECTURE%"=="ARM64" set "ARCH=win-arm64"
if /i "%PROCESSOR_ARCHITECTURE%"=="ARM64" set "SUM=9f698fb1ce34f5441dda74f36bc1cc3a8ccc0b602117db17fc6c96544d6ed0ac"
if not exist "my-data" mkdir "my-data"
if exist "my-data\node.exe" goto run
echo.
echo   Henter Node.js fra nodejs.org, ca. 85 MB. Det sker kun denne ene gang.
echo.
curl.exe -fL --retry 3 -o "my-data\node.part" "https://nodejs.org/dist/%V%/%ARCH%/node.exe"
if errorlevel 1 goto failed
certutil -hashfile "my-data\node.part" SHA256 | findstr /i "%SUM%" >nul
if errorlevel 1 goto failed
move /y "my-data\node.part" "my-data\node.exe" >nul
:run
"my-data\node.exe" "local\local.js"
echo.
echo   Cirkelator er stoppet. Send et billede af dette vindue, hvis det var en fejl.
echo.
pause
exit
:failed
if exist "my-data\node.part" del "my-data\node.part"
echo.
echo   Det lykkedes ikke at hente Node.js. Tjek internettet, og start igen.
echo   Send et billede af dette vindue, hvis det sker igen.
echo.
pause
exit
