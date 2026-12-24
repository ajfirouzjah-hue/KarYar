@echo off
setlocal EnableDelayedExpansion
rem ===========================================================================
rem  KarYar - desktop launcher
rem  Opens the single-file app in its own window (no browser toolbar),
rem  using the SAME browser profile, so your data stays in one place.
rem  Nothing is installed and nothing is sent to the internet.
rem ===========================================================================

set "HERE=%~dp0"
set "APP=%HERE%KarYar.html"

if not exist "%APP%" (
  echo [KarYar] KarYar.html was not found next to this launcher.
  echo          Keep both files in the same folder.
  pause
  exit /b 1
)

set "URL=file:///%APP:\=/%"

set "BROWSER="
if exist "%ProgramFiles%\Google\Chrome\Application\chrome.exe" set "BROWSER=%ProgramFiles%\Google\Chrome\Application\chrome.exe"
if not defined BROWSER if exist "%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe" set "BROWSER=%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe"
if not defined BROWSER if exist "%LocalAppData%\Google\Chrome\Application\chrome.exe" set "BROWSER=%LocalAppData%\Google\Chrome\Application\chrome.exe"
if not defined BROWSER if exist "%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe" set "BROWSER=%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe"
if not defined BROWSER if exist "%ProgramFiles%\Microsoft\Edge\Application\msedge.exe" set "BROWSER=%ProgramFiles%\Microsoft\Edge\Application\msedge.exe"

if not defined BROWSER (
  echo [KarYar] Chrome or Edge was not found. Opening with the default browser instead.
  start "" "%APP%"
  exit /b 0
)

if defined KARYAR_DRYRUN (
  echo BROWSER=%BROWSER%
  echo URL=%URL%
  exit /b 0
)

start "" "%BROWSER%" --app="%URL%" --window-size=1500,960 --allow-file-access-from-files
exit /b 0
