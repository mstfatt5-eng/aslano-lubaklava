// Gece Kulübü Temizliği — ana oyun döngüsü
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { Kulup, BOLGELER, ODA } from './kulup.js';
import { Kir } from './kir.js';
import { insan, isci, isimEtiketi, Yuruyen, Temizlikci, Robot } from './karakter.js';
import { modelleriYukle, KARAKTERLER, nesne } from './modeller.js';
import { Parcaciklar, kamyonModel, kenneyKamyon } from './efektler.js';
import { Ses } from './ses.js';
import { Arayuz, hash } from './arayuz.js';
import { serbestBirak } from './bellek.js';
import { VipAlan, kisiEtiketi, karakterSec } from './vip.js';
import { Canavar } from './canavar.js';
import { Mudavimler } from './musteri.js';
import { MegaGosteri } from './gosteri.js';
import { KulupSeviye, SEVIYELER, seviyeHesapla } from './seviye.js';
import { Taht, TAHT, patronFiyat } from './patron.js';
import { Vurus } from './vurus.js';
import { Mufettis } from './mufettis.js';

const URL_P = new URLSearchParams(location.search);
const TEST = URL_P.has('test');
const TEST_HIZ = TEST ? Math.min(10, +URL_P.get('hiz') || 1) : 1; // yalnız testte: yavaş bilgisayarda oyunu hızlandır
if (URL_P.has('pencere')) document.body.classList.add('pencere');
const rnd = (a, b) => a + Math.random() * (b - a);
const sec = a => a[Math.floor(Math.random() * a.length)];

let ayar;
try { ayar = await (await fetch('/ayarlar')).json(); }
catch (e) { // Sunucu henüz açılmadıysa (OBS önce açıldıysa) birkaç saniye sonra tekrar dene
  document.body.insertAdjacentHTML('beforeend', '<div style="position:fixed;inset:0;display:flex;align-items:center;justify-content:center;color:#fff;font:700 24px Arial">Sunucu bekleniyor...</div>');
  setTimeout(() => location.reload(), 3000);
  throw e;
}
// Yazı tipleri (LED ekran ve etiketler kanvasa çizildiği için önceden yüklenmeli)
await Promise.all(['40px Bungee', '900 40px Rubik', '700 40px Rubik', '40px Monoton'].map(f => document.fonts.load(f, 'Aa ĞÜŞİÖÇğüşıöç'))).catch(() => {});
const arayuz = new Arayuz(ayar);
const ses = new Ses(ayar, (m, s) => arayuz.altyazi(m, s));
await ses.yukle();

// ---------- Render ----------
const tuval = document.getElementById('tuval');
const renderer = new THREE.WebGLRenderer({ canvas: tuval, antialias: true, powerPreference: 'high-performance' });
// Kalite: "yuksek" (yansıma + gölge), "orta" (yansımasız), "dusuk" (yansımasız, gölgesiz, düşük çözünürlük)
const KALITE = ['yuksek', 'orta', 'dusuk'].includes(ayar.kalite) ? ayar.kalite : 'yuksek';
// Görüntü her zaman ~1080x1920 iç çözünürlükte çizilir (pencere küçük olsa bile keskin kenarlar).
// "yuksek": tam 1080x1920'ye kadar süper örnekleme, "orta": ekran çözünürlüğü, "dusuk": biraz altı.
let kaliteCarpan = 1; // bilgisayar zorlanırsa otomatik düşer
function tabanPR(yukseklik) {
  if (KALITE === 'yuksek') return Math.min(2.5, Math.max(devicePixelRatio, 1920 / Math.max(1, yukseklik)));
  return Math.min(devicePixelRatio, KALITE === 'orta' ? 1.25 : 0.85);
}
let piksel = 1;
renderer.setPixelRatio(piksel);
renderer.shadowMap.enabled = KALITE !== 'dusuk'; renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
const sahne = new THREE.Scene();
sahne.background = new THREE.Color(0x05010d);
sahne.fog = new THREE.Fog(0x05010d, 40, 70);
const pmrem = new THREE.PMREMGenerator(renderer);
sahne.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
sahne.environmentIntensity = 0.25;

const kamera = new THREE.PerspectiveCamera(54, 9 / 16, 0.1, 120);
kamera.layers.enable(1); // katman 1: etiketler (zemin yansımasına girmez)
const besteci = new EffectComposer(renderer);
besteci.addPass(new RenderPass(sahne, kamera));
const bloom = new UnrealBloomPass(new THREE.Vector2(540, 960), 0.75, 0.45, 0.72);
besteci.addPass(bloom);
besteci.addPass(new OutputPass());

function boyutla() {
  const r = tuval.parentElement.getBoundingClientRect();
  piksel = Math.max(0.5, tabanPR(r.height) * kaliteCarpan);
  renderer.setPixelRatio(piksel); besteci.setPixelRatio(piksel);
  renderer.setSize(r.width, r.height, false); besteci.setSize(r.width, r.height);
  kamera.aspect = r.width / r.height; kamera.updateProjectionMatrix();
}
addEventListener('resize', boyutla); boyutla();

// ---------- Dünya ----------
const kulup = new Kulup(sahne, ayar);
const kir = new Kir(sahne, kulup, ayar.gorsel);
const parca = new Parcaciklar(sahne);

await modelleriYukle();
const anaModel = isci('mini_male_e', { boy: 2.0 }) || insan({ boy: 1.3 });
sahne.add(anaModel.kok);
const ana = new Temizlikci(kulup, kir, anaModel, { hiz: 2.7, temizlemeYaricap: 1.5, temizlemeGucu: 1.25 });
anaModel.kok.position.set(0, 0, 2);
// Temizlikçi seviyesi: temizledikçe tecrübe kazanır, hızlanır (gün içinde kalıcı)
const TZ_ESIK = [0, 15, 40, 80, 140, 220, 330, 480, 680, 950, 1300, 1800, 2500];
const bugunAnahtar = new Date().toISOString().slice(0, 10);
const tz = (() => { try { const v = JSON.parse(localStorage.getItem('temizlikci') || '{}'); if (v.gun === bugunAnahtar) return v; } catch {} return { gun: bugunAnahtar, xp: 0 }; })();
const tzSeviye = xp => { let l = 1; for (let i = 0; i < TZ_ESIK.length; i++) if (xp >= TZ_ESIK[i]) l = i + 1; return l; };
let anaEtiket = null, tzSv = 0;
function tzUygula(kutla) {
  const sv = tzSeviye(tz.xp); if (sv === tzSv) return; tzSv = sv;
  if (anaEtiket) serbestBirak(anaEtiket);
  anaEtiket = isimEtiketi(sv > 1 ? `TEMİZLİKÇİ ★${sv}` : 'TEMİZLİKÇİ', '#ffe94a'); anaEtiket.position.y = 2.6; anaEtiket.scale.multiplyScalar(0.75); anaModel.kok.add(anaEtiket);
  const k = Math.min(sv, 10) - 1;
  ana.hiz = 2.7 * (1 + 0.035 * k); ana.temizlemeGucu = 1.25 * (1 + 0.06 * k);
  if (!kutla) return;
  for (let i = 0; i < 60; i++) { const a = i / 60 * Math.PI * 6; parca.yay(ana.x + Math.cos(a) * 0.9, 0.2 + i * 0.04, ana.z + Math.sin(a) * 0.9, Math.cos(a) * 0.5, 1.5, Math.sin(a) * 0.5, altin, 1.4, 0); }
  ses.efekt('yardim'); tepki('💪', 2.5, true); arayuz.akis({ ad: '🧹' }, `🧹 Temizlikçi ★${sv} oldu, daha hızlı!`); ses.konus('temizlikci_seviye', 3, 8);
}

const yardimcilar = [];   // {ajan, bitis, cikiyor}
const dansçilar = [];     // {ajan, hedef}
const animasyonlar = [];  // (dt, t) => bitti?
let kamyonVar = false;

function karakterSil(ajan) {
  const m = ajan.m;
  if (m.mixer) { m.mixer.stopAllAction(); m.mixer.uncacheRoot(m.sahne); }
  serbestBirak(ajan.kok);
}

// VİP köşesi (günün en iyi 3'ü) — karakterSil tanımlandıktan sonra
const vip = new VipAlan(sahne, kulup, { karakterSil, parca });
// Bar müdavimleri (izleyici mesajları üstlerinde balon olur)
const mudavim = new Mudavimler(sahne, kulup, { karakterSil, sayi: ayar.mudavimSayisi ?? 3 });
// Kulübün Patronu (taht): tek seferde en büyük hediyeyi atan tahta oturur
const PATRON = { aktif: true, erimeDkBasina: 0.1, minElmas: 5, kameraSn: 3, ...(ayar.patron || {}) };
const taht = PATRON.aktif ? new Taht(sahne, kulup, { karakterSil, parca, ayar: PATRON }) : null;
// Sağlık Müfettişi: kulüp uzun süre çok kirli kalınca gelir, süre içinde hedef temizlik istenir
const MUF = {
  aktif: true, esikYuzde: 25, bekleSn: 40, hedefYuzde: 70, sureSn: 60, aralikDk: 18, ilkDk: 3, sonSansSn: 30,
  kapaliSn: 4.5, erkenOnaySn: 4, temizlikciHiz: 1.3, cezaKir: 5, sohbetTemizlik: 0.8, model: 'mini_male_c', ...(ayar.mufettis || {}),
};
const mufettis = MUF.aktif ? new Mufettis(sahne, kulup, { karakterSil, parca, model: MUF.model }) : null;

// Kulüp seviyesi (günün toplam elmasıyla yükselen kalıcı süslemeler)
const seviye = new KulupSeviye(sahne, kulup, parca);
seviye.patlat = t => ses.efekt(t);
let seviyeIlk = true, seviyeZamanlayici = null;
function seviyeGuncelle(toplam) {
  const yeni = seviyeHesapla(toplam); S.seviyeToplam = toplam;
  const atladi = !seviyeIlk && yeni > seviye.seviye;
  seviye.ayarla(Math.max(yeni, seviye.seviye));
  arayuz.seviye(seviye.seviye, toplam, SEVIYELER[seviye.seviye], SEVIYELER[seviye.seviye + 1], atladi);
  seviyeIlk = false;
  if (!atladi) return;
  const sv = SEVIYELER[yeni], kim = S.sonGonderen;
  clearTimeout(seviyeZamanlayici);
  seviyeZamanlayici = setTimeout(() => { // hediye afişi bitsin, sonra kutla
    arayuz.hediyeAfis(kim || { ad: '⭐' }, `⭐ KULÜP SEVİYE ${yeni + 1}!`, `${sv.ikon} ${sv.ad} açıldı!`);
    kulup.ledKahraman(kim || { ad: 'Kulüp' }, `KULÜP SEVİYE ${yeni + 1}!`, `${sv.ad} açıldı`, 9, 'SEVİYE ATLATTI!');
    if (!kamyonVar) S.odak = { led: true, bitis: performance.now() + 3000 };
    arayuz.akis(kim || { ad: '⭐' }, `⭐ Seviye ${yeni + 1}: ${sv.ad}`);
    havaiFisek(5); seviye.gosteri(); ses.efekt('yardim'); ses.konus('seviye', 5, 10); tepki('🤩', 3, true);
  }, 3500);
}

// Pislik Canavarı (izleyiciler birlikte yener)
const CAN_AYAR = { aktif: true, ilkDk: 4, aralikDk: 12, can: 300, sureSn: 180, ...(ayar.canavar || {}) };
const canavar = new Canavar(sahne, kulup, kir, parca, {
  sarsinti: v => { S.sarsinti = Math.max(S.sarsinti, v); }, efekt: t => ses.efekt(t), bitti: (s, a) => canavarBitti(s, a),
});

setTimeout(() => canavar.isit(renderer, kamera), 1500);
setTimeout(() => kir.isit(renderer, kamera), 1200); // kir erime shader'ı + temizlik halkası

// MEGA hediye gösterisi (ör. 1000+ jeton): karakter tavandan altın platformla iner
const mega = new MegaGosteri({
  sahne, kulup, parca, renderer, kamera, ses, arayuz, mudavim,
  odak: o => { S.odak = o; }, odakSimdi: () => S.odak, sarsinti: v => { S.sarsinti = Math.max(S.sarsinti, v); },
  havaiFisek: n => havaiFisek(n), tepki: e => tepki(e, 3, true), karanlikMi: () => !!S.karanlik, karakterSil,
  bitti: () => { if (S.mod !== 'parti' && performance.now() > (S.cilginBitis || 0)) ses.setParti(false); },
});
setTimeout(() => mega.isit(), 2500);
if (taht) setTimeout(() => taht.isit(renderer, kamera), 2000);
if (mufettis) setTimeout(() => mufettis.isit(renderer, kamera), 2200);

// Temizlikçi de kir kalmayınca canavara su sıkar (birikince "-3 Temizlikçi" yazar)
let temizlikciBirikim = 0;
const TEMIZLIKCI_KISI = { id: '__temizlikci', ad: 'Temizlikçi' };
const canavarHedef = { x: 0, z: 0, vur(m) { temizlikciBirikim += m; if (temizlikciBirikim >= 3) { temizlikciBirikim -= 3; canavar.vur(3, TEMIZLIKCI_KISI); } } };
ana.saldiriHedefi = () => { if (!canavar.aktif || canavar.durum !== 'aktif' || canavar.zipla) return null; const k = canavar.m.kok.position; canavarHedef.x = k.x; canavarHedef.z = k.z; return canavarHedef; };

// DJ
const djModel = isci('mini_male_d', { boy: 1.9, aletli: false, baret: null, tank: false });
let dj = null;
if (djModel) {
  djModel.kok.position.set(0, 0.45, -12.15); sahne.add(djModel.kok);
  dj = new Yuruyen(kulup, djModel); dj.dans = true;
  const kulaklik = new THREE.Mesh(new THREE.TorusGeometry(0.33, 0.05, 8, 20, Math.PI), new THREE.MeshStandardMaterial({ color: 0x111111 }));
  kulaklik.position.y = 1.62; djModel.kok.add(kulaklik);
}

// ---------- Durum ----------
const S = {
  mod: 'normal', partiBitis: 0, sonParti: performance.now(), tepeKir: 0,
  sonHediyeler: [], katilimcilar: [], sonHosgeldin: 0, sonKatilimAkis: 0,
  begeni: 0, hedefBegeni: 0, hedefBekliyor: false, kombo: 0, komboZaman: 0, turboBitis: 0, sonKomut: 0, bostaSure: rnd(ayar.konusma?.bostaKonusmaMinSn ?? 45, ayar.konusma?.bostaKonusmaMaxSn ?? 90),
  otoKir: 6, sonHediye: 0, canavarZaman: performance.now() + CAN_AYAR.ilkDk * 60000, sohbetVurus: new Map(), sarsinti: 0, odak: null,
};
kulup.durum = S; // tavan süsleri sarsıntıyla sallanır, elektrik kesintisinde ampuller/hüzmeler söner
// Sahnede büyük bir olay var mı? Periyodik etkinlikler (VİP çekimi, tema, kesinti, yeni olaylar) bu varken bekler.
// odak:false → kısa kamera odaklarını (donut, içki vb.) yok say.
function sahneMesgul({ odak = true } = {}) {
  return !!(canavar.aktif || kamyonVar || S.mod === 'parti' || mega.calisiyor || S.karanlik || S.muf || (odak && S.odak));
}
const HEDIYE_SES = { yaprak: 'yaprak', pasta: 'pasta', donut: 'donut', icki: 'icki', robot: 'robot', ekip: 'ekip', konfeti: 'konfeti', kamyon: 'buyuk' };

function katilimciEkle(k) {
  if (!k?.ad) return;
  S.katilimcilar = [k.ad, ...S.katilimcilar.filter(a => a !== k.ad)].slice(0, 30);
}

// ---------- Efektler ----------
const pembe = new THREE.Color(0xff7aa8), camgobegi = new THREE.Color(0x9ff3ff), altin = new THREE.Color(0xffd24a);
const sprayRenk = new THREE.Color(0xbff6ff), tmpV = new THREE.Vector3();
let spreySes = 0;
function sprey(uc, k) {
  uc.getWorldPosition(tmpV);
  const dx = k.x - tmpV.x, dz = k.z - tmpV.z, d = Math.hypot(dx, dz) || 1;
  for (let i = 0; i < 3; i++) {
    const v = rnd(7, 10);
    parca.yay(tmpV.x, tmpV.y, tmpV.z, dx / d * v + rnd(-1, 1), rnd(-2, 0.5), dz / d * v + rnd(-1, 1), sprayRenk, 0.35, 6);
  }
  if (Math.random() < 0.3) parca.yay(k.x + rnd(-0.6, 0.6), 0.1, k.z + rnd(-0.6, 0.6), rnd(-1, 1), rnd(1, 2.5), rnd(-1, 1), camgobegi, 0.6, 4);
  if ((spreySes -= 1) <= 0) { ses.efekt('temizle'); spreySes = 9; }
}
// Temizlenen kirin üstünde yükselen "TEMİZ!" yazısı (küçük havuz, doku paylaşımlı)
const yaziHavuz = (() => {
  const c = document.createElement('canvas'); c.width = 256; c.height = 96; const g = c.getContext('2d');
  g.font = '62px Bungee, Arial Black'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.lineWidth = 10; g.strokeStyle = '#003a2a'; g.strokeText('TEMİZ!', 128, 52); g.fillStyle = '#3dffb0'; g.fillText('TEMİZ!', 128, 52);
  const doku = new THREE.CanvasTexture(c); doku.colorSpace = THREE.SRGBColorSpace;
  return Array.from({ length: 6 }, () => { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: doku, transparent: true, depthTest: false, toneMapped: false })); sp.scale.set(2.2, 0.82, 1); sp.renderOrder = 11; sp.layers.set(1); sp.visible = false; sp.userData.omur = 0; sahne.add(sp); return sp; });
})();
function temizYazisi(x, z) {
  const sp = yaziHavuz.find(s => !s.visible) || yaziHavuz.reduce((a, b) => (a.userData.omur < b.userData.omur ? a : b));
  sp.position.set(x, 1.6, z); sp.userData.omur = 1.2; sp.visible = true;
}
function temizYazilariGuncelle(dt) {
  for (const sp of yaziHavuz) if (sp.visible) {
    sp.userData.omur -= dt; sp.position.y += dt * 1.6;
    sp.material.opacity = Math.min(1, sp.userData.omur * 2); if (sp.userData.omur <= 0) sp.visible = false;
  }
}
kir.silinince = k => {
  parca.patlama(k.x, 0.3, k.z, altin, 22, 2.5, 0.9, 3); ses.efekt('parlama'); if (k.maxHp >= 1.5) temizYazisi(k.x, k.z);
  tz.xp += Math.max(1, Math.round(k.maxHp)); tzUygula(true);
  clearTimeout(tz.kayit); tz.kayit = setTimeout(() => { try { localStorage.setItem('temizlikci', JSON.stringify({ gun: tz.gun, xp: tz.xp })); } catch {} }, 3000);
};
tzUygula(false);
// Temizlikçinin kafasının üstünde emoji tepki balonu
const tepkiBalon = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 160; const doku = new THREE.CanvasTexture(c); doku.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: doku, transparent: true, depthTest: false, toneMapped: false, color: 0xaaaaaa })); // parlamada beyaz lekeye dönmesin
  sp.scale.set(2.2, 2.2, 1); sp.position.y = 3.9; sp.renderOrder = 12; sp.layers.set(1); sp.visible = false; anaModel.kok.add(sp);
  return { sp, c, doku, omur: 0, son: 0 };
})();
function tepki(emoji, sure = 2.2, zorla = false) {
  const b = tepkiBalon, simdi = performance.now();
  if (!zorla && b.omur > 0.6 && simdi - b.son < 1500) return;
  b.son = simdi;
  const g = b.c.getContext('2d'); g.clearRect(0, 0, 160, 160);
  g.fillStyle = '#fff'; g.strokeStyle = '#1a0030'; g.lineWidth = 6;
  g.beginPath(); g.arc(80, 70, 60, 0, Math.PI * 2); g.moveTo(66, 124); g.lineTo(80, 152); g.lineTo(94, 124); g.fill(); g.stroke();
  g.fillStyle = '#fff'; g.beginPath(); g.arc(80, 70, 56, 0, Math.PI * 2); g.fill();
  g.font = '72px "Segoe UI Emoji","Apple Color Emoji","Noto Color Emoji",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(emoji, 80, 76);
  b.doku.needsUpdate = true; b.omur = sure; b.sp.visible = true;
}
function tepkiGuncelle(dt) {
  const b = tepkiBalon; if (!b.sp.visible) return;
  b.omur -= dt; const yas = performance.now() - b.son;
  const s = yas < 250 ? 0.3 + (yas / 250) * 1.15 : yas < 400 ? 1.45 - ((yas - 250) / 150) * 0.15 : 1.3;
  b.sp.scale.setScalar(1.7 * Math.max(0.01, b.omur < 0.25 ? s * b.omur * 4 : s));
  b.sp.position.y = 3.9 + Math.sin(yas / 200) * 0.06;
  if (b.omur <= 0) b.sp.visible = false;
}

kir.yereDusunce = k => {
  if (k.tur === 'donut' || k.tur === 'pasta') tepki(sec(k.tur === 'donut' ? ['😱', '🤯', '😨'] : ['😵', '🤢', '😤']));
  if (k.tur === 'donut') { S.sarsinti = 0.6; ses.efekt('gurultu'); parca.patlama(k.x, 0.4, k.z, new THREE.Color(0xd08a3a), 50, 6); }
  else if (k.tur === 'pasta') { ses.efekt('splat'); parca.patlama(k.x, 0.3, k.z, pembe, 40, 5); }
  else if (k.tur === 'poset' || k.tur === 'cop') { ses.efekt('splat'); S.sarsinti = Math.max(S.sarsinti, 0.15); }
  else if (k.tur === 'yaprak') parca.patlama(k.x, 0.2, k.z, new THREE.Color(0xff2b55), 12, 2);
};

// Hediyeyle gelen kirin üstünde gönderenin adı + fotoğrafı (kendi pisliğini ekranda görsün)
let kirSahibi = null;
kir.eklenince = k => {
  const ks = kirSahibi;
  if (!ks || ks.kullanildi || performance.now() > ks.bitis || !ks.kullanici?.ad) return;
  if (kir.liste.reduce((n, x) => n + (x.etiket ? 1 : 0), 0) >= 8) return;
  ks.kullanildi = true;
  const e = kisiEtiketi(ks.kullanici, '#ff9ad8'); e.scale.set(3.6, 0.9, 1); e.position.y = 1.5; k.grup.add(e); k.etiket = e;
};

const vfx = new Vurus({ sahne, kamera, renderer, bloom, kir, parca, oyuncu: ana, gorsel: ayar.gorsel || {} }); // hediye vuruşu + uçan ikon (vurus.js)

function oyuncuYakini() { const p = kulup.rastgeleBos({ x: ana.x, z: ana.z, yaricap: 3 }); return p; }

function yardimDolu() { // çok fazla yardımcı varsa yenisini getirmek yerine mevcutların süresini uzat
  const aktif = yardimcilar.filter(y => !y.cikiyor);
  if (aktif.length < 8) return false;
  for (const y of aktif) { y.bitis += 10000; parca.patlama(y.ajan.x, 1.5, y.ajan.z, new THREE.Color(0x00ff9d), 15, 2, 0.8, 2); }
  ses.efekt('yardim'); return true;
}
const ETKILER = {
  yaprak(k, kaynak) {
    ses.efekt('pop');
    // tek yığın değil: kulübün her yerine küçük küçük yaprak + biraz konfeti saçılır
    for (let i = 0; i < 7; i++) { const p = kulup.rastgeleBos(i < 3 ? (kaynak ? { x: kaynak.x, z: kaynak.z, yaricap: 3.5 } : BOLGELER.pist) : null); kir.ekle(i === 6 ? 'konfeti' : 'yaprak', p.x, p.z, { dus: true, gecikme: i * 0.15, olcek: 0.55 }); }
    for (let i = 0; i < 80; i++) parca.yay(rnd(-5, 5), rnd(6, 9), rnd(-9, 0), rnd(-0.5, 0.5), rnd(-2, 0), rnd(-0.5, 0.5), new THREE.Color(0xff2b55), 3, 2);
  },
  konfeti(k, kaynak) {
    ses.efekt('pop');
    for (let i = 0; i < 2; i++) { const p = kulup.rastgeleBos(kaynak && i === 0 ? { x: kaynak.x, z: kaynak.z, yaricap: 3 } : null); kir.ekle('konfeti', p.x, p.z, { dus: true, gecikme: i * 0.2 }); }
    for (let i = 0; i < 120; i++) parca.yay(rnd(-8, 8), rnd(6, 9), rnd(-12, 10), rnd(-1, 1), rnd(-1, 0), rnd(-1, 1), new THREE.Color().setHSL(Math.random(), 1, 0.6), 3.5, 1.5);
  },
  pasta(k, kaynak) {
    // Kenardan (ya da gönderenin karakterinden) temizlikçiye doğru fırlatılan pasta
    const hedef = oyuncuYakini();
    const bas = kaynak || sec([{ x: -9, z: rnd(-8, 8) }, { x: 9, z: rnd(-8, 8) }, { x: rnd(-6, 6), z: 15 }]);
    const top = nesne('cake', 1.1) || new THREE.Mesh(new THREE.SphereGeometry(0.4, 14, 10), new THREE.MeshStandardMaterial({ color: 0xffc0d8, roughness: 0.4, emissive: 0x401020 }));
    top.castShadow = true; sahne.add(top);
    let t = 0; const sure = 1.0;
    animasyonlar.push(dt => {
      t += dt; const u = Math.min(1, t / sure);
      top.position.set(bas.x + (hedef.x - bas.x) * u, 2 + Math.sin(u * Math.PI) * 4 - u * 1.6, bas.z + (hedef.z - bas.z) * u);
      top.rotation.x += dt * 10;
      parca.yay(top.position.x, top.position.y, top.position.z, 0, 0, 0, pembe, 0.3, 0);
      if (u >= 1) { serbestBirak(top); const k = kir.ekle('pasta', hedef.x, hedef.z, { olcek: 1.15 }); kir.yereDusunce(k); return true; }
    });
  },
  donut(k, kaynak) {
    const p = kulup.rastgeleBos(kaynak ? { x: kaynak.x, z: kaynak.z - 1.5, yaricap: 2 } : sec([BOLGELER.pist, BOLGELER.kapi, null]));
    kir.ekle('donut', p.x, p.z, { dus: true, olcek: 1.15 });
    S.odak = { x: p.x, z: p.z, bitis: performance.now() + 2500 };
  },
  icki() {
    ses.efekt('su');
    // Bardan başlayıp yayılan içki seli
    const zz = rnd(-6, 1);
    for (let i = 0; i < 4; i++) {
      setTimeout(() => {
        const x = -6.3 + i * 1.9, z = zz + rnd(-1.5, 1.5);
        kir.ekle('icki', x, z, { olcek: 1 + i * 0.12 });
        parca.patlama(x, 0.2, z, new THREE.Color(sec([0xffb020, 0xa020ff, 0x20ff90])), 35, 4, 0.8);
      }, i * 380);
    }
    S.odak = { x: -3, z: zz, bitis: performance.now() + 2500 };
  },
  robot(k) {
    if (yardimDolu()) return;
    ses.efekt('yardim'); tepki('🙏');
    const r = new Robot(kulup, kir); r.kok.position.set(rnd(-2, 2), 0, 15.5); sahne.add(r.kok);
    const et = isimEtiketi(k?.ad ? '🤖 ' + k.ad : 'ROBOT', '#00e5ff'); et.position.y = 1.6; et.scale.multiplyScalar(0.7); r.kok.add(et);
    yardimcilar.push({ ajan: r, bitis: performance.now() + 30000 });
  },
  ekip(k) {
    if (yardimDolu()) return;
    ses.efekt('yardim'); tepki('🥹');
    const renkler = [0xff7a00, 0x00c8ff, 0xff2bd6];
    for (let i = 0; i < 3; i++) {
      const m = isci(['mini_male_b', 'mini_female_c', 'mini_male_a'][i], { boy: 1.8, baret: renkler[i] }) || insan({ yelek: renkler[i], sapka: renkler[i], gomlek: 0x333344, boy: 1.15 });
      m.kok.position.set(-2 + i * 2, 0, 16 + i * 0.6); sahne.add(m.kok);
      const a = new Temizlikci(kulup, kir, m, { hiz: 2.5, temizlemeYaricap: 1.3, temizlemeGucu: 1.1 });
      const et = isimEtiketi(k?.ad ? (i === 1 ? k.ad + ' EKİBİ' : 'EKİP') : 'YARDIMCI', i === 1 ? '#ffe94a' : '#00ff9d'); et.position.y = 2.35; et.scale.multiplyScalar(0.7); m.kok.add(et);
      yardimcilar.push({ ajan: a, bitis: performance.now() + 25000 + i * 1500 });
    }
  },
  kamyon(k) {
    if (kamyonVar) { // kamyon zaten içerideyse poşet yağdır
      for (let i = 0; i < 4; i++) { const p = kulup.rastgeleBos(); kir.ekle(sec(['poset', 'cop']), p.x, p.z, { dus: true, gecikme: i * 0.2 }); }
      return;
    }
    kamyonVar = true;
    const tk = kenneyKamyon(nesne) || kamyonModel(); sahne.add(tk.kok); tk.kok.position.set(0, 0, 27);
    if (k?.ad) { const et = isimEtiketi('🦁 ' + k.ad, '#ffe94a'); et.position.y = 4.2; et.scale.multiplyScalar(1.6); tk.kok.add(et); }
    let t = 0, dokuldu = false;
    S.odak = { x: 0, z: 4, genis: true, bitis: performance.now() + 11000 };
    ses.efekt('korna');
    animasyonlar.push(dt => {
      t += dt;
      tk.tepe.material.color.setHSL(0.08, 1, (Math.sin(t * 12) > 0) ? 0.55 : 0.2);
      if (t < 3) { // geri geri gir
        const u = t / 3, e = 1 - Math.pow(1 - u, 2);
        tk.kok.position.z = 27 - e * 16; for (const w of tk.tekerler) w.rotation.x -= dt * 6 * (1 - u);
      } else if (t < 6) { // damperi kaldır
        const u = (t - 3) / 3; tk.damper.rotation.x = (tk.kolBas?.x || 0) - Math.min(1, u * 1.4) * (tk.kenney ? 1.2 : 0.85);
        if (u > 0.35 && !dokuldu) {
          dokuldu = true; S.sarsinti = 0.8; ses.efekt('gurultu');
          for (let i = 0; i < 10; i++) {
            const p = kulup.rastgeleBos({ x: rnd(-4, 4), z: rnd(-2, 7), yaricap: 2.5 });
            kir.ekle(i % 3 === 0 ? 'icki' : sec(['poset', 'cop', 'poset']), p.x, p.z, { dus: true, gecikme: i * 0.12, olcek: 1.1 });
          }
        }
        if (dokuldu) for (let i = 0; i < 3; i++) parca.yay(rnd(-1, 1), 2.5, 8.5, rnd(-2, 2), rnd(0, 2), rnd(-6, -2), new THREE.Color(0x3a2a18), 1.2, 9);
      } else if (t < 7.5) { tk.damper.rotation.x = (tk.kolBas?.x || 0) - (tk.kenney ? 1.2 : 0.85) * (1 - (t - 6) / 1.5); }
      else if (t < 10) { // çık
        const u = (t - 7.5) / 2.5; tk.kok.position.z = 11 + u * u * 18; for (const w of tk.tekerler) w.rotation.x += dt * 8;
      } else { serbestBirak(tk.kok); kamyonVar = false; return true; }
    });
  },
};

// ---------- Boşta kirlenme olayları (hediye yokken) ----------
const misafirler = [];
const KULUP = { ad: 'Kulüp' };
function kirSac(tur, bolge, n, { olcek = 0.7, aralik = 0.2 } = {}) {
  for (let i = 0; i < n; i++) { const p = kulup.rastgeleBos(bolge); kir.ekle(typeof tur === 'function' ? tur() : tur, p.x, p.z, { dus: true, gecikme: i * aralik, olcek }); }
}
const BOSTA_OLAYLAR = {
  misafir() { // bir müşteri içeri girer, ortalığa çöp atarak dolaşır, çıkar
    if (misafirler.length >= 2) return BOSTA_OLAYLAR.tavan();
    const m = isci(sec(KARAKTERLER.filter(k => k !== 'mini_male_e' && k !== 'mini_male_d')), { boy: rnd(1.7, 1.9), aletli: false, baret: null, tank: false });
    if (!m) return BOSTA_OLAYLAR.tavan();
    m.kok.position.set(rnd(-1.5, 1.5), 0, 16.5); sahne.add(m.kok);
    const ajan = new Yuruyen(kulup, m, { hiz: rnd(2.2, 2.8) });
    const duraklar = [kulup.rastgeleBos(sec([BOLGELER.bar, BOLGELER.pist, BOLGELER.vip, null])), kulup.rastgeleBos(sec([BOLGELER.pist, null]))];
    const g = { ajan, duraklar, atilacak: 3 + Math.floor(Math.random() * 2), sonraki: rnd(1, 2) };
    ajan.git(duraklar[0].x, duraklar[0].z); misafirler.push(g);
    arayuz.akis(KULUP, '🚶 Dağınık müşteri geldi!');
  },
  bardak() { // barda bardaklar devrilir
    const p = kulup.rastgeleBos(BOLGELER.bar);
    parca.patlama(p.x, 1.2, p.z, new THREE.Color(0x40c0ff), 40, 4); ses.efekt('splat');
    kir.ekle('icki', p.x, p.z, { olcek: 0.8 }); kirSac('cop', { x: p.x, z: p.z, yaricap: 2.5 }, 2, { olcek: 0.6 });
    arayuz.akis(KULUP, '🍹 Bar dağıldı!');
  },
  balon() { // pistte balon patlar, konfeti saçılır
    const p = kulup.rastgeleBos(BOLGELER.pist);
    parca.patlama(p.x, 2.5, p.z, new THREE.Color().setHSL(Math.random(), 1, 0.6), 70, 6, 1.2, 4); ses.efekt('pop');
    kirSac('konfeti', { x: p.x, z: p.z, yaricap: 3.5 }, 4, { olcek: 0.55, aralik: 0.1 });
    arayuz.akis(KULUP, '🎈 Balon patladı!');
  },
  ruzgar() { // kapıdan rüzgârla çöp uçuşur
    for (let i = 0; i < 40; i++) parca.yay(rnd(-2, 2), rnd(0.5, 2.5), 15, rnd(-2, 2), rnd(0, 1.5), rnd(-6, -3), new THREE.Color(0xc8b090), 1.5, 1);
    kirSac('cop', { x: 0, z: 8, yaricap: 5 }, 4, { olcek: 0.6, aralik: 0.25 });
    arayuz.akis(KULUP, '💨 Rüzgâr çöp getirdi!');
  },
  tavan() { // tavandan süs, yaprak ve konfeti dökülür
    for (let i = 0; i < 70; i++) parca.yay(rnd(-8, 8), rnd(7, 9), rnd(-10, 10), rnd(-0.5, 0.5), rnd(-1.5, 0), rnd(-0.5, 0.5), new THREE.Color().setHSL(Math.random(), 1, 0.6), 3, 1.5);
    kirSac(() => sec(['yaprak', 'konfeti', 'konfeti']), null, 5, { olcek: 0.5, aralik: 0.15 });
    ses.efekt('pop'); arayuz.akis(KULUP, '✨ Tavandan süs döküldü!');
  },
};
function bostaOlay() { BOSTA_OLAYLAR[sec(['misafir', 'misafir', 'bardak', 'balon', 'ruzgar', 'tavan'])](); }
function misafirGuncelle(dt, t) {
  for (let i = misafirler.length - 1; i >= 0; i--) {
    const g = misafirler[i], a = g.ajan;
    a.hareket(dt); a.animasyon(dt, t);
    if (!g.cikiyor) {
      g.sonraki -= dt;
      if (g.sonraki <= 0 && g.atilacak > 0) { g.atilacak--; g.sonraki = rnd(1.2, 2.2); kir.ekle(sec(['cop', 'cop', 'icki', 'konfeti']), a.x + rnd(-0.5, 0.5), a.z + rnd(-0.5, 0.5), { olcek: 0.7 }); ses.efekt('splat'); }
      if (!a.yolNoktalari.length) {
        const d = g.duraklar.shift();
        if (d) a.git(d.x, d.z); else { g.cikiyor = true; a.git(rnd(-1.5, 1.5), 17); }
      }
    } else if (a.z > 16.5 || !a.yolNoktalari.length) { karakterSil(a); misafirler.splice(i, 1); }
  }
}

// ---------- Pislik Canavarı ----------
function canavarBaslat() {
  if (canavar.aktif) return;
  if (S.mod === 'parti') partiBitir(true);
  canavar.baslat({ can: CAN_AYAR.can, sureSn: CAN_AYAR.sureSn });
  S.odak = { x: 0, z: -4.5, bitis: performance.now() + 3500 };
  arayuz.akis({ ad: '!' }, '🦠 PİSLİK CANAVARI GELDİ!');
  ses.konus('canavar_geldi', 5, 10); tepki('😨', 3, true);
}
const atisMat = new THREE.MeshBasicMaterial({ color: 0xffe36a, toneMapped: false });
const atisGeo = new THREE.SphereGeometry(0.28, 12, 10);
function canavaraAt(kullanici, hasar, boy = 1) { // aşağıdan canavara uçan parlak top
  if (!canavar.aktif || !canavar.m) return;
  const top = new THREE.Mesh(atisGeo, atisMat); top.scale.setScalar(boy);
  const bas = { x: rnd(-6, 6), y: 2, z: 13 }; top.position.set(bas.x, bas.y, bas.z); sahne.add(top);
  const renk = new THREE.Color().setHSL(Math.random(), 1, 0.65);
  let t = 0; const sure = 0.55;
  animasyonlar.push(dt => {
    t += dt; const u = Math.min(1, t / sure);
    const h = canavar.m?.kok.position || { x: 0, z: -4.5 };
    top.position.set(bas.x + (h.x - bas.x) * u, bas.y + Math.sin(u * Math.PI) * 3 + u * -0.6, bas.z + (h.z - bas.z) * u);
    parca.yay(top.position.x, top.position.y, top.position.z, rnd(-0.5, 0.5), rnd(-0.5, 0.5), rnd(-0.5, 0.5), renk, 0.35, 0);
    if (u >= 1) { top.removeFromParent(); ses.efekt('vur'); canavar.vur(hasar, kullanici); return true; }
  });
}
function canavarBitti(sonuc, avcilar) {
  avcilar = avcilar.filter(a => a.kullanici?.id !== '__temizlikci');
  S.canavarZaman = performance.now() + CAN_AYAR.aralikDk * 60000;
  S.sohbetVurus.clear(); // VUR yazanların kaydı bir sonraki canavara taşınmasın
  if (sonuc === 'yenildi') {
    const ilk = avcilar[0];
    if (ilk) kulup.ledKahraman(ilk.kullanici, 'CANAVAR AVCISI!', `${Math.round(ilk.hasar)} hasar verdi`, 12, '🏆 CANAVARI YENDİ');
    arayuz.akis(ilk?.kullanici || { ad: '!' }, `🏆 Avcı: ${ilk?.kullanici?.ad || 'herkes'}`);
    for (const a of avcilar.slice(1, 3)) arayuz.akis(a.kullanici, `⚔️ ${a.kullanici.ad}: ${Math.round(a.hasar)} hasar`);
    ses.konus('canavar_yenildi', 5, 10); havaiFisek(6); mudavim.tezahurat(); tepki('😎', 3.5, true);
    setTimeout(() => { if (S.mod === 'normal' && !canavar.aktif) partiBaslat(); }, 7000);
  } else {
    arayuz.akis({ ad: '!' }, '😈 Canavar kaçtı, balçık bıraktı!');
    ses.konus('canavar_kacti', 5, 10); tepki('😩', 3, true);
  }
}

// ---------- Elektrik kesintisi (nadir sürpriz olay) ----------
const fener = new THREE.SpotLight(0xfff2d0, 0, 18, 0.42, 0.5, 1.2);
fener.position.set(0, 1.6, 0.2); const fenerHedef = new THREE.Object3D(); fenerHedef.position.set(0, 0, 5);
anaModel.kok.add(fener); anaModel.kok.add(fenerHedef); fener.target = fenerHedef;
const fenerHuzme = (() => { // karanlıkta görünen ışık konisi
  const g = new THREE.ConeGeometry(1.1, 6, 24, 1, true); g.translate(0, -3, 0); g.rotateX(-Math.PI / 2 + 0.22);
  const c = document.createElement('canvas'); c.width = 4; c.height = 128; const x = c.getContext('2d');
  const gr = x.createLinearGradient(0, 0, 0, 128); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(1, 'rgba(255,255,255,1)'); x.fillStyle = gr; x.fillRect(0, 0, 4, 128);
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0xfff0c0, map: new THREE.CanvasTexture(c), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
  m.position.set(0, 1.6, 0.25); m.visible = false; anaModel.kok.add(m); return m;
})();
function elektrikKes() {
  if (S.mod !== 'normal' || sahneMesgul({ odak: false })) return;
  S.karanlik = { t: 0, sure: 8 };
  ses.efekt('gurultu'); tepki('😱', 2, true);
  arayuz.akis({ ad: '⚡' }, '⚡ Elektrikler kesildi!');
}
function karanlikGuncelle(dt) {
  const k = S.karanlik; if (!k) return;
  k.t += dt;
  const titre = t => (Math.sin(t * 40) > 0 ? 1 : 0.15);
  let pozlama;
  if (k.t < 0.9) pozlama = 1.05 * titre(k.t);
  else if (k.t < k.sure) { pozlama = 0.1; if (!k.fener && k.t > 1.6) { k.fener = true; tepki('🔦', 3, true); ses.konus('karanlik', 4, 6); } }
  else if (k.t < k.sure + 0.9) { pozlama = 1.05 * titre(k.t); if (!k.dagit) { k.dagit = true; karanlikSurprizi(); } }
  else { pozlama = 1.05; S.karanlik = null; fener.intensity = 0; fenerHuzme.visible = false; }
  renderer.toneMappingExposure = pozlama;
  fener.intensity = k.fener && S.karanlik ? 260 : 0;
  fenerHuzme.visible = fener.intensity > 0; fenerHuzme.material.opacity = 0.22 + Math.random() * 0.03;
}
function karanlikSurprizi() { // ışıklar gelince: karanlıkta biri ortalığı dağıtmış!
  for (let i = 0; i < 4; i++) { const p = kulup.rastgeleBos(); kir.ekle(sec(['cop', 'icki', 'konfeti', 'yaprak']), p.x, p.z, { olcek: 0.8 }); }
  arayuz.akis({ ad: '👻' }, '👻 Karanlıkta biri ortalığı dağıtmış!'); tepki('😤', 2.5, true); ses.efekt('ding');
}

// ---------- Kurye: hediye atanın kendi karakteri içeri koşar, pisliği kendi yapar ----------
const kuryeler = [];
const KURYE_ETKI = new Set(['yaprak', 'konfeti', 'pasta', 'donut', 'icki']);
function kuryeGonder(kullanici, etki, tekrar) {
  if (!KURYE_ETKI.has(etki) || kuryeler.length >= (ayar.kuryeMaks ?? 3) || S.mod === 'parti' || canavar.aktif || !kullanici?.ad) return false;
  const m = isci(karakterSec(String(kullanici.id || kullanici.ad)), { boy: 1.85, aletli: false, baret: null, tank: false });
  if (!m) return false;
  m.kok.position.set(rnd(-1.5, 1.5), 0, 16.5); sahne.add(m.kok);
  const et = kisiEtiketi(kullanici, '#ff9ad8'); et.scale.set(3.4, 0.85, 1); et.position.y = 2.5; m.kok.add(et);
  const ajan = new Yuruyen(kulup, m, { hiz: 3 }); ajan.carpan = 1.7;
  const h = kulup.rastgeleBos(etki === 'icki' ? { x: -3.2, z: -2.5, yaricap: 1.5 } : { x: rnd(-2.5, 2.5), z: rnd(-4, 1), yaricap: 1.5 });
  ajan.git(h.x, h.z);
  kuryeler.push({ ajan, kullanici, etki, tekrar, durum: 'geliyor', t: 0 });
  return true;
}
function kuryeGuncelle(dt, t) {
  for (let i = kuryeler.length - 1; i >= 0; i--) {
    const k = kuryeler[i], a = k.ajan;
    a.hareket(dt); a.animasyon(dt, t); k.t += dt;
    if (k.durum === 'geliyor' && (!a.yolNoktalari.length || k.t > 9)) {
      k.durum = 'atiyor'; k.t = 0; a.dans = true; a.bakis(ana.x, ana.z, 1, 99);
      parca.patlama(a.x, 2, a.z, pembe, 30, 3, 0.8, 4); ses.efekt('pop');
      for (let j = 0; j < k.tekrar; j++) setTimeout(() => {
        kirSahibi = { kullanici: k.kullanici, bitis: performance.now() + 2600 };
        ETKILER[k.etki]?.(k.kullanici, { x: a.x, y: 1.6, z: a.z });
      }, 250 + j * 650);
    } else if (k.durum === 'atiyor' && k.t > 2.4 + k.tekrar * 0.65) {
      k.durum = 'gidiyor'; a.dans = false; a.git(rnd(-1.5, 1.5), 17);
    } else if (k.durum === 'gidiyor' && (a.z > 16.4 || !a.yolNoktalari.length)) { karakterSil(a); kuryeler.splice(i, 1); }
  }
}

// ---------- Hediye işleme ----------
function hediyeEtkisi(h) {
  const ad = (h.ad || '').toLowerCase().trim();
  const tanim = (ayar.hediyeler || []).find(g => g.isimler.some(i => i.toLowerCase() === ad));
  const elmas = h.elmas || 0;
  if (elmas >= (ayar.buyukHediyeMinElmas ?? 100)) return { etki: 'kamyon', buyuk: true, tanim };
  if (tanim) return { etki: tanim.etki, tanim };
  let etki = 'konfeti';
  for (const k of ayar.listedeOlmayanHediye || []) if (elmas >= k.minElmas) etki = k.etki;
  return { etki, buyuk: etki === 'kamyon' };
}

function hediyeGeldi(o) {
  const { kullanici, hediye } = o;
  katilimciEkle(kullanici); S.sonHediye = performance.now(); S.sonGonderen = kullanici;
  vip?.kutla(kullanici);
  const { etki, buyuk, tanim } = hediyeEtkisi(hediye);
  const adet = Math.min(Math.max(1, hediye.adet || 1), ayar.seriHediyeMaxTekrar ?? 10);
  const ikon = tanim?.ikon || (buyuk ? '🦁' : '🎁');
  const ad = kullanici?.ad || 'Biri';
  const ilk = o.ilkHediye && ILK.aktif;
  arayuz.akis(kullanici, ilk ? `🎉 İLK HEDİYE: ${ad}` : `${ikon} ${ad}: ${hediye.ad}${adet > 1 ? ' x' + adet : ''}`);
  const aciklama = (ilk ? '🎉 YENİ DESTEKÇİ · ' : '') + (buyuk ? 'ÇÖP KAMYONU GELİYOR!' : (tanim?.aciklama || (etki === 'konfeti' ? 'Konfeti!' : etki)).toUpperCase());
  if (S.mod === 'parti') partiBitir(true);
  const toplamElmas = Math.max(1, hediye.elmas || 1) * Math.max(1, hediye.adet || 1);
  const megaMi = ayar.megaGosteri !== false && toplamElmas >= (ayar.megaHediyeMinElmas ?? 1000);
  if (!megaMi) arayuz.hediyeAfis(kullanici, `${ad} → ${ikon} ${hediye.ad}${adet > 1 ? ' x' + adet : ''}`, aciklama);
  if (megaMi) mega.baslat(kullanici, hediye.ad || 'Hediye', toplamElmas);
  if (S.muf?.asama === 'kontrol' && (etki === 'robot' || etki === 'ekip')) kurtaranEkle(kullanici, toplamElmas, ikon);
  const patronOldu = taht ? patronDene(o, kullanici, toplamElmas) : false; // tahta oturan aynı anda kurye olarak koşmasın
  vfx.hediye(etki, ikon, toplamElmas, kullanici, megaMi);
  if (ilk && !megaMi) ilkHediyeKutla(kullanici, buyuk); // mega gösteriye denk gelirse sadece mega
  if (buyuk && !megaMi) { mudavim.tezahurat(); kulup.ledKahraman(kullanici, `${hediye.ad} gönderdi!`, 'Çöp kamyonu yolda!', 14); if (!kamyonVar) S.odak = { led: true, bitis: performance.now() + 3200 }; }

  // Canavar varken kirleten hediyeler canavara saldırıya dönüşür (yardımcılar yine gelir)
  const saldiri = canavar.aktif && !['robot', 'ekip', 'kamyon'].includes(etki);
  if (canavar.aktif) {
    const hasar = (8 + (hediye.elmas || 1) * 3);
    for (let i = 0; i < Math.min(adet, 10); i++) setTimeout(() => canavaraAt(kullanici, hasar * (adet > 10 && i === 9 ? adet - 9 : 1), buyuk ? 1.6 : 1), i * 180);
  }
  if (saldiri) { ses.efekt('pop'); hediyeSonu(buyuk, etki); return; }
  const cilginCarpan = performance.now() < (S.cilginBitis || 0) && etki !== 'kamyon' ? 2 : 1;
  const tekrar = Math.min(12, ((etki === 'robot' || etki === 'ekip' || etki === 'kamyon') ? Math.min(adet, 3) : adet) * cilginCarpan);
  const gecikme = megaMi ? 14000 : buyuk && S.odak?.led ? 2800 : 0;
  if (!buyuk && !megaMi && !patronOldu && kuryeGonder(kullanici, etki, tekrar)) { hediyeSonu(buyuk, etki); return; }
  for (let i = 0; i < tekrar; i++) setTimeout(() => { kirSahibi = ['robot', 'ekip', 'kamyon'].includes(etki) ? null : { kullanici, bitis: performance.now() + 2600 }; ETKILER[etki]?.(kullanici); }, gecikme + i * (etki === 'kamyon' ? 11000 : 650));

  hediyeSonu(buyuk, etki);
}
// ---------- Sıradaki olay şeridi (canavar, beğeni partisi, kulüp seviyesi; elektrik kesintisi sürpriz kalır) ----------
const SIRA = { aktif: true, degisimSn: 6, ...(ayar.siradaki || {}) }; SIRA.degisimSn = Math.max(1, +SIRA.degisimSn || 6);
function siradakiGuncelle(simdi) {
  if (!SIRA.aktif || sahneMesgul({ odak: false })) return arayuz.siradaki(null);
  const liste = [];
  if (CAN_AYAR.aktif) {
    const sn = Math.max(0, Math.ceil((S.canavarZaman - simdi) / 1000));
    liste.push({ ikon: '🦠', ad: 'CANAVAR', deger: sn > 0 ? `${Math.floor(sn / 60)}:${String(sn % 60).padStart(2, '0')}` : 'GELİYOR!', acil: sn <= 30 });
  }
  const hedef = ayar.begeniHedefi ?? 1000;
  if (hedef > 0 && !S.hedefBekliyor) liste.push({ ikon: '🪩', ad: 'PARTİYE', deger: `${Math.max(0, hedef - S.hedefBegeni)} ❤️` });
  const sonraki = SEVIYELER[seviye.seviye + 1];
  if (sonraki && S.seviyeToplam != null) liste.push({ ikon: '⭐', ad: `SEVİYE ${seviye.seviye + 2} İÇİN`, deger: `${Math.max(1, sonraki.esik - S.seviyeToplam)} 💎` });
  if (taht) liste.push({ ikon: '👑', ad: S.patron ? 'TAHTI KAP' : 'TAHT BOŞ', deger: `${patronFiyat(S.patron, PATRON)}+ 💎` });
  if (!liste.length) return arayuz.siradaki(null);
  const acil = liste.find(x => x.acil); // canavar son 30 sn: sabit kalır, yanıp söner
  arayuz.siradaki(acil || liste[Math.floor(simdi / (SIRA.degisimSn * 1000)) % liste.length]);
}

// ---------- Kulübün Patronu: daha büyük tek hediye atan tahtı kapar (değer zamanla erir) ----------
// Karar sunucuda verilir ve kaydedilir (sayfa yenilenince patron kaybolmaz, gün değişince sıfırlanır);
// sunucudan geçmeyen olaylarda (klavye testi) aynı kural burada uygulanır.
S.patron = null; S.patronBekle = null;
const bugunTR = () => new Date().toLocaleDateString('tr-TR');
function patronDene(o, kullanici, deger) {
  let yeni = null;
  if ('patronYeni' in o) { if (o.patronYeni) yeni = o.patron; }
  else if (kullanici?.ad && deger >= patronFiyat(S.patron, PATRON)) yeni = { id: kullanici.id || kullanici.ad, ad: kullanici.ad, foto: kullanici.foto || null, deger, zaman: Date.now(), gun: bugunTR(), yerel: true };
  if (!yeni) return false;
  const ayni = S.patron && String(S.patron.id) === String(yeni.id);
  S.patron = yeni;
  if (ayni && !S.patronBekle) { taht.kutla(); arayuz.akis(kullanici, `👑 ${yeni.ad} tahtını sağlamlaştırdı (${deger} 💎)`); return true; }
  // Mega gösteri, kamyon vb. kamera odağı bitsin, sonra tören (en geç 30 sn bekler, sonra sessiz oturur)
  S.patronBekle = { p: yeni, son: performance.now() + 30000 };
  return true;
}
function patronIsle(simdi) {
  const b = S.patronBekle;
  if (b) {
    const gec = simdi > b.son;
    if (gec || (!mega.calisiyor && !S.karanlik && !S.odak)) { S.patronBekle = null; patronToreni(b.p, !gec); }
  }
  if (simdi - (S.patronPlakaZaman || 0) > 1000) {
    S.patronPlakaZaman = simdi;
    if (S.patron?.gun && S.patron.gun !== bugunTR()) { S.patron = null; taht.indir(false); } // gün değişti: taht boşalır
    taht.plakaYaz(patronFiyat(S.patron, PATRON), !S.patron);
  }
}
function patronToreni(p, gosterisli) {
  const eski = taht.oturan?.kisi;
  taht.oturt(p, true);
  arayuz.akis(p, eski ? `👑 ${p.ad} tahtı kaptı! ${eski.ad} düştü!` : `👑 ${p.ad} kulübün patronu oldu!`);
  if (!gosterisli) return; // kamera meşgulken sessizce oturur
  if (S.mod === 'normal' && !canavar.aktif && !kamyonVar) {
    const d = 11; // tahtın önünden kısa yakın çekim (dikey ekran dar; taht ekranın alt yarısında kalsın: üstte arayüz var)
    S.odak = { poz: [TAHT.x + Math.sin(TAHT.ry) * d, 5.6, TAHT.z + Math.cos(TAHT.ry) * d, TAHT.x, 2.4, TAHT.z], bitis: performance.now() + (PATRON.kameraSn ?? 3) * 1000 };
  }
  ses.efekt('korna'); setTimeout(() => ses.efekt('yardim'), 400);
  tepki(eski ? sec(['😲', '🫢', '🫡']) : '🫡', 2.5, true); mudavim.tezahurat();
  ses.konus('patron', 5, 8);
}
function patronYukle(p) { // sunucudan (bağlanınca): mevcut patron törensiz oturur
  if (p && p.gun && p.gun !== bugunTR()) p = null;
  if (!p && S.patron?.yerel) return; // klavye testiyle oturan patronu sunucunun boş cevabı silmesin
  S.patron = p || null;
  if (p) taht.oturt(p, false); else taht.indir(false);
}

// ---------- Sağlık Müfettişi Baskını ----------
// Temizlik uzun süre (MUF.bekleSn) %MUF.esikYuzde altında kalırsa müfettiş gelir: MUF.sureSn içinde %MUF.hedefYuzde temizlik ister.
// İzleyiciler yardım hediyeleri (robot/ekip) ve sohbete TEMİZLE yazarak kurtarır. Oyun asla durmaz: başarısızlık sadece kısa bir şaka.
S.muf = null; S.mufPis = 0; S.sonMufettis = performance.now() - (MUF.aralikDk - MUF.ilkDk) * 60000;
const MUF_KISI = { ad: 'Müfettiş' }; // akış/afiş avatarı (emoji ilk harf olarak bozuk çıkıyordu)
function mufettisBaslat(zorla = false) {
  if (!mufettis || S.muf) return false;
  if (!zorla && sahneMesgul()) return false;
  if (S.mod === 'parti') partiBitir(true);
  if (zorla && kir.toplam() < 32 * (1 - MUF.esikYuzde / 100)) { // test: önce kulübü yeterince kirlet
    const p = kulup.rastgeleBos(BOLGELER.pist);
    for (let i = 0; i < 9; i++) { const q = kulup.rastgeleBos(i < 4 ? { x: p.x, z: p.z, yaricap: 4 } : null); kir.ekle(sec(['poset', 'icki', 'cop', 'pasta']), q.x, q.z, { dus: true, gecikme: i * 0.1, olcek: 1.05 }); }
  }
  if (!mufettis.gir()) return false;
  S.muf = { asama: 'giris', kalan: MUF.sureSn, sure: MUF.sureSn, kurtaranlar: new Map(), sohbet: new Map(), sonSans: false, iyiSure: 0, t: 0, stres: 4, sonAkis: 0, son10: false };
  S.mufPis = 0;
  S.odak = { x: 0, z: 12, bitis: performance.now() + 3000 };
  arayuz.hediyeAfis(MUF_KISI, '🕵️ SAĞLIK MÜFETTİŞİ GELDİ!', `${MUF.sureSn} SN İÇİNDE %${MUF.hedefYuzde} TEMİZ OLMALI!`);
  arayuz.akis(MUF_KISI, '🕵️ Müfettiş geldi! 🧴 Parfüm · 🧸 Mishka · TEMİZLE yaz!');
  ses.efekt('korna'); ses.konus('mufettis_geldi', 6, 10); tepki('😱', 3, true); S.sarsinti = Math.max(S.sarsinti, 0.2);
  return true;
}
// Kurtaran izleyici: puan = elmas (hediye) ya da 1 (sohbet). Hediyede her seferinde, sohbette kişi başına bir kez teşekkür.
function kurtaranEkle(k, puan, ikon) {
  const m = S.muf; if (!m || !k?.ad) return;
  const anahtar = String(k.id || k.ad), v = m.kurtaranlar.get(anahtar);
  if (v) v.puan += puan; else if (m.kurtaranlar.size < 200) m.kurtaranlar.set(anahtar, { k, puan });
  const simdi = performance.now();
  if (ikon !== '💬') { arayuz.akis(k, `🦸 ${k.ad} ${ikon} ile kulübü kurtarıyor!`); tepki('🥹', 2, true); ses.konus('mufettis_tesekkur', 4, 6); }
  else if (!v && simdi - m.sonAkis > 2500) { m.sonAkis = simdi; arayuz.akis(k, `🙏 ${k.ad} temizliğe yardım ediyor!`); }
  arayuz.mufettisKurtaran([...m.kurtaranlar.values()].sort((a, b) => b.puan - a.puan).slice(0, 3).map(x => x.k.ad));
}
const mufKopuk = new THREE.Color(0x9ff3ff);
function mufettisSohbet(k) { // sohbete TEMİZLE: rastgele bir kir biraz temizlenir (kişi başına 1.5 sn'de bir)
  const m = S.muf, anahtar = String(k?.id || k?.ad || '?'), simdi = performance.now();
  if (simdi - (m.sohbet.get(anahtar) || 0) < 1500) return;
  if (m.sohbet.size > 300) m.sohbet.clear();
  m.sohbet.set(anahtar, simdi); katilimciEkle(k);
  const adaylar = kir.liste.filter(x => !x.dusuyor && x.hp > 0);
  if (adaylar.length) {
    const x = sec(adaylar);
    parca.patlama(x.x, 0.5, x.z, mufKopuk, 16, 2.5, 0.8, 3); ses.efekt('parlama');
    kir.temizle(x, MUF.sohbetTemizlik);
  }
  kurtaranEkle(k, 1, '💬');
}
function mufettisSonuc(basari) {
  const m = S.muf; m.asama = 'damga'; m.t = 0; m.basari = basari;
  mufettis.damgala(basari); arayuz.mufettisDamga(basari, MUF.kapaliSn);
  S.odak = { x: mufettis.x, z: mufettis.z, bitis: performance.now() + 3200 };
  ses.efekt('vur'); setTimeout(() => ses.efekt('gurultu'), 120); S.sarsinti = Math.max(S.sarsinti, 0.45);
  const liste = [...m.kurtaranlar.values()].sort((a, b) => b.puan - a.puan);
  if (basari) {
    havaiFisek(6); mudavim.tezahurat(); tepki('😎', 3.5, true); setTimeout(() => ses.efekt('yardim'), 300);
    for (let i = 0; i < 90; i++) parca.yay(mufettis.x + rnd(-3, 3), rnd(5, 7), mufettis.z + rnd(-3, 3), rnd(-1, 1), rnd(-1, 0.5), rnd(-1, 1), new THREE.Color().setHSL(Math.random(), 1, 0.6), 3, 1.5);
    if (liste[0]) {
      kulup.ledKahraman(liste[0].k, 'KULÜBÜ KURTARDI!', 'Müfettiş onayladı ✅', 10, '🦸 KURTARICI');
      arayuz.akis(liste[0].k, `✅ ONAYLANDI! Kurtarıcı: ${liste[0].k.ad}`);
      for (const x of liste.slice(1, 3)) arayuz.akis(x.k, `🙏 Teşekkürler ${x.k.ad}!`);
    } else arayuz.akis({ ad: '🧹' }, '✅ ONAYLANDI! Temizlikçi tek başına yetişti!');
    ses.konus('mufettis_onay', 6, 10);
  } else {
    m.kirmizi = true; tepki('😭', 3.5, true);
    arayuz.akis(MUF_KISI, m.sonSans || !(MUF.sonSansSn > 0) ? '🚫 KAPATILDI! (şaka şaka 😅)' : '🚫 KAPATILDI?! Müfettiş son bir şans veriyor...');
    if (liste.length) arayuz.akis(liste[0].k, `🙏 ${liste.map(x => x.k.ad).slice(0, 3).join(', ')}: çabanız için sağ olun!`);
    ses.konus('mufettis_kapandi', 6, 10);
  }
}
function mufettisGuncelle(dt, t, simdi, temizlik) {
  const m = S.muf;
  if (!m) { // tetik: uzun süre çok kirli
    if (S.mod === 'normal' && temizlik < MUF.esikYuzde) S.mufPis += dt; else S.mufPis = Math.max(0, S.mufPis - dt * 2);
    const canavarYakin = CAN_AYAR.aktif && S.canavarZaman - simdi < (MUF.sureSn + MUF.sonSansSn + 25) * 1000;
    if (S.mufPis >= MUF.bekleSn && simdi - S.sonMufettis > MUF.aralikDk * 60000 && !canavarYakin && !sahneMesgul()) mufettisBaslat();
    return;
  }
  const kirliMi = (x, z) => kir.yakindakiler(x, z, 3.2)[0];
  const sonuc = mufettis.kare(dt, t, kirliMi);
  m.t += dt;
  if (m.asama === 'giris') {
    if (m.t > 2.5 && (!mufettis.ajan?.yolNoktalari.length || m.t > 7)) { m.asama = 'kontrol'; mufettis.gez(); }
  }
  if (m.asama === 'giris' || m.asama === 'kontrol') {
    const durakla = canavar.aktif || mega.calisiyor || S.karanlik; // büyük olay sırasında süre işlemez
    if (!durakla) m.kalan = Math.max(0, m.kalan - dt);
    m.iyiSure = temizlik >= MUF.hedefYuzde ? m.iyiSure + dt : 0;
    if (m.asama === 'kontrol') {
      m.stres -= dt;
      if (m.stres <= 0) { m.stres = rnd(6, 9); tepki(sec(['😰', '😓', '😬', '🫣', '🥵']), 2); }
      if (m.kalan <= 10 && !m.son10) { m.son10 = true; ses.konus('mufettis_son10', 5, 5); ses.efekt('ding'); }
      if (m.iyiSure >= MUF.erkenOnaySn && m.sure - m.kalan > 8) mufettisSonuc(true);
      else if (m.kalan <= 0) mufettisSonuc(temizlik >= MUF.hedefYuzde);
      else if (m.t > 12 && Math.floor(m.t / 15) !== Math.floor((m.t - dt) / 15)) ses.konus('mufettis_stres', 2, 6);
    }
  } else if (m.asama === 'damga') {
    if (m.basari ? m.t > 4 : m.t > MUF.kapaliSn) {
      m.kirmizi = false;
      if (!m.basari && !m.sonSans && MUF.sonSansSn > 0) { // son bir şans: süre yeniden başlar
        m.sonSans = true; m.asama = 'kontrol'; m.kalan = m.sure = MUF.sonSansSn; m.iyiSure = 0; m.son10 = MUF.sonSansSn <= 10; m.t = 0;
        mufettis.gez();
        arayuz.hediyeAfis(MUF_KISI, '⏳ SON BİR ŞANS!', `${MUF.sonSansSn} SN · %${MUF.hedefYuzde} TEMİZ OLMALI!`);
        ses.konus('mufettis_sonsans', 6, 8); ses.efekt('korna'); tepki('🙏', 2.5, true);
      } else {
        if (!m.basari) { // ceza: müfettiş giderken biraz daha kir bırakır, espriyle çıkar
          kirSac(() => sec(['cop', 'cop', 'poset', 'konfeti']), { x: mufettis.x, z: mufettis.z, yaricap: 4 }, Math.max(0, MUF.cezaKir | 0), { olcek: 0.75, aralik: 0.25 });
          arayuz.akis(MUF_KISI, '🧾 Müfettiş ceza kesti! (Rüşvet olarak 1 Gül yeter 😅)');
          ses.konus('mufettis_ceza', 5, 8);
        }
        m.asama = 'cikis'; mufettis.cik();
      }
    }
  }
  if (sonuc === 'cikti' || (m.asama === 'cikis' && !mufettis.aktif)) { S.muf = null; S.sonMufettis = simdi; S.mufPis = 0; arayuz.mufettis(null); return; }
  if (simdi - (m.uiZaman || 0) > 200) {
    m.uiZaman = simdi;
    arayuz.mufettis(m.asama === 'cikis' ? null : { kalan: m.kalan, temizlik, hedef: MUF.hedefYuzde, sonSans: m.sonSans, durdu: m.asama === 'damga' });
  }
}

// ---------- İlk hediye karşılaması: hayatında ilk kez hediye atan "YENİ DESTEKÇİ" ----------
const ILK = { aktif: true, ledSn: 7, dakikadaLed: 3, ...(ayar.ilkHediye || {}) };
S.ilkKuyruk = []; S.ilkLedZaman = [];
function ilkHediyeKutla(k, buyuk) {
  if (!k?.ad) return; // akış ve afişte "İLK HEDİYE" zaten yazıyor
  const simdi = performance.now();
  // Akın anında LED kilitlenmesin: dakikada en fazla N karşılama, fazlası sadece akış mesajı
  S.ilkLedZaman = S.ilkLedZaman.filter(z => simdi - z < 60000);
  if (buyuk || S.ilkLedZaman.length >= ILK.dakikadaLed || S.ilkKuyruk.length >= 3) return;
  S.ilkLedZaman.push(simdi);
  S.ilkKuyruk.push({ k, son: simdi + 20000 });
}
function ilkKuyrukIsle(simdi) {
  S.ilkKuyruk = S.ilkKuyruk.filter(x => x.son > simdi);
  const lm = kulup.ledMod;
  if (!S.ilkKuyruk.length || mega.calisiyor || S.karanlik || S.mod === 'parti' || (lm.tur !== 'normal' && simdi < lm.bitis)) return;
  const { k } = S.ilkKuyruk.shift();
  kulup.ledKahraman(k, 'İLK HEDİYESİ!', 'Kulübe hoş geldin!', ILK.ledSn, 'YENİ DESTEKÇİ');
  mudavim.tezahurat(); havaiFisek(2); tepki('🥳', 2.5, true);
  ses.konus('ilk_hediye', 4, 8);
}
function hediyeSonu(buyuk, etki) {
  const simdi = performance.now();
  S.kombo = simdi - S.komboZaman < 5000 ? S.kombo + 1 : 1; S.komboZaman = simdi;
  if (S.kombo >= 3) arayuz.kombo(S.kombo);
  S.sonHediyeler = S.sonHediyeler.filter(z => simdi - z < 6000); S.sonHediyeler.push(simdi);
  // Çılgın Dakika: kısa sürede çok hediye gelince (ör. 20 sn'de 8) ışıklar çıldırır, etkiler ikiye katlanır
  S.cilginSayac = (S.cilginSayac || []).filter(z => simdi - z < (ayar.cilginDakika?.pencereSn ?? 20) * 1000); S.cilginSayac.push(simdi);
  if (simdi > (S.cilginBitis || 0) && S.cilginSayac.length >= (ayar.cilginDakika?.hediyeSayisi ?? 8)) {
    S.cilginBitis = simdi + (ayar.cilginDakika?.sureSn ?? 60) * 1000; S.cilginSayac = [];
    arayuz.hediyeAfis({ ad: '🔥' }, '🔥 ÇILGIN DAKİKA!', 'Her hediye 2 kat etki! Devam!');
    ses.setParti(true); ses.efekt('korna'); havaiFisek(4); mudavim.tezahurat(); tepki('🤪', 3, true);
    ses.konus('cilgin', 5, 8); S.sarsinti = Math.max(S.sarsinti, 0.6);
  }
  if (buyuk) ses.konus('buyuk', 5, 15);
  else if (canavar.aktif) return;
  else if (S.sonHediyeler.length >= 4) ses.konus('kombo', 4, 6);
  else ses.konus(HEDIYE_SES[etki] || 'konfeti', 4, 8);
}

// ---------- Parti ----------
function partiBaslat() {
  S.mod = 'parti'; S.partiBitis = performance.now() + (ayar.partiSuresiSn ?? 25) * 1000; S.sonParti = performance.now(); S.tepeKir = 0;
  ses.setParti(true); ses.konus('temiz', 4, 8); ses.efekt('ding'); tepki('🕺', 3, true);
  kulup.ledParti((ayar.partiSuresiSn ?? 25) + 2);
  const isimler = S.katilimcilar.length ? S.katilimcilar : ['Misafir'];
  const sayi = 14;
  for (let i = 0; i < sayi; i++) {
    const m = isci(KARAKTERLER.filter(k => k !== 'mini_male_e' && k !== 'mini_male_d')[i % 10], { boy: rnd(1.7, 1.95), aletli: false, baret: null, tank: false })
      || insan({ aletli: false, sapka: null, boy: rnd(1.1, 1.25) });
    m.kok.position.set(rnd(-2.5, 2.5), 0, 15 + rnd(0, 4)); sahne.add(m.kok);
    const a = new Yuruyen(kulup, m, { hiz: rnd(2.6, 3.4) });
    const isim = isimler[i % isimler.length];
    if (i < isimler.length) { const et = isimEtiketi(isim, `hsl(${hash(isim) % 360} 100% 75%)`); et.position.y = 2.3; et.scale.multiplyScalar(0.75); m.kok.add(et); }
    const h = kulup.rastgeleBos({ x: 0, z: -4.5, yaricap: 4 });
    a.git(h.x, h.z);
    dansçilar.push({ ajan: a });
  }
  const p = kulup.enYakinBos(0, -1); ana.komut = null; ana.git(p.x, p.z);
}

function partiBitir(bolundu = false) {
  if (S.mod !== 'parti') return;
  S.mod = 'normal'; ses.setParti(false); ana.dans = false;
  kulup.ledMod = { tur: 'normal' };
  for (const d of dansçilar) { d.ajan.dans = false; d.cikiyor = true; d.ajan.git(rnd(-2, 2), 17); }
  if (!bolundu) {
    ses.konus('partibitti', 4, 10);
    // Parti sonrası dağınıklık
    const turler = ['cop', 'cop', 'cop', 'cop', 'icki', 'icki', 'konfeti', 'konfeti', 'cop', 'yaprak'];
    turler.forEach((tur, i) => setTimeout(() => { const p = kulup.rastgeleBos(i < 5 ? BOLGELER.pist : null); kir.ekle(tur, p.x, p.z, { dus: true }); }, 1500 + i * 300));
  }
}

// Sohbet mesajı oyunun içinde konuşma balonu olur: VİP'teyse kendi karakteri, kuryesi içerdeyse o, yoksa bir müdavim söyler
function sohbetBalonu(o) {
  const metin = (o.mesaj || '').trim(), k = o.kullanici;
  if (!metin || ayar.sohbetBalonlari === false) return;
  const simdi = performance.now();
  if (simdi - (S.sonBalon || 0) < 1200) return; S.sonBalon = simdi;
  const anahtar = String(k?.id || k?.ad);
  const v = vip.koltuklar.find(x => x.kisi?.anahtar === anahtar && x.kisi.m);
  if (v) return mudavim.balonGoster(v.kisi.m.kok, k?.ad, metin, 3.6, 2.6); // salona doğru, ekrandan taşmasın
  const ku = kuryeler.find(x => String(x.kullanici?.id || x.kullanici?.ad) === anahtar);
  if (ku) return mudavim.balonGoster(ku.ajan.kok, k?.ad, metin, 3.1);
  mudavim.sohbet(k?.ad, metin);
}

// ---------- İzleyici komutları ----------
function sohbet(o) {
  // Türkçe büyük harf (PİST, KAPI), nokta/ünlem/emoji ve "1." gibi yazımlar da kabul edilsin
  const sade = t => t.toLocaleLowerCase('tr').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ı/g, 'i').replace(/[^a-z0-9\s]/g, ' ').trim();
  const komutlar = {}; for (const [k, v] of Object.entries(ayar.izleyiciKomutlari || {})) komutlar[sade(k)] = v;
  const msg = sade(o.mesaj || '');
  if (canavar.aktif && /^(vur|saldir|hadi|vurun|v)\b/.test(msg)) {
    const kim = o.kullanici?.id || o.kullanici?.ad || '?', simdi = performance.now();
    if (simdi - (S.sohbetVurus.get(kim) || 0) > 1500) { S.sohbetVurus.set(kim, simdi); katilimciEkle(o.kullanici); canavaraAt(o.kullanici, 3, 0.6); }
    return;
  }
  if (S.muf?.asama === 'kontrol' && /^(temizle|temizleyin|temiz|sil|supur|kurtar|t)\b/.test(msg)) { mufettisSohbet(o.kullanici); return; }
  const bolgeAd = komutlar[msg] || komutlar[msg.split(/\s+/)[0]];
  if (!bolgeAd || !BOLGELER[bolgeAd]) { sohbetBalonu(o); return; }
  const simdi = performance.now();
  if (simdi - S.sonKomut < (ayar.komutBeklemeSn ?? 4) * 1000) return;
  S.sonKomut = simdi; katilimciEkle(o.kullanici);
  const b = BOLGELER[bolgeAd];
  if (S.mod === 'parti') return;
  ana.komutVer(b, ayar.komutSuresiSn ?? 10);
  kulup.komutHalka.position.set(b.x, 0.05, b.z); kulup.komutHalka.material.opacity = 0.9;
  kulup.komutHalka.userData.bitis = simdi + (ayar.komutSuresiSn ?? 10) * 1000;
  arayuz.akis(o.kullanici, `👆 ${o.kullanici?.ad || 'Biri'} → ${b.ad}`); tepki('👍');
  ses.konus('komut_' + bolgeAd, 3, 4);
}

function begeni(o) {
  S.begeni += o.adet || 1; arayuz.kalpler(o.adet || 1);
  if (canavar.aktif) canavar.vur((o.adet || 1) * 0.3, (o.adet || 1) >= 10 ? o.kullanici : null);
  const hedef = ayar.begeniHedefi ?? 1000;
  if (hedef > 0 && !S.hedefBekliyor) {
    S.hedefBegeni += o.adet || 1;
    if (S.hedefBegeni >= hedef) { S.hedefBegeni = hedef; S.hedefBekliyor = true; arayuz.akis(o.kullanici, `❤️ ${hedef} BEĞENİ! DİSKO PARTİSİ GELİYOR`); ses.efekt('ding'); }
    arayuz.begeniHedef(S.hedefBegeni, hedef);
  }
  const esik = ayar.hizIcinBegeni ?? 100;
  if (S.begeni >= esik) {
    S.begeni = 0;
    const yeni = performance.now() > S.turboBitis;
    S.turboBitis = performance.now() + 10000;
    if (yeni) { ses.konus('hiz', 2, 5); arayuz.akis(o.kullanici, '⚡ Beğeniler → TURBO!'); }
  }
}

// Takip/paylaşımda LED ekranın üstünde küçük havai fişekler
function havaiFisek(n) {
  for (let i = 0; i < n; i++) setTimeout(() => {
    const x = rnd(-7, 7), y = rnd(5.5, 7.5), z = rnd(-12.5, -10);
    parca.patlama(x, y, z, new THREE.Color().setHSL(Math.random(), 1, 0.6), 60, 4, 1.3, 2.5);
    ses.efekt('pop');
  }, i * 350);
}

// ---------- Ağ ----------
function olay(o) {
  switch (o.tur) {
    case 'durum': arayuz.durum(o.baglandi, o.mesaj, TEST); break;
    case 'hediye': hediyeGeldi(o); break;
    case 'sohbet': sohbet(o); break;
    case 'begeni': begeni(o); break;
    case 'canavar': if (o.test) canavarBaslat(); break;
    case 'mufettis': if (o.test) mufettisBaslat(true); break;
    case 'patron': if (taht) patronYukle(o.patron); break;
    case 'skor': kulup.skorAyarla(o.liste || []); vip?.guncelle(o.liste || []); if (o.toplam != null) seviyeGuncelle(o.toplam); break;
    case 'takip': havaiFisek(2); tepki('❤️'); katilimciEkle(o.kullanici); arayuz.akis(o.kullanici, `➕ ${o.kullanici?.ad} takip etti`); ses.konus('takip', 3, 6); ses.efekt('ding'); break;
    case 'paylasim': havaiFisek(3); tepki('🥳'); katilimciEkle(o.kullanici); arayuz.akis(o.kullanici, `🔁 ${o.kullanici?.ad} paylaştı`); ses.konus('paylas', 3, 6); break;
    case 'giris': {
      katilimciEkle(o.kullanici);
      const simdi = performance.now();
      if (simdi - S.sonKatilimAkis > 5000) { S.sonKatilimAkis = simdi; arayuz.akis(o.kullanici, `👋 ${o.kullanici?.ad} geldi`); }
      if (simdi - S.sonHosgeldin > (ayar.konusma?.hosgeldinMinAralikSn ?? 40) * 1000 && ses.bosMu()) { S.sonHosgeldin = simdi; ses.konus('hosgeldin', 1, 5); }
      break;
    }
  }
}
function baglan() {
  const ws = new WebSocket(`ws://${location.host}/ws`);
  ws.onmessage = e => { try { olay(JSON.parse(e.data)); } catch (err) { console.error(err); } };
  ws.onclose = () => { arayuz.durum(false, 'Sunucu bağlantısı yok, yeniden deneniyor...'); setTimeout(baglan, 2000); };
}
baglan();

// Test kısayolları (?test=1)
if (TEST) {
  if (URL_P.has('kuryesiz')) ayar.kuryeMaks = 0; // tanıtım/test çekimi: küçük hediyeler kuryesiz, anında
  window.__sessizSeviye = t => { seviyeIlk = true; seviyeGuncelle(t); }; // test/çekim: seviyeyi kutlamasız ayarla
  const sahteKisi = () => { const ad = sec(['Ayşe', 'Mehmet', 'Zeynep', 'Can', 'Elif', 'Burak', 'Selin', 'Emre', 'Deniz', 'Kübra']); return { id: ad, ad, foto: null }; };
  addEventListener('keydown', e => {
    const h = { 1: ['Rose', 1], 2: ['Finger Heart', 5], 3: ['Doughnut', 30], 4: ['Tea', 10], 5: ['Perfume', 20], 6: ['Mishka Bear', 50], 7: ['Lion', 29999], 8: ['Galaxy', 1000] }[e.key];
    if (h) olay({ tur: 'hediye', kullanici: sahteKisi(), hediye: { ad: h[0], elmas: h[1], adet: 1 } });
    if (e.key === 'f') olay({ tur: 'takip', kullanici: sahteKisi() });
    if (e.key === 's') olay({ tur: 'paylasim', kullanici: sahteKisi() });
    if (e.key === 'l') olay({ tur: 'begeni', kullanici: sahteKisi(), adet: 120 });
    if (e.key === 'g') olay({ tur: 'giris', kullanici: sahteKisi() });
    if ('qwert'.includes(e.key)) olay({ tur: 'sohbet', kullanici: sahteKisi(), mesaj: String('qwert'.indexOf(e.key) + 1) });
    if (e.key === 'b') canavarBaslat();
    if (e.key === 'v') olay({ tur: 'sohbet', kullanici: sahteKisi(), mesaj: 'vur' });
    if (e.key === 'm') olay({ tur: 'sohbet', kullanici: sahteKisi(), mesaj: sec(['selam herkese', 'temizlikçi çok hızlı olmuş 😂', 'kulübü dağıtalım mı arkadaşlar', 'canavar ne zaman geliyor', 'iyi yayınlar kolay gelsin bu arada müzik çok güzel'] ) });
    if (e.key === 'k') elektrikKes();
    if (e.key === 'n') S.canavarZaman = performance.now() + 25000; // sıradaki şeridi: canavar 25 sn sonra
    if (e.key === 'i') olay({ tur: 'hediye', ilkHediye: true, kullanici: sahteKisi(), hediye: { ad: 'Rose', elmas: 1, adet: 1 } });
    if (e.key === '9') olay({ tur: 'hediye', kullanici: sahteKisi(), hediye: { ad: 'Universe', elmas: 34999, adet: 1 } });
    if (e.key === 'p') { kir.hepsiniSil(); S.tepeKir = 10; }
    if (e.key === 'x') { const k = kir.liste.find(x => !x.dusuyor); if (k) kir.temizle(k, k.hp); } // bir kiri anında temizle (silinme efekti)
    if (e.key === 'o' && taht) { // patron testi: tahtı kapacak kadar büyük tek hediye (mevcut patrondan farklı biri)
      let k; do k = sahteKisi(); while (S.patron && k.id === S.patron.id);
      olay({ tur: 'hediye', kullanici: k, hediye: { ad: 'Taç', elmas: patronFiyat(S.patron, PATRON), adet: 1 } });
    }
    if (e.key === 'h') mufettisBaslat(true); // müfettiş testi: kulübü kirletip müfettişi hemen çağırır
    if (e.key === 'u') olay({ tur: 'sohbet', kullanici: sahteKisi(), mesaj: 'temizle' });
    if (e.key === 'c') S.yakin = ((S.yakin || 0) + 1) % 4;
  });
  window.__oyun = { taht, mufettis, mufettisBaslat, MUF, patronFiyat: () => patronFiyat(S.patron, PATRON), sahneMesgul, mega, elektrikKes, mudavim, tepki, kuryeler, seviye, seviyeGuncelle, canavar, canavarBaslat, vip, BOSTA_OLAYLAR, misafirler, olay, kir, S, ana, kulup, renderer, partiBaslat, partiBitir, dansçilar, yardimcilar };
  window.__oyun.vfx = vfx;
}

// ---------- Ses başlatma ----------
const baslatEl = document.getElementById('baslat');
ses.baslatCtx();
setTimeout(() => { if (ses.askida()) baslatEl.classList.add('goster'); }, 800);
baslatEl.addEventListener('click', async () => { await ses.devam(); baslatEl.classList.remove('goster'); });
addEventListener('pointerdown', () => ses.devam(), { once: true });
setTimeout(() => ses.konus('acilis', 3, 20), 2500);

// ---------- Kamera ----------
// ayar.kamera (isteğe bağlı, yoksa varsayılanlar): { y, z, bakis, aksiyon, yakinlik, yan, nefes, sarsinti }
const KA = ayar.kamera || {};
const KAM = {
  y: KA.y ?? 17.5, z: KA.z ?? 28, bakis: KA.bakis ?? 12,   // normal kadraj: yükseklik, uzaklık, bakış noktasının gerisi
  aksiyon: KA.aksiyon !== false, yakinlik: KA.yakinlik ?? 0.82, yan: (KA.yan ?? 10) * Math.PI / 180, // büyük kirde yaklaşma
  nefes: KA.nefes ?? 1, sarsinti: KA.sarsinti ?? 1,              // boşta yavaş "nefes" ve sarsıntı şiddeti çarpanı
};
const FOV0 = kamera.fov;
const kamHedef = new THREE.Vector3(0, 0, 0), kamPoz = new THREE.Vector3(0, KAM.y, KAM.z);
const kamBak = new THREE.Vector3(0, 0, -KAM.bakis), kamIstenen = new THREE.Vector3(), kamBakIstenen = new THREE.Vector3();
kamera.position.copy(kamPoz); kamera.lookAt(kamBak);
if (window.__oyun) Object.assign(window.__oyun, { kamera, KAM }); // test: kadraj ayarı canlı denenebilir
const yumusa = x => x * x * (3 - 2 * x);
// Aksiyon kamerası: temizlikçi büyük bir kirle (hp ≥ 3) uğraşırken yavaşça ona yaklaşır, bitince geri açılır.
// Tek seferde en çok ~7 sn sürer, sonra 10 sn dinlenir (sürekli yakın kalıp kulübü gizlemesin).
const aks = { e: 0, son: 0, sure: 0, dinlen: 0, yon: 1 };
function aksiyonGuncelle(dt) {
  let ist = false;
  if (KAM.aksiyon && !S.odak && !S.yakin && !sahneMesgul({ odak: false })) {
    const k = ana.hedefKir;
    if (k && k.maxHp >= 3 && k.hp > 0 && !k.silindi && ana.temizliyor) aks.son = 1.2; // kısa kopmalarda titremesin
    else aks.son -= dt;
    ist = aks.son > 0 && aks.dinlen <= 0;
  } else aks.son = 0;
  if (ist) { aks.sure += dt; if (aks.sure > 7) { aks.dinlen = 10; ist = false; } }
  else { aks.sure = 0; aks.dinlen = Math.max(0, aks.dinlen - dt); }
  if (aks.e < 0.01 && ist) aks.yon = ana.x > 1 ? -1 : 1; // yaklaşırken kulübün ortasına doğru dön
  aks.e = ist ? Math.min(1, aks.e + dt * 0.45) : Math.max(0, aks.e - dt * 0.35);
  return yumusa(aks.e);
}
if (window.__oyun) window.__oyun.aks = aks;
// Sarsıntı: S.sarsinti "travma" (0-1). Etki travma² ile ölçeklenir; ofsetler farklı frekanslı sinüslerin
// toplamı (sözde-Perlin) → düşük fps'de de titreme değil yumuşak sallanma. Sönüm üstel.
const sallan = (t, f, k) => Math.sin(t * f + k) + 0.6 * Math.sin(t * f * 1.73 + k * 2.1) + 0.35 * Math.sin(t * f * 0.57 + k * 3.7);
function kameraGuncelle(dt, t) {
  let hx = ana.x * 0.25, hz = ana.z * 0.08, uzak = 1;
  if (S.odak) {
    if (performance.now() > S.odak.bitis) S.odak = null;
    else if (S.odak.led) { hx = 0; hz = -8; uzak = 0.62; }
    else if (S.odak.genis) { hx = 0; hz = 1.5; uzak = 1.03; }
    else if (S.odak.poz || S.odak.yorunge) { /* sinematik çekim aşağıda */ }
    else { hx = S.odak.x * 0.4; hz = S.odak.z * 0.2; uzak = 0.9; }
  }
  if (S.mod === 'parti' && !mega.calisiyor) { hx = Math.sin(t * 0.3) * 1.5; hz = -1; uzak = 0.92 + Math.sin(t * 0.5) * 0.03; }
  if (S.yakin === 3) { kamera.position.set(1.6, 4.4, -2.3); kamera.lookAt(8.4, 1.6, -2.3); return; }
  if (S.yakin) { const h = S.yakin === 2 && dj ? dj : ana, r = h.kok.rotation.y + 0.5; kamera.position.set(h.x + Math.sin(r) * 5.5, 3.4 + (h.kok.position.y || 0), h.z + Math.cos(r) * 5.5); kamera.lookAt(h.x, 1.1 + (h.kok.position.y || 0), h.z); return; }
  const e = aksiyonGuncelle(dt);
  if (e > 0) { hx += (ana.x * 0.6 - hx) * e; hz += (ana.z * 0.5 - hz) * e; uzak += (KAM.yakinlik - uzak) * e; }
  kamHedef.x += (hx - kamHedef.x) * Math.min(1, dt * 1.5);
  kamHedef.z += (hz - kamHedef.z) * Math.min(1, dt * 1.5);
  // Sinematik çekim (ör. VİP locası): kamera belirli bir noktaya süzülür
  const poz = S.odak?.poz && (S.mod !== 'parti' || mega.calisiyor) ? S.odak.poz : null;
  const yr = S.odak?.yorunge;
  if (yr) { // bir noktanın etrafında dönen kamera (MEGA gösteri)
    const gecen = (performance.now() - yr.t0) / 1000 * TEST_HIZ;
    const a = yr.aci ? yr.a0 + Math.sin(gecen * yr.hiz) * yr.aci : yr.a0 + gecen * yr.hiz; // aci: önde yay çizer (duvar/etiketlerin içinden geçmez)
    kamIstenen.set(yr.x + Math.sin(a) * yr.r, yr.h, yr.z + Math.cos(a) * yr.r); kamBakIstenen.set(yr.x, yr.y, yr.z);
  } else if (poz) { kamIstenen.set(poz[0], poz[1], poz[2]); kamBakIstenen.set(poz[3], poz[4], poz[5]); }
  else {
    kamBakIstenen.set(kamHedef.x, kamHedef.y, kamHedef.z - KAM.bakis);
    kamIstenen.set(kamHedef.x * 0.5, KAM.y * uzak, kamHedef.z + KAM.z * uzak);
    // aksiyonda hafif yanal dönüş: kamera bakış noktası etrafında döner
    const y = KAM.yan * e * aks.yon;
    if (y) {
      const dx = kamIstenen.x - kamBakIstenen.x, dz = kamIstenen.z - kamBakIstenen.z, c = Math.cos(y), s = Math.sin(y);
      kamIstenen.x = kamBakIstenen.x + dx * c + dz * s; kamIstenen.z = kamBakIstenen.z - dx * s + dz * c;
    }
    // "nefes": kamera hiç tamamen durmaz (~1 dk periyotlu çok yavaş dolly + hafif sağa-sola bakış)
    const n = KAM.nefes * (1 - e);
    kamIstenen.x += Math.sin(t * 0.11) * 0.6 * n; kamIstenen.y += Math.sin(t * 0.07 + 1) * 0.3 * n; kamIstenen.z += Math.sin(t * 0.083 + 2) * 0.5 * n;
    kamBakIstenen.x += Math.sin(t * 0.09 + 2) * 0.8 * n;
  }
  kamPoz.lerp(kamIstenen, Math.min(1, dt * (yr ? 2.2 : poz ? 1.6 : 1.2)));
  kamBak.lerp(kamBakIstenen, Math.min(1, dt * (yr ? 3 : poz ? 2 : 3)));
  kamera.position.copy(kamPoz);
  const tr = S.sarsinti > 0 ? Math.min(1, S.sarsinti) ** 2 * KAM.sarsinti : 0; // canavar 1.2-1.4 verir: üst sınır yoksa ~10° yuvarlanma, 2.7 birim sapma
  if (tr > 0) {
    kamera.position.x += tr * 0.7 * sallan(t, 13, 0.3);
    kamera.position.y += tr * 0.55 * sallan(t, 11, 2.1);
    kamera.position.z += tr * 0.3 * sallan(t, 7, 4.4);
    S.sarsinti *= Math.exp(-dt * 3.5); if (S.sarsinti < 0.02) S.sarsinti = 0;
  }
  kamera.lookAt(kamBak);
  if (tr > 0) kamera.rotateZ(tr * 0.044 * sallan(t, 9, 5.2)); // ±2.5° yuvarlanma
  const fov = FOV0 + tr * 2.5 * (1 + 0.5 * sallan(t, 6, 1.7)) / 1.5;
  if (Math.abs(fov - kamera.fov) > 0.01 || (!tr && kamera.fov !== FOV0)) { kamera.fov = fov; kamera.updateProjectionMatrix(); }
}

// ---------- Ana döngü ----------
const saat = new THREE.Timer();
let fpsZaman = 0, fpsSay = 0;
// Bilgisayar zorlanırsa (uzun süre <40 fps) çözünürlüğü kademeli düşür; test modunda kapalı
const fpsGecmis = [];
function otomatikKalite(fps) {
  if (TEST || document.hidden) return;
  fpsGecmis.push(fps); if (fpsGecmis.length < 8) return;
  const ort = fpsGecmis.reduce((a, b) => a + b, 0) / fpsGecmis.length; fpsGecmis.length = 0;
  if (ort < 40 && kaliteCarpan > 0.5) {
    kaliteCarpan = Math.max(0.5, +(kaliteCarpan - 0.1).toFixed(2)); boyutla();
    console.info('Performans: çözünürlük çarpanı', kaliteCarpan, 'oran', piksel);
  }
}
function dongu() {
  saat.update(); const dt = Math.min(0.05, saat.getDelta()) * TEST_HIZ * vfx.zamanOlcek(), t = saat.getElapsed() * TEST_HIZ;
  const simdi = performance.now();
  const vurus = Math.pow(1 - ((t * 124 / 60) % 1), 3);

  // Turbo
  const cilgin = simdi < (S.cilginBitis || 0);
  const turbo = simdi < S.turboBitis; ana.carpan = (turbo ? 1.8 : cilgin ? 1.5 : 1) * (S.muf?.asama === 'kontrol' ? MUF.temizlikciHiz : 1); arayuz.turbo(turbo);
  if (S.cilginGosterilen !== cilgin || (cilgin && (!fpsZaman || t - fpsZaman > 0.25))) { S.cilginGosterilen = cilgin; arayuz.cilgin(cilgin, (S.cilginBitis - simdi) / 1000); if (!cilgin && S.mod !== 'parti') ses.setParti(false); }

  // Kir & temizlik
  kir.guncelle(dt); temizYazilariGuncelle(dt); vip.kare(dt, t);
  const toplam = kir.toplam();
  S.tepeKir = Math.max(S.tepeKir, toplam);
  const temizlik = Math.max(0, Math.min(100, 100 * (1 - toplam / 32)));

  // Beğeni hedefi dolduysa: sihirli temizlik + disko partisi
  if (S.hedefBekliyor && S.mod === 'normal' && !kamyonVar && !S.muf) {
    S.hedefBekliyor = false; S.hedefBegeni = 0; arayuz.begeniHedef(0, ayar.begeniHedefi ?? 1000);
    for (const k of kir.liste) parca.patlama(k.x, 0.4, k.z, new THREE.Color().setHSL(Math.random(), 1, 0.6), 25, 4);
    kir.hepsiniSil(); partiBaslat();
  }
  // Parti
  if (S.mod === 'normal' && toplam < 0.05 && !kamyonVar && !canavar.aktif && !S.muf && yardimcilar.length === 0 &&
      (S.tepeKir >= 8 || simdi - S.sonParti > 8 * 60 * 1000)) partiBaslat();
  if (S.mod === 'parti') {
    if (simdi > S.partiBitis) partiBitir();
    else if (!ana.yolNoktalari.length) { ana.dans = true; ana.bakis(0, 20, dt, 3); }
    if (Math.random() < 0.5) parca.yay(rnd(-6, 6), 8, rnd(-10, 4), rnd(-0.5, 0.5), -1, rnd(-0.5, 0.5), new THREE.Color().setHSL(Math.random(), 1, 0.6), 4, 1);
  }

  // Ajanlar
  if (S.mod === 'parti' && !ana.dans) { ana.hareket(dt); ana.animasyon(dt, t); }
  else ana.guncelle(dt, t, sprey);
  if (toplam < 0.05) S.temizSure = (S.temizSure || 0) + dt; else S.temizSure = 0;
  for (const y of yardimcilar) {
    if (!y.cikiyor && (simdi > y.bitis || S.temizSure > 3)) { y.cikiyor = true; y.ajan.dur(); y.ajan.git(rnd(-2, 2), 17.5); }
    if (y.cikiyor) { y.ajan.hareket(dt); y.ajan.animasyon(dt, t); if (y.ajan.z > 16.5 || !y.ajan.yolNoktalari.length) { karakterSil(y.ajan); y.sil = true; } }
    else y.ajan.guncelle(dt, t, sprey);
  }
  for (let i = yardimcilar.length - 1; i >= 0; i--) if (yardimcilar[i].sil) yardimcilar.splice(i, 1);
  for (const d of dansçilar) {
    d.ajan.hareket(dt);
    if (!d.cikiyor && !d.ajan.yolNoktalari.length) { d.ajan.dans = true; d.ajan.bakis(0, 20, dt, 2); }
    d.ajan.animasyon(dt, t);
    if (d.cikiyor && (d.ajan.z > 16.5 || !d.ajan.yolNoktalari.length)) { karakterSil(d.ajan); d.sil = true; }
  }
  for (let i = dansçilar.length - 1; i >= 0; i--) if (dansçilar[i].sil) dansçilar.splice(i, 1);
  if (dj) dj.animasyon(dt * (S.mod === 'parti' ? 1.3 : 0.8), t);
  for (let i = animasyonlar.length - 1; i >= 0; i--) if (animasyonlar[i](dt, t)) animasyonlar.splice(i, 1);
  if (kulup.komutHalka.material.opacity > 0 && simdi > (kulup.komutHalka.userData.bitis || 0)) kulup.komutHalka.material.opacity = Math.max(0, kulup.komutHalka.material.opacity - dt * 2);

  // Pislik Canavarı zamanlayıcısı
  if (CAN_AYAR.aktif && S.mod === 'normal' && !sahneMesgul({ odak: false })) {
    const kalan = S.canavarZaman - simdi;
    if (kalan < 12000 && !S.canavarUyari) { // gelmeden önce uyarı: pist köpürür, yer titrer
      S.canavarUyari = true;
      arayuz.hediyeAfis({ ad: '!' }, '⚠️ PİSLİK CANAVARI GELİYOR!', 'Hediyeleri hazırlayın, sohbete VUR yazın!');
      ses.konus('canavar_uyari', 5, 8);
    }
    if (kalan < 12000) {
      if (Math.random() < 0.35 + (1 - kalan / 12000) * 0.6) parca.yay(rnd(-3, 3), 0.15, -4.5 + rnd(-3, 3), 0, rnd(1.5, 4), 0, new THREE.Color(0x5cff3a), 0.9, 4);
      if (Math.random() < 0.02) { S.sarsinti = Math.max(S.sarsinti, 0.25); ses.efekt('gurultu'); }
    }
    if (kalan <= 0) { S.canavarUyari = false; canavarBaslat(); }
  }
  if (S.ilkKuyruk.length) ilkKuyrukIsle(simdi);
  if (simdi - (S.siradakiZaman || 0) > 1000) { S.siradakiZaman = simdi; siradakiGuncelle(simdi); }
  canavar.kare(dt, t, ana); mega.kare(dt, t);
  if (taht) { taht.kare(dt, t); patronIsle(simdi); }
  if (mufettis) mufettisGuncelle(dt, t, simdi, temizlik);
  seviye.kare(dt, t, vurus, S.mod === 'parti' || simdi < (S.cilginBitis || 0)); mudavim.kare(dt, t);
  if (!fpsZaman || t - fpsZaman > 0.25) arayuz.canavar(canavar);

  // Hediye yokken de kulüp kendiliğinden dağılsın: temizlikçi hiç boş kalmasın
  misafirGuncelle(dt, t); kuryeGuncelle(dt, t); tepkiGuncelle(dt); karanlikGuncelle(dt);
  S.kesintiSayac = (S.kesintiSayac ?? rnd(15, 25) * 60) - dt;
  if (S.kesintiSayac <= 0) { S.kesintiSayac = rnd(ayar.elektrikKesintisiMinDk ?? 18, ayar.elektrikKesintisiMaxDk ?? 30) * 60; if (ayar.elektrikKesintisi !== false && simdi - S.sonHediye > 20000) elektrikKes(); }
  // Arada bir kamera VİP locasına süzülür: "en çok hediye atan 3 kişi burada oturur"
  S.vipCekim = (S.vipCekim ?? 75) - dt;
  if (S.vipCekim <= 0) {
    S.vipCekim = rnd(ayar.vipCekimMinSn ?? 90, ayar.vipCekimMaxSn ?? 140);
    const dolu = vip.koltuklar.filter(k => k.kisi && k.kisi.durum === 'oturuyor');
    if (dolu.length && S.mod === 'normal' && !sahneMesgul()) {
      S.odak = { poz: [-7, 5.5, -2.3, 8.4, 2.2, -2.3], bitis: performance.now() + 5500 };
      arayuz.hediyeAfis(dolu[0].kisi, '👑 VİP LOCA', 'Günün en çok hediye atan 3 kişisi burada oturur!');
      for (const k of dolu) vip.kutla(k.kisi);
    }
  }
  // Işık teması belirli aralıklarla değişir (parti/canavar sırasında bekler)
  S.temaSayac = (S.temaSayac ?? (ayar.temaDegisimDk ?? 15) * 60) - dt;
  if (S.temaSayac <= 0 && S.mod === 'normal' && !sahneMesgul()) {
    S.temaSayac = (ayar.temaDegisimDk ?? 15) * 60;
    const th = kulup.temaDegistir(kulup.temaNo + 1);
    arayuz.hediyeAfis({ ad: th.ikon }, `${th.ikon} YENİ ATMOSFER`, th.ad);
    arayuz.akis({ ad: th.ikon }, `🎨 Tema: ${th.ad}`); ses.efekt('yardim');
  }
  if (S.mod === 'normal' && !canavar.aktif) { // kendiliğinden ruh hali
    S.ruhSayac = (S.ruhSayac ?? 15) - dt;
    if (S.ruhSayac <= 0) { S.ruhSayac = rnd(14, 24); if (temizlik < 35) tepki(sec(['😰', '😫', '🥵'])); else if (temizlik > 97) tepki(sec(['😌', '✨', '😎'])); }
  }
  if (S.mod === 'normal' && !sahneMesgul({ odak: false })) {
    const ok = ayar.bostaKirlenme || {}; // eski "otomatikKirlenme" (35-75 sn) bilerek okunmuyor
    S.otoKir -= dt;
    if (toplam < 0.5) S.otoKir = Math.min(S.otoKir, ok.bosKalinca ?? 4); // her yer temizse hemen yeni olay
    if (S.otoKir <= 0) {
      const sakin = simdi - S.sonHediye > 30000;
      S.otoKir = sakin ? rnd(ok.minSn ?? 10, ok.maxSn ?? 20) : rnd(25, 45);
      if (toplam < (ok.ustSinir ?? 12)) bostaOlay();
    }
  }
  if (ses.sessizlikSn() > S.bostaSure && ses.bosMu()) {
    S.bostaSure = rnd(ayar.konusma?.bostaKonusmaMinSn ?? 45, ayar.konusma?.bostaKonusmaMaxSn ?? 90);
    if (S.mod === 'normal') ses.konus(temizlik < 40 ? 'kirli' : sec(temizlik > 85 ? ['hosgeldin', 'cagri', 'bosta', 'bosta'] : ['hosgeldin', 'cagri', 'cagri']), 0, 5);
  }

  parca.guncelle(dt);
  kulup.guncelle(t, dt, vurus, S.mod === 'parti' || cilgin, temizlik);
  if (S.muf?.kirmizi) { // "KAPATILDI" anı: renkli ışıklar kırmızı yanıp söner (tema rengi sonra kendiliğinden geri gelir)
    const y = 0.55 + 0.45 * (Math.sin(t * 9) > 0 ? 1 : 0);
    for (const p of kulup.renkliIsiklar) p.color.setRGB(y, 0.03, 0.06);
    for (const h of kulup.huzmeler) h.mat.color.setRGB(1, 0.08, 0.1);
  }
  if (!fpsZaman || t - fpsZaman > 0.25) arayuz.temizlik(temizlik);
  kameraGuncelle(dt, t);
  vfx.kare();
  besteci.render();
  fpsSay++; if (t - fpsZaman > 1) { const fps = fpsSay / (t - fpsZaman); if (TEST) window.__fps = fps; fpsZaman = t; fpsSay = 0; otomatikKalite(fps); }
  requestAnimationFrame(dongu);
}
// İlk açılışta kulüp hafif dağınık başlasın ki temizlikçinin işi olsun
for (const [tur, b] of [['cop', BOLGELER.bar], ['icki', BOLGELER.pist], ['konfeti', BOLGELER.vip], ['cop', BOLGELER.kapi]]) { const p = kulup.rastgeleBos(b); kir.ekle(tur, p.x, p.z); }
dongu();
