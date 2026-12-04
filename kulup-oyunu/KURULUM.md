# Gece Kulübü Temizliği — Kurulum

TikTok canlı yayınları için otonom bir 3D oyun. İzleyiciler hediye atınca kulüp
dağılır; temizlikçi kendi kendine en yakın kire koşup temizler. Kulüp tertemiz
olunca parti başlar, parti bitince geride çöp kalır ve döngü baştan başlar.
Sabah açıp akşama kadar bırakabilirsin.

## 1. Bir kere yapılacaklar

1. **Node.js kur:** https://nodejs.org → "LTS" sürümünü indir ve kur (hep İleri).
2. Bu klasörü bilgisayarında kalıcı bir yere koy (ör. `C:\KulupOyunu`).
3. **`BASLAT.bat`** dosyasına çift tıkla. İlk seferde TikTok kullanıcı adını sorar
   (@ olmadan yaz, Enter'a bas); bir kere kaydeder, bir daha sormaz.
   Değiştirmek istersen: **`KULLANICI-ADI.bat`**.

## 2. Yayına giriş sırası (TikTok LIVE Studio)

1. **`BASLAT.bat`** → siyah sunucu penceresi açılır, birkaç saniye sonra oyun
   kendi dikey penceresinde açılır. Siyah pencereyi **kapatma** (küçültebilirsin).
2. **TikTok LIVE Studio**'yu aç → Kaynak ekle → **Pencere yakalama** →
   listeden **"Gece Kulübü Temizliği"** penceresini seç. Kaynağı dikey sahneye tam
   oturt (köşeden sürükleyerek tüm ekranı kaplasın).
3. Ses için: LIVE Studio'da masaüstü/uygulama sesi açık olsun (müzik ve konuşmalar
   oyun penceresinden gelir).
4. LIVE Studio'da **Yayına başla**.
5. Siyah pencerede **"TikTok yayınına bağlandı"** yazısını bekle (yayın açıldıktan
   sonra en fazla ~30 sn). Bağlanınca oyunun altındaki turuncu yazı kaybolur.
6. Yayın bitince: LIVE Studio'da yayını bitir, sonra oyun penceresini ve siyah
   pencereyi kapat.

İpuçları:
- Oyun penceresini yanlışlıkla kapatırsan **`OYUN-PENCERESI.bat`** ile tekrar aç.
- Oyun penceresinin üstüne başka pencere gelse de oyun çalışmaya devam eder;
  yine de küçültme (simge durumuna alma), yoksa yakalama siyah görünebilir.
- Hediyeleri elle denemek için **`TEST.bat`** (test paneli açılır). Yayında
  denersen izleyiciler de görür.

## 3. OBS ile yayın (isteğe bağlı)

OBS kullanırsan: tuval `1080x1920`, **Kaynaklar → + → Tarayıcı** → ✅ Yerel dosya →
bu klasördeki **`OBS.html`**, genişlik `1080`, yükseklik `1920`,
✅ "Sesi OBS üzerinden kontrol et". Bu durumda oyun penceresine gerek yok.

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
| Takip / paylaşım | Havai fişek + teşekkür konuşması |
| Kimse hediye atmazsa | 10–20 sn'de bir kulüpte bir olay olur: dağınık müşteri gelir, barda bardaklar devrilir, balon patlar, rüzgâr çöp getirir, tavandan süs dökülür |
| Her beğeni | Sağ alttan kalpler süzülür |

### Hediye atanlar için

| Özellik | Ne olur |
|---|---|
| 🏃 Kurye | Hediye atanın **kendi karakteri** (her gün aynı karakter) kapıdan koşarak girer, pisliği kendisi yapar, el sallayıp çıkar |
| 🏷️ İmzalı kir | Hediyeyle gelen kirin üstünde gönderenin adı ve fotoğrafı durur, temizlendikçe silikleşir |
| 👑 VİP loca | Günün en çok elmas atan 3 kişisi kendi karakteriyle VİP koltuklarına oturur. Kamera ara ara locaya yaklaşır |
| ⭐ Kulüp seviyesi | Günün toplam elması kulübü seviye atlatır (50 / 150 / 400 / 1000 / 2500 / 6000 💎): lazer şov, altın disko topu, konfeti topları, neon direkler, ateş makineleri, havai fişek tavanı. Seviye atlatanın fotoğrafı LED ekranda çıkar |
| 🎉 İlk hediye | Hayatında **ilk kez** hediye atan kişi "YENİ DESTEKÇİ" olarak LED ekrana çıkar, müdavimler alkışlar, havai fişek atılır. Kim hediye attı `destekciler.json` dosyasında tutulur (silersen herkes yeniden "ilk" sayılır) |
| 👑 Kulübün Patronu | Sağ arka köşede altın bir taht var. **Tek seferde** en büyük hediyeyi atan kendi karakteriyle tahta oturur (başında taç). Tahtın önündeki etiket ve soldaki şerit patronu indirmek için gereken elması gösterir; patronun değeri dakikada %10 erir, ondan büyük tek hediye atan tahtı kapar, eski patron yere düşüp kapıdan çıkar. Patron `gunluk-skor.json`'da saklanır: oyun sayfası yenilense de kalır, gün değişince taht boşalır |
| 🔥 Çılgın Dakika | 20 saniyede 8 hediye gelirse 60 saniye boyunca her hediye **2 kat** etki yapar, ışıklar çıldırır |

### Etkinlikler

| Etkinlik | Ne olur |
|---|---|
| 🦠 Pislik Canavarı | İlk 4. dakikada, sonra 12 dakikada bir pistin altından dev balçık canavarı çıkar (önce pist köpürür, yer titrer). Etrafa balçık tükürür. **Hediyeler kir yerine canavara saldırı olur**, sohbete `VUR` yazmak ve beğeni de hasar verir. 3 dakikada yenilirse en çok vuran "CANAVAR AVCISI" olarak LED ekrana çıkar ve parti başlar; yenilmezse kaçar, balçık bırakır |
| ⚡ Elektrik kesintisi | 18–30 dakikada bir ışıklar söner, temizlikçi fenerle dolaşır; ışıklar gelince "karanlıkta biri ortalığı dağıtmış" |
| 🎨 Işık teması | 15 dakikada bir kulübün atmosferi değişir: Neon Gece, Retro 80'ler, Buz Kulübü, Altın Gala, Zehirli Yeşil |
| 🕵️ Sağlık Müfettişi | Kulüp uzun süre çok kirli kalırsa (40 sn boyunca %25'in altı; en az 18 dk arayla) takım elbiseli, fötr şapkalı, panolu müfettiş gelir. Üstte 60 sn geri sayım: **%70 TEMİZ OLMALI!** Müfettiş bölge bölge gezip ❌/✅ not alır, temizlikçi stresten hızlanır. İzleyiciler 🧴 Parfüm, 🧸 Mishka ve sohbete `TEMİZLE` yazarak kurtarır; kurtaranlar akışta teşekkür alır, en çok katkı veren LED ekrana "KULÜBÜ KURTARDI!" diye çıkar. Başarılırsa "ONAYLANDI ✅" damgası + kutlama; olmazsa birkaç saniyelik şaka "KAPATILDI" bandı, sonra 30 sn **son bir şans**, o da olmazsa müfettiş biraz kir bırakıp gider. Oyun hiç durmaz. Bu sırada canavar/parti/tema/kesinti bekler |
| ⏳ Sıradaki olay | Sol tarafta küçük şerit sırayla canavara kalan süreyi, disko partisine kalan beğeniyi ve sonraki kulüp seviyesine kalan elması gösterir. Canavara 30 sn kala kırmızı yanıp söner. Elektrik kesintisi sürpriz kaldığı için gösterilmez; büyük bir olay sırasında şerit gizlenir |
| 🧹 Temizlikçi yıldızı | Temizlikçi temizledikçe tecrübe kazanır (★2, ★3...), her yıldızda biraz hızlanır. Gün içinde kalıcıdır |

### Sohbet

- `1`–`5`: temizlikçiyi yönlendirir.
- Canavar varken `VUR` (ya da `saldır`, `hadi`): canavara 3 hasar.
- Müfettiş varken `TEMİZLE` (ya da `temiz`, `sil`, `kurtar`): kulüpteki bir kir biraz temizlenir, yazan kurtarıcılar listesine girer.
- Diğer her mesaj kulüpte **konuşma balonu** olarak çıkar: yazan VİP'teyse kendi karakterinin üstünde, kuryesi içerideyse onun üstünde, değilse bardaki müdavimlerden biri söyler.
- Komut şeridi 7 saniyede bir oyun ipuçlarıyla (VİP, seviye, canavar...) değişir, yeni gelenler oyunu anlasın diye.

Bütün bunlar **`ayarlar.json`** içinden değiştirilebilir: hediye isimleri, büyük
hediye eşiği, parti süresi, konuşma aralıkları, müzik sesi, beğeni hedefi
(`"begeniHedefi"`, kapatmak için `0`). Yeni özelliklerin ayarları:

| Ayar | Anlamı (varsayılan) |
|---|---|
| `"canavar": { "aktif", "ilkDk", "aralikDk", "can", "sureSn" }` | Canavar açık mı (true), ilk geliş (4 dk), aralık (12 dk), canı (300), süresi (180 sn) |
| `"bostaKirlenme": { "minSn", "maxSn", "ustSinir" }` | Hediye yokken olay aralığı (10–20 sn), kir bu değerin üstündeyse yeni olay olmaz (12) |
| `"cilginDakika": { "hediyeSayisi", "pencereSn", "sureSn" }` | Çılgın Dakika için kaç hediye (8), kaç saniyede (20), ne kadar sürer (60) |
| `"temaDegisimDk"` | Işık teması kaç dakikada bir değişir (15) |
| `"elektrikKesintisi"` | `false` yaparsan kesinti olmaz |
| `"kuryeMaks"` | Aynı anda en fazla kaç kurye (3) |
| `"ilkHediye": { "aktif", "ledSn", "dakikadaLed", "maksKayit" }` | İlk hediye karşılaması açık mı (true), LED'de kaç sn (7), dakikada en fazla kaç LED karşılaması (3, fazlası sadece yazı), kaç kişi hatırlansın (100000) |
| `"patron": { "aktif", "erimeDkBasina", "minElmas", "kameraSn" }` | Taht açık mı (true), patronun değeri dakikada ne kadar erir (0.1 = %10), boş tahta oturmak için en az kaç elmas (5), tahtı kapınca kamera kaç sn tahta yaklaşır (3) |
| `"mufettis": { "aktif", "esikYuzde", "bekleSn", "hedefYuzde", "sureSn", "aralikDk", "ilkDk", "sonSansSn", "kapaliSn", "temizlikciHiz", "cezaKir", "sohbetTemizlik" }` | Müfettiş açık mı (true), temizlik bu yüzdenin (25) altında bu kadar sn (40) kalırsa gelir, hedef temizlik (%70), süre (60 sn), iki ziyaret arası en az (18 dk), açılıştan sonra en erken (3 dk), son şans süresi (30 sn, `0` = son şans yok), KAPATILDI şakası kaç sn (4.5), temizlikçinin stres hızı çarpanı (1.3), başarısızlıkta bırakılan ceza kiri (5), sohbette TEMİZLE yazınca bir kirden silinen miktar (0.8). Not: hediye yokken boşta kirlenme kulübü ~%60'ın altına indirmez, müfettişi genelde kirletici hediyeler getirir; daha sık gelsin istersen `esikYuzde`'yi yükselt (ör. 40) |
| `"siradaki": { "aktif", "degisimSn" }` | Sıradaki olay şeridi açık mı (true), kaç saniyede bir sonraki bilgiye geçer (6) |
| `"mudavimSayisi"` | Barda oturan müşteri sayısı (3) |
| `"sohbetBalonlari"` | `false` yaparsan mesajlar balon olmaz |
| `"vipCekimMinSn"`, `"vipCekimMaxSn"` | Kamera VİP'e ne sıklıkla gider (90–140 sn) |
| `"ipuclari"` | Komut şeridinde dönen ipuçlarını kendin yazmak istersen liste |
| `"gorsel": { "kirErime", "temizHalka" }` | Kir lekesi kenarından parlak ıslak bir sınırla erir, çöpler "pop" edip kaybolur (true); tamamen temizlenince yerde parıltı halkası çıkar (true) |
| `"gorsel": { "ucanIkon", "vurus", "vurusFlas" }` | Hediye gelince üstteki ilgili hediye kartı zıplar, ikonu sahnede kirin düştüğü yere uçar (true); hediye vuruşu: çok kısa kare donması, ekran kenarında hediye renginde yumuşak parlama (saniyede en fazla 2), kirin düştüğü yerde şok halkası, hafif kamera/ışıma darbesi (true); parlama yoğunluğu 0–1 (1, `0` = parlama yok) |
| `"gorsel": { "tavan", "hazer", "hazerYogunluk", "toz", "yerSisi" }` | Tavan katmanı: kafes kirişler, sarkan ampul zincirleri (vuruşla nabız, partide koşan ışık, tema renkleri), asılı neon süsler ve folyo balonlar (sarsıntıda sallanır) (true). Hazer: görünür yumuşak hüzmeler + yerde ışık lekeleri, havada toz zerreleri, yer sisi (true); hüzme/sis yoğunluk çarpanı (1); toz zerresi sayısı (300, kalite "dusuk"ta 100); yer sisi (true, "dusuk"ta kapalı). Elektrik kesintisinde ampuller ve hüzmeler söner |

Test ekranında (TEST.bat) **🦠 Canavarı şimdi çağır**, **💬 VUR yaz**, **👑 Tahtı kap** ve **🕵️ Müfettişi şimdi çağır** düğmeleri var.

### Kamera

Kamera kulübü yakın kadrajda tutar, boşta çok yavaş "nefes alır", temizlikçi büyük bir kirle
uğraşırken birkaç saniye ona yaklaşır; sarsıntılar yumuşak sallanmadır. İstenirse `ayarlar.json`'a
`"kamera": { "y": 17.5, "z": 28, "bakis": 12, "aksiyon": true, "yakinlik": 0.82, "yan": 10, "nefes": 1, "sarsinti": 1 }`
eklenebilir (`aksiyon: false` yaklaşmayı, `nefes: 0` sallanmayı, `sarsinti: 0` sarsıntıyı kapatır).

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
- **TikTok'a bağlanamıyor:** Siyah pencere sebebini Türkçe yazar:
  - *"canlı yayında görünmüyor"* → önce LIVE Studio'dan yayını başlat; oyun 30 sn
    içinde kendisi bağlanır.
  - *"kullanıcı bulunamadı"* → `KULLANICI-ADI.bat` ile adı düzelt.
  - *"Bağlantı aracı izin vermedi"* → bağlantı ücretsiz bir aracı servis (Euler
    Stream) üzerinden yapılıyor. Sık oluyorsa eulerstream.com'dan ücretsiz API
    anahtarı al ve `ayarlar.json` içinde `"eulerApiKey"` alanına yaz.
  - *"İnternete ulaşılamadı"* → internetini kontrol et, VPN varsa kapat.
- **Ses yok:** Oyun penceresinde ses kendiliğinden başlar. Normal tarayıcıda açtıysan
  ekrana bir kere tıkla.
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
