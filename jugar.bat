@echo off
rem Abre MAREA ROJA en el navegador. Cierra esta ventana para apagar el juego.
cd /d "%~dp0"
set "PATH=%PATH%;%ProgramFiles%\nodejs"
curl -s -o nul --max-time 2 http://localhost:8322/
if not errorlevel 1 (
  start "" http://localhost:8322/
  exit /b
)
if not exist node_modules call npm install
if not exist dist call npm run build
call npx vite preview --open
if errorlevel 1 pause