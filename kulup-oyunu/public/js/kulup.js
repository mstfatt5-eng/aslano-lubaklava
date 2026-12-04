// 3D gece kulübü sahnesi + yol bulma ızgarası + dev LED ekran
import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { Tavan, Hazer } from './atmosfer.js';

const tmpTemaRenk = new THREE.Color();
export const ODA = { xMin: -10, xMax: 10, zMin: -14, zMax: 14, disZ: 22, kapiX: 3.2 };

export const BOLGELER = {
  bar:  { x: -5.6, z: -3,   ad: 'BAR',   yaricap: 3.5 },
  dj:   { x: 0,    z: -9.6, ad: 'DJ',    yaricap: 3.2 },
  pist: { x: 0,    z: -4.5, ad: 'PİST',  yaricap: 4.2 },
  vip:  { x: 6.2,  z: -2,   ad: 'VİP',   yaricap: 3.5 },
  kapi: { x: 0,    z: 10.5, ad: 'KAPI',  yaricap: 3.5 },
};

function kanvasDoku(w, h, ciz) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  ciz(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

export function neonYazi(metin, renk, boy = 1) {
  const t = kanvasDoku(512, 160, (g, w, h) => {
    g.font = '110px Bungee, Arial Black'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.shadowColor = renk; g.shadowBlur = 30; g.fillStyle = renk; g.fillText(metin, w / 2, h / 2);
    g.shadowBlur = 8; g.fillStyle = 'rgba(255,255,255,.75)'; g.fillText(metin, w / 2, h / 2);
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(3.2 * boy, 1 * boy),
    new THREE.MeshBasicMaterial({ map: t, transparent: true, toneMapped: false, depthWrite: false }));
  return m;
}

// Işık temaları: kulübün atmosferi belirli aralıklarla değişir
export const TEMALAR = [
  { ad: 'Neon Gece',     ikon: '🌃', renkler: [0xff2bd6, 0x00e5ff, 0x8a2bff, 0xffb700], pistHue: 0.8,  arka: 0x05010d },
  { ad: "Retro 80'ler",  ikon: '📼', renkler: [0xff4fa0, 0xff8a00, 0x7a2bff, 0x00e5ff], pistHue: 0.9,  arka: 0x0d0214 },
  { ad: 'Buz Kulübü',    ikon: '🧊', renkler: [0x80e0ff, 0xd8f4ff, 0x4080ff, 0x40ffe0], pistHue: 0.55, arka: 0x020812 },
  { ad: 'Altın Gala',    ikon: '🥂', renkler: [0xffc83a, 0xff3048, 0xffe8a0, 0xff7a00], pistHue: 0.08, arka: 0x0c0500 },
  { ad: 'Zehirli Yeşil', ikon: '☢️', renkler: [0x5cff3a, 0x00ffaa, 0xb0ff00, 0x00c8ff], pistHue: 0.32, arka: 0x020c04 },
];

export class Kulup {
  constructor(sahne, ayar) {
    this.sahne = sahne;
    this.engeller = [];   // {x1,z1,x2,z2}
    this.hareketli = [];  // güncellenecek objeler
    this.ayar = ayar;
    this.kur();
    this.izgaraKur();
  }

  engel(x1, z1, x2, z2) { this.engeller.push({ x1: Math.min(x1, x2), z1: Math.min(z1, z2), x2: Math.max(x1, x2), z2: Math.max(z1, z2) }); }

  kur() {
    const S = this.sahne;
    // ayar.gorsel.tavan / hazer: tavan katmanı (kiriş, ampul zincirleri, süsler) ve hazer atmosferi (hüzme, toz, yer sisi)
    const GOR = this.ayar.gorsel || {}, dusuk = this.ayar.kalite === 'dusuk';
    this.hazer = GOR.hazer === false ? null : new Hazer(S, this, {
      yogunluk: GOR.hazerYogunluk ?? 1, toz: GOR.toz ?? (dusuk ? 100 : 300), yerSisi: GOR.yerSisi ?? !dusuk,
    });
    const std = (renk, o = {}) => new THREE.MeshStandardMaterial({ color: renk, roughness: 0.6, metalness: 0.1, ...o });
    const kutu = (w, h, d, mat, x, y, z, golge = true) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z);
      m.castShadow = golge; m.receiveShadow = true; S.add(m); return m;
    };
    const neon = renk => new THREE.MeshBasicMaterial({ color: renk, toneMapped: false });

    // --- Zemin ---
    const zeminDoku = kanvasDoku(512, 512, (g, w, h) => {
      g.fillStyle = '#17121f'; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) {
        const v = 20 + ((i + j) % 2) * 7 + Math.random() * 5;
        g.fillStyle = `rgb(${v},${v - 4},${v + 10})`; g.fillRect(i * 64 + 1, j * 64 + 1, 62, 62);
      }
    });
    zeminDoku.wrapS = zeminDoku.wrapT = THREE.RepeatWrapping; zeminDoku.repeat.set(5, 7);
    const yansima = (this.ayar.kalite || 'yuksek') === 'yuksek';
    const zemin = new THREE.Mesh(new THREE.PlaneGeometry(20, 28), std(0xffffff, { map: zeminDoku, roughness: 0.28, metalness: 0.35, transparent: yansima, opacity: 0.82 }));
    zemin.rotation.x = -Math.PI / 2; zemin.receiveShadow = true; S.add(zemin);
    if (yansima) {
      // Parlak zemin: neon ışıkları ve karakterler yerde yansır
      const ayna = new Reflector(new THREE.PlaneGeometry(20, 28), { textureWidth: 512, textureHeight: 720, color: 0x6e6e7e, clipBias: 0.003 });
      ayna.rotation.x = -Math.PI / 2; ayna.position.y = -0.004; S.add(ayna); this.ayna = ayna;
      // Yansıma kamerası ana kameranın kopyasıdır (katman 1'i de görür): isim etiketleri yerde ters yazı olmasın
      const kopya = ayna.getReflectionCamera; ayna.getReflectionCamera = cam => { const r = kopya.call(ayna, cam); r.layers.set(0); return r; };
    }

    // Dışarısı (kaldırım) — kamyon buradan girer
    const kaldirim = new THREE.Mesh(new THREE.PlaneGeometry(40, 12), std(0x2a2a30, { roughness: 0.9 }));
    kaldirim.rotation.x = -Math.PI / 2; kaldirim.position.set(0, -0.01, 20); kaldirim.receiveShadow = true; S.add(kaldirim);
    const yerAlti = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), std(0x07050c, { roughness: 1 }));
    yerAlti.rotation.x = -Math.PI / 2; yerAlti.position.y = -0.05; S.add(yerAlti);

    // --- Duvarlar ---
    const duvarDoku = kanvasDoku(512, 256, (g, w, h) => {
      const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#120a22'); gr.addColorStop(1, '#2a1240');
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
      g.fillStyle = 'rgba(0,0,0,.35)'; for (let x = 0; x < w; x += 32) g.fillRect(x, 0, 3, h);
    });
    duvarDoku.wrapS = THREE.RepeatWrapping;
    const duvarMat = std(0xffffff, { map: duvarDoku, roughness: 0.85 });
    const arka = kutu(20.6, 6.5, 0.3, duvarMat, 0, 3.25, -14.15, false); duvarDoku.repeat.set(4, 1);
    const sol = kutu(0.3, 6.5, 28.3, duvarMat.clone(), -10.15, 3.25, 0, false); sol.material.map = duvarDoku.clone(); sol.material.map.repeat.set(6, 1);
    const sag = sol.clone(); sag.position.x = 10.15; S.add(sag);
    // Ön duvar alçak (kamera içeriyi görsün), ortada kapı
    kutu(6.8, 0.9, 0.3, duvarMat, -6.6, 0.45, 14.15);
    kutu(6.8, 0.9, 0.3, duvarMat, 6.6, 0.45, 14.15);
    this.engel(-10.5, 13.9, -ODA.kapiX, 14.6); this.engel(ODA.kapiX, 13.9, 10.5, 14.6);

    // Neon şeritler (duvar dipleri ve üstleri)
    const neonSerit = (renk, w, d, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.08, d), neon(renk)); m.position.set(x, y, z); S.add(m); return m; };
    neonSerit(0xff2bd6, 20, 0.08, 0, 0.12, -13.95); neonSerit(0x00e5ff, 20, 0.08, 0, 6.3, -13.95);
    neonSerit(0x00e5ff, 0.08, 28, -9.95, 0.12, 0); neonSerit(0xff2bd6, 0.08, 28, 9.95, 0.12, 0);
    neonSerit(0xff2bd6, 0.08, 28, -9.95, 6.3, 0); neonSerit(0x00e5ff, 0.08, 28, 9.95, 6.3, 0);

    // --- Dans pisti (ışıklı karolar) ---
    this.pistN = 9; const pk = 1.0;
    const pistGeo = new THREE.BoxGeometry(pk * 0.94, 0.06, pk * 0.94);
    this.pist = new THREE.InstancedMesh(pistGeo, new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false, transparent: true, opacity: 0.9 }), this.pistN * this.pistN);
    const m4 = new THREE.Matrix4(); let i = 0;
    for (let a = 0; a < this.pistN; a++) for (let b = 0; b < this.pistN; b++) {
      m4.makeTranslation((a - 4) * pk, 0.03, -4.5 + (b - 4) * pk); this.pist.setMatrixAt(i, m4);
      this.pist.setColorAt(i++, new THREE.Color(0x220033));
    }
    S.add(this.pist);
    const pistCerceve = new THREE.Mesh(new THREE.BoxGeometry(9.3, 0.05, 9.3), std(0x111111, { metalness: 0.8, roughness: 0.3 }));
    pistCerceve.position.set(0, 0.01, -4.5); S.add(pistCerceve);

    // --- DJ kabini ---
    kutu(8, 0.45, 3, std(0x1a1a22, { metalness: 0.5, roughness: 0.4 }), 0, 0.225, -12.5);
    const masa = kutu(4, 0.75, 1.0, std(0x0c0c12, { metalness: 0.6, roughness: 0.3 }), 0, 0.82, -11.5);
    const masaNeon = new THREE.Mesh(new THREE.PlaneGeometry(3.8, 0.18), neon(0x00e5ff)); masaNeon.position.set(0, 0.7, -10.99); S.add(masaNeon);
    this.djNeon = masaNeon;
    for (const x of [-1.1, 1.1]) {
      const plak = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.05, 24), std(0x111111, { metalness: 0.2, roughness: 0.2 }));
      plak.position.set(x, 1.22, -11.55); S.add(plak); this.hareketli.push(t => { plak.rotation.y = t * 3.5; });
      const etiket = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.055, 16), neon(0xff2bd6)); etiket.position.copy(plak.position); S.add(etiket);
    }
    this.engel(-4.2, -14, 4.2, -10.85);
    // Hoparlörler
    for (const x of [-6, 6]) {
      const hop = kutu(1.4, 3.2, 1.3, std(0x0b0b0f, { roughness: 0.5 }), x, 1.6, -12.9);
      for (const [y, r] of [[0.9, 0.48], [2.2, 0.32]]) {
        const kon = new THREE.Mesh(new THREE.CircleGeometry(r, 24), std(0x222228, { metalness: 0.4, roughness: 0.4 }));
        kon.position.set(x, y, -12.24); S.add(kon);
        this.hareketli.push((t, vurus) => { const s = 1 + vurus * 0.12; kon.scale.set(s, s, 1); });
        const halka = new THREE.Mesh(new THREE.RingGeometry(r, r + 0.05, 24), neon(0xff2bd6)); halka.position.set(x, y, -12.23); S.add(halka);
      }
      this.engel(x - 0.8, -14, x + 0.8, -12.15);
    }

    // --- Dev LED ekran (arka duvar) ---
    this.ledKanvas = document.createElement('canvas'); this.ledKanvas.width = 1024; this.ledKanvas.height = 460;
    this.ledDoku = new THREE.CanvasTexture(this.ledKanvas); this.ledDoku.colorSpace = THREE.SRGBColorSpace;
    const led = new THREE.Mesh(new THREE.PlaneGeometry(10.5, 4.7), new THREE.MeshBasicMaterial({ map: this.ledDoku, toneMapped: false }));
    led.position.set(0, 3.75, -13.88); S.add(led);
    const ledCerceve = new THREE.Mesh(new THREE.BoxGeometry(10.9, 5.1, 0.1), std(0x050505, { metalness: 0.9, roughness: 0.3 }));
    ledCerceve.position.set(0, 3.75, -14.0); S.add(ledCerceve);
    this.ledMod = { tur: 'normal', bitis: 0 };
    this.ledFoto = null;

    // --- Bar (sol) ---
    const barMat = std(0x2b1630, { roughness: 0.35, metalness: 0.3 });
    kutu(1.2, 1.15, 10, barMat, -7.9, 0.575, -3);
    const barUst = kutu(1.5, 0.08, 10.3, std(0x0f0f14, { roughness: 0.1, metalness: 0.6 }), -7.85, 1.19, -3);
    const barNeon = new THREE.Mesh(new THREE.PlaneGeometry(10, 0.1), neon(0xff2bd6)); barNeon.rotation.y = Math.PI / 2; barNeon.position.set(-7.28, 0.15, -3); S.add(barNeon);
    const barNeon2 = barNeon.clone(); barNeon2.position.y = 1.08; barNeon2.material = neon(0x00e5ff); S.add(barNeon2);
    // Raf ve şişeler
    kutu(0.5, 0.06, 10, std(0x333340), -9.7, 1.6, -3); kutu(0.5, 0.06, 10, std(0x333340), -9.7, 2.3, -3);
    const raflNeon = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 10), neon(0xffb700)); raflNeon.position.set(-9.45, 1.64, -3); S.add(raflNeon);
    const siseRenk = [0x2bff88, 0xffb700, 0xff2b4a, 0x5ab0ff, 0xffffff];
    for (let k = 0; k < 34; k++) {
      const z = -7.6 + (k % 17) * 0.55 + Math.random() * 0.1, y = k < 17 ? 1.63 : 2.33;
      const sise = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 0.45, 8), std(siseRenk[k % 5], { roughness: 0.1, metalness: 0.1, emissive: siseRenk[k % 5], emissiveIntensity: 0.35, transparent: true, opacity: 0.85 }));
      sise.position.set(-9.7, y + 0.225, z); S.add(sise);
    }
    // Taburelar
    for (let k = 0; k < 6; k++) {
      const z = -7 + k * 1.6;
      const ayak = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.12, 0.8, 8), std(0x888899, { metalness: 0.9, roughness: 0.3 })); ayak.position.set(-6.75, 0.4, z); ayak.castShadow = true; S.add(ayak);
      const oturak = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.1, 16), std(0xd0206a, { roughness: 0.4 })); oturak.position.set(-6.75, 0.83, z); oturak.castShadow = true; S.add(oturak);
    }
    this.engel(-10, -8.3, -7.15, 2.3);
    const barYazi = neonYazi('BAR', '#ff2bd6', 1.2); barYazi.rotation.y = Math.PI / 2; barYazi.position.set(-9.9, 4.2, -3); S.add(barYazi);

    // --- VIP (sağ) ---
    const vipZemin = kutu(3.6, 0.2, 12, std(0x1d0f2c, { roughness: 0.5 }), 8.2, 0.1, -2, false);
    for (let k = 0; k < 3; k++) {
      const z = -6.5 + k * 4.2;
      const koltuk = kutu(1.1, 0.55, 3, std(0x6a1fb0, { roughness: 0.7 }), 8.55, 0.45, z);
      kutu(0.35, 0.9, 3, std(0x5a1898, { roughness: 0.7 }), 9.0, 0.75, z);
      const masaV = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.08, 24), std(0x111111, { metalness: 0.8, roughness: 0.15 }));
      masaV.position.set(7.3, 0.62, z); masaV.castShadow = true; S.add(masaV);
      const ayakV = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.45, 8), std(0xcca23a, { metalness: 1, roughness: 0.3 })); ayakV.position.set(7.3, 0.38, z); S.add(ayakV);
      const mum = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 8), neon(0xffc060)); mum.position.set(7.3, 0.72, z); S.add(mum);
      this.hareketli.push(t => { mum.scale.setScalar(0.8 + Math.sin(t * 13 + k) * 0.15 + Math.random() * 0.1); });
      this.engel(6.75, z - 1.6, 10, z + 1.6);
    }
    // Kadife ip direkleri
    for (let k = 0; k < 5; k++) {
      const z = -7.8 + k * 2.9;
      const direk = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.1, 1, 10), std(0xd4af37, { metalness: 1, roughness: 0.25 }));
      direk.position.set(5.85, 0.7, z); direk.castShadow = true; S.add(direk);
      if (k < 4 && k !== 1 && k !== 2) {
        const ip = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 2.9, 6), std(0xb0103a, { roughness: 0.6 }));
        ip.rotation.x = Math.PI / 2; ip.position.set(5.85, 1.05, z + 1.45); S.add(ip);
      }
    }
    const vipYazi = neonYazi('VIP', '#ffd24a', 1.2); vipYazi.rotation.y = -Math.PI / 2; vipYazi.position.set(9.9, 4.2, -2); S.add(vipYazi);

    // --- Kolonlar ---
    for (const [x, z] of []) {
      const k = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 6.5, 20), std(0x1b1426, { roughness: 0.4, metalness: 0.4 }));
      k.position.set(x, 3.25, z); k.castShadow = true; k.receiveShadow = true; S.add(k);
      for (const y of [0.6, 3, 5.4]) {
        const halka = new THREE.Mesh(new THREE.TorusGeometry(0.47, 0.035, 8, 32), neon(y === 3 ? 0xff2bd6 : 0x00e5ff));
        halka.rotation.x = Math.PI / 2; halka.position.set(x, y, z); S.add(halka);
      }
      this.engel(x - 0.55, z - 0.55, x + 0.55, z + 0.55);
    }
    // Ayakta masalar
    for (const [x, z] of [[-7.6, 6.5], [7.6, 6.5], [-7.6, 10.5], [7.6, 10.5]]) {
      const ust = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.06, 20), std(0x101016, { metalness: 0.7, roughness: 0.2 })); ust.position.set(x, 1.1, z); ust.castShadow = true; S.add(ust);
      const ay = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.25, 1.1, 10), std(0x999aaa, { metalness: 1, roughness: 0.3 })); ay.position.set(x, 0.55, z); ay.castShadow = true; S.add(ay);
      const isik = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.02, 6, 24), neon(0xffb700)); isik.rotation.x = Math.PI / 2; isik.position.set(x, 1.13, z); S.add(isik);
      this.engel(x - 0.5, z - 0.5, x + 0.5, z + 0.5);
    }

    // --- Giriş kapısı ---
    for (const x of [-ODA.kapiX - 0.2, ODA.kapiX + 0.2]) kutu(0.4, 3.4, 0.4, std(0x15101e, { metalness: 0.6, roughness: 0.3 }), x, 1.7, 14.15);
    kutu(7.2, 0.4, 0.4, std(0x15101e, { metalness: 0.6 }), 0, 3.5, 14.15);
    const girisYazi = neonYazi('GİRİŞ', '#00a8c0', 0.7); girisYazi.position.set(0, 4.2, 14.2); girisYazi.rotation.x = -0.6; S.add(girisYazi);
    const paspas = new THREE.Mesh(new THREE.PlaneGeometry(4, 1.6), std(0x8a1030, { roughness: 1 })); paspas.rotation.x = -Math.PI / 2; paspas.position.set(0, 0.012, 13); S.add(paspas);

    // --- Dekor: neon tabelalar ve LED şeritler ---
    const neonCizim = (ciz, w, h, renk) => {
      const t = kanvasDoku(256, 256, (g) => { g.strokeStyle = renk; g.lineWidth = 10; g.lineCap = 'round'; g.lineJoin = 'round'; g.shadowColor = renk; g.shadowBlur = 24; ciz(g); g.shadowBlur = 6; g.strokeStyle = 'rgba(255,255,255,.8)'; g.lineWidth = 3; ciz(g); });
      return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, transparent: true, toneMapped: false, depthWrite: false }));
    };
    const kadeh = neonCizim(g => { g.beginPath(); g.moveTo(60, 50); g.lineTo(196, 50); g.lineTo(128, 140); g.closePath(); g.moveTo(128, 140); g.lineTo(128, 210); g.moveTo(90, 214); g.lineTo(166, 214); g.moveTo(150, 30); g.lineTo(175, 80); g.stroke(); g.beginPath(); g.arc(178, 52, 14, 0, 6.28); g.stroke(); }, 2.2, 2.2, '#00e5ff');
    kadeh.position.set(-8.3, 3.8, -13.85); S.add(kadeh);
    const kalp = neonCizim(g => { g.beginPath(); g.moveTo(128, 210); g.bezierCurveTo(20, 140, 30, 40, 128, 85); g.bezierCurveTo(226, 40, 236, 140, 128, 210); g.stroke(); }, 2.2, 2.2, '#ff2bd6');
    kalp.position.set(8.3, 3.8, -13.85); S.add(kalp);
    this.hareketli.push((t, v) => { kalp.scale.setScalar(1 + v * 0.08); });
    const dansYazi = neonYazi('DANCE', '#b84bff', 1.1); dansYazi.rotation.y = Math.PI / 2; dansYazi.position.set(-9.9, 4.3, 7); S.add(dansYazi);
    const gece = neonYazi('NIGHT', '#00e5ff', 1.1); gece.rotation.y = -Math.PI / 2; gece.position.set(9.9, 4.3, 7); S.add(gece);
    this.ledSeritler = [];
    for (const x of [-9.93, 9.93]) for (let k = 0; k < 7; k++) {
      const z = -12 + k * 4, m = new THREE.Mesh(new THREE.BoxGeometry(0.06, 4.8, 0.12), new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }));
      m.position.set(x, 3.2, z); S.add(m); this.ledSeritler.push({ m, k, x });
    }
    // Duman/sis: yerde süzülen yumuşak bulutlar
    const dumanDoku = kanvasDoku(128, 128, (g) => { for (let k = 0; k < 14; k++) { const x = 30 + Math.random() * 68, y = 30 + Math.random() * 68, r = 18 + Math.random() * 30; const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(255,255,255,.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); } });
    this.dumanlar = [];
    for (let k = 0; k < (this.hazer?.sisler.length ? 0 : 14); k++) { // hazer yer sisi varsa sprite duman yerine o kullanılır
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: dumanDoku, transparent: true, opacity: 0.12, depthWrite: false, blending: THREE.AdditiveBlending, color: 0xb070ff }));
      const b = 4 + Math.random() * 3; sp.scale.set(b, b * 0.55, 1);
      sp.position.set(-6 + Math.random() * 12, 0.7 + Math.random() * 0.8, -11 + Math.random() * 14); sp.renderOrder = 5; S.add(sp);
      this.dumanlar.push({ sp, hiz: 0.15 + Math.random() * 0.25, faz: Math.random() * 6 });
    }

    // --- Işıklar ---
    S.add(new THREE.HemisphereLight(0x6a4cff, 0x1a0820, 0.55));
    S.add(new THREE.AmbientLight(0x30204a, 0.6));
    const yon = new THREE.DirectionalLight(0xc8b8ff, 1.1);
    yon.position.set(6, 18, 10); yon.castShadow = true;
    yon.shadow.mapSize.setScalar((this.ayar.kalite || 'yuksek') === 'yuksek' ? 2048 : 1024); Object.assign(yon.shadow.camera, { left: -16, right: 16, top: 18, bottom: -18, near: 1, far: 50 });
    yon.shadow.bias = -0.0005; yon.shadow.camera.updateProjectionMatrix(); S.add(yon);
    this.renkliIsiklar = []; this.temaRenk = TEMALAR[0].renkler.map(c => new THREE.Color(c)); this.temaHue = TEMALAR[0].pistHue; this.temaNo = 0;
    const renkler = [0xff2bd6, 0x00e5ff, 0x8a2bff, 0xffb700];
    for (let k = 0; k < 4; k++) {
      const p = new THREE.PointLight(renkler[k], 22, 14, 1.6);
      p.position.set(k < 2 ? -4 : 4, 4, k % 2 ? -8 : 2); S.add(p); this.renkliIsiklar.push(p);
    }
    this.pistIsik = new THREE.PointLight(0xff2bd6, 18, 10, 1.5); this.pistIsik.position.set(0, 1.5, -4.5); S.add(this.pistIsik);
    const barIsik = new THREE.PointLight(0xffb070, 10, 8, 1.5); barIsik.position.set(-8, 3, -3); S.add(barIsik);
    const vipIsik = new THREE.PointLight(0xb070ff, 10, 8, 1.5); vipIsik.position.set(8.5, 3, -2); S.add(vipIsik);
    const disIsik = new THREE.PointLight(0x6080ff, 8, 12, 1.5); disIsik.position.set(0, 4, 18); S.add(disIsik);

    // --- Disko topu ---
    const top = new THREE.Mesh(new THREE.IcosahedronGeometry(0.75, 2), std(0xffffff, { metalness: 1, roughness: 0.12, flatShading: true }));
    top.position.set(0, 6.0, -1.2); top.scale.setScalar(0.8); S.add(top); this.diskoTopu = top;
    const ip = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.2, 4), std(0x888888)); ip.position.set(0, 6.9, -1.2); S.add(ip);
    this.diskoIsik = new THREE.PointLight(0xffffff, 0, 16, 1.2); this.diskoIsik.position.set(0, 4.6, -2.5); S.add(this.diskoIsik);

    // --- Işık hüzmeleri (hareketli kafalar) ---
    this.huzmeler = [];
    const huzmeGeo = new THREE.ConeGeometry(1.1, 9, 24, 1, true); huzmeGeo.translate(0, -4.5, 0);
    const huzmeDoku = kanvasDoku(4, 128, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(1, 'rgba(255,255,255,1)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
    const kafaPoz = [[-8, -11.5], [8, -11.5], [-9.3, -4], [9.3, -4], [-9.3, 4], [9.3, 4]];
    kafaPoz.forEach(([x, z], k) => {
      const piv = new THREE.Group(); piv.position.set(x, 6.4, z); S.add(piv);
      const renk = renkler[k % 4];
      const mat = this.hazer ? this.hazer.huzmeMalzeme(renk) : new THREE.MeshBasicMaterial({ color: renk, map: huzmeDoku, transparent: true, opacity: 0.14, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
      const koni = new THREE.Mesh(huzmeGeo, mat); piv.add(koni);
      const kafa = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.4, 0.4), std(0x111111, { metalness: 0.8 })); piv.add(kafa);
      // arka kafalar LED ekranın önünden geçer: hazerde biraz daha soluk (ekran okunsun)
      this.huzmeler.push({ piv, mat, faz: k * 1.3, renk: new THREE.Color(renk), k: k % 4, carpan: k < 2 ? 0.55 : 1 });
    });
    // Tavan: kafes kirişler + ampul zincirleri + asılı süsler (kapalıysa eski tek kiriş)
    this.tavan = GOR.tavan === false ? null : new Tavan(S, this);
    if (!this.tavan) for (const z of [-12.3]) kutu(18, 0.25, 0.25, std(0x2a2a33, { metalness: 0.9, roughness: 0.4 }), 0, 6.55, z, false);

    // Pist bölgesi zemin halkası (izleyici komutu göstergesi)
    this.komutHalka = new THREE.Mesh(new THREE.RingGeometry(1.4, 1.65, 48), new THREE.MeshBasicMaterial({ color: 0x00e5ff, toneMapped: false, transparent: true, opacity: 0, depthWrite: false }));
    this.komutHalka.rotation.x = -Math.PI / 2; this.komutHalka.position.y = 0.05; S.add(this.komutHalka);
  }

  // ---------- Yol bulma ----------
  izgaraKur() {
    this.h = 0.5;
    this.gx0 = ODA.xMin; this.gz0 = ODA.zMin;
    this.gw = Math.round((ODA.xMax - ODA.xMin) / this.h);
    this.gd = Math.round((ODA.disZ - ODA.zMin) / this.h);
    this.bos = new Uint8Array(this.gw * this.gd);
    const pay = 0.45;
    for (let i = 0; i < this.gw; i++) for (let j = 0; j < this.gd; j++) {
      const x = this.gx0 + (i + 0.5) * this.h, z = this.gz0 + (j + 0.5) * this.h;
      let ok = x > ODA.xMin + pay && x < ODA.xMax - pay && z > ODA.zMin + pay;
      if (ok) for (const e of this.engeller) if (x > e.x1 - pay && x < e.x2 + pay && z > e.z1 - pay && z < e.z2 + pay) { ok = false; break; }
      this.bos[i + j * this.gw] = ok ? 1 : 0;
    }
  }
  hucre(x, z) { return [Math.floor((x - this.gx0) / this.h), Math.floor((z - this.gz0) / this.h)]; }
  gecilir(i, j) { return i >= 0 && j >= 0 && i < this.gw && j < this.gd && this.bos[i + j * this.gw] === 1; }
  yuruyebilir(x, z) { const [i, j] = this.hucre(x, z); return this.gecilir(i, j); }
  merkez(i, j) { return { x: this.gx0 + (i + 0.5) * this.h, z: this.gz0 + (j + 0.5) * this.h }; }

  enYakinBos(x, z) {
    let [i, j] = this.hucre(x, z);
    if (this.gecilir(i, j)) return { x, z };
    for (let r = 1; r < 12; r++) for (let a = -r; a <= r; a++) for (const [di, dj] of [[a, -r], [a, r], [-r, a], [r, a]]) {
      if (this.gecilir(i + di, j + dj)) return this.merkez(i + di, j + dj);
    }
    return { x: 0, z: 0 };
  }

  gorus(a, b) {
    const d = Math.hypot(b.x - a.x, b.z - a.z), n = Math.ceil(d / (this.h * 0.5));
    for (let k = 1; k <= n; k++) { const t = k / n; if (!this.yuruyebilir(a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t)) return false; }
    return true;
  }

  yol(bas, hedef) {
    const b = this.enYakinBos(bas.x, bas.z), h = this.enYakinBos(hedef.x, hedef.z);
    if (this.gorus(b, h)) return [h];
    const [si, sj] = this.hucre(b.x, b.z), [hi, hj] = this.hucre(h.x, h.z);
    const N = this.gw * this.gd, g = new Float32Array(N).fill(Infinity), ata = new Int32Array(N).fill(-1), kapali = new Uint8Array(N);
    const acik = [[0, si + sj * this.gw]]; g[si + sj * this.gw] = 0;
    const hs = (i, j) => { const dx = Math.abs(i - hi), dz = Math.abs(j - hj); return Math.max(dx, dz) + 0.414 * Math.min(dx, dz); };
    const hedefId = hi + hj * this.gw;
    let bulundu = false, adim = 0;
    while (acik.length && adim++ < 6000) {
      let en = 0; for (let k = 1; k < acik.length; k++) if (acik[k][0] < acik[en][0]) en = k;
      const [, id] = acik[en]; acik[en] = acik[acik.length - 1]; acik.pop();
      if (kapali[id]) continue; kapali[id] = 1;
      if (id === hedefId) { bulundu = true; break; }
      const i = id % this.gw, j = (id / this.gw) | 0;
      for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) {
        if (!di && !dj) continue;
        const ni = i + di, nj = j + dj; if (!this.gecilir(ni, nj)) continue;
        if (di && dj && (!this.gecilir(i + di, j) || !this.gecilir(i, j + dj))) continue;
        const nid = ni + nj * this.gw, ng = g[id] + (di && dj ? 1.414 : 1);
        if (ng < g[nid]) { g[nid] = ng; ata[nid] = id; acik.push([ng + hs(ni, nj), nid]); }
      }
    }
    if (!bulundu) return [h];
    const noktalar = []; let id = hedefId;
    while (id !== -1) { noktalar.push(this.merkez(id % this.gw, (id / this.gw) | 0)); id = ata[id]; }
    noktalar.reverse(); noktalar[noktalar.length - 1] = h;
    // Yolu düzleştir (görüş hattı)
    const sonuc = []; let cur = b, k = 0;
    while (k < noktalar.length) {
      let en = k; for (let m = noktalar.length - 1; m > k; m--) if (this.gorus(cur, noktalar[m])) { en = m; break; }
      sonuc.push(noktalar[en]); cur = noktalar[en]; k = en + 1;
    }
    return sonuc;
  }

  rastgeleBos(bolge = null) {
    for (let d = 0; d < 200; d++) {
      let x, z;
      if (bolge) { const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * bolge.yaricap; x = bolge.x + Math.cos(a) * r; z = bolge.z + Math.sin(a) * r; }
      else { x = ODA.xMin + 1 + Math.random() * 18; z = ODA.zMin + 2 + Math.random() * 25; }
      if (z < 13.2 && this.yuruyebilir(x, z)) return { x, z };
    }
    return this.enYakinBos(bolge ? bolge.x : 0, bolge ? bolge.z : 0);
  }

  // ---------- LED ekran ----------
  ledKahraman(kullanici, ust, alt, sure = 12, baslik = 'GÜNÜN KAHRAMANI') {
    this.ledMod = { tur: 'kahraman', bitis: performance.now() + sure * 1000, kullanici, ust, alt, baslik, bas: performance.now() };
    this.ledFoto = null;
    if (kullanici?.foto) { const im = new Image(); im.onload = () => { if (this.ledMod.kullanici === kullanici) this.ledFoto = im; }; im.src = kullanici.foto; }
  }
  // Günün en iyileri (sunucudan gelir); fotoğraflar önbelleğe alınır
  skorAyarla(liste) {
    this.skor = liste; this.skorFoto ||= new Map();
    for (const k of liste) if (k.foto && !this.skorFoto.has(k.foto)) {
      const im = new Image(); this.skorFoto.set(k.foto, null);
      im.onload = () => this.skorFoto.set(k.foto, im); im.src = k.foto;
    }
    if (this.skorFoto.size > 60) for (const f of [...this.skorFoto.keys()].slice(0, 30)) this.skorFoto.delete(f);
  }
  ledSkor(g, t, W, H) {
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = '58px Bungee, Arial Black'; g.fillStyle = '#ffe94a'; g.shadowColor = '#ff8a00'; g.shadowBlur = 25;
    g.fillText('🏆 GÜNÜN EN İYİLERİ', W / 2, 108); g.shadowBlur = 0;
    const ilk = this.skor.slice(0, 3), renk = ['#ffd700', '#d8e2ee', '#e3925a'];
    const xs = ilk.length === 1 ? [W / 2] : ilk.length === 2 ? [W * 0.32, W * 0.68] : [W * 0.5, W * 0.18, W * 0.82];
    ilk.forEach((k, i) => {
      const x = xs[i], y = i === 0 ? 235 : 250, r = i === 0 ? 70 : 58;
      g.save(); g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.closePath();
      g.fillStyle = `hsl(${(k.ad || '').length * 40 % 360} 70% 45%)`; g.fill(); g.clip();
      const im = k.foto && this.skorFoto?.get(k.foto);
      if (im) g.drawImage(im, x - r, y - r, r * 2, r * 2);
      else { g.fillStyle = '#fff'; g.font = `${r}px Bungee, Arial Black`; g.fillText((k.ad || '?').charAt(0).toUpperCase(), x, y + 6); }
      g.restore();
      g.lineWidth = 9; g.strokeStyle = renk[i]; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.stroke();
      g.fillStyle = renk[i]; g.beginPath(); g.arc(x + r * 0.72, y - r * 0.72, 26, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#1a0a00'; g.font = '30px Bungee, Arial Black'; g.fillText(String(i + 1), x + r * 0.72, y - r * 0.72 + 2);
      let ad = k.ad || 'Biri'; g.font = '700 38px Rubik, Arial';
      while (g.measureText(ad).width > 290 && ad.length > 3) ad = ad.slice(0, -2) + '…';
      g.fillStyle = '#fff'; g.fillText(ad, x, y + r + 34);
      g.font = '30px Bungee, Arial Black'; g.fillStyle = '#00e5ff'; g.fillText(`💎 ${k.elmas}`, x, y + r + 72);
    });
  }
  temaDegistir(no) { this.temaNo = ((no % TEMALAR.length) + TEMALAR.length) % TEMALAR.length; return TEMALAR[this.temaNo]; }

  ledParti(sure) { this.ledMod = { tur: 'parti', bitis: performance.now() + sure * 1000 }; }

  ledCiz(t, vurus, temizlik) {
    const g = this.ledKanvas.getContext('2d'), W = 1024, H = 460;
    if (this.ledMod.tur !== 'normal' && performance.now() > this.ledMod.bitis) this.ledMod = { tur: 'normal' };
    const m = this.ledMod;
    g.fillStyle = '#05000c'; g.fillRect(0, 0, W, H);
    if (m.tur === 'kahraman') {
      const hue = (t * 120) % 360;
      g.strokeStyle = `hsl(${hue} 100% 60%)`; g.lineWidth = 18; g.strokeRect(9, 9, W - 18, H - 18);
      for (let k = 0; k < 14; k++) { // ışın efekti
        const a = t * 0.8 + k * Math.PI / 7; g.fillStyle = `hsla(${(hue + k * 25) % 360} 100% 50% / .12)`;
        g.beginPath(); g.moveTo(250, 230); g.arc(250, 230, 600, a, a + 0.12); g.fill();
      }
      const r = 150 + Math.sin(t * 6) * 6;
      g.save(); g.beginPath(); g.arc(250, 230, r, 0, Math.PI * 2); g.closePath();
      g.fillStyle = `hsl(${(m.kullanici?.ad || '').length * 40 % 360} 70% 45%)`; g.fill(); g.clip();
      if (this.ledFoto) g.drawImage(this.ledFoto, 250 - r, 230 - r, r * 2, r * 2);
      else { g.fillStyle = '#fff'; g.font = '180px Bungee, Arial Black'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText((m.kullanici?.ad || '?').charAt(0).toUpperCase(), 250, 240); }
      g.restore();
      g.lineWidth = 12; g.strokeStyle = '#fff'; g.beginPath(); g.arc(250, 230, r, 0, Math.PI * 2); g.stroke();
      g.textAlign = 'left'; g.textBaseline = 'middle';
      const sigdir = (m, b, aile, w = 550) => { do { g.font = `${b}px ${aile}`; b -= 2; } while (g.measureText(m).width > w && b > 18); };
      g.fillStyle = '#ffe94a'; sigdir(m.baslik || 'GÜNÜN KAHRAMANI', 54, 'Bungee, Arial Black'); g.fillText(m.baslik || 'GÜNÜN KAHRAMANI', 440, 110);
      let ad = '@' + (m.kullanici?.ad || 'biri'); g.font = '72px Bungee, Arial Black';
      while (g.measureText(ad).width > 560 && ad.length > 4) ad = ad.slice(0, -2) + '…';
      g.fillStyle = '#fff'; g.shadowColor = '#ff2bd6'; g.shadowBlur = 25; g.fillText(ad, 440, 215); g.shadowBlur = 0;
      g.fillStyle = '#00e5ff'; sigdir(m.ust || '', 46, 'Bungee, Arial Black'); g.fillText(m.ust || '', 440, 310);
      g.fillStyle = '#fff'; g.font = '700 36px Rubik, Arial'; g.fillText(m.alt || '', 440, 370);
    } else if (m.tur === 'parti') {
      for (let k = 0; k < 32; k++) {
        const h = (Math.sin(t * 7 + k * 0.6) * 0.5 + 0.5) * (0.4 + vurus * 0.6) * H;
        g.fillStyle = `hsl(${(k * 12 + t * 200) % 360} 100% 55%)`; g.fillRect(k * 32 + 3, H - h, 26, h);
      }
      g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '170px Bungee, Arial Black';
      g.fillStyle = '#fff'; g.shadowColor = `hsl(${(t * 300) % 360} 100% 60%)`; g.shadowBlur = 40;
      g.fillText('PARTİ!', W / 2, H / 2 - 20 + Math.sin(t * 8) * 10); g.shadowBlur = 0;
    } else {
      // Normal: ekolayzer + başlık + komut bilgisi (ara ara günün en iyileri)
      const skorSirasi = this.skor?.length && Math.floor(t / 9) % 2 === 1;
      for (let k = 0; k < 40; k++) {
        const h = (Math.sin(t * 3 + k * 0.45) * 0.3 + 0.35 + vurus * 0.3 * Math.sin(k)) * 180;
        g.fillStyle = `hsla(${280 + k * 3} 100% 55% / .55)`; g.fillRect(k * 25.6 + 2, H - Math.abs(h), 20, Math.abs(h));
      }
      if (skorSirasi) { this.ledSkor(g, t, W, H); this.ledDoku.needsUpdate = true; return; }
      g.textAlign = 'center'; g.textBaseline = 'middle';
      /* oyun adı zaten üstteki logoda */ g.shadowBlur = 0;
      g.font = '96px Bungee, Arial Black'; g.shadowColor = '#000'; g.shadowBlur = 20; g.fillStyle = temizlik > 70 ? '#00ff9d' : temizlik > 35 ? '#ffe94a' : '#ff4a6a';
      g.fillText(`%${Math.round(temizlik)} TEMİZ`, W / 2, 190); g.shadowBlur = 0;
      g.font = '800 36px Rubik, Arial'; g.fillStyle = '#00e5ff';
      g.fillText('Hediye at → kulüp dağılsın!', W / 2, 290);
    }
    this.ledDoku.needsUpdate = true;
  }

  guncelle(t, dt, vurus, parti, temizlik) {
    for (const f of this.hareketli) f(t, vurus);
    // Pist karoları
    const c = new THREE.Color(); let i = 0;
    const adimNo = Math.floor(t * 124 / 60);
    for (let a = 0; a < this.pistN; a++) for (let b = 0; b < this.pistN; b++) {
      const desen = parti ? ((a + b + adimNo) % 4) : (Math.sin(a * 0.9 + b * 0.7 + t * 1.5) > 0.3 ? 1 : 0) + ((a * 7 + b * 3 + adimNo) % 9 === 0 ? 2 : 0);
      const hue = parti ? (desen * 0.25 + t * 0.1) % 1 : (this.temaHue + 0.12 * Math.sin(a * 0.4 + t * 0.6) + 1) % 1;
      const l = parti ? 0.3 + vurus * 0.12 : desen ? 0.22 + vurus * 0.08 : 0.06;
      c.setHSL(hue, 1, l); this.pist.setColorAt(i++, c);
    }
    this.pist.instanceColor.needsUpdate = true;
    this.pistIsik.color.setHSL((t * 0.1) % 1, 1, 0.5); this.pistIsik.intensity = (parti ? 30 : 12) + vurus * 10;
    // tema geçişi (yumuşak)
    const th = TEMALAR[this.temaNo], u = Math.min(1, dt * 0.8);
    this.temaRenk.forEach((c, k) => c.lerp(tmpTemaRenk.setHex(th.renkler[k]), u));
    let dh = th.pistHue - this.temaHue; if (dh > 0.5) dh -= 1; if (dh < -0.5) dh += 1; this.temaHue = (this.temaHue + dh * u + 1) % 1;
    this.sahne.background.lerp(tmpTemaRenk.setHex(th.arka), u); this.sahne.fog?.color.copy(this.sahne.background);
    this.renkliIsiklar.forEach((p, k) => { p.color.copy(this.temaRenk[k]); p.intensity = (parti ? 30 : 18) * (0.75 + 0.25 * Math.sin(t * 2 + k)); });
    // Hüzmeler
    const hiz = parti ? 2.2 : 0.7;
    for (const h of this.huzmeler) {
      h.piv.rotation.x = Math.sin(t * hiz + h.faz) * 0.55;
      h.piv.rotation.z = Math.cos(t * hiz * 0.8 + h.faz) * 0.55;
      h.mat.opacity = this.hazer ? this.hazer.opak(parti, vurus) : (parti ? 0.2 : 0.08) + vurus * 0.04;
      if (parti) h.mat.color.setHSL((t * 0.2 + h.faz * 0.1) % 1, 1, 0.55); else h.mat.color.copy(this.temaRenk[h.k ?? 0]);
    }
    this.hazer?.guncelle(t, dt, vurus, parti, this.durum, this.huzmeler, this.temaRenk, this.temaHue);
    this.tavan?.guncelle(t, dt, vurus, parti, this.durum, this.temaRenk);
    this.diskoTopu.rotation.y = t * 0.6;
    this.diskoIsik.intensity = parti ? 10 + vurus * 6 : 0;
    this.djNeon.material.color.setHSL((t * 0.15) % 1, 1, 0.55);
    for (const l of this.ledSeritler) l.m.material.color.setHSL((parti ? t * 0.4 + l.k * 0.06 + (l.x > 0 ? 0.5 : 0) : this.temaHue + (l.x > 0 ? 0.1 : -0.1) + 0.06 * Math.sin(t * 0.4 + l.k * 0.3) + 1) % 1, 1, 0.5 * (0.6 + 0.4 * Math.sin(t * 3 + l.k)) + vurus * 0.12);
    for (const d of this.dumanlar) {
      d.sp.position.x += Math.sin(t * 0.2 + d.faz) * d.hiz * dt; d.sp.position.z += Math.cos(t * 0.17 + d.faz) * d.hiz * dt * 0.6;
      d.sp.material.color.setHSL((t * 0.05 + d.faz * 0.1) % 1, 0.8, 0.55); d.sp.material.opacity = (parti ? 0.18 : 0.1) + Math.sin(t * 0.5 + d.faz) * 0.03;
    }
    // Komut halkası
    if (this.komutHalka.material.opacity > 0) { this.komutHalka.rotation.z += dt; this.komutHalka.scale.setScalar(1 + Math.sin(t * 6) * 0.08); }
    if (!this._ledZaman || t - this._ledZaman > 1 / 30) { this._ledZaman = t; this.ledCiz(t, vurus, temizlik); }
  }
}
