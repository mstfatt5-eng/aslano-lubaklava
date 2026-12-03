// VİP köşesi: günün en çok hediye atan 3 kişisi kendi karakteriyle VİP koltuklarına oturur.
import * as THREE from 'three';
import { isci, Yuruyen } from './karakter.js';
import { KARAKTERLER } from './modeller.js';
import { serbestBirak } from './bellek.js';
import { hash } from './arayuz.js';

const KOLTUK_Z = [-2.3, -6.5, 1.9];          // orta koltuk 1. sıranın
const OTUR_X = 8.37, OTUR_Y = 0.42, YAKLAS_X = 6.3;
const SIRA_RENK = ['#ffd700', '#e4ecf5', '#f0a060'];
const KAPI = { x: 0, z: 16.5 };
const SECILEBILIR = KARAKTERLER.filter(k => k !== 'mini_male_e' && k !== 'mini_male_d');
// Aynı kişi her yerde aynı karakterle görünsün (VİP koltuğu, kurye)
export const karakterSec = anahtar => SECILEBILIR[hash(anahtar) % SECILEBILIR.length];

// Fotoğraflı isim etiketi (VİP koltukları ve kirlerin üstünde kullanılır)
export function kisiEtiketi(k, renk, { tac = false, on = '' } = {}) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 128;
  const g = c.getContext('2d');
  const doku = new THREE.CanvasTexture(c); doku.colorSpace = THREE.SRGBColorSpace;
  const ciz = (foto) => {
    g.clearRect(0, 0, 512, 128);
    let ad = on + (k.ad || 'VİP'); g.font = '700 44px Rubik, Arial';
    while (g.measureText(ad).width > 320 && ad.length > 3) ad = ad.slice(0, -2) + '…';
    const w = Math.min(500, 150 + g.measureText(ad).width), x0 = (512 - w) / 2;
    g.fillStyle = 'rgba(10,0,25,.82)'; g.beginPath(); g.roundRect(x0, 14, w, 100, 50); g.fill();
    g.lineWidth = 5; g.strokeStyle = renk; g.stroke();
    g.save(); g.beginPath(); g.arc(x0 + 54, 64, 40, 0, Math.PI * 2); g.closePath();
    g.fillStyle = `hsl(${hash(k.ad || '') % 360} 70% 45%)`; g.fill(); g.clip();
    if (foto) g.drawImage(foto, x0 + 14, 24, 80, 80);
    else { g.fillStyle = '#fff'; g.font = '800 48px Rubik, Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText((k.ad || '?').charAt(0).toUpperCase(), x0 + 54, 67); }
    g.restore();
    g.lineWidth = 5; g.strokeStyle = renk; g.beginPath(); g.arc(x0 + 54, 64, 40, 0, Math.PI * 2); g.stroke();
    g.textAlign = 'center'; g.textBaseline = 'middle';
    if (tac) { g.font = '40px serif'; g.fillText('👑', x0 + 54, 14); }
    g.fillStyle = renk; g.font = '700 44px Rubik, Arial'; g.textAlign = 'left'; g.fillText(ad, x0 + 108, 66);
    doku.needsUpdate = true;
  };
  ciz(null);
  if (k.foto) { const im = new Image(); im.onload = () => ciz(im); im.src = k.foto; }
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: doku, depthTest: false, transparent: true }));
  s.scale.set(4.6, 1.15, 1); s.renderOrder = 10; s.layers.set(1);
  return s;
}
const vipEtiketi = (k, sira) => kisiEtiketi(k, SIRA_RENK[sira], { tac: true });

export class VipAlan {
  constructor(sahne, kulup, { karakterSil, parca }) {
    this.sahne = sahne; this.kulup = kulup; this.karakterSil = karakterSil; this.parca = parca;
    this.koltuklar = KOLTUK_Z.map(z => ({ z, kisi: null }));   // kisi: {id, ad, foto, sira, ajan, durum, etiket}
    this.gidenler = []; this.ilk = true;
  }

  // Sunucudan gelen skor listesi (elmasa göre sıralı)
  guncelle(liste) {
    const ilk3 = (liste || []).slice(0, 3).map((k, i) => ({ ...k, anahtar: String(k.id || k.ad), sira: i }));
    const anahtarlar = new Set(ilk3.map(k => k.anahtar));
    // listeden düşenler kalkıp gider
    for (const ky of this.koltuklar) if (ky.kisi && !anahtarlar.has(ky.kisi.anahtar)) { this.kaldir(ky.kisi); ky.kisi = null; }
    for (const k of ilk3) {
      const var_ = this.koltuklar.find(ky => ky.kisi?.anahtar === k.anahtar);
      if (var_) { // sıra ya da fotoğraf değiştiyse etiketi yenile
        const p = var_.kisi;
        if (p.sira !== k.sira || (!p.foto && k.foto)) { p.sira = k.sira; p.foto = k.foto; p.ad = k.ad; this.etiketYenile(p); }
        continue;
      }
      // boş koltuk: önce kendi sırasının koltuğu, doluysa herhangi biri
      const ky = (!this.koltuklar[k.sira].kisi && this.koltuklar[k.sira]) || this.koltuklar.find(x => !x.kisi);
      if (ky) ky.kisi = this.getir(k, ky, this.ilk);
    }
    this.ilk = false;
  }

  getir(k, ky, hemenOtur) {
    const ad = karakterSec(k.anahtar);
    const m = isci(ad, { boy: 1.85, aletli: false, baret: null, tank: false });
    if (!m) return null;
    const p = { ...k, m, koltukZ: ky.z };
    p.ajan = new Yuruyen(this.kulup, m, { hiz: 2.6 });
    this.sahne.add(m.kok);
    this.etiketYenile(p);
    if (hemenOtur) this.otur(p);
    else { m.kok.position.set(KAPI.x + (Math.random() - 0.5) * 2, 0, KAPI.z); p.durum = 'geliyor'; p.ajan.git(YAKLAS_X, ky.z); }
    return p;
  }

  etiketYenile(p) {
    if (p.etiket) serbestBirak(p.etiket);
    p.etiket = vipEtiketi(p, p.sira); p.etiket.position.set(0, 2.95, 1.9); // biraz salona doğru
    p.m.kok.add(p.etiket);
  }

  otur(p) {
    p.durum = 'oturuyor'; p.ajan.dur();
    p.m.kok.position.set(OTUR_X, OTUR_Y, p.koltukZ); p.m.kok.rotation.y = -Math.PI / 2;
    if (p.m.e.otur) p.m.kontrol.gecTam(p.m.e.otur, 0.3);
  }

  kaldir(p) {
    if (!p) return;
    p.durum = 'gidiyor'; p.m.kok.position.set(YAKLAS_X, 0, p.koltukZ);
    p.ajan.git(KAPI.x, KAPI.z + 0.5);
    this.gidenler.push(p);
  }

  // Oturan bir VİP yine hediye atınca üstünde altın patlama
  kutla(kullanici) {
    const anahtar = String(kullanici?.id || kullanici?.ad);
    const p = this.koltuklar.find(ky => ky.kisi?.anahtar === anahtar || ky.kisi?.ad === kullanici?.ad)?.kisi;
    if (!p) return;
    const k = p.m.kok.position;
    this.parca.patlama(k.x, 2.4, k.z, new THREE.Color(0xffd24a), 45, 3, 1.1, 2);
    p.zipla = 0.6;
  }

  kare(dt, t) {
    for (const ky of this.koltuklar) {
      const p = ky.kisi; if (!p) continue;
      if (p.durum === 'geliyor') {
        p.ajan.hareket(dt); p.ajan.animasyon(dt, t);
        if (!p.ajan.yolNoktalari.length) this.otur(p);
      } else {
        p.m.mixer.update(dt);
        if (p.zipla > 0) { p.zipla -= dt; p.etiket.position.y = 2.95 + Math.sin((0.6 - p.zipla) * Math.PI / 0.6 * 2) * 0.15; }
        else p.etiket.position.y = 2.95 + Math.sin(t * 2 + ky.z) * 0.04;
      }
    }
    for (let i = this.gidenler.length - 1; i >= 0; i--) {
      const p = this.gidenler[i];
      p.ajan.hareket(dt); p.ajan.animasyon(dt, t);
      if (p.ajan.z > 16 || !p.ajan.yolNoktalari.length) { this.karakterSil(p.ajan); this.gidenler.splice(i, 1); }
    }
  }
}
