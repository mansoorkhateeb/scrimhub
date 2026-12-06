@echo off
setlocal EnableExtensions
title ScrimHub launcher

rem ============================================================
rem  ScrimHub - start everything after a reboot
rem    1. PostgreSQL  (Windows service, normally auto-starts)
rem    2. Backend     (Tomcat 9 in its own window, env from .env)
rem    3. Frontend    (Next.js dev server in its own window)
rem  Close the "ScrimHub backend" / "ScrimHub frontend" windows to stop.
rem ============================================================

set "ROOT=%~dp0"
if "%ROOT:~-1%"=="\" set "ROOT=%ROOT:~0,-1%"

rem ---- Paths: change these if Java or Tomcat are installed elsewhere ----
set "JAVA_HOME=C:\Program Files\Eclipse Adoptium\jdk-25.0.5.10002-hotspot"
set "CATALINA_HOME=C:\Program Files\Apache Software Foundation\Tomcat 9.0"
set "CATALINA_BASE=%CATALINA_HOME%"
set "PG_SERVICE=postgresql-x64-17"
set "HEALTH_URL=http://localhost:8080/scrimhub/api/health"
set "APP_URL=http://localhost:3000"

echo.
echo  ===== ScrimHub launcher =====
echo.

rem ---- Sanity checks ----
if not exist "%ROOT%\.env" (
  echo [X] Missing "%ROOT%\.env". Copy .env.example to .env and fill in the database settings.
  goto :fail
)
if not exist "%JAVA_HOME%\bin\java.exe" (
  echo [X] Java not found at "%JAVA_HOME%". Edit JAVA_HOME at the top of run.bat.
  goto :fail
)
if not exist "%CATALINA_HOME%\bin\catalina.bat" (
  echo [X] Tomcat not found at "%CATALINA_HOME%". Edit CATALINA_HOME at the top of run.bat.
  goto :fail
)
where npm >nul 2>nul || (
  echo [X] npm not found. Install Node.js 20+ and reopen this window.
  goto :fail
)

rem ---- Load .env into this process (child windows inherit it). Lines starting with # are ignored. ----
for /f "usebackq eol=# tokens=1,* delims==" %%A in ("%ROOT%\.env") do set "%%A=%%B"

rem ---- 1. PostgreSQL ----
sc query "%PG_SERVICE%" | find "RUNNING" >nul
if errorlevel 1 (
  echo [..] PostgreSQL service "%PG_SERVICE%" is not running. Trying to start it...
  net start "%PG_SERVICE%" >nul 2>nul
  sc query "%PG_SERVICE%" | find "RUNNING" >nul
  if errorlevel 1 (
    echo [X] Could not start PostgreSQL. Right-click run.bat and choose "Run as administrator",
    echo     or start the "%PG_SERVICE%" service from services.msc.
    goto :fail
  )
)
echo [OK] PostgreSQL is running.

rem ---- 2. Backend (Tomcat) ----
netstat -ano | find ":8080 " | find "LISTENING" >nul
if not errorlevel 1 (
  echo [OK] Something is already listening on port 8080 - assuming the backend is up.
) else (
  echo [..] Starting backend ^(Tomcat^) in a new window...
  start "ScrimHub backend" /D "%CATALINA_HOME%" cmd /k call "%CATALINA_HOME%\bin\catalina.bat" run
)

echo [..] Waiting for the backend health check...
set /a TRIES=0
:wait_backend
curl -s -o nul -w "%%{http_code}" "%HEALTH_URL%" 2>nul | find "200" >nul
if not errorlevel 1 goto :backend_ready
set /a TRIES+=1
if %TRIES% GEQ 60 (
  echo [!] Backend did not answer at %HEALTH_URL% after 2 minutes.
  echo     Check the "ScrimHub backend" window for errors. Continuing with the frontend anyway.
  goto :start_frontend
)
timeout /t 2 /nobreak >nul
goto :wait_backend
:backend_ready
echo [OK] Backend is healthy: %HEALTH_URL%

rem ---- 3. Frontend (Next.js) ----
:start_frontend
netstat -ano | find ":3000 " | find "LISTENING" >nul
if not errorlevel 1 (
  echo [OK] Something is already listening on port 3000 - assuming the frontend is up.
  goto :open
)
if not exist "%ROOT%\frontend\node_modules" (
  echo [..] Installing frontend dependencies ^(first run only^)...
  pushd "%ROOT%\frontend"
  call npm install || (popd & echo [X] npm install failed. & goto :fail)
  popd
)
echo [..] Starting frontend ^(Next.js^) in a new window...
start "ScrimHub frontend" /D "%ROOT%\frontend" cmd /k npm run dev -- --hostname 127.0.0.1

echo [..] Waiting for the frontend...
set /a TRIES=0
:wait_frontend
curl -s -o nul "%APP_URL%" 2>nul && goto :open
set /a TRIES+=1
if %TRIES% GEQ 45 goto :open
timeout /t 2 /nobreak >nul
goto :wait_frontend

:open
echo [OK] Opening %APP_URL%
start "" "%APP_URL%"
echo.
echo  ScrimHub is running.
echo    App:     %APP_URL%
echo    Backend: %HEALTH_URL%
echo  To stop it, close the "ScrimHub backend" and "ScrimHub frontend" windows.
echo.
pause
exit /b 0

:fail
echo.
pause
exit /b 1
