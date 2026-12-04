// Kulübün Patronu: sağ arka köşede altın taht. Tek seferde en büyük hediyeyi atan kendi karakteriyle tahta oturur.
// Değeri zamanla erir; ondan büyük tek hediye atan tahtı kapar, eski patron düşüp kapıdan çıkar.
import * as THREE from 'three';
import { isci, Yuruyen } from './karakter.js';
import { serbestBirak } from './bellek.js';
import { ODA } from './kulup.js';
import { kisiEtiketi, karakterSec } from './vip.js';

export const TAHT = { x: 7.9, z: -11.1, ry: -0.55 };   // heykel gibi salona (kameraya) dönük
const OTUR = { y: 0.86 - 0.3, z: 0.2 };                  // oturan karakterin tahta göre yeri (oturak üstü 0.86)
const KAPI = { x: 0, z: 16.5 };

// Patronu indirmek için gereken en küçük tek hediye (elmas). Sunucudaki hesapla aynı olmalı.
export function patronFiyat(p, ayar, simdi = Date.now()) {
  const min = Math.max(1, Math.floor(ayar.minElmas ?? 5));
  if (!p) return min;
  const erime = Math.min(0.99, Math.max(0, ayar.erimeDkBasina ?? 0.1));
  const etkin = p.deger * Math.pow(1 - erime, Math.max(0, simdi - p.zaman) / 60000);
  return Math.max(min, Math.round(etkin) + 1); // round: hemen ardından gelen EŞİT hediye tahtı kapmasın (floor'da 9.99→10 yetiyordu)
}

export class Taht {
  constructor(sahne, kulup, { karakterSil, parca, ayar = {} }) {
    this.sahne = sahne; this.kulup = kulup; this.karakterSil = karakterSil; this.parca = parca; this.ayar = ayar;
    this.oturan = null;   // { anahtar, kisi, m, etiket, giris }
    this.gidenler = [];   // { ajan, t, dusus, bas }
    this.yon = new THREE.Vector3(Math.sin(TAHT.ry), 0, Math.cos(TAHT.ry)); // tahtın baktığı yön
    this.kur();
    // yürüyenler tahtın içinden geçmesin; engel arka/sağ duvara kadar uzanır: arkada kimsenin ulaşamadığı boş hücre (kir düşebilecek cep) kalmasın
    kulup.engel(TAHT.x - 1.5, ODA.zMin, ODA.xMax, TAHT.z + 1.4); kulup.izgaraKur();
  }

  kur() {
    const g = new THREE.Group(); g.position.set(TAHT.x, 0, TAHT.z); g.rotation.y = TAHT.ry; this.grup = g; this.sahne.add(g);
    const altin = new THREE.MeshStandardMaterial({ color: 0xffc23a, metalness: 0.85, roughness: 0.3, emissive: 0x4a2c00 });
    const kadife = new THREE.MeshStandardMaterial({ color: 0x9a0f3a, roughness: 0.75, emissive: 0x1a0008 });
    const koyu = new THREE.MeshStandardMaterial({ color: 0x1d0f2c, roughness: 0.5 });
    const parla = renk => new THREE.MeshBasicMaterial({ color: renk, toneMapped: false });
    const ekle = (geo, mat, x, y, z, golge = true) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = golge; m.receiveShadow = true; g.add(m); return m; };
    // Yuvarlak iki basamaklı kaide + yerde altın neon halka
    ekle(new THREE.CylinderGeometry(1.35, 1.45, 0.18, 32), koyu, 0, 0.09, 0, false);
    ekle(new THREE.CylinderGeometry(1.05, 1.12, 0.16, 32), kadife, 0, 0.26, 0, false);
    const halka = ekle(new THREE.TorusGeometry(1.42, 0.035, 6, 48), parla(0xffc83a), 0, 0.17, 0, false); halka.rotation.x = Math.PI / 2;
    this.halka = halka;
    // Oturak, minder, kolçaklar
    ekle(new THREE.BoxGeometry(1.25, 0.38, 1.0), altin, 0, 0.53, 0);
    ekle(new THREE.BoxGeometry(1.08, 0.12, 0.9), kadife, 0, 0.78, 0.03);
    for (const s of [-1, 1]) {
      ekle(new THREE.BoxGeometry(0.16, 0.34, 0.95), altin, s * 0.63, 0.98, 0.02);
      ekle(new THREE.SphereGeometry(0.12, 14, 10), altin, s * 0.63, 1.16, 0.5);
    }
    // Yüksek sırtlık: altın çerçeve, kadife iç, tepede taç
    ekle(new THREE.BoxGeometry(1.3, 2.0, 0.2), altin, 0, 1.62, -0.45);
    ekle(new THREE.BoxGeometry(0.98, 1.55, 0.05), kadife, 0, 1.6, -0.33, false);
    const kemer = ekle(new THREE.CylinderGeometry(0.65, 0.65, 0.2, 24, 1, false, 0, Math.PI), altin, 0, 2.62, -0.45);
    kemer.rotation.set(Math.PI / 2, 0, Math.PI / 2); // yarım daire kemer sırtlığın üstünde
    for (const [x, y, h] of [[-0.42, 3.1, 0.45], [0, 3.38, 0.6], [0.42, 3.1, 0.45]]) {
      ekle(new THREE.ConeGeometry(0.11, h, 4), altin, x, y, -0.45);
      ekle(new THREE.SphereGeometry(0.07, 10, 8), parla(0xff3058), x, y + h / 2 + 0.05, -0.45, false);
    }
    ekle(new THREE.SphereGeometry(0.13, 14, 10), parla(0x40c8ff), 0, 2.72, -0.33, false); // sırtlıkta mücevher
    for (const s of [-1, 1]) ekle(new THREE.CylinderGeometry(0.07, 0.07, 2.0, 10), altin, s * 0.7, 1.62, -0.45); // yan sütunlar

    // Ele geçirme anı: tahtın üstüne inen altın ışık hüzmesi (ışık değil, katkı karışımlı koni; açılışta hazır)
    const c = document.createElement('canvas'); c.width = 4; c.height = 128; const x = c.getContext('2d');
    const gr = x.createLinearGradient(0, 0, 0, 128); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(1, 'rgba(255,255,255,1)'); x.fillStyle = gr; x.fillRect(0, 0, 4, 128);
    const huzmeGeo = new THREE.CylinderGeometry(0.5, 1.5, 7, 24, 1, true); huzmeGeo.translate(0, 3.5, 0);
    this.huzme = new THREE.Mesh(huzmeGeo, new THREE.MeshBasicMaterial({ color: 0xffd060, map: new THREE.CanvasTexture(c), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
    this.huzme.material.map.rotation = Math.PI; this.huzme.material.map.center.set(0.5, 0.5); // altta parlak, yukarı doğru söner
    this.huzme.visible = false; g.add(this.huzme);
    this.huzmeT = 0;

    // Fiyat etiketi: "tahtı kapmak için N 💎" (tahtın tepesinde, yalnız değer değişince yeniden çizilir)
    this.plakaKanvas = document.createElement('canvas'); this.plakaKanvas.width = 512; this.plakaKanvas.height = 176;
    this.plakaDoku = new THREE.CanvasTexture(this.plakaKanvas); this.plakaDoku.colorSpace = THREE.SRGBColorSpace;
    this.plaka = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.plakaDoku, depthTest: false, transparent: true, toneMapped: false, color: 0xd8d8d8 }));
    this.plaka.scale.set(3.8, 1.3, 1); this.plaka.renderOrder = 10; this.plaka.layers.set(1);
    this.plaka.position.set(TAHT.x, 4.45, TAHT.z); this.sahne.add(this.plaka); // tahtın tepesinde (önü VİP etiketleriyle karışıyor)
    this.plakaMetin = null;

    // Düşen eski patronun başında tek bir "😱" balonu (paylaşımlı, tekrar kullanılır)
    const ec = document.createElement('canvas'); ec.width = ec.height = 128; const eg = ec.getContext('2d');
    eg.font = '96px "Segoe UI Emoji","Apple Color Emoji","Noto Color Emoji",sans-serif'; eg.textAlign = 'center'; eg.textBaseline = 'middle'; eg.fillText('😱', 64, 70);
    const ed = new THREE.CanvasTexture(ec); ed.colorSpace = THREE.SRGBColorSpace;
    this.korku = new THREE.Sprite(new THREE.SpriteMaterial({ map: ed, depthTest: false, transparent: true, toneMapped: false, color: 0xbbbbbb }));
    this.korku.scale.set(1.1, 1.1, 1); this.korku.renderOrder = 12; this.korku.layers.set(1); this.korku.visible = false;
  }

  // Açılışta tören malzemelerini (hüzme, 😱 balonu) önceden derle: ilk taht kapışında takılma olmasın
  isit(renderer, kamera) {
    this.huzme.visible = true; this.korku.visible = true; this.korku.position.set(TAHT.x, 2, TAHT.z); this.sahne.add(this.korku);
    try { renderer.compile(this.sahne, kamera); } catch (e) { console.warn('taht ısıtma', e); }
    this.huzme.visible = this.huzmeT > 0; this.korku.removeFromParent(); this.korku.visible = false;
  }

  // Fiyat etiketini güncelle (değer değişmediyse hiçbir şey yapmaz)
  plakaYaz(fiyat, bos) {
    const metin = `${bos ? 1 : 0}|${fiyat}`; if (metin === this.plakaMetin) return; this.plakaMetin = metin;
    const g = this.plakaKanvas.getContext('2d'), W = 512, H = 176;
    g.clearRect(0, 0, W, H);
    g.fillStyle = 'rgba(16,4,28,.86)'; g.beginPath(); g.roundRect(12, 10, W - 24, H - 20, 34); g.fill();
    g.lineWidth = 6; g.strokeStyle = '#ffd24a'; g.stroke();
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = '#ffe9a0'; g.font = '700 34px Rubik, Arial';
    g.fillText(bos ? '👑 TAHT BOŞ! OTURMAK İÇİN' : '👑 TAHTI KAPMAK İÇİN', W / 2, 46);
    g.font = '64px Bungee, Arial Black'; g.lineWidth = 8; g.strokeStyle = '#3a2000';
    const yazi = `${fiyat}+ 💎`; g.strokeText(yazi, W / 2, 108); g.fillStyle = '#ffd24a'; g.fillText(yazi, W / 2, 108);
    g.fillStyle = '#ffffff'; g.font = '600 24px Rubik, Arial'; g.fillText('TEK HEDİYE AT!', W / 2, 150);
    this.plakaDoku.needsUpdate = true;
  }

  get anahtar() { return this.oturan?.anahtar ?? null; }

  // p: { id, ad, foto }  — toren: büyük giriş (altın patlama + hüzme), değilse sessizce oturur (sayfa açılışı)
  oturt(p, toren = false) {
    const anahtar = String(p.id || p.ad);
    if (this.oturan?.anahtar === anahtar) return;
    if (this.oturan) this.indir(toren);
    const m = isci(karakterSec(anahtar), { boy: 1.85, aletli: false, baret: null, tank: false });
    if (!m) return;
    const yer = this.grup.localToWorld(new THREE.Vector3(0, OTUR.y, OTUR.z));
    m.kok.position.copy(yer); m.kok.rotation.y = TAHT.ry;
    if (m.e.otur) m.kontrol.gecTam(m.e.otur, 0.01);
    this.sahne.add(m.kok);
    const etiket = kisiEtiketi(p, '#ffd700', { tac: true }); etiket.position.set(0, 2.55, 0.3); m.kok.add(etiket);
    this.oturan = { anahtar, kisi: { id: p.id, ad: p.ad, foto: p.foto }, m, etiket, giris: toren ? 0 : 1, zipla: 0 };
    if (toren) {
      m.govde.scale.setScalar(0.01);
      this.parca.patlama(yer.x, 1.6, yer.z, new THREE.Color(0xffd24a), 90, 6, 1.4, 2);
      this.parca.patlama(yer.x, 0.6, yer.z, new THREE.Color(0xffffff), 40, 4, 1, 3);
      this.huzmeT = 3; this.huzme.visible = true;
    }
  }

  // Patron aynı kişi, daha büyük hediye attı: kısa altın sıçrama
  kutla() {
    if (!this.oturan) return;
    const k = this.oturan.m.kok.position;
    this.parca.patlama(k.x, 2.2, k.z, new THREE.Color(0xffd24a), 45, 3, 1.1, 2);
    this.oturan.zipla = 0.6;
  }

  // Oturan tahttan iner: toren ise "😱" ile öne düşer, sonra kapıya yürüyüp çıkar
  indir(dus = true) {
    const o = this.oturan; if (!o) return;
    this.oturan = null;
    serbestBirak(o.etiket); o.m.govde.scale.setScalar(1);
    while (this.gidenler.length >= 3) { const g = this.gidenler.shift(); this.korkuAl(g); this.karakterSil(g.ajan); } // aşırı hızlı değişimde birikmesin
    const ajan = new Yuruyen(this.kulup, o.m, { hiz: 2.8 }); ajan.carpan = 1.5;
    const bas = o.m.kok.position.clone();
    const g = { ajan, t: 0, dusus: dus ? 0.85 : 0, bas, son: bas.clone().addScaledVector(this.yon, 2.1) };
    g.son.y = 0;
    if (dus) { o.m.kontrol.gecTam(o.m.e.idle, 0.15); this.korku.position.set(0, 2.6, 0); o.m.kok.add(this.korku); this.korku.visible = true; g.korku = true; }
    else { o.m.kok.position.copy(g.son); ajan.git(KAPI.x, KAPI.z + 0.5); }
    this.gidenler.push(g);
  }
  korkuAl(g) { if (g.korku && this.korku.parent === g.ajan.kok) { this.korku.removeFromParent(); this.korku.visible = false; } g.korku = false; }

  kare(dt, t) {
    const o = this.oturan;
    if (o) {
      o.m.mixer.update(dt);
      if (o.giris < 1) { // pıt diye belirip hafif taşarak yerine oturur
        o.giris = Math.min(1, o.giris + dt / 0.55); const u = o.giris;
        o.m.govde.scale.setScalar(Math.max(0.01, u < 0.7 ? (u / 0.7) * 1.18 : 1.18 - (u - 0.7) / 0.3 * 0.18));
      }
      if (o.zipla > 0) { o.zipla -= dt; o.etiket.position.y = 2.55 + Math.sin((0.6 - o.zipla) / 0.6 * Math.PI * 2) * 0.15; }
      else o.etiket.position.y = 2.55 + Math.sin(t * 2) * 0.04;
    }
    this.plaka.visible = this.huzmeT <= 0; // tören yakın çekiminde tahtın önünü kapatmasın
    this.halka.material.color.setHSL(0.12, 1, 0.5 + Math.sin(t * 3) * 0.12);
    if (this.huzmeT > 0) {
      this.huzmeT = Math.max(0, this.huzmeT - dt);
      this.huzme.material.opacity = Math.min(1, this.huzmeT / 0.8) * Math.min(1, (3 - this.huzmeT) / 0.25) * 0.55;
      this.huzme.rotation.y += dt * 1.5;
      if (Math.random() < 0.6) this.parca.yay(TAHT.x + (Math.random() - 0.5) * 2, 0.3, TAHT.z + (Math.random() - 0.5) * 2, 0, 2 + Math.random() * 2, 0, new THREE.Color(0xffd24a), 1, 0);
      if (this.huzmeT === 0) this.huzme.visible = false;
    }
    for (let i = this.gidenler.length - 1; i >= 0; i--) {
      const g = this.gidenler[i], a = g.ajan, k = a.kok;
      if (g.dusus > 0) { // tahttan öne doğru yuvarlanarak düşer
        g.t += dt; const u = Math.min(1, g.t / g.dusus);
        k.position.lerpVectors(g.bas, g.son, u); k.position.y = g.bas.y * (1 - u) + Math.sin(u * Math.PI) * 0.7;
        a.m.govde.rotation.x = Math.sin(u * Math.PI) * 0.9; a.m.govde.rotation.z = Math.sin(u * Math.PI * 2) * 0.25;
        a.m.mixer.update(dt);
        if (u >= 1) { g.dusus = 0; k.position.y = 0; a.m.govde.rotation.x = a.m.govde.rotation.z = 0; a.git(KAPI.x, KAPI.z + 0.5); }
        continue;
      }
      if (g.korku && g.t > 2.4) this.korkuAl(g);
      g.t += dt;
      a.hareket(dt); a.animasyon(dt, t);
      if (a.z > 16 || !a.yolNoktalari.length) { this.korkuAl(g); this.karakterSil(a); this.gidenler.splice(i, 1); }
    }
  }
}
