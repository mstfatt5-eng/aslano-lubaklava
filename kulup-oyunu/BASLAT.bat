@echo off
chcp 65001 >nul
title Gece Kulubu Temizligi - SUNUCU (bu pencereyi kapatma)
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
findstr /c:"BURAYA_TIKTOK" ayarlar.json >nul && call :kullanici_sor
rem Oyun penceresini ayri olarak ac (sunucu hazir olunca kendisi acilir)
start "Oyun penceresi" /min cmd /c call "%~dp0OYUN-PENCERESI.bat" bekle
:dongu
node sunucu.js
echo Sunucu kapandi, 5 saniye sonra yeniden baslatiliyor... (kapatmak icin bu pencereyi kapat)
timeout /t 5 >nul
goto dongu

:kullanici_sor
echo.
echo  ==============================================================
echo   ILK KURULUM: TikTok kullanici adin gerekiyor
echo   (profilindeki @ isareti olmadan, ornek: ahmet.yilmaz34)
echo  ==============================================================
echo.
set "KADI="
set /p KADI= TikTok kullanici adin: 
if not defined KADI goto kullanici_sor
node ayar-yaz.js "%KADI%"
if errorlevel 1 goto kullanici_sor
goto :eof
