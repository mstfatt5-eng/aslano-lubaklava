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

// ---------- Power-wash silinme ----------
// Leke kenarından içe doğru, gürültülü bir sınırla erir; sınırda parlak ıslak bir şerit olur.
let ERIME = true, HALKA = true;
// Paylaşılan, döşenebilir 64x64 değer gürültüsü (3 oktav). Prosedürel hash yerine doku: daha ucuz.
const gurultuDoku = (() => {
  const N = 64, veri = new Uint8Array(N * N * 4);
  const izgara = n => {
    const a = Float32Array.from({ length: n * n }, Math.random);
    const yum = t => t * t * (3 - 2 * t);
    return (x, y) => { // x, y: 0..n (döşenebilir)
      const x0 = Math.floor(x), y0 = Math.floor(y), fx = yum(x - x0), fy = yum(y - y0);
      const v = (i, j) => a[((j + n) % n) * n + ((i + n) % n)];
      const ust = v(x0, y0) + (v(x0 + 1, y0) - v(x0, y0)) * fx, alt = v(x0, y0 + 1) + (v(x0 + 1, y0 + 1) - v(x0, y0 + 1)) * fx;
      return ust + (alt - ust) * fy;
    };
  };
  const o1 = izgara(4), o2 = izgara(8), o3 = izgara(16);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const u = x / N, v = y / N, d = 255 * (0.55 * o1(u * 4, v * 4) + 0.3 * o2(u * 8, v * 8) + 0.15 * o3(u * 16, v * 16));
    const i = (y * N + x) * 4; veri[i] = veri[i + 1] = veri[i + 2] = d; veri[i + 3] = 255;
  }
  const t = new THREE.DataTexture(veri, N, N);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = t.minFilter = THREE.LinearFilter; t.generateMipmaps = false; t.needsUpdate = true;
  return kalici(t);
})();
const ESIK_TAM = 9; // erime yok (leke sağlam)
function erimeYamasi(mt) {
  const u = mt.userData.u = { uEsik: { value: ESIK_TAM } };
  mt.onBeforeCompile = sh => {
    sh.uniforms.uEsik = u.uEsik; sh.uniforms.uGurultu = { value: gurultuDoku };
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <map_pars_fragment>', '#include <map_pars_fragment>\nuniform float uEsik;\nuniform sampler2D uGurultu;')
      .replace('#include <map_fragment>', `#include <map_fragment>
	float kirN = texture2D( uGurultu, vMapUv * 1.3 ).r * 0.7 + texture2D( uGurultu, vMapUv * 3.7 + 0.31 ).r * 0.3;
	float kirV = length( vMapUv - 0.5 ) * 2.0 + kirN * 0.42;
	if ( kirV > uEsik ) discard;
	float kirKenar = smoothstep( uEsik - 0.11, uEsik - 0.015, kirV ) * smoothstep( 0.04, 0.3, sampledDiffuseColor.a ) * step( uEsik, 3.0 );`)
      .replace('#include <opaque_fragment>', `#include <opaque_fragment>
	gl_FragColor.rgb = mix( gl_FragColor.rgb, vec3( 0.8, 1.0, 1.0 ) * 1.35, kirKenar * 0.85 );
	gl_FragColor.a = max( gl_FragColor.a, kirKenar * 0.9 );`);
  };
  mt.customProgramCacheKey = () => 'kirErime';
}
const esikHesapla = oran => 0.02 + 1.45 * Math.sqrt(oran); // alan ~ oran (karekök): düzgün hızda erir

let katman = 0;
function leke(doku, boyut, opaklik = 0.95, parlak = false) {
  const mt = new THREE.MeshStandardMaterial({ map: doku, transparent: true, opacity: opaklik, depthWrite: false, roughness: parlak ? 0.05 : 0.8, metalness: parlak ? 0.3 : 0,
    polygonOffset: true, polygonOffsetFactor: -2 - (katman % 20), polygonOffsetUnits: -2 });
  if (ERIME) erimeYamasi(mt);
  const me = new THREE.Mesh(geo.leke, mt);
  me.rotation.x = -Math.PI / 2; me.rotation.z = Math.random() * Math.PI * 2;
  me.scale.set(boyut, boyut, 1); me.position.y = 0.075 + (katman++ % 20) * 0.001; me.receiveShadow = true;
  me.renderOrder = 1;
  return me;
}

// Temizlenince yerde genişleyen parıltı halkası + ıslak parlak daire + ✦ ışıltılar (sabit havuz, dispose gerekmez)
function yildizDoku() {
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 30); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(200,255,255,.9)'); gr.addColorStop(1, 'rgba(120,240,255,0)');
  g.fillStyle = gr; g.beginPath(); // 4 kollu yıldız
  for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 - Math.PI / 2, r = i % 2 ? 5 : 30; g.lineTo(32 + Math.cos(a) * r, 32 + Math.sin(a) * r); }
  g.fill();
  return kalici(new THREE.CanvasTexture(c));
}
function islakDoku() {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, 'rgba(255,255,255,.55)'); gr.addColorStop(0.6, 'rgba(255,255,255,.35)'); gr.addColorStop(0.85, 'rgba(255,255,255,.7)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  return kalici(new THREE.CanvasTexture(c));
}
class HalkaHavuzu {
  constructor(sahne, n = 6) {
    const halkaGeo = kalici(new THREE.RingGeometry(0.86, 1, 48)), diskGeo = kalici(new THREE.CircleGeometry(1, 40));
    const yDoku = yildizDoku(), iDoku = islakDoku();
    const ek = { transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false };
    this.slotlar = Array.from({ length: n }, () => {
      const halka = new THREE.Mesh(halkaGeo, kalici(new THREE.MeshBasicMaterial({ color: 0xc8fbff, ...ek })));
      const disk = new THREE.Mesh(diskGeo, kalici(new THREE.MeshBasicMaterial({ map: iDoku, color: 0x5fd8ff, ...ek })));
      for (const m of [halka, disk]) { m.rotation.x = -Math.PI / 2; m.renderOrder = 2; }
      halka.position.y = 0.12; disk.position.y = 0.1;
      const yMat = kalici(new THREE.SpriteMaterial({ map: yDoku, color: 0xe8ffff, ...ek, depthTest: false }));
      const yildizlar = Array.from({ length: 4 }, () => { const sp = new THREE.Sprite(yMat); sp.renderOrder = 12; return sp; });
      const kok = new THREE.Group(); kok.add(halka, disk, ...yildizlar); kok.visible = false;
      kok.traverse(o => o.layers.set(1)); // zemin yansımasında ikinci kez çizilmesin
      sahne.add(kok);
      return { kok, halka, disk, yildizlar, yMat, t: -1, r: 1 };
    });
  }
  ac(x, z, r) {
    let s = this.slotlar.find(s => s.t < 0);
    if (!s) s = this.slotlar.reduce((a, b) => (b.t > a.t ? b : a)); // hepsi doluysa en eskisini yeniden kullan
    s.t = 0; s.r = r; s.kok.position.set(x, 0, z); s.kok.visible = true;
    s.yildizlar.forEach((sp, i) => {
      const a = (i / 4) * Math.PI * 2 + Math.random() * 1.2, d = r * (0.25 + Math.random() * 0.6);
      sp.position.set(Math.cos(a) * d, 0.35 + Math.random() * 0.7, Math.sin(a) * d); sp.userData.gec = i * 0.07;
    });
  }
  guncelle(dt) {
    for (const s of this.slotlar) {
      if (s.t < 0) continue;
      const t = (s.t += dt);
      if (t > 0.8) { s.t = -1; s.kok.visible = false; continue; }
      const u = Math.min(1, t / 0.5), ec = 1 - Math.pow(1 - u, 3);
      s.halka.scale.setScalar(0.3 + (s.r * 1.6 - 0.3) * ec); s.halka.material.opacity = 0.8 * (1 - u) * (1 - u);
      const ud = Math.min(1, t / 0.6); s.disk.scale.setScalar(s.r * (0.9 + 0.25 * ud));
      s.disk.material.opacity = 0.4 * Math.min(1, t / 0.06) * (1 - ud);
      s.yMat.opacity = 1; s.yMat.rotation += dt * 4;
      for (const sp of s.yildizlar) {
        const k = Math.max(0, Math.min(1, (t - sp.userData.gec) / 0.55));
        sp.scale.setScalar(0.001 + 0.75 * Math.sin(Math.PI * k)); sp.position.y += dt * 0.9;
      }
    }
  }
  hepsiniGoster(g) { for (const s of this.slotlar) s.kok.visible = g; }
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
  constructor(sahne, kulup, gorsel = {}) {
    this.sahne = sahne; this.kulup = kulup; this.liste = []; this.dusenler = [];
    this.silinince = null; this.yereDusunce = null;
    ERIME = gorsel?.kirErime ?? true; HALKA = gorsel?.temizHalka ?? true;
    this.olenler = []; this.poplar = []; // silinme animasyonu oynayanlar (serbestBirak gecikmeli)
    this.halka = HALKA ? new HalkaHavuzu(sahne) : null;
  }

  // Açılışta erime shader'ını ve halka malzemelerini önceden derle (ilk temizlikte takılma olmasın).
  // Isıtma malzemesi hiç serbest bırakılmaz: sahnede hiç leke kalmasa bile program bellekte kalır.
  isit(renderer, kamera) {
    const parcalar = [];
    if (ERIME) { const l = leke(lekeDoku('pasta', '#f6d6e4', '#ff7aa8'), 1); kalici(l.material); l.position.set(0, 0.07, -4); this.sahne.add(l); parcalar.push(l); }
    this.halka?.hepsiniGoster(true);
    try { renderer.compile(this.sahne, kamera); } catch (e) { console.warn('kir ısıtma', e); }
    this.halka?.hepsiniGoster(false);
    for (const p of parcalar) p.removeFromParent();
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
    for (const l of k.lekeler) { const u = l.material.userData.u; if (u) u.uEsik.value = esikHesapla(oran); else l.material.opacity = 0.9 * oran; }
    const s = ERIME ? 0.55 + 0.45 * oran : 0.25 + 0.75 * oran;
    for (const o of k.objeler) {
      if (o.userData.pop != null) continue;
      o.userData.s0 ||= o.scale.clone();
      if (ERIME && oran <= (o.userData.popEsik ??= 0.03 + Math.random() * 0.22)) { this.patlat(k, o); continue; } // son %25: tek tek "pop"
      o.scale.copy(o.userData.s0).multiplyScalar(s);
    }
    if (k.etiket) k.etiket.material.opacity = 0.35 + 0.65 * oran;
    if (k.hp <= 0) this.sil(k, true);
  }

  // Obje önce 1.15'e şişer, sonra dönerek zıplar ve 0'a iner (0.35 sn)
  patlat(k, o) {
    o.userData.s0 ||= o.scale.clone();
    o.userData.pop = 0; o.userData.pS = o.scale.clone();
    this.poplar.push({ k, o });
  }

  sil(k, temizlendi = false) {
    if (k.silindi) return;
    k.silindi = true; k.hp = 0;
    this.liste = this.liste.filter(x => x !== k);
    if (temizlendi && ERIME) { // görsel silinme biter bitmez serbest bırakılır; oyun mantığı için kir şimdiden yok
      for (const o of k.objeler) if (o.userData.pop == null) this.patlat(k, o);
      this.olenler.push({ k, t: 0 });
    } else this.birak(k);
    if (temizlendi) { this.halka?.ac(k.x, k.z, k.yaricap); this.silinince?.(k); }
  }

  birak(k) { serbestBirak(k.grup); if (this.poplar.length) this.poplar = this.poplar.filter(p => p.k !== k); }

  hepsiniSil() {
    for (const k of [...this.liste]) this.sil(k);
    for (const o of this.olenler) this.birak(o.k); // gecikmeli silinenler de hemen gitsin (sızıntı olmasın)
    this.olenler.length = 0;
  }

  silinmeGuncelle(dt) {
    if (this.poplar.length) {
      for (const p of this.poplar) {
        const o = p.o, t = (o.userData.pop += dt);
        const sc = t < 0.1 ? 1 + 1.5 * t : 1.15 * Math.max(0, 1 - (t - 0.1) / 0.25);
        o.scale.copy(o.userData.pS).multiplyScalar(Math.max(0.001, sc));
        o.position.y += dt * (t < 0.1 ? 0.6 : 3.2); o.rotation.y += dt * 12;
        if (t >= 0.35) { o.visible = false; p.bitti = true; }
      }
      this.poplar = this.poplar.filter(p => !p.bitti);
    }
    if (this.olenler.length) {
      for (const d of this.olenler) {
        d.t += dt;
        for (const l of d.k.lekeler) { const u = l.material.userData.u; if (u) u.uEsik.value = Math.min(u.uEsik.value, 0.06 - d.t * 0.5); } // son kırıntı da erisin
        if (d.k.etiket) d.k.etiket.material.opacity = Math.max(0, 0.35 - d.t);
        if (d.t >= 0.4) { this.birak(d.k); d.bitti = true; }
      }
      this.olenler = this.olenler.filter(d => !d.bitti);
    }
    this.halka?.guncelle(dt);
  }

  guncelle(dt) {
    this.silinmeGuncelle(dt);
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
