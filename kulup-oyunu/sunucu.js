// Gece Kulübü Temizliği — yerel sunucu
// TikTok canlı yayınını dinler, olayları oyuna (tarayıcı / OBS) iletir.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';

const KOK = path.dirname(fileURLToPath(import.meta.url));
const AYAR = JSON.parse(fs.readFileSync(path.join(KOK, 'ayarlar.json'), 'utf8'));
const PORT = AYAR.port || 3000;
const SES_KLASORU = path.join(KOK, 'ses-kayitlari');

const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp',
  '.svg': 'image/svg+xml', '.wav': 'audio/wav', '.mp3': 'audio/mpeg', '.m4a': 'audio/mp4',
  '.ogg': 'audio/ogg', '.webm': 'audio/webm', '.aac': 'audio/aac',
};
const SES_UZANTILARI = ['.wav', '.mp3', '.m4a', '.ogg', '.webm', '.aac'];

function log(...a) {
  const t = new Date().toLocaleTimeString('tr-TR');
  console.log(`[${t}]`, ...a);
}

// ---------- Ses kayıtları: KAYIT-LISTESI.md içindeki metinler + klasördeki dosyalar ----------
function sesListesi() {
  const metinler = {};
  try {
    const md = fs.readFileSync(path.join(SES_KLASORU, 'KAYIT-LISTESI.md'), 'utf8');
    for (const satir of md.split('\n')) {
      const m = satir.match(/^\|\s*(?:⭐\s*)?([a-z0-9_]+)\s*\|\s*(.+?)\s*\|\s*$/);
      if (m && m[1] !== 'kod') metinler[m[1]] = m[2];
    }
  } catch { /* liste yoksa metinsiz devam */ }
  const dosyalar = {};
  try {
    for (const f of fs.readdirSync(SES_KLASORU)) {
      const uz = path.extname(f).toLowerCase();
      if (!SES_UZANTILARI.includes(uz)) continue;
      const kod = path.basename(f, path.extname(f)).toLowerCase();
      dosyalar[kod] = '/sesler/' + encodeURIComponent(f);
    }
  } catch { /* klasör yoksa */ }
  const sonuc = {};
  for (const kod of new Set([...Object.keys(metinler), ...Object.keys(dosyalar)])) {
    sonuc[kod] = { metin: metinler[kod] || '', dosya: dosyalar[kod] || null };
  }
  return sonuc;
}

// ---------- Profil fotoğrafı vekili (tarayıcının resmi dokuya basabilmesi için) ----------
const IZINLI_FOTO = [/\.tiktokcdn\.com$/, /\.tiktokcdn-us\.com$/, /\.tiktokcdn-eu\.com$/, /\.ibyteimg\.com$/, /\.byteimg\.com$/, /\.muscdn\.com$/];
let avatarHataYazildi = false;
async function avatarVekil(req, res, adres) {
  try {
    const u = new URL(adres);
    if (u.protocol !== 'https:' || !IZINLI_FOTO.some(r => r.test(u.hostname))) throw new Error('izinsiz adres');
    const r = await fetch(u, { signal: AbortSignal.timeout(8000), headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36', Referer: 'https://www.tiktok.com/' } });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const buf = Buffer.from(await r.arrayBuffer());
    if (buf.length > 3_000_000) throw new Error('çok büyük');
    res.writeHead(200, { 'Content-Type': r.headers.get('content-type') || 'image/jpeg', 'Cache-Control': 'max-age=3600' });
    res.end(buf);
  } catch (e) {
    if (!avatarHataYazildi) { avatarHataYazildi = true; log(`Profil fotoğrafı alınamadı (${e.message}): ${String(adres).slice(0, 90)}…`); }
    res.writeHead(404); res.end();
  }
}

function dosyaGonder(res, dosya) {
  fs.stat(dosya, (err, st) => {
    if (err || !st.isFile()) { res.writeHead(404); res.end('Bulunamadı'); return; }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(dosya).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
    fs.createReadStream(dosya).pipe(res);
  });
}

function guvenliYol(kok, istek) {
  const p = path.normalize(path.join(kok, decodeURIComponent(istek)));
  return p.startsWith(kok) ? p : null;
}

const sunucu = http.createServer((req, res) => {
  const u = new URL(req.url, 'http://x');
  const p = u.pathname;
  if (p === '/ayarlar') {
    const { eulerApiKey, ...acik } = AYAR;
    res.writeHead(200, { 'Content-Type': MIME['.json'] });
    return res.end(JSON.stringify(acik));
  }
  if (p === '/ses-listesi') {
    res.writeHead(200, { 'Content-Type': MIME['.json'] });
    return res.end(JSON.stringify(sesListesi()));
  }
  if (p === '/avatar') return avatarVekil(req, res, u.searchParams.get('u') || '');
  if (p.startsWith('/sesler/')) {
    const d = guvenliYol(SES_KLASORU, p.slice('/sesler/'.length));
    return d ? dosyaGonder(res, d) : (res.writeHead(403), res.end());
  }
  if (p.startsWith('/vendor/three/')) {
    const d = guvenliYol(path.join(KOK, 'node_modules', 'three'), p.slice('/vendor/three/'.length));
    return d ? dosyaGonder(res, d) : (res.writeHead(403), res.end());
  }
  const d = guvenliYol(path.join(KOK, 'public'), p === '/' ? 'index.html' : p.slice(1));
  return d ? dosyaGonder(res, d) : (res.writeHead(403), res.end());
});

// ---------- Günün liderlik tablosu (diske kaydedilir, her gün sıfırlanır) ----------
const SKOR_DOSYA = path.join(KOK, 'gunluk-skor.json');
const bugun = () => new Date().toLocaleDateString('tr-TR');
let skor = { gun: bugun(), kisiler: {} };
try { const s = JSON.parse(fs.readFileSync(SKOR_DOSYA, 'utf8')); if (s.gun === bugun()) skor = s; } catch { /* ilk çalıştırma */ }
const testSkor = {};
let kayitZamanlayici = null;
function skorEkle(k, elmas, test) {
  if (skor.gun !== bugun()) skor = { gun: bugun(), kisiler: {} };
  const hedef = test ? testSkor : skor.kisiler;
  const id = k?.id || k?.ad || 'anonim';
  const e = hedef[id] ||= { id, ad: k?.ad || 'Biri', foto: null, elmas: 0 };
  e.id ||= id;
  e.ad = k?.ad || e.ad; e.foto = k?.foto || e.foto; e.elmas += elmas;
  if (!test) { clearTimeout(kayitZamanlayici); kayitZamanlayici = setTimeout(() => fs.writeFile(SKOR_DOSYA, JSON.stringify(skor), () => {}), 2000); }
  yayinla(skorOlayi());
}
function skorOlayi() {
  const hepsi = [...Object.values(skor.kisiler), ...Object.values(testSkor)];
  const toplam = hepsi.reduce((a, k) => a + (k.elmas || 0), 0); // kulüp seviyesi bu günlük toplamdan hesaplanır
  return { tur: 'skor', liste: hepsi.sort((a, b) => b.elmas - a.elmas).slice(0, 5), toplam };
}

// ---------- Kulübün patronu (taht): tek seferde en büyük hediyeyi atan tahta oturur ----------
// Değeri dakikada %erime azalır; ondan büyük tek hediye atan tahtı kapar. Günlük skorla birlikte kaydedilir, gün değişince sıfırlanır.
// Hesap public/js/patron.js patronFiyat ile aynı olmalı.
const PATRON = { aktif: true, erimeDkBasina: 0.1, minElmas: 5, ...(AYAR.patron || {}) };
if (skor.patron?.test) delete skor.patron; // test panelinden oturan patron yeniden başlatınca kalmasın
function patronFiyat(p, simdi = Date.now()) {
  const min = Math.max(1, Math.floor(PATRON.minElmas ?? 5));
  if (!p) return min;
  const erime = Math.min(0.99, Math.max(0, PATRON.erimeDkBasina ?? 0.1));
  return Math.max(min, Math.round(p.deger * Math.pow(1 - erime, Math.max(0, simdi - p.zaman) / 60000)) + 1); // round: eşit hediye hemen kapamasın
}
function patronDene(k, deger, test) { // hediye olayına eklenecek alanlar
  if (PATRON.aktif === false) return {};
  if (skor.gun !== bugun()) skor = { gun: bugun(), kisiler: {} };
  const simdi = Date.now();
  // Test panelinden oturan patron gerçek izleyicilerin önünü kesmesin: gerçek hediyede yok sayılır
  const mevcut = !test && skor.patron?.test ? null : skor.patron;
  if (!k?.ad || deger < patronFiyat(mevcut, simdi)) return { patron: skor.patron || null, patronYeni: false };
  skor.patron = { id: k.id || k.ad, ad: k.ad, foto: k.foto || null, deger, zaman: simdi, gun: bugun(), ...(test ? { test: true } : {}) };
  if (test) log(`👑 (test) ${k.ad} tahta oturdu (${deger} elmas)`); else log(`👑 ${k.ad} kulübün patronu oldu (${deger} elmas)`);
  return { patron: skor.patron, patronYeni: true }; // kayıt: hemen ardından gelen skorEkle diske yazar
}

// ---------- Bugüne kadar hediye atanlar (ilk hediye karşılaması için, kalıcı) ----------
// destekciler.json: { "id": "gün" } — yoksa oluşturulur, çok büyürse en eskiler atılır.
// Yazım önce .tmp dosyasına yapılır, sonra yerine taşınır: yazarken elektrik/çökme olursa eski kayıt sağlam kalır.
const DESTEKCI_DOSYA = path.join(KOK, 'destekciler.json');
const DESTEKCI_GECICI = DESTEKCI_DOSYA + '.tmp';
const DESTEKCI_MAKS = Math.max(1000, AYAR.ilkHediye?.maksKayit ?? 100000);
const destekciler = new Map();
function destekciOku(dosya) {
  const v = JSON.parse(fs.readFileSync(dosya, 'utf8'));
  if (!v || typeof v !== 'object' || Array.isArray(v)) throw new Error('biçim');
  for (const [id, g] of Object.entries(v)) destekciler.set(id, String(g));
}
try { destekciOku(DESTEKCI_DOSYA); } catch (e) {
  if (e.code !== 'ENOENT') { // bozuk dosyayı silme: kenara al (kayıtlar elle kurtarılabilsin), varsa yarım kalmış .tmp'den dene
    try { fs.copyFileSync(DESTEKCI_DOSYA, DESTEKCI_DOSYA.replace(/\.json$/, '.bozuk.json')); } catch { /* yoksay */ }
    log('destekciler.json okunamadı (destekciler.bozuk.json olarak saklandı).');
  }
  try { destekciler.clear(); destekciOku(DESTEKCI_GECICI); } catch { destekciler.clear(); }
}
function destekciKirp() {
  if (destekciler.size <= DESTEKCI_MAKS) return;
  const it = destekciler.keys(); // Map ekleme sırasını korur: ilk anahtarlar en eskiler
  while (destekciler.size > DESTEKCI_MAKS) destekciler.delete(it.next().value);
}
destekciKirp();
const testDestekciler = new Set();
let destekciZamanlayici = null, destekciYaziyor = false, destekciKirli = false, destekciHataZaman = 0;
function destekciPlanla() { // en geç 5 sn'de bir yazar (sürekli yeni destekçi gelse de ertelenmez)
  destekciKirli = true;
  if (!destekciZamanlayici && !destekciYaziyor) destekciZamanlayici = setTimeout(destekciYaz, 5000);
}
function destekciYaz() {
  destekciZamanlayici = null; destekciKirli = false; destekciYaziyor = true;
  const veri = JSON.stringify(Object.fromEntries(destekciler));
  const bitti = e => {
    destekciYaziyor = false;
    if (e) {
      destekciKirli = true;
      if (Date.now() - destekciHataZaman > 600000) { destekciHataZaman = Date.now(); log('destekciler.json yazılamadı:', e.message); }
    }
    if (destekciKirli) destekciPlanla();
  };
  fs.writeFile(DESTEKCI_GECICI, veri, e => {
    if (e) return bitti(e);
    fs.rename(DESTEKCI_GECICI, DESTEKCI_DOSYA, e2 => e2 ? fs.writeFile(DESTEKCI_DOSYA, veri, bitti) : bitti()); // taşıma olmazsa (Windows'ta dosya kilitli) doğrudan yaz
  });
}
function destekciHemenYaz() { // kapanırken: bekleyen kayıt kaybolmasın
  if (!destekciKirli && !destekciZamanlayici && !destekciYaziyor) return;
  const veri = JSON.stringify(Object.fromEntries(destekciler));
  try { fs.writeFileSync(DESTEKCI_GECICI, veri); fs.renameSync(DESTEKCI_GECICI, DESTEKCI_DOSYA); }
  catch { try { fs.writeFileSync(DESTEKCI_DOSYA, veri); } catch { /* yoksay */ } }
}
function ilkHediyeMi(k, test) {
  const id = String(k?.id || k?.ad || 'anonim');
  if (id === 'anonim' || destekciler.has(id) || testDestekciler.has(id)) return false;
  if (test) { testDestekciler.add(id); if (testDestekciler.size > 500) testDestekciler.clear(); return true; }
  destekciler.set(id, bugun());
  destekciKirp();
  destekciPlanla();
  return true;
}

// ---------- Oyun ekranlarına yayın ----------
const wss = new WebSocketServer({ server: sunucu, path: '/ws' });
let sonDurum = { tur: 'durum', baglandi: false, mesaj: 'TikTok bağlantısı bekleniyor' };
function yayinla(olay) {
  const s = JSON.stringify(olay);
  for (const c of wss.clients) if (c.readyState === 1) c.send(s);
}
wss.on('connection', ws => {
  ws.send(JSON.stringify(sonDurum));
  ws.send(JSON.stringify(skorOlayi()));
  if (PATRON.aktif !== false) ws.send(JSON.stringify({ tur: 'patron', patron: skor.gun === bugun() ? skor.patron || null : null }));
  // Test paneli sahte olay gönderebilir
  ws.on('message', m => {
    try {
      const o = JSON.parse(m.toString());
      if (o && o.test && o.olay) {
        const ek = o.olay.tur === 'hediye' && o.olay.ilkHediye === undefined ? { ilkHediye: ilkHediyeMi(o.olay.kullanici, true) } : {};
        if (o.olay.tur === 'hediye') Object.assign(ek, patronDene(o.olay.kullanici, Math.max(1, o.olay.hediye?.elmas || 1) * Math.max(1, o.olay.hediye?.adet || 1), true));
        yayinla({ ...o.olay, ...ek, test: true });
        if (o.olay.tur === 'hediye') skorEkle(o.olay.kullanici, (o.olay.hediye?.elmas || 1) * (o.olay.hediye?.adet || 1), true);
      }
    } catch { /* yoksay */ }
  });
});
function durum(baglandi, mesaj) {
  sonDurum = { tur: 'durum', baglandi, mesaj };
  log(mesaj);
  yayinla(sonDurum);
}

// ---------- Hediye numaraları ----------
// Bazı bağlantılarda hediyenin adı gelmiyor, sadece numarası geliyor. Numara → ad/elmas tablosu:
const BILINEN_HEDIYELER = {
  5655: ['Rose', 1], 5269: ['TikTok', 1], 6064: ['GG', 1], 5827: ['Ice Cream Cone', 1],
  5487: ['Finger Heart', 5], 5658: ['Perfume', 20], 5879: ['Doughnut', 30], 6369: ['Lion', 29999],
};
const HEDIYE_ONBELLEK = path.join(KOK, 'hediye-onbellek.json');
const hediyeTablo = new Map(Object.entries(BILINEN_HEDIYELER).map(([id, [ad, elmas]]) => [String(id), { ad, elmas }]));
try { for (const [id, h] of Object.entries(JSON.parse(fs.readFileSync(HEDIYE_ONBELLEK, 'utf8')))) hediyeTablo.set(id, h); } catch { /* yok */ }
for (const h of AYAR.hediyeler || []) for (const id of h.idler || []) if (!hediyeTablo.has(String(id))) hediyeTablo.set(String(id), { ad: h.isimler[0], elmas: 0 });
function hediyeListesiniKaydet(liste) {
  let n = 0;
  for (const g of liste || []) { if (g?.id && g?.name) { hediyeTablo.set(String(g.id), { ad: g.name, elmas: g.diamond_count ?? g.diamondCount ?? 0 }); n++; } }
  if (n) { fs.writeFile(HEDIYE_ONBELLEK, JSON.stringify(Object.fromEntries(hediyeTablo)), () => {}); log(`Hediye listesi alındı (${n} hediye).`); }
}
const bilinmeyenHediyeler = new Set();

// ---------- TikTok ----------
function kisi(u) {
  if (!u) return { id: 'anonim', ad: 'Biri', foto: null };
  // TikTok ilk adresi çoğu zaman HEIC verir (tarayıcı gösteremez); JPEG/WEBP olanı seç
  const adresler = [u.avatarMedium, u.avatarThumb, u.avatarLarge, u.profilePictureMedium, u.profilePicture, u.profilePictureLarge]
    .flatMap(i => i?.urlList || i?.url || []).filter(Boolean);
  const foto = adresler.find(x => /\.(jpe?g|webp|png)(\?|$)/i.test(x)) || adresler.find(x => !/\.heic(\?|$)/i.test(x)) || adresler[0] || null;
  const kimlik = u.uniqueId || u.displayId || u.userId || u.id || 'anonim';
  return { id: String(kimlik), ad: u.nickname || u.uniqueId || u.displayId || 'Biri', foto: foto ? '/avatar?u=' + encodeURIComponent(foto) : null };
}

function hataAciklama(tur, detay, ad) {
  const d = (detay || '').toLowerCase();
  if (tur === 'UserOfflineError' || d.includes("isn't online") || d.includes('offline'))
    return `@${ad} şu an canlı yayında görünmüyor. Önce LIVE Studio'dan yayını başlat, oyun kendisi bağlanacak.`;
  if (tur === 'InvalidUniqueIdError' || d.includes('unique') || d.includes('not found') || d.includes('user_not_found'))
    return `"${ad}" diye bir TikTok kullanıcısı bulunamadı. KULLANICI-ADI.bat ile kullanıcı adını düzelt.`;
  if (d.includes('business plan') || d.includes('pricing'))
    return 'Bağlantı aracının bu özelliği ücretli. (Bu sürümde kapatıldı; hâlâ görüyorsan ekran görüntüsünü gönder.)';
  if (tur === 'SignatureRateLimitError' || tur === 'SignAPIError' || tur === 'SignatureMissingTokensError' || d.includes('rate') || d.includes('sign'))
    return 'Bağlantı aracı (Euler Stream) şu an izin vermedi. Biraz bekle; sık oluyorsa eulerstream.com\'dan ücretsiz anahtar alıp ayarlar.json içindeki "eulerApiKey" alanına yaz.';
  if (d.includes('fetch failed') || d.includes('enotfound') || d.includes('econn') || d.includes('timeout') || tur === 'ConnectTimeoutError')
    return 'İnternete ulaşılamadı ya da TikTok cevap vermedi. İnternet bağlantını (VPN varsa kapatıp) kontrol et.';
  if (tur === 'PremiumFeatureError') return 'Bu bağlantı türü ücretli anahtar istiyor. eulerstream.com anahtarı gerekli.';
  return `(${tur}) ${detay}`;
}

async function tiktokBaslat() {
  const ad = (AYAR.tiktokKullaniciAdi || '').replace(/^@/, '').trim();
  if (!ad || ad.startsWith('BURAYA')) {
    durum(false, 'TikTok kullanıcı adı girilmemiş. BASLAT.bat ya da KULLANICI-ADI.bat ile gir. Şimdilik TEST modunda çalışıyor.');
    return;
  }
  let lib;
  try { lib = await import('tiktok-live-connector'); }
  catch (e) { durum(false, 'tiktok-live-connector yüklenemedi: ' + e.message); return; }
  const { TikTokLiveConnection, WebcastEvent, ControlEvent } = lib;

  // Not: enableExtendedGiftInfo açılırsa hediye listesi imzalı (ücretli Euler "Business" planı isteyen) bir
  // istekle çekilir ve bağlantı düşer. Hediye adı ve elmas değeri zaten her hediye olayında geliyor.
  const secenek = { enableExtendedGiftInfo: false };
  if (AYAR.eulerApiKey) secenek.signApiKey = AYAR.eulerApiKey;
  const baglanti = new TikTokLiveConnection(ad, secenek);
  let yenidenZamanlayici = null;

  async function baglan() {
    clearTimeout(yenidenZamanlayici);
    try {
      const st = await baglanti.connect();
      durum(true, `TikTok yayınına bağlandı (@${ad}, oda ${st.roomId})`);
      try { // ücretsiz Euler hediye listesi (olmazsa tablo + önbellek kullanılır)
        const r = await lib.fetchRoomGiftsFromEulerRoute({ apiClient: baglanti.apiClient, webClient: baglanti.webClient, roomId: st.roomId });
        hediyeListesiniKaydet(Array.isArray(r) ? r : r?.gifts || r?.data?.gifts || r?.gift_list);
      } catch (e) { log(`(Hediye listesi alınamadı: ${e?.message || e}. Bilinen hediye tablosu kullanılıyor.)`); }
    } catch (e) {
      const tur = e?.constructor?.name || 'Hata';
      const detay = [e?.message, ...(e?.errors || []).map(x => x?.message)].filter(Boolean).join(' | ');
      durum(false, `TikTok'a bağlanılamadı — ${hataAciklama(tur, detay, ad)} 30 sn sonra tekrar denenecek.`);
      log(`   (teknik ayrıntı: ${tur}: ${detay || e})`);
      yenidenZamanlayici = setTimeout(baglan, 30_000);
    }
  }

  baglanti.on(ControlEvent.DISCONNECTED, () => {
    durum(false, 'TikTok bağlantısı koptu, 15 sn sonra yeniden bağlanılıyor...');
    clearTimeout(yenidenZamanlayici);
    yenidenZamanlayici = setTimeout(baglan, 15_000);
  });
  baglanti.on(ControlEvent.ERROR, e => log('TikTok hata:', e?.info || e?.message || e));
  baglanti.on(WebcastEvent.STREAM_END, () => {
    durum(false, 'Yayın sona erdi. Yayın tekrar açılınca otomatik bağlanacak.');
    clearTimeout(yenidenZamanlayici);
    yenidenZamanlayici = setTimeout(baglan, 30_000);
  });

  baglanti.on(WebcastEvent.GIFT, d => {
    // Kütüphane v3 alan adları: d.gift.{name, diamondCount, type}; eskiler: giftDetails.{giftName, diamondCount, giftType}
    const gv = d.gift || d.giftDetails || d.extendedGiftInfo || {};
    const g = { giftName: gv.name || gv.giftName, diamondCount: gv.diamondCount ?? gv.diamond_count, giftType: gv.type ?? gv.giftType };
    const tablo = hediyeTablo.get(String(d.giftId));
    const giftType = g.giftType ?? (tablo && tablo.elmas <= 1 ? 1 : undefined);
    if (giftType === 1 && !d.repeatEnd && d.repeatEnd !== undefined) return; // seri devam ediyor, bitince işlenecek
    const hAd = g.giftName || g.name || tablo?.ad || ('Hediye #' + d.giftId);
    if (!g.giftName && !g.name && !tablo && !bilinmeyenHediyeler.has(d.giftId)) {
      bilinmeyenHediyeler.add(d.giftId);
      log(`   ⚠ Bilinmeyen hediye numarası ${d.giftId}. Hangi hediye olduğunu biliyorsan ayarlar.json içinde ilgili hediyeye "idler": [${d.giftId}] ekle.`);
    }
    const olay = {
      tur: 'hediye', kullanici: kisi(d.user),
      hediye: { ad: hAd, id: d.giftId, elmas: g.diamondCount || g.diamond_count || tablo?.elmas || 0, adet: Math.max(1, d.repeatCount || d.comboCount || 1) },
    };
    olay.ilkHediye = ilkHediyeMi(olay.kullanici, false);
    Object.assign(olay, patronDene(olay.kullanici, Math.max(1, olay.hediye.elmas) * olay.hediye.adet, false));
    log(`🎁 ${olay.ilkHediye ? '(İLK HEDİYE) ' : ''}${olay.kullanici.ad} → ${olay.hediye.ad} x${olay.hediye.adet} (${olay.hediye.elmas} elmas)`);
    yayinla(olay);
    skorEkle(olay.kullanici, Math.max(1, olay.hediye.elmas) * olay.hediye.adet, false);
  });
  const sohbetIsle = (d, kaynak = '') => {
    const metin = d.content ?? d.comment ?? '';
    const k = kisi(d.user); log(`💬 ${k.ad}: ${metin}${kaynak}`);
    yayinla({ tur: 'sohbet', kullanici: k, mesaj: metin });
  };
  baglanti.on(WebcastEvent.CHAT, d => sohbetIsle(d));
  // Teşhis + yedek: TikTok'tan gelen mesaj türlerini bir kere yaz; adı farklı gelen sohbet mesajlarını da yakala
  const gorulenTurler = new Set();
  baglanti.on('websocketData', c => {
    for (const m of c?.protoMessageFetchResult?.messages || []) {
      if (!gorulenTurler.has(m.method) && gorulenTurler.size < 80) {
        gorulenTurler.add(m.method);
        log(`   📨 TikTok mesaj türü: ${m.method}${m.decodedData ? '' : m.decodeError ? ' (çözülemedi: ' + String(m.decodeError.message || m.decodeError).slice(0, 80) + ')' : ' (tanınmıyor)'}`);
      }
      if (m.method !== 'WebcastChatMessage' && !m.decodedData && /chat|comment/i.test(m.method || '')) {
        try { const d = lib.deserializeMessage('WebcastChatMessage', Buffer.from(m.payload)); if (d?.content || d?.comment) sohbetIsle(d, ` (yedek: ${m.method})`); } catch { /* yoksay */ }
      }
    }
  });
  baglanti.on(WebcastEvent.LIKE, d => yayinla({ tur: 'begeni', kullanici: kisi(d.user), adet: d.count || d.likeCount || 1, toplam: Number(d.total || d.totalLikeCount || 0) }));
  baglanti.on(WebcastEvent.FOLLOW, d => { const k = kisi(d.user); log(`➕ ${k.ad} takip etti`); yayinla({ tur: 'takip', kullanici: k }); });
  baglanti.on(WebcastEvent.SHARE, d => yayinla({ tur: 'paylasim', kullanici: kisi(d.user) }));
  baglanti.on(WebcastEvent.MEMBER, d => yayinla({ tur: 'giris', kullanici: kisi(d.user) }));

  baglan();
}

// Beklenmeyen bir hata tüm gün süren yayını düşürmesin
process.on('uncaughtException', e => log('Beklenmeyen hata (devam ediliyor):', e?.message || e));
process.on('unhandledRejection', e => log('Beklenmeyen hata (devam ediliyor):', e?.message || e));
// Pencere kapatılınca / Ctrl+C: bekleyen skor ve destekçi kayıtlarını diske yazıp çık
for (const sinyal of ['SIGINT', 'SIGTERM', 'SIGHUP', 'SIGBREAK']) process.on(sinyal, () => {
  destekciHemenYaz();
  if (kayitZamanlayici) try { fs.writeFileSync(SKOR_DOSYA, JSON.stringify(skor)); } catch { /* yoksay */ }
  process.exit(0);
});
sunucu.on('error', e => {
  if (e.code === 'EADDRINUSE') { log(`Port ${PORT} kullanımda — oyun zaten açık olabilir. Diğer siyah pencereyi kapatıp tekrar dene.`); process.exit(1); }
});

sunucu.listen(PORT, '127.0.0.1', () => {
  log('==============================================');
  log(` ${AYAR.oyunAdi} çalışıyor`);
  log(` Oyun ekranı : http://localhost:${PORT}/`);
  log(` Test paneli : http://localhost:${PORT}/test.html`);
  log('==============================================');
  tiktokBaslat();
});
