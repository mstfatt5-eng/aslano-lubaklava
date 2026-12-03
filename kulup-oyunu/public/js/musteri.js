// Müdavimler: bar taburelerinde oturan, arada bir gelip giden müşteriler.
// İzleyicilerin sohbet mesajları bunların (ya da VİP'teki kişinin kendi karakterinin) üstünde balon olarak görünür.
import * as THREE from 'three';
import { isci, Yuruyen } from './karakter.js';
import { KARAKTERLER } from './modeller.js';
import { hash } from './arayuz.js';

const rnd = (a, b) => a + Math.random() * (b - a);
const TABURELER = [-7, -5.4, -3.8, -2.2, -0.6, 1.0].map(z => ({ x: -6.75, z }));
const OTUR_Y = 0.74, YAKLAS_X = -5.6, KAPI = { x: 0, z: 16.5 };
const SECILEBILIR = KARAKTERLER.filter(k => k !== 'mini_male_e' && k !== 'mini_male_d');

// Konuşma balonu (isim + mesaj, en fazla 2 satır)
export function konusmaBalonu(ad, metin) {
  const c = document.createElement('canvas'); c.width = 640; c.height = 220;
  const g = c.getContext('2d');
  g.font = '600 40px Rubik, Arial';
  const kelimeler = String(metin).replace(/\s+/g, ' ').trim().split(' ');
  const satirlar = []; let s = '';
  for (const k of kelimeler) {
    const deneme = s ? s + ' ' + k : k;
    if (g.measureText(deneme).width > 560) { if (s) satirlar.push(s); s = k; if (satirlar.length === 2) break; } else s = deneme;
  }
  if (satirlar.length < 2 && s) satirlar.push(s);
  if (satirlar.length === 2 && kelimeler.join(' ').length > satirlar.join(' ').length) {
    let son = satirlar[1]; while (g.measureText(son + '…').width > 560 && son.length > 1) son = son.slice(0, -1); satirlar[1] = son + '…';
  }
  for (let i = 0; i < satirlar.length; i++) while (g.measureText(satirlar[i]).width > 580) satirlar[i] = satirlar[i].slice(0, -2) + '…';
  g.font = '800 34px Rubik, Arial';
  let isim = ad || 'Biri'; while (g.measureText(isim).width > 420 && isim.length > 3) isim = isim.slice(0, -2) + '…';
  g.font = '600 40px Rubik, Arial';
  const w = Math.max(240, Math.min(620, Math.max(...satirlar.map(x => g.measureText(x).width)) + 50));
  const h = 70 + satirlar.length * 50, x0 = (640 - w) / 2;
  g.fillStyle = 'rgba(255,255,255,.95)'; g.strokeStyle = '#2a0040'; g.lineWidth = 5;
  g.beginPath(); g.roundRect(x0, 4, w, h, 28); g.moveTo(300, h + 2); g.lineTo(320, h + 30); g.lineTo(340, h + 2); g.fill(); g.stroke();
  g.fillStyle = 'rgba(255,255,255,.95)'; g.fillRect(298, h - 4, 44, 8);
  g.fillStyle = `hsl(${hash(ad || '') % 360} 80% 38%)`; g.font = '800 34px Rubik, Arial'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(isim, 320, 40);
  g.fillStyle = '#1a0026'; g.font = '600 40px Rubik, Arial';
  satirlar.forEach((x, i) => g.fillText(x, 320, 88 + i * 50));
  const doku = new THREE.CanvasTexture(c); doku.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: doku, transparent: true, depthTest: false, toneMapped: false, color: 0xb8b8b8 }));
  sp.center.set(0.5, 1 - (h + 30) / 220); // balonun ucu karakterin üstünde dursun
  sp.scale.set(5.2, 5.2 * 220 / 640, 1); sp.renderOrder = 13; sp.layers.set(1);
  return sp;
}

export class Mudavimler {
  constructor(sahne, kulup, { karakterSil, sayi = 3 }) {
    this.sahne = sahne; this.kulup = kulup; this.karakterSil = karakterSil;
    this.liste = []; this.gidenler = []; this.balonlar = [];
    this.hedefSayi = sayi;
    for (let i = 0; i < sayi; i++) this.getir(true);
  }

  bosTabure() {
    const dolu = new Set(this.liste.map(p => p.tabure));
    const bos = TABURELER.map((_, i) => i).filter(i => !dolu.has(i));
    return bos.length ? bos[Math.floor(Math.random() * bos.length)] : -1;
  }

  getir(hemen = false) {
    const tb = this.bosTabure(); if (tb < 0) return;
    const m = isci(SECILEBILIR[Math.floor(Math.random() * SECILEBILIR.length)], { boy: rnd(1.75, 1.9), aletli: false, baret: null, tank: false });
    if (!m) return;
    this.sahne.add(m.kok);
    const p = { m, tabure: tb, ajan: new Yuruyen(this.kulup, m, { hiz: 2.2 }), kalis: rnd(200, 360), faz: Math.random() * 6 };
    const T = TABURELER[tb];
    if (hemen) this.otur(p);
    else { m.kok.position.set(KAPI.x + rnd(-1.5, 1.5), 0, KAPI.z); p.durum = 'geliyor'; p.ajan.git(YAKLAS_X, T.z); }
    this.liste.push(p);
  }

  otur(p) {
    const T = TABURELER[p.tabure];
    p.durum = 'oturuyor'; p.ajan.dur?.();
    p.m.kok.position.set(T.x, OTUR_Y, T.z); p.m.kok.rotation.y = Math.PI / 2 - 0.5; // pist ve kameraya dönük
    if (p.m.e.otur) p.m.kontrol.gecTam(p.m.e.otur, 0.3);
  }

  // Büyük olaylarda müşteriler ayağa fırlayıp sevinir
  tezahurat() {
    for (const p of this.liste) if (p.durum === 'oturuyor' && p.m.e.alkis) { p.m.kontrol.gecTam(p.m.e.alkis, 0.2); p.tezahur = rnd(1.6, 2.4); }
  }

  // Bir izleyicinin mesajını bir karakterin üstünde göster
  balonGoster(hedefKok, ad, metin, y = 2.6, ileri = 0) {
    const eski = this.balonlar.find(b => b.kok === hedefKok);
    if (eski) this.balonSil(eski);
    const sp = konusmaBalonu(ad, metin); sp.position.set(0, y, ileri); hedefKok.add(sp);
    this.balonlar.push({ kok: hedefKok, sp, omur: 5.5, yas: 0 });
    if (this.balonlar.length > 4) this.balonSil(this.balonlar[0]);
  }
  balonSil(b) {
    b.sp.removeFromParent(); b.sp.material.map.dispose(); b.sp.material.dispose();
    this.balonlar = this.balonlar.filter(x => x !== b);
  }
  // Sohbet mesajı: önce oturan müdavimlerden rastgele biri
  sohbet(ad, metin) {
    const oturan = this.liste.filter(p => p.durum === 'oturuyor');
    const bos = oturan.filter(p => !this.balonlar.some(b => b.kok === p.m.kok));
    const p = (bos.length ? bos : oturan)[Math.floor(Math.random() * (bos.length || oturan.length))];
    if (!p) return false;
    this.balonGoster(p.m.kok, ad, metin, 2.3);
    return true;
  }

  kare(dt, t) {
    for (let i = this.liste.length - 1; i >= 0; i--) {
      const p = this.liste[i];
      if (p.durum === 'geliyor') {
        p.ajan.hareket(dt); p.ajan.animasyon(dt, t);
        if (!p.ajan.yolNoktalari.length) this.otur(p);
      } else if (p.durum === 'oturuyor') {
        p.m.mixer.update(dt);
        if (p.tezahur > 0) { p.tezahur -= dt; p.m.kok.position.y = OTUR_Y + Math.abs(Math.sin(p.tezahur * 7)) * 0.25; if (p.tezahur <= 0) { p.m.kok.position.y = OTUR_Y; if (p.m.e.otur) p.m.kontrol.gecTam(p.m.e.otur, 0.3); } }
        else p.m.kok.rotation.y = Math.PI / 2 - 0.5 + Math.sin(t * 0.6 + p.faz) * 0.15; // müziğe hafif sallanma
        p.kalis -= dt;
        if (p.kalis <= 0) { // kalkıp gider, yerine biri gelir
          p.durum = 'gidiyor'; p.m.kok.position.set(YAKLAS_X, 0, TABURELER[p.tabure].z); p.ajan.git(KAPI.x, KAPI.z + 0.5);
          this.liste.splice(i, 1); this.gidenler.push(p);
          setTimeout(() => this.getir(false), rnd(4000, 12000));
        }
      }
    }
    for (let i = this.gidenler.length - 1; i >= 0; i--) {
      const p = this.gidenler[i];
      p.ajan.hareket(dt); p.ajan.animasyon(dt, t);
      if (p.ajan.z > 16 || !p.ajan.yolNoktalari.length) {
        for (const b of [...this.balonlar]) if (b.kok === p.m.kok) this.balonSil(b);
        this.karakterSil(p.ajan); this.gidenler.splice(i, 1);
      }
    }
    for (const b of [...this.balonlar]) {
      b.omur -= dt; b.yas += dt;
      const s = b.yas < 0.2 ? 0.4 + b.yas * 3 : 1;
      b.sp.scale.set(5.2 * s, 5.2 * 220 / 640 * s, 1);
      b.sp.material.opacity = Math.min(1, b.omur * 2);
      if (b.omur <= 0 || !b.sp.parent) this.balonSil(b);
    }
  }
}
