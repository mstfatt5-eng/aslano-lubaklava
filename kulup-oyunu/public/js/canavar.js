// Pislik Canavarı: arada bir pistin altından çıkan dev balçık. Etrafa balçık tükürür, zıplayarak dolaşır.
// İzleyiciler hediye atarak, beğeniyle ve sohbete "VUR" yazarak onu birlikte yener.
import * as THREE from 'three';
import { serbestBirak } from './bellek.js';

const rnd = (a, b) => a + Math.random() * (b - a);
const YESIL = new THREE.Color(0x5cff3a), BEYAZ = new THREE.Color(0xffffff);

function govdeYap() {
  const kok = new THREE.Group();
  const geo = new THREE.SphereGeometry(1, 40, 28);
  geo.translate(0, 0.85, 0);
  const govdeMat = new THREE.MeshPhysicalMaterial({
    color: 0x48e830, emissive: 0x1d7a05, emissiveIntensity: 0.55, roughness: 0.12, metalness: 0,
    clearcoat: 1, clearcoatRoughness: 0.08, transparent: true, opacity: 0.93,
  });
  const govde = new THREE.Mesh(geo, govdeMat); govde.castShadow = true;
  govde.userData.taban = Float32Array.from(geo.attributes.position.array);
  kok.add(govde);

  // Gözler (kızgın), göz bebekleri hedefe bakar
  const beyaz = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.2, emissive: 0x333333 });
  const siyah = new THREE.MeshStandardMaterial({ color: 0x050505, roughness: 0.1 });
  const kirmizi = new THREE.MeshStandardMaterial({ color: 0xff1030, emissive: 0xff0020, emissiveIntensity: 1.5 });
  const gozler = [];
  for (const s of [-1, 1]) {
    const g = new THREE.Group(); g.position.set(0.36 * s, 1.25, 0.78);
    const ak = new THREE.Mesh(new THREE.SphereGeometry(0.27, 18, 14), beyaz); ak.scale.set(1, 1.15, 0.7); g.add(ak);
    const bebek = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 10), siyah); bebek.position.z = 0.17; g.add(bebek);
    const parilti = new THREE.Mesh(new THREE.SphereGeometry(0.035, 6, 5), kirmizi); parilti.position.set(0.03, 0.03, 0.27); g.add(parilti);
    const kas = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.08, 0.1), siyah); kas.position.set(-0.02 * s, 0.32, 0.12); kas.rotation.z = -0.45 * s; g.add(kas);
    govde.add(g); gozler.push({ g, bebek, parilti });
  }
  // Ağız + dişler + dil
  const agiz = new THREE.Group(); agiz.position.set(0, 0.62, 0.88);
  const ic = new THREE.Mesh(new THREE.CircleGeometry(0.42, 24), new THREE.MeshBasicMaterial({ color: 0x1a0008 }));
  ic.scale.set(1, 0.42, 1); agiz.add(ic);
  const dil = new THREE.Mesh(new THREE.CircleGeometry(0.2, 16), new THREE.MeshBasicMaterial({ color: 0xff3a6a }));
  dil.scale.set(1, 0.45, 1); dil.position.set(0.04, -0.1, 0.01); agiz.add(dil);
  const disMat = new THREE.MeshStandardMaterial({ color: 0xfffbe0, roughness: 0.3 });
  for (let i = 0; i < 5; i++) {
    const d = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.14, 5), disMat);
    d.position.set(-0.28 + i * 0.14, 0.14, 0.02); d.rotation.x = Math.PI; agiz.add(d);
  }
  govde.add(agiz);
  // Tepede damlalar / boynuzlar
  const damlalar = [];
  for (let i = 0; i < 4; i++) {
    const d = new THREE.Mesh(new THREE.SphereGeometry(0.16 + Math.random() * 0.1, 12, 10), govdeMat);
    const a = i / 4 * Math.PI * 2 + 0.4; d.position.set(Math.cos(a) * 0.45, 1.75, Math.sin(a) * 0.45 - 0.1);
    govde.add(d); damlalar.push(d);
  }
  // Altındaki balçık birikintisi
  const birikinti = new THREE.Mesh(new THREE.CircleGeometry(2.5, 32), new THREE.MeshStandardMaterial({
    color: 0x2fae18, emissive: 0x0e5a00, emissiveIntensity: 0.6, roughness: 0.05, metalness: 0.2, transparent: true, opacity: 0.85, depthWrite: false,
    polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }));
  birikinti.rotation.x = -Math.PI / 2; birikinti.position.y = 0.09; kok.add(birikinti);
  return { kok, govde, govdeMat, gozler, agiz, damlalar, birikinti };
}

// Hasar yazıları (küçük havuz)
function hasarHavuzu(sahne) {
  return Array.from({ length: 8 }, () => {
    const c = document.createElement('canvas'); c.width = 512; c.height = 128;
    const doku = new THREE.CanvasTexture(c); doku.colorSpace = THREE.SRGBColorSpace;
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: doku, transparent: true, depthTest: false, toneMapped: false }));
    sp.scale.set(4, 1, 1); sp.renderOrder = 12; sp.layers.set(1); sp.visible = false; sahne.add(sp);
    sp.userData = { c, doku, omur: 0, vx: 0 };
    return sp;
  });
}

export class Canavar {
  constructor(sahne, kulup, kir, parca, { sarsinti, efekt, bitti }) {
    this.sahne = sahne; this.kulup = kulup; this.kir = kir; this.parca = parca;
    this.sarsinti = sarsinti; this.efekt = efekt; this.bitti = bitti;
    this.aktif = false; this.m = null;
    this.yazilar = hasarHavuzu(sahne);
    // kalıcı yeşil ışık (sonradan ışık eklemek shader derlemesine yol açar)
    this.isik = new THREE.PointLight(0x6aff30, 0, 9, 1.6); sahne.add(this.isik);
  }

  // Açılışta canavar malzemelerinin shader'larını derle (ilk çıkışta takılma olmasın).
  // Malzemeler dispose edilmez; three.js aynı programı sonraki canavarlarda yeniden kullanır.
  isit(renderer, kamera) {
    const m = govdeYap(); m.kok.position.set(0, 0.5, -4); this.sahne.add(m.kok);
    try { renderer.compile(this.sahne, kamera); } catch (e) { console.warn('canavar ısıtma', e); }
    m.kok.removeFromParent();
  }

  get oran() { return this.aktif ? Math.max(0, this.hp / this.maxHp) : 0; }
  get kalanSn() { return this.aktif ? Math.max(0, (this.bitis - performance.now()) / 1000) : 0; }

  baslat({ can = 300, sureSn = 180 } = {}) {
    if (this.aktif) return;
    this.aktif = true; this.durum = 'cikiyor'; this.zaman = 0;
    this.hp = this.maxHp = can; this.bitis = performance.now() + sureSn * 1000;
    this.hasarlar = new Map(); this.sonVuran = null;
    this.m = govdeYap(); this.sahne.add(this.m.kok);
    this.x = 0; this.z = -4.5; this.m.kok.position.set(this.x, -2.6, this.z);
    this.tukurSayac = 4; this.ziplaSayac = rnd(9, 13); this.zipla = null; this.flas = 0; this.ezil = 0; this.agizAc = 0;
    this.sarsinti(1.2); this.efekt('canavar');
    for (let i = 0; i < 60; i++) this.parca.yay(this.x + rnd(-1.5, 1.5), 0.2, this.z + rnd(-1.5, 1.5), rnd(-3, 3), rnd(4, 9), rnd(-3, 3), YESIL, 1.4, 9);
  }

  // Hediye / beğeni / sohbet hasarı
  vur(miktar, kullanici) {
    if (!this.aktif || this.durum === 'oluyor' || this.durum === 'kaciyor') return;
    this.hp -= miktar; this.flas = 0.14; this.ezil = Math.min(0.35, 0.1 + miktar / 120);
    const ad = kullanici?.ad;
    if (ad) { this.hasarlar.set(ad, (this.hasarlar.get(ad) || { kullanici, hasar: 0 })); this.hasarlar.get(ad).hasar += miktar; this.sonVuran = kullanici; }
    const k = this.m.kok.position;
    this.parca.patlama(k.x, 1.4, k.z, YESIL, Math.min(60, 10 + miktar), 5, 0.8, 9);
    if (miktar >= 3) this.hasarYazisi(miktar, ad);
    if (this.hp <= 0) this.ol();
  }

  hasarYazisi(miktar, ad) {
    const sp = this.yazilar.find(s => !s.visible) || this.yazilar.reduce((a, b) => (a.userData.omur < b.userData.omur ? a : b));
    const { c, doku } = sp.userData, g = c.getContext('2d');
    g.clearRect(0, 0, 512, 128); g.textAlign = 'center'; g.textBaseline = 'middle';
    const buyuk = miktar >= 50;
    g.font = `${buyuk ? 74 : 60}px Bungee, Arial Black`; g.lineWidth = 12; g.strokeStyle = '#2a0010';
    const metin = '-' + Math.round(miktar);
    g.strokeText(metin, 256, ad ? 48 : 64); g.fillStyle = buyuk ? '#ffd24a' : '#ff4060'; g.fillText(metin, 256, ad ? 48 : 64);
    if (ad) {
      let a = ad; g.font = '700 34px Rubik, Arial'; while (g.measureText(a).width > 460 && a.length > 3) a = a.slice(0, -2) + '…';
      g.lineWidth = 8; g.strokeStyle = '#000'; g.strokeText(a, 256, 104); g.fillStyle = '#fff'; g.fillText(a, 256, 104);
    }
    doku.needsUpdate = true;
    const k = this.m.kok.position;
    sp.position.set(k.x + rnd(-1.2, 1.2), 4.6, k.z + 1); sp.userData.omur = 1.4; sp.userData.vx = rnd(-0.6, 0.6);
    sp.scale.set(buyuk ? 7.5 : 6, buyuk ? 1.875 : 1.5, 1); sp.visible = true;
  }

  ol() {
    this.durum = 'oluyor'; this.zaman = 0; this.efekt('canavarOl');
  }

  kac() { this.durum = 'kaciyor'; this.zaman = 0; this.efekt('canavar'); }

  temizle() {
    if (this.m) { serbestBirak(this.m.kok); this.m = null; }
    this.aktif = false; this.isik.intensity = 0;
  }

  balcikTukur(hedef) {
    const k = this.m.kok.position, bas = { x: k.x, y: 1.6, z: k.z + 0.9 };
    const top = new THREE.Mesh(new THREE.SphereGeometry(0.32, 12, 10), this.m.govdeMat);
    top.position.set(bas.x, bas.y, bas.z); this.sahne.add(top);
    this.agizAc = 0.6; this.efekt('tukur');
    let t = 0; const sure = 0.9;
    (this.ucanlar ||= []).push(dt => {
      t += dt; const u = Math.min(1, t / sure);
      top.position.set(bas.x + (hedef.x - bas.x) * u, bas.y + Math.sin(u * Math.PI) * 4.5 - u * 1.5, bas.z + (hedef.z - bas.z) * u);
      top.scale.set(1 - u * 0.2, 1 + Math.sin(u * Math.PI) * 0.4, 1 - u * 0.2);
      if (Math.random() < 0.5) this.parca.yay(top.position.x, top.position.y, top.position.z, 0, 0, 0, YESIL, 0.4, 2);
      if (u >= 1) {
        this.sahne.remove(top); top.geometry.dispose();
        this.kir.ekle('balcik', hedef.x, hedef.z, { olcek: rnd(0.8, 1.1) });
        this.parca.patlama(hedef.x, 0.3, hedef.z, YESIL, 25, 4);
        this.efekt('splat');
        return true;
      }
    });
  }

  kare(dt, t, hedef) {
    if (this.ucanlar) for (let i = this.ucanlar.length - 1; i >= 0; i--) if (this.ucanlar[i](dt)) this.ucanlar.splice(i, 1);
    for (const sp of this.yazilar) if (sp.visible) {
      const u = sp.userData; u.omur -= dt; sp.position.y += dt * 1.8; sp.position.x += u.vx * dt;
      sp.material.opacity = Math.min(1, u.omur * 2.5); if (u.omur <= 0) sp.visible = false;
    }
    if (!this.aktif || !this.m) return;
    const m = this.m, k = m.kok.position;
    this.zaman += dt;

    // Jöle sallanması (köşe noktaları)
    const pos = m.govde.geometry.attributes.position, taban = m.govde.userData.taban, arr = pos.array;
    const siddet = 0.05 + this.ezil * 0.4 + (this.durum === 'oluyor' ? 0.12 : 0);
    for (let i = 0; i < arr.length; i += 3) {
      const x = taban[i], y = taban[i + 1], z = taban[i + 2];
      const d = Math.sin(x * 3.1 + t * 3.3) * Math.sin(y * 2.7 + t * 2.1) + Math.sin(z * 3.7 - t * 2.6) * 0.6;
      const s = 1 + d * siddet * Math.min(1, y);
      arr[i] = x * s; arr[i + 1] = y * (1 + d * siddet * 0.5); arr[i + 2] = z * s;
    }
    pos.needsUpdate = true;
    if ((this.normalSay = (this.normalSay || 0) + 1) % 3 === 0) m.govde.geometry.computeVertexNormals();

    // Ezilme / flaş / ağız
    this.ezil = Math.max(0, this.ezil - dt * 1.2);
    const nefes = Math.sin(t * 2.2) * 0.04;
    const B = 2.2; m.govde.scale.set(B * (1 + this.ezil + nefes), B * (1 - this.ezil * 0.8 - nefes), B * (1 + this.ezil + nefes));
    this.flas = Math.max(0, this.flas - dt);
    m.govdeMat.emissive.copy(this.flas > 0 ? BEYAZ : m.govdeMat.userData.e0 || (m.govdeMat.userData.e0 = m.govdeMat.emissive.clone()));
    m.govdeMat.emissiveIntensity = this.flas > 0 ? 0.32 : 0.55; // vuruş flaşı: sık VUR'da bloom ekranı beyaza boğmasın
    this.agizAc = Math.max(0, this.agizAc - dt);
    m.agiz.scale.set(1, 1 + this.agizAc * 2.2 + Math.max(0, Math.sin(t * 5)) * 0.15, 1);
    // Gözler hedefe baksın
    const yon = Math.atan2(hedef.x - k.x, hedef.z - k.z);
    m.govde.rotation.y += (Math.max(-0.9, Math.min(0.9, yon)) - m.govde.rotation.y) * Math.min(1, dt * 3);
    for (const g of m.gozler) { g.bebek.position.x = Math.sin(t * 0.7) * 0.03; g.g.scale.y = (Math.sin(t * 1.3) > 0.985) ? 0.15 : 1; }
    for (const [i, d] of m.damlalar.entries()) d.position.y = 1.75 + Math.sin(t * 3 + i) * 0.06;
    this.isik.intensity = 16 + Math.sin(t * 4) * 4; this.isik.position.set(k.x, k.y + 1.4, k.z);

    if (this.durum === 'cikiyor') {
      k.y = Math.min(0, -2.6 + this.zaman * 1.6);
      if (Math.random() < 0.6) this.parca.yay(k.x + rnd(-1.6, 1.6), 0.15, k.z + rnd(-1.6, 1.6), 0, rnd(2, 5), 0, YESIL, 0.8, 6);
      if (k.y >= 0) { this.durum = 'aktif'; this.sarsinti(0.8); this.efekt('canavar'); }
      return;
    }
    if (this.durum === 'oluyor') {
      const u = this.zaman / 1.6;
      m.govde.scale.multiplyScalar(1 + u * 0.5); m.govdeMat.emissive.setRGB(1, 1, 1); m.govdeMat.emissiveIntensity = u * 2;
      if (u >= 1) {
        this.sarsinti(1.4);
        for (let i = 0; i < 4; i++) this.parca.patlama(k.x, 1.5, k.z, new THREE.Color().setHSL(Math.random(), 1, 0.6), 80, 9, 1.6, 6);
        this.parca.patlama(k.x, 1.5, k.z, YESIL, 120, 11, 1.4, 9);
        for (const kk of [...this.kir.liste]) if (kk.tur === 'balcik') { this.parca.patlama(kk.x, 0.4, kk.z, new THREE.Color(0xffd24a), 20, 3); this.kir.sil(kk); }
        const avcilar = [...this.hasarlar.values()].sort((a, b) => b.hasar - a.hasar);
        this.temizle(); this.bitti?.('yenildi', avcilar);
      }
      return;
    }
    if (this.durum === 'kaciyor') {
      k.y -= dt * 2.2; m.govde.rotation.y += dt * 6;
      if (Math.random() < 0.6) this.parca.yay(k.x + rnd(-1.6, 1.6), 0.15, k.z + rnd(-1.6, 1.6), 0, rnd(2, 5), 0, YESIL, 0.8, 6);
      if (k.y < -3.2) {
        for (let i = 0; i < 3; i++) { const p = this.kulup.rastgeleBos({ x: k.x, z: k.z, yaricap: 4 }); this.kir.ekle('balcik', p.x, p.z, { olcek: 1.2 }); }
        this.temizle(); this.bitti?.('kacti', []);
      }
      return;
    }
    // aktif
    if (performance.now() > this.bitis) return this.kac();
    if (this.zipla) {
      const z = this.zipla; z.t += dt; const u = Math.min(1, z.t / z.sure);
      k.x = z.x0 + (z.x1 - z.x0) * u; k.z = z.z0 + (z.z1 - z.z0) * u; k.y = Math.sin(u * Math.PI) * 2.2;
      if (u >= 1) { k.y = 0; this.zipla = null; this.ezil = 0.35; this.sarsinti(0.5); this.efekt('splat'); this.parca.patlama(k.x, 0.2, k.z, YESIL, 40, 5); this.kir.ekle('balcik', k.x + rnd(-1, 1), k.z + 1.6, { olcek: 0.7 }); }
    } else if ((this.ziplaSayac -= dt) <= 0) {
      this.ziplaSayac = rnd(10, 15);
      const h = this.kulup.rastgeleBos({ x: 0, z: -2, yaricap: 5.5 });
      this.zipla = { t: 0, sure: 1.1, x0: k.x, z0: k.z, x1: h.x, z1: Math.min(4, h.z) };
      this.ezil = 0.3;
    }
    if ((this.tukurSayac -= dt) <= 0) {
      this.tukurSayac = rnd(4.5, 7);
      this.balcikTukur(this.kulup.rastgeleBos(Math.random() < 0.5 ? { x: k.x, z: k.z, yaricap: 7 } : null));
    }
  }
}
