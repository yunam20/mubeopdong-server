@echo off
chcp 65001 >nul
cd /d "%~dp0"
title 무법동 서버
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js 가 없습니다. https://nodejs.org 에서 받아 깐 뒤 다시 켜세요.
  pause
  exit /b 1
)
node tools\host.mjs %*
pause
