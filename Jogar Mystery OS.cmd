@echo off
chcp 65001 >nul
title Mystery OS
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 (
  echo O Node.js não foi encontrado. Instale a versão LTS em https://nodejs.org e tente de novo.
  pause
  exit /b 1
)

if not exist "node_modules\vite" (
  echo Preparando o jogo pela primeira vez. Isso precisa de internet.
  call npm ci
  if errorlevel 1 goto failed
)

echo Mantenha esta janela aberta enquanto joga. Para sair, feche-a.
call npm run play -- --open
if errorlevel 1 goto failed
exit /b 0

:failed
echo.
echo O Mystery OS não foi iniciado. Leia a mensagem acima.
pause
exit /b 1
