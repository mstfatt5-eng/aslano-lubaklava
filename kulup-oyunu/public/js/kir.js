// Kir sistemi: her kir bir "can" (hp) taşır, temizlendikçe küçülür ve kaybolur.
import * as THREE from 'three';
import { kalici, serbestBirak } from './bellek.js';
import { nesne } from './modeller.js';

const dokuOnbellek = {};
function lekeDoku(anahtar, renk1, renk2, parlak = false) {
  if (dokuOnbellek[anahtar]) return dokuOnbellek[anahtar];
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d');
  // Düzensiz leke: üst üste daireler
  const lekeCiz = (renk, olcek) => {
    g.fillStyle = renk; g.beginPath();
    for (let i = 0; i < 18; i++) {
      const a = Math.random() * Math.PI * 2, r = Math.random() * 70 * olcek;
      g.moveTo(128 + Math.cos(a) * r, 128 + Math.sin(a) * r);
      g.arc(128 + Math.cos(a) * r, 128 + Math.sin(a) * r, (20 + Math.random() * 45) * olcek, 0, Math.PI * 2);
    }
    g.fill();
    for (let i = 0; i < 14; i++) { // sıçramalar
      const a = Math.random() * Math.PI * 2, r = 95 + Math.random() * 25;
      g.beginPath(); g.arc(128 + Math.cos(a) * r * olcek, 128 + Math.sin(a) * r * olcek, (3 + Math.random() * 8) * olcek, 0, Math.PI * 2); g.fill();
    }
  };
  lekeCiz(renk1, 1);
  g.globalAlpha = 0.6; lekeCiz(renk2, 0.6); g.globalAlpha = 1;
  if (parlak) { // ıslak parlaklık
    const gr = g.createRadialGradient(100, 90, 2, 100, 90, 60); gr.addColorStop(0, 'rgba(255,255,255,.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.globalCompositeOperation = 'source-atop'; g.fillStyle = gr; g.fillRect(0, 0, 256, 256); g.globalCompositeOperation = 'source-over';
  }
  const t = kalici(new THREE.CanvasTexture(c)); t.colorSpace = THREE.SRGBColorSpace;
  return (dokuOnbellek[anahtar] = t);
}

const geo = {
  yaprak: new THREE.CircleGeometry(0.11, 6).scale(1, 1.6, 1),
  konfeti: new THREE.PlaneGeometry(0.1, 0.06),
  bardak: new THREE.CylinderGeometry(0.13, 0.09, 0.3, 10),
  kutu: new THREE.CylinderGeometry(0.07, 0.07, 0.24, 10),
  sise: new THREE.CylinderGeometry(0.08, 0.09, 0.5, 8),
  krema: new THREE.SphereGeometry(0.16, 8, 6),
  poset: new THREE.SphereGeometry(0.5, 10, 8),
  pizza: new THREE.BoxGeometry(0.7, 0.06, 0.7),
  leke: new THREE.PlaneGeometry(1, 1),
};
for (const g of Object.values(geo)) kalici(g);
const mat = {};
const m = (ad, renk, o = {}) => (mat[ad] ||= kalici(new THREE.MeshStandardMaterial({ color: renk, roughness: 0.5, ...o })));

let katman = 0;
function leke(doku, boyut, opaklik = 0.95, parlak = false) {
  const mt = new THREE.MeshStandardMaterial({ map: doku, transparent: true, opacity: opaklik, depthWrite: false, roughness: parlak ? 0.05 : 0.8, metalness: parlak ? 0.3 : 0,
    polygonOffset: true, polygonOffsetFactor: -2 - (katman % 20), polygonOffsetUnits: -2 });
  const me = new THREE.Mesh(geo.leke, mt);
  me.rotation.x = -Math.PI / 2; me.rotation.z = Math.random() * Math.PI * 2;
  me.scale.set(boyut, boyut, 1); me.position.y = 0.075 + (katman++ % 20) * 0.001; me.receiveShadow = true;
  me.renderOrder = 1;
  return me;
}

const TURLER = {
  yaprak:  { hp: 1.2, yaricap: 1.3 },
  konfeti: { hp: 0.9, yaricap: 1.4 },
  pasta:   { hp: 2.2, yaricap: 1.1 },
  donut:   { hp: 6,   yaricap: 1.7 },
  icki:    { hp: 3,   yaricap: 1.8 },
  cop:     { hp: 1.6, yaricap: 0.9 },
  poset:   { hp: 3,   yaricap: 1.2 },
  balcik:  { hp: 2.2, yaricap: 1.3 },
};

export class Kir {
  constructor(sahne, kulup) {
    this.sahne = sahne; this.kulup = kulup; this.liste = []; this.dusenler = [];
    this.silinince = null; this.yereDusunce = null;
  }

  toplam() { let s = 0; for (const k of this.liste) s += Math.max(0, k.hp); return s; }

  ekle(tur, x, z, { dus = false, gecikme = 0, olcek = 1 } = {}) {
    const ozel = TURLER[tur] || TURLER.cop;
    const p = this.kulup.enYakinBos(x, z);
    const grup = new THREE.Group(); grup.position.set(p.x, 0, p.z);
    const k = { tur, x: p.x, z: p.z, hp: ozel.hp * olcek, maxHp: ozel.hp * olcek, yaricap: ozel.yaricap * Math.sqrt(olcek), grup, lekeler: [], objeler: [], silindi: false };
    this.gorsel(k, olcek);
    if (dus) {
      grup.position.y = 7 + Math.random() * 3; grup.visible = gecikme <= 0;
      this.dusenler.push({ k, hiz: 0, gecikme, sekme: 0 });
    }
    this.sahne.add(grup);
    this.liste.push(k);
    this.eklenince?.(k);
    return k;
  }

  gorsel(k, olcek) {
    const G = k.grup, r = (a, b) => a + Math.random() * (b - a);
    const objeEkle = (mesh, x, y, z) => { mesh.position.set(x, y, z); mesh.castShadow = true; G.add(mesh); k.objeler.push(mesh); return mesh; };
    switch (k.tur) {
      case 'yaprak':
        for (let i = 0; i < 28 * olcek; i++) {
          const a = Math.random() * Math.PI * 2, d = Math.sqrt(Math.random()) * k.yaricap;
          const y = objeEkle(new THREE.Mesh(geo.yaprak, m('yap' + (i % 3), [0xd0102a, 0xff2b55, 0xa00820][i % 3], { side: THREE.DoubleSide, emissive: 0x400010 })), Math.cos(a) * d, 0.09, Math.sin(a) * d);
          y.rotation.set(-Math.PI / 2 + r(-0.3, 0.3), 0, r(0, 6.28)); y.castShadow = false;
        }
        break;
      case 'konfeti': {
        const renkler = [0xff2bd6, 0x00e5ff, 0xffe94a, 0x00ff9d, 0xff7a2b, 0xffffff];
        for (let i = 0; i < 70 * olcek; i++) {
          const a = Math.random() * Math.PI * 2, d = Math.sqrt(Math.random()) * k.yaricap;
          const c = objeEkle(new THREE.Mesh(geo.konfeti, m('kon' + (i % 6), renkler[i % 6], { side: THREE.DoubleSide, emissive: renkler[i % 6], emissiveIntensity: 0.4 })), Math.cos(a) * d, 0.085, Math.sin(a) * d);
          c.rotation.set(-Math.PI / 2, 0, r(0, 6.28)); c.castShadow = false;
        }
        break;
      }
      case 'pasta': {
        const l = leke(lekeDoku('pasta', '#f6d6e4', '#ff7aa8'), 2.3 * olcek); G.add(l); k.lekeler.push(l);
        for (let i = 0; i < 7; i++) {
          const a = Math.random() * 6.28, d = Math.random() * 0.7;
          const kr = objeEkle(new THREE.Mesh(geo.krema, m('krema', 0xfff0f4, { roughness: 0.35 })), Math.cos(a) * d, 0.08, Math.sin(a) * d);
          kr.scale.set(r(0.7, 1.4), r(0.4, 0.8), r(0.7, 1.4));
        }
        objeEkle(new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 8), m('kiraz', 0xd0001a, { roughness: 0.2, emissive: 0x300000 })), 0.1, 0.2, 0);
        break;
      }
      case 'donut': {
        const l = leke(lekeDoku('kirinti', '#7a4a20', '#c08a50'), 3.4 * olcek); G.add(l); k.lekeler.push(l);
        const hazir = nesne('donut', 2.9 * olcek);
        if (hazir) { objeEkle(hazir, 0, 0.02, 0); hazir.rotation.y = Math.random() * 6.28; break; }
        const d = objeEkle(new THREE.Mesh(new THREE.TorusGeometry(0.95 * olcek, 0.42 * olcek, 16, 36), m('hamur', 0xd08a3a, { roughness: 0.7 })), 0, 0.42 * olcek, 0);
        d.rotation.x = -Math.PI / 2;
        const sos = new THREE.Mesh(new THREE.TorusGeometry(0.95 * olcek, 0.43 * olcek, 16, 36, Math.PI * 2), m('sos', 0xff6fb5, { roughness: 0.25 }));
        sos.scale.set(1, 1, 0.55); sos.position.z = 0.12 * olcek; d.add(sos);
        const serpRenk = [0xffffff, 0x00e5ff, 0xffe94a, 0x00ff9d];
        for (let i = 0; i < 40; i++) {
          const a = Math.random() * 6.28, rr = 0.95 * olcek + r(-0.3, 0.3) * olcek;
          const s = new THREE.Mesh(new THREE.CapsuleGeometry(0.025, 0.08, 2, 4), m('serp' + (i % 4), serpRenk[i % 4], { emissive: serpRenk[i % 4], emissiveIntensity: 0.3 }));
          s.position.set(Math.cos(a) * rr, Math.sin(a) * rr, 0.45 * olcek); s.rotation.z = Math.random() * 3; d.add(s);
        }
        break;
      }
      case 'icki': {
        const renk = [['#ffb020', '#ffd870'], ['#a020ff', '#e070ff'], ['#20ff90', '#a0ffd0'], ['#ff2050', '#ff90a0']][Math.floor(Math.random() * 4)];
        const l = leke(lekeDoku('icki' + renk[0], renk[0], renk[1], true), 3.6 * olcek, 0.85, true); G.add(l); k.lekeler.push(l);
        for (let i = 0; i < 2; i++) {
          const b = objeEkle(new THREE.Mesh(geo.bardak, m('bardak', 0xe8152c, { roughness: 0.35 })), r(-0.8, 0.8), 0.13, r(-0.8, 0.8));
          b.rotation.set(Math.PI / 2, 0, r(0, 6.28));
        }
        break;
      }
      case 'balcik': { // Pislik Canavarı'nın yeşil, parlak balçığı
        const l = leke(lekeDoku('balcik', '#3ccf1e', '#a6ff5a', true), 2.8 * olcek, 0.92, true); l.material.emissive = new THREE.Color(0x1a6a00); l.material.emissiveIntensity = 0.5; G.add(l); k.lekeler.push(l);
        for (let i = 0; i < 5; i++) {
          const b = objeEkle(new THREE.Mesh(geo.krema, m('balcikTop', 0x4fe82a, { roughness: 0.1, emissive: 0x1d7a05, emissiveIntensity: 0.5 })), r(-0.7, 0.7) * olcek, 0.08, r(-0.7, 0.7) * olcek);
          b.scale.set(r(0.8, 1.6), r(0.3, 0.6), r(0.8, 1.6)); b.castShadow = false;
        }
        break;
      }
      case 'cop': case 'poset': {
        if (k.tur === 'poset') {
          for (let i = 0; i < 3; i++) {
            const p = objeEkle(new THREE.Mesh(geo.poset, m('poset', 0x16161a, { roughness: 0.25, metalness: 0.3 })), r(-0.6, 0.6), 0.32, r(-0.6, 0.6));
            p.scale.set(r(0.8, 1.1), r(0.6, 0.8), r(0.8, 1.1));
          }
          const l = leke(lekeDoku('camur', '#3a2a18', '#5a4020'), 3 * olcek, 0.9); G.add(l); k.lekeler.push(l);
        }
        const n = k.tur === 'poset' ? 6 : 5;
        for (let i = 0; i < n; i++) {
          const sec = Math.floor(Math.random() * 4);
          let o;
          if (sec === 0) { o = new THREE.Mesh(geo.bardak, m('bardak', 0xe8152c, { roughness: 0.35 })); o.rotation.set(Math.PI / 2, 0, r(0, 6.28)); }
          else if (sec === 1) { o = new THREE.Mesh(geo.kutu, m('kutu', 0xc8ccd8, { metalness: 0.9, roughness: 0.25 })); o.rotation.set(Math.PI / 2, 0, r(0, 6.28)); }
          else if (sec === 2) { o = new THREE.Mesh(geo.sise, m('sise', 0x1f8a3a, { roughness: 0.1, metalness: 0.2, transparent: true, opacity: 0.85 })); o.rotation.set(Math.PI / 2, 0, r(0, 6.28)); }
          else { o = new THREE.Mesh(geo.pizza, m('pizza', 0xd8b070)); o.rotation.y = r(0, 6.28); }
          objeEkle(o, r(-0.9, 0.9) * olcek, sec === 3 ? 0.03 : 0.1, r(-0.9, 0.9) * olcek);
        }
        break;
      }
    }
  }

  enIyiHedef(x, z, bolge, ajan) {
    let en = null, enSkor = Infinity;
    for (const k of this.liste) {
      if (k.hp <= 0 || k.dusuyor) continue;
      if (bolge && Math.hypot(k.x - bolge.x, k.z - bolge.z) > bolge.yaricap + 1.5) continue;
      let skor = Math.hypot(k.x - x, k.z - z) - Math.min(k.hp, 4) * 0.6;
      if (k.hedefleyen && k.hedefleyen !== ajan && k.hedefleyenZaman > performance.now()) skor += 8;
      if (skor < enSkor) { enSkor = skor; en = k; }
    }
    if (en) { en.hedefleyen = ajan; en.hedefleyenZaman = performance.now() + 1500; }
    return en;
  }

  yakindakiler(x, z, r) {
    const s = [];
    for (const k of this.liste) {
      if (k.hp <= 0 || k.dusuyor) continue;
      const d = Math.hypot(k.x - x, k.z - z);
      if (d < r + k.yaricap * 0.6) s.push([d, k]);
    }
    return s.sort((a, b) => a[0] - b[0]).map(a => a[1]);
  }

  temizle(k, miktar) {
    if (k.hp <= 0) return;
    k.hp -= miktar;
    const oran = Math.max(0, k.hp / k.maxHp);
    for (const l of k.lekeler) l.material.opacity = 0.9 * oran;
    const s = 0.25 + 0.75 * oran;
    for (const o of k.objeler) { o.userData.s0 ||= o.scale.clone(); o.scale.copy(o.userData.s0).multiplyScalar(s); }
    if (k.etiket) k.etiket.material.opacity = 0.35 + 0.65 * oran;
    if (k.hp <= 0) this.sil(k, true);
  }

  sil(k, temizlendi = false) {
    if (k.silindi) return;
    k.silindi = true; k.hp = 0;
    serbestBirak(k.grup);
    this.liste = this.liste.filter(x => x !== k);
    if (temizlendi && this.silinince) this.silinince(k);
  }

  hepsiniSil() { for (const k of [...this.liste]) this.sil(k); }

  guncelle(dt) {
    for (const d of this.dusenler) {
      if (d.gecikme > 0) { d.gecikme -= dt; d.k.dusuyor = true; if (d.gecikme <= 0) d.k.grup.visible = true; continue; }
      d.k.dusuyor = true;
      d.hiz -= 22 * dt; d.k.grup.position.y += d.hiz * dt;
      d.k.grup.rotation.y += dt * 2;
      if (d.k.grup.position.y <= 0) {
        d.k.grup.position.y = 0;
        if (d.sekme === 0 && this.yereDusunce) this.yereDusunce(d.k);
        if (d.sekme < 1 && Math.abs(d.hiz) > 4) { d.hiz = -d.hiz * 0.3; d.sekme++; }
        else { d.bitti = true; d.k.dusuyor = false; }
      }
    }
    this.dusenler = this.dusenler.filter(d => !d.bitti);
  }
}
