@echo off
setlocal
rem ===========================================================================
rem  KarYar - uninstaller (removes app files + shortcuts; browser data stays)
rem ===========================================================================
if "%~1"=="--go" goto :go
copy /Y "%~f0" "%TEMP%\karyar-uninstall.cmd" >nul
start "" cmd /c "%TEMP%\karyar-uninstall.cmd" --go
exit /b 0

:go
timeout /t 2 /nobreak >nul
set "DEST=%LOCALAPPDATA%\Programs\KarYar"
del /Q "%USERPROFILE%\Desktop\KarYar.lnk" >nul 2>&1
del /Q "%APPDATA%\Microsoft\Windows\Start Menu\Programs\KarYar.lnk" >nul 2>&1
reg delete "HKCU\Software\Microsoft\Windows\CurrentVersion\Uninstall\KarYar" /f >nul 2>&1
if exist "%DEST%" rd /s /q "%DEST%" >nul 2>&1
del /Q "%TEMP%\karyar-uninstall.cmd" >nul 2>&1
exit /b 0
