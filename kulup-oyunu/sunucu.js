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
async function avatarVekil(req, res, adres) {
  try {
    const u = new URL(adres);
    if (u.protocol !== 'https:' || !IZINLI_FOTO.some(r => r.test(u.hostname))) throw new Error('izinsiz adres');
    const r = await fetch(u, { signal: AbortSignal.timeout(8000) });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const buf = Buffer.from(await r.arrayBuffer());
    if (buf.length > 3_000_000) throw new Error('çok büyük');
    res.writeHead(200, { 'Content-Type': r.headers.get('content-type') || 'image/jpeg', 'Cache-Control': 'max-age=3600' });
    res.end(buf);
  } catch (e) {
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
  const e = hedef[id] ||= { ad: k?.ad || 'Biri', foto: null, elmas: 0 };
  e.ad = k?.ad || e.ad; e.foto = k?.foto || e.foto; e.elmas += elmas;
  if (!test) { clearTimeout(kayitZamanlayici); kayitZamanlayici = setTimeout(() => fs.writeFile(SKOR_DOSYA, JSON.stringify(skor), () => {}), 2000); }
  yayinla(skorOlayi());
}
function skorOlayi() {
  const hepsi = [...Object.values(skor.kisiler), ...Object.values(testSkor)];
  return { tur: 'skor', liste: hepsi.sort((a, b) => b.elmas - a.elmas).slice(0, 5) };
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
  // Test paneli sahte olay gönderebilir
  ws.on('message', m => {
    try {
      const o = JSON.parse(m.toString());
      if (o && o.test && o.olay) {
        yayinla({ ...o.olay, test: true });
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

// ---------- TikTok ----------
function kisi(u) {
  if (!u) return { id: 'anonim', ad: 'Biri', foto: null };
  const foto = u.profilePicture?.url?.[0] || u.profilePictureMedium?.url?.[0] || u.profilePictureLarge?.url?.[0] || null;
  return { id: u.uniqueId || u.userId || 'anonim', ad: u.nickname || u.uniqueId || 'Biri', foto: foto ? '/avatar?u=' + encodeURIComponent(foto) : null };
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
    const g = d.giftDetails || d.extendedGiftInfo || {};
    if (g.giftType === 1 && !d.repeatEnd) return; // seri devam ediyor, bitince işlenecek
    const olay = {
      tur: 'hediye', kullanici: kisi(d.user),
      hediye: { ad: g.giftName || g.name || ('Hediye #' + d.giftId), id: d.giftId, elmas: g.diamondCount || g.diamond_count || 0, adet: Math.max(1, d.repeatCount || 1) },
    };
    log(`🎁 ${olay.kullanici.ad} → ${olay.hediye.ad} x${olay.hediye.adet} (${olay.hediye.elmas} elmas)`);
    yayinla(olay);
    skorEkle(olay.kullanici, Math.max(1, olay.hediye.elmas) * olay.hediye.adet, false);
  });
  baglanti.on(WebcastEvent.CHAT, d => {
    const k = kisi(d.user); log(`💬 ${k.ad}: ${d.comment || ''}`);
    yayinla({ tur: 'sohbet', kullanici: k, mesaj: d.comment || '' });
  });
  baglanti.on(WebcastEvent.LIKE, d => yayinla({ tur: 'begeni', kullanici: kisi(d.user), adet: d.likeCount || 1, toplam: d.totalLikeCount || 0 }));
  baglanti.on(WebcastEvent.FOLLOW, d => { const k = kisi(d.user); log(`➕ ${k.ad} takip etti`); yayinla({ tur: 'takip', kullanici: k }); });
  baglanti.on(WebcastEvent.SHARE, d => yayinla({ tur: 'paylasim', kullanici: kisi(d.user) }));
  baglanti.on(WebcastEvent.MEMBER, d => yayinla({ tur: 'giris', kullanici: kisi(d.user) }));

  baglan();
}

// Beklenmeyen bir hata tüm gün süren yayını düşürmesin
process.on('uncaughtException', e => log('Beklenmeyen hata (devam ediliyor):', e?.message || e));
process.on('unhandledRejection', e => log('Beklenmeyen hata (devam ediliyor):', e?.message || e));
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
