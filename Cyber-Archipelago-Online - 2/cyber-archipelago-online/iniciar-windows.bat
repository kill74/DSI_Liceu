@echo off
cd /d "%~dp0"
where node >nul 2>nul || (echo Instala o Node.js 20 ou superior. & pause & exit /b 1)
if not defined TEACHER_CODE set /p TEACHER_CODE=Código de professor: 
echo Abre http://localhost:3000 no navegador.
node server/index.js
pause
