@echo off
setlocal EnableExtensions
title TestGame Launcher

set "ROOT=%~dp0"
set "PORT=8765"
set "URL=http://127.0.0.1:%PORT%/"

cd /d "%ROOT%"

where node >nul 2>nul
if errorlevel 1 (
  echo Node.js was not found on PATH.
  echo Install Node.js from https://nodejs.org/ and run this file again.
  echo.
  pause
  exit /b 1
)

if not exist "%ROOT%test\serve.cjs" (
  echo Could not find test\serve.cjs next to this launcher.
  echo Keep this .bat file in the TestGame repository root.
  echo.
  pause
  exit /b 1
)

rem If the server is already listening, just open the game.
powershell -NoProfile -Command "try { $c=New-Object Net.Sockets.TcpClient; $c.Connect('127.0.0.1',%PORT%); $c.Close(); exit 0 } catch { exit 1 }" >nul 2>nul
if errorlevel 1 (
  echo Starting TestGame server on port %PORT%...
  start "TestGame Server" cmd /k node "test\serve.cjs" %PORT%
) else (
  echo TestGame server is already running on port %PORT%.
)

rem Wait up to about 20 seconds for the server to answer.
set /a WAIT=0
:wait
powershell -NoProfile -Command "try { $c=New-Object Net.Sockets.TcpClient; $c.Connect('127.0.0.1',%PORT%); $c.Close(); exit 0 } catch { exit 1 }" >nul 2>nul
if not errorlevel 1 goto ready
set /a WAIT+=1
if %WAIT% GEQ 20 goto timeout
ping -n 2 127.0.0.1 >nul
goto wait

:timeout
echo.
echo The server did not start in time.
echo Open a terminal in this folder and run:
echo     node test\serve.cjs %PORT%
echo.
pause
exit /b 1

:ready
echo Opening %URL%
start "" "%URL%"
echo.
echo TestGame is running.
echo Keep the "TestGame Server" window open; close it to stop the server.
ping -n 4 127.0.0.1 >nul
exit /b 0
