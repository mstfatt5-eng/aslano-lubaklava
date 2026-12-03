# Gece Kulübü Temizliği — Kurulum

TikTok canlı yayınları için otonom bir 3D oyun. İzleyiciler hediye atınca kulüp
dağılır; temizlikçi kendi kendine en yakın kire koşup temizler. Kulüp tertemiz
olunca parti başlar, parti bitince geride çöp kalır ve döngü baştan başlar.
Sabah açıp akşama kadar bırakabilirsin.

## 1. Bir kere yapılacaklar

1. **Node.js kur:** https://nodejs.org → "LTS" sürümünü indir ve kur (hep İleri).
2. Bu klasörü bilgisayarında kalıcı bir yere koy (ör. `C:\KulupOyunu`).
3. **`ayarlar.json`** dosyasını Not Defteri ile aç ve şu satırı değiştir:
   ```
   "tiktokKullaniciAdi": "senin_tiktok_kullanici_adin",
   ```
   (Başında @ olmadan, sadece kullanıcı adı.)

## 2. Her yayında

1. TikTok'ta canlı yayını aç.
2. **`BASLAT.bat`** dosyasına çift tıkla. İki pencere açılır:
   - Oyun ekranı: http://localhost:3000/
   - Test paneli: http://localhost:3000/test.html
3. Siyah pencerede `TikTok yayınına bağlandı` yazısını gör. Yazmıyorsa yayın açık
   olmayabilir; program 30 saniyede bir kendisi tekrar dener.
4. Siyah pencereyi **kapatma**. Oyun onun sayesinde çalışıyor. Çökerse kendini
   yeniden başlatır.

## 3. OBS'ye ekleme

1. OBS'de tuvali dikey yap: **Ayarlar → Video → Temel çözünürlük `1080x1920`**,
   Çıkış çözünürlüğü de `1080x1920`.
2. **Kaynaklar → + → Tarayıcı (Browser)**:
   - ✅ **Yerel dosya** kutusunu işaretle ve bu klasördeki **`OBS.html`** dosyasını seç.
     (OBS, BASLAT.bat'tan önce açılsa bile oyun sunucusu açılınca ekran kendiliğinden gelir.)
   - Genişlik `1080`, Yükseklik `1920`
   - ✅ **Sesi OBS üzerinden kontrol et** (Control audio via OBS) — müzik ve sesin yayına gitmesi için
   - ⬜ "Görünür değilken kaynağı kapat" kutusu **boş** kalsın
3. TikTok LIVE Studio kullanıyorsan: aynı adresi "Bağlantı / Link" kaynağı olarak
   ekle ya da tarayıcıdaki oyun penceresini "Pencere yakalama" ile al.

## 4. Ses kayıtları

`ses-kayitlari/KAYIT-LISTESI.md` içindeki cümleleri kendi sesinle kaydet.
Her cümle ayrı dosya olsun ve dosya adı tablodaki kod olsun (ör. `icki_01.mp3`).
Dosyaları `ses-kayitlari` klasörüne at ve oyun sayfasını yenile.
Kaydı olmayan cümleler sadece altyazı olarak görünür, oyunu bozmaz.

## 5. Oyun nasıl çalışıyor

| Olay | Oyunda olan |
|---|---|
| 🌹 Gül | Piste gül yaprağı yağar |
| 🫰 Parmak Kalp | Temizlikçinin yanına pasta fırlatılır |
| 🍩 Donut | Gökten dev donut düşer |
| 🍵 Çay | Bardan içki seli yayılır |
| 🧴 Parfüm | Robot süpürge gelip yardım eder (30 sn) |
| 🧸 Mishka Ayı | 3 kişilik temizlik ekibi gelir (25 sn) |
| 🦁 100+ elmaslık hediye | Çöp kamyonu kulübe dalar, gönderenin profil fotoğrafı dev LED ekranda çıkar |
| Listede olmayan hediye | Elmas değerine göre konfeti / pasta / içki / kamyon |
| Sohbete `1`–`5` | Temizlikçi o bölgeye gider: 1 bar, 2 DJ, 3 pist, 4 VİP, 5 kapı |
| Her 100 beğeni | 10 saniye TURBO (temizlikçi hızlanır) |
| 1000 beğeni (hedef çubuğu) | Kulüp sihirle temizlenir, DİSKO PARTİSİ başlar, çubuk sıfırlanır |
| Arka arkaya hediyeler | Ekranda KOMBO x3, x4... sayacı |
| Günün en iyileri | Dev LED ekranda ara ara en çok elmas atan 3 kişi (fotoğraflı) görünür. Her gün kendiliğinden sıfırlanır |
| Takip / paylaşım | Teşekkür konuşması |
| Kimse hediye atmazsa | Kulüp ara ara kendiliğinden kirlenir, temizlikçi "beğenip paylaşın" der |

Bütün bunlar **`ayarlar.json`** içinden değiştirilebilir: hediye isimleri, büyük
hediye eşiği, parti süresi, konuşma aralıkları, müzik sesi, beğeni hedefi
(`"begeniHedefi"`, kapatmak için `0`).

### Görüntü kalitesi

`ayarlar.json` içindeki `"kalite"` satırı:

- `"yuksek"` — yansıyan zemin, keskin gölgeler (RTX 3050 için önerilen)
- `"orta"` — yansıma kapalı, daha hafif
- `"dusuk"` — gölgeler de kapalı, eski bilgisayarlar için

Oyun bilgisayarın zorlandığını fark ederse (uzun süre akıcı değilse) çözünürlüğü
kendisi biraz düşürür.

## 6. Sorun giderme

- **Bir hediye yanlış etki yapıyor ya da konfeti çıkarıyor:** Siyah pencerede gelen
  hediyenin TikTok'taki gerçek adı yazar (ör. `🎁 Ayşe → Tea x1`). O adı
  `ayarlar.json` içinde ilgili hediyenin `isimler` listesine ekle.
- **TikTok'a hiç bağlanamıyor:** Bağlantı için ücretsiz bir aracı servis (Euler
  Stream) kullanılıyor. Çok sık "bağlanılamadı" görürsen eulerstream.com'dan
  ücretsiz bir API anahtarı al ve `ayarlar.json` içinde `"eulerApiKey"` alanına yaz.
- **Tarayıcıda ses yok:** Ekrana bir kere tıkla (tarayıcılar bunu ister). OBS'de
  gerekmez.
- **Klavyeyle test:** `http://localhost:3000/?test=1` adresinde 1–8 tuşları hediye,
  `f` takip, `s` paylaşım, `l` beğeni, `q`–`t` sohbet komutu, `p` partiyi tetikler.

## Bilmen gerekenler

- TikTok'un resmi bir hediye okuma hizmeti yok. Bu oyun gayriresmi bir kütüphane
  (tiktok-live-connector) kullanıyor; TikTok bir şeyi değiştirirse bağlantı geçici
  olarak bozulabilir. Bozulursa `npm update` ile kütüphane güncellenir.
- Başında kimse olmayan, sürekli tekrar eden yayınları TikTok bazen kısıtlayabiliyor.
  Arada bir yayına bakıp sohbete cevap vermen bu riski azaltır.
- Müzik ve efekt seslerinin hepsi kodla üretiliyor; telif sorunu yok.
- 3D karakter ve nesne modelleri Kenney (kenney.nl) imzalı, CC0 lisanslı; ticari
  kullanım serbest. Yazı tipleri (Bungee, Rubik) SIL Open Font License ile ücretsiz;
  lisans metinleri `public/fontlar` klasöründe.
- Günün skor tablosu `gunluk-skor.json` dosyasında tutulur; silersen tablo sıfırlanır.
