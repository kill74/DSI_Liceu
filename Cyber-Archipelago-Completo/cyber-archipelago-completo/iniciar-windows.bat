@echo off
cd /d "%~dp0"
where node >nul 2>nul || (echo Instala o Node.js 20 ou superior. & pause & exit /b 1)
if defined PORT (echo Abre http://localhost:%PORT% no navegador.) else (echo Abre http://localhost:3000 no navegador.)
node server/index.js
pause
