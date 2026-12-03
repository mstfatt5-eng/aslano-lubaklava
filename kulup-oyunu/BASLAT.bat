@echo off
chcp 65001 >nul
title Gece Kulubu Temizligi
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo.
  echo  Node.js kurulu degil!
  echo  https://nodejs.org adresinden LTS surumunu indirip kur, sonra bu dosyayi tekrar calistir.
  echo.
  pause
  exit /b
)
if not exist node_modules (
  echo Ilk kurulum yapiliyor, bir dakika surebilir...
  call npm install --omit=dev
)
start "" "http://localhost:3000/test.html"
start "" "http://localhost:3000/"
:dongu
node sunucu.js
echo Sunucu kapandi, 5 saniye sonra yeniden baslatiliyor... (kapatmak icin bu pencereyi kapat)
timeout /t 5 >nul
goto dongu
