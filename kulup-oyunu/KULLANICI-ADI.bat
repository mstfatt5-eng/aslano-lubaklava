@echo off
chcp 65001 >nul
title TikTok kullanici adini degistir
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
:sor
echo.
set "KADI="
set /p KADI= Yeni TikTok kullanici adin (@ olmadan): 
if not defined KADI goto sor
node ayar-yaz.js "%KADI%"
if errorlevel 1 goto sor
echo  Oyun aciksa BASLAT.bat penceresini kapatip yeniden calistir.
pause
