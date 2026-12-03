@echo off
rem Test paneli: hediye, takip, begeni vb. olaylari elle denemek icin
curl -s -o nul "http://localhost:3000/ayarlar" 2>nul || (
  echo Oyun sunucusu acik degil. Once BASLAT.bat dosyasini calistir.
  pause
  exit /b
)
start "" "http://localhost:3000/test.html"
