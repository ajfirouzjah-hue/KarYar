@echo off
setlocal EnableDelayedExpansion
rem ===========================================================================
rem  KarYar - installer (run by the self-extracting Setup.exe)
rem  Installs to %LOCALAPPDATA%\Programs\KarYar (no admin rights needed)
rem ===========================================================================
set "SRC=%~dp0"
set "DEST=%LOCALAPPDATA%\Programs\KarYar"
set "VER=2.3.0"

echo.
echo  Installing KarYar %VER% ...
if not exist "%DEST%" mkdir "%DEST%" >nul 2>&1

for %%F in (KarYar.html KarYar.bat uninstall.cmd README.txt karyar.ico) do (
  if exist "%SRC%%%F" copy /Y "%SRC%%%F" "%DEST%\" >nul
)

rem ---- shortcuts (Desktop + Start Menu) via WScript.Shell ----
powershell -NoProfile -ExecutionPolicy Bypass -Command ^
  "$w=New-Object -ComObject WScript.Shell;" ^
  "$dest=Join-Path $env:LOCALAPPDATA 'Programs\KarYar';" ^
  "$lnk=$w.CreateShortcut((Join-Path ([Environment]::GetFolderPath('Desktop')) 'KarYar.lnk'));" ^
  "$lnk.TargetPath=(Join-Path $dest 'KarYar.bat');" ^
  "$lnk.WorkingDirectory=$dest;" ^
  "$lnk.IconLocation=(Join-Path $dest 'karyar.ico');" ^
  "$lnk.Description='KarYar - portable work manager';" ^
  "$lnk.Save();" ^
  "$sm=Join-Path ([Environment]::GetFolderPath('Programs')) 'KarYar.lnk';" ^
  "$l2=$w.CreateShortcut($sm);" ^
  "$l2.TargetPath=(Join-Path $dest 'KarYar.bat');" ^
  "$l2.WorkingDirectory=$dest;" ^
  "$l2.IconLocation=(Join-Path $dest 'karyar.ico');" ^
  "$l2.Description='KarYar - portable work manager';" ^
  "$l2.Save();"

rem ---- Add/Remove Programs entry (current user) ----
reg add "HKCU\Software\Microsoft\Windows\CurrentVersion\Uninstall\KarYar" /v DisplayName /d "KarYar" /f >nul
reg add "HKCU\Software\Microsoft\Windows\CurrentVersion\Uninstall\KarYar" /v DisplayVersion /d "%VER%" /f >nul
reg add "HKCU\Software\Microsoft\Windows\CurrentVersion\Uninstall\KarYar" /v Publisher /d "KarYar" /f >nul
reg add "HKCU\Software\Microsoft\Windows\CurrentVersion\Uninstall\KarYar" /v InstallLocation /d "%DEST%" /f >nul
reg add "HKCU\Software\Microsoft\Windows\CurrentVersion\Uninstall\KarYar" /v DisplayIcon /d "%DEST%\karyar.ico" /f >nul
reg add "HKCU\Software\Microsoft\Windows\CurrentVersion\Uninstall\KarYar" /v UninstallString /d "\"%DEST%\uninstall.cmd\"" /f >nul
reg add "HKCU\Software\Microsoft\Windows\CurrentVersion\Uninstall\KarYar" /v NoModify /t REG_DWORD /d 1 /f >nul
reg add "HKCU\Software\Microsoft\Windows\CurrentVersion\Uninstall\KarYar" /v NoRepair /t REG_DWORD /d 1 /f >nul

rem ---- launch (skip when KARYAR_NO_LAUNCH is set) ----
if not defined KARYAR_NO_LAUNCH (
  echo  Starting KarYar ...
  start "" "%DEST%\KarYar.bat"
)
echo  Done. KarYar was installed to: %DEST%
exit /b 0
