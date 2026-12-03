@echo off
rem Oyunu TikTok LIVE Studio'nun "Pencere yakalama" ozelligi icin cercevesiz, dikey bir pencerede acar.
cd /d "%~dp0"
set "ADRES=http://localhost:3000/?pencere=1"
rem Sunucu hazir olana kadar bekle (en fazla 60 sn)
set /a SAY=0
:bekle
curl -s -o nul "http://localhost:3000/ayarlar" 2>nul && goto hazir
set /a SAY+=1
if %SAY% GEQ 60 (
  echo Oyun sunucusu acik degil. Once BASLAT.bat dosyasini calistir.
  if not "%1"=="bekle" pause
  exit /b
)
timeout /t 1 >nul
goto bekle
:hazir
rem Ekran yuksekligine gore 9:16 pencere boyutu
set "H="
for /f %%h in ('powershell -NoProfile -Command "Add-Type -AssemblyName System.Windows.Forms; [System.Windows.Forms.Screen]::PrimaryScreen.WorkingArea.Height"') do set "H=%%h"
if not defined H set "H=1040"
set /a W=(H-32)*9/16+2
rem Tarayiciyi bul: once Edge, yoksa Chrome
set "TARAYICI="
if exist "%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe" set "TARAYICI=%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe"
if not defined TARAYICI if exist "%ProgramFiles%\Microsoft\Edge\Application\msedge.exe" set "TARAYICI=%ProgramFiles%\Microsoft\Edge\Application\msedge.exe"
if not defined TARAYICI if exist "%ProgramFiles%\Google\Chrome\Application\chrome.exe" set "TARAYICI=%ProgramFiles%\Google\Chrome\Application\chrome.exe"
if not defined TARAYICI if exist "%LocalAppData%\Google\Chrome\Application\chrome.exe" set "TARAYICI=%LocalAppData%\Google\Chrome\Application\chrome.exe"
if not defined TARAYICI (
  start "" "%ADRES%"
  exit /b
)
rem Ayri profil: pencere boyutu her seferinde dogru gelsin. Arkada kalsa da oyun yavaslamasin.
start "" "%TARAYICI%" --app="%ADRES%" --window-size=%W%,%H% --window-position=0,0 --user-data-dir="%LocalAppData%\GeceKulubuOyun" --no-first-run --no-default-browser-check --autoplay-policy=no-user-gesture-required --disable-background-timer-throttling --disable-renderer-backgrounding --disable-backgrounding-occluded-windows --disable-features=CalculateNativeWinOcclusion
