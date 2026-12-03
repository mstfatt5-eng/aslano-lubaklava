// Karakterler: temizlikçi (otonom), yardımcı ekip, robot süpürge, parti kalabalığı
import * as THREE from 'three';
import { karakter as kenney, AnimKontrol } from './modeller.js';

const std = (renk, o = {}) => new THREE.MeshStandardMaterial({ color: renk, roughness: 0.6, ...o });

export function isimEtiketi(metin, renk = '#ffffff') {
  const c = document.createElement('canvas'); c.width = 512; c.height = 96;
  const g = c.getContext('2d');
  g.font = '54px Bungee, Arial Black'; let m = metin;
  while (g.measureText(m).width > 470 && m.length > 3) m = m.slice(0, -2) + '…';
  const w = g.measureText(m).width + 40;
  g.fillStyle = 'rgba(0,0,0,.6)'; g.beginPath(); g.roundRect((512 - w) / 2, 8, w, 80, 40); g.fill();
  g.fillStyle = renk; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(m, 256, 50);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, transparent: true }));
  s.scale.set(2.4, 0.45, 1); s.renderOrder = 10; s.layers.set(1); // yansımada görünmesin
  return s;
}

// Kenney karakteri + iş ekipmanı (baret, su tankı, yıkama tabancası)
export function isci(ad, { boy = 1.9, baret = 0xffc400, aletli = true, tank = true } = {}) {
  const m = kenney(ad, { boy });
  if (!m) return null;
  m.sahne.updateMatrixWorld(true);
  const H = boy;
  if (baret !== null && m.kemik.head) {
    const kafa = m.kemik.head, hb = new THREE.Vector3(); kafa.getWorldPosition(hb);
    const ust = (m.kafaUst - hb.y) / m.olcek, gen = 0.30 * H / m.olcek;
    const b = new THREE.Group(); b.position.y = ust - gen * 0.12; kafa.add(b);
    const kubbe = new THREE.Mesh(new THREE.SphereGeometry(gen * 0.8, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), std(baret, { roughness: 0.35 }));
    kubbe.scale.set(1.08, 0.72, 1.08); kubbe.castShadow = true; b.add(kubbe);
    const siper = new THREE.Mesh(new THREE.CylinderGeometry(gen * 0.95, gen * 0.95, gen * 0.06, 24), std(baret, { roughness: 0.35 }));
    siper.position.z = gen * 0.08; siper.scale.set(1, 1, 1.12); b.add(siper);
    const serit = new THREE.Mesh(new THREE.TorusGeometry(gen * 0.83, gen * 0.035, 6, 24), new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }));
    serit.rotation.x = Math.PI / 2; serit.position.y = gen * 0.08; b.add(serit);
  }
  if (tank && m.kemik.torso) {
    const t = new THREE.Group(), gen = 0.2 * H / m.olcek; m.kemik.torso.add(t);
    t.position.set(0, gen * 1.5, -gen * 0.95);
    const silindir = new THREE.Mesh(new THREE.CylinderGeometry(gen * 0.45, gen * 0.45, gen * 1.5, 16), std(0x1e90ff, { roughness: 0.3, metalness: 0.4 }));
    silindir.castShadow = true; t.add(silindir);
    const kapak = new THREE.Mesh(new THREE.SphereGeometry(gen * 0.45, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), std(0xdddddd, { metalness: 0.8, roughness: 0.3 }));
    kapak.position.y = gen * 0.75; t.add(kapak);
    const isik = new THREE.Mesh(new THREE.BoxGeometry(gen * 0.1, gen * 0.9, gen * 0.1), new THREE.MeshBasicMaterial({ color: 0x00e5ff, toneMapped: false }));
    isik.position.z = -gen * 0.45; t.add(isik);
  }
  let alet = null, uc = null;
  if (aletli) {
    alet = new THREE.Group(); alet.position.set(0.02 * H, 0.33 * H, 0.2 * H); m.govde.add(alet);
    const g = new THREE.Mesh(new THREE.BoxGeometry(0.07 * H, 0.09 * H, 0.17 * H), std(0xffc400, { roughness: 0.4 })); g.castShadow = true; alet.add(g);
    const sap = new THREE.Mesh(new THREE.BoxGeometry(0.045 * H, 0.1 * H, 0.05 * H), std(0x222222)); sap.position.set(0, -0.07 * H, -0.03 * H); alet.add(sap);
    const namlu = new THREE.Mesh(new THREE.CylinderGeometry(0.014 * H, 0.014 * H, 0.42 * H, 8), std(0x333333, { metalness: 0.7, roughness: 0.3 }));
    namlu.rotation.x = Math.PI / 2; namlu.position.z = 0.29 * H; alet.add(namlu);
    const agiz = new THREE.Mesh(new THREE.CylinderGeometry(0.022 * H, 0.014 * H, 0.04 * H, 8), new THREE.MeshBasicMaterial({ color: 0x00e5ff, toneMapped: false }));
    agiz.rotation.x = Math.PI / 2; agiz.position.z = 0.5 * H; alet.add(agiz);
    uc = new THREE.Object3D(); uc.position.z = 0.52 * H; alet.add(uc);
    alet.rotation.x = 0.35;
  }
  m.alet = alet; m.uc = uc;
  m.kontrol = new AnimKontrol(m, { aletli });
  return m;
}

// Basit insan modeli (yedek: modeller yüklenemezse)
export function insan({ yelek = 0xffd400, gomlek = 0x2850c8, pantolon = 0x1c2a55, ten = 0xe0a878, sapka = 0xffd400, sac = null, boy = 1, aletli = true } = {}) {
  const kok = new THREE.Group();
  const govde = new THREE.Group(); kok.add(govde);
  const golge = m => { m.castShadow = true; return m; };
  const bacakGeo = new THREE.CapsuleGeometry(0.13, 0.55, 4, 8);
  const bacaklar = [-0.15, 0.15].map(x => {
    const p = new THREE.Group(); p.position.set(x, 0.85, 0);
    const b = golge(new THREE.Mesh(bacakGeo, std(pantolon))); b.position.y = -0.4; p.add(b);
    const ayak = golge(new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.12, 0.34), std(0x1a1a1a))); ayak.position.set(0, -0.8, 0.06); p.add(ayak);
    govde.add(p); return p;
  });
  const gov = golge(new THREE.Mesh(new THREE.CapsuleGeometry(0.3, 0.45, 4, 12), std(gomlek))); gov.position.y = 1.25; gov.scale.set(1, 1, 0.75); govde.add(gov);
  const yel = golge(new THREE.Mesh(new THREE.CapsuleGeometry(0.315, 0.38, 4, 12), std(yelek, { roughness: 0.5 }))); yel.position.y = 1.28; yel.scale.set(1, 1, 0.78); govde.add(yel);
  // Reflektör şerit
  const serit = new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.33, 0.06, 16, 1, true), new THREE.MeshBasicMaterial({ color: 0xdddddd, toneMapped: false }));
  serit.position.y = 1.2; serit.scale.set(1, 1, 0.8); govde.add(serit);
  const kafa = golge(new THREE.Mesh(new THREE.SphereGeometry(0.23, 16, 12), std(ten))); kafa.position.y = 1.88; govde.add(kafa);
  if (sapka !== null) {
    const s = golge(new THREE.Mesh(new THREE.SphereGeometry(0.245, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), std(sapka))); s.position.y = 1.93; govde.add(s);
    const siper = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.03, 0.2), std(sapka)); siper.position.set(0, 1.94, 0.25); govde.add(siper);
  } else if (sac !== null) {
    const s = golge(new THREE.Mesh(new THREE.SphereGeometry(0.25, 16, 8, 0, Math.PI * 2, 0, Math.PI / 1.8), std(sac))); s.position.y = 1.92; s.rotation.x = -0.25; govde.add(s);
  }
  const kollar = [-0.38, 0.38].map(x => {
    const p = new THREE.Group(); p.position.set(x, 1.58, 0);
    const k = golge(new THREE.Mesh(new THREE.CapsuleGeometry(0.09, 0.5, 4, 8), std(gomlek))); k.position.y = -0.32; p.add(k);
    const el = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 8), std(ten)); el.position.y = -0.65; p.add(el);
    govde.add(p); return p;
  });
  let alet = null, uc = null;
  if (aletli) {
    // Basınçlı yıkama tabancası
    alet = new THREE.Group(); alet.position.set(0.2, 1.05, 0.35);
    const govdeA = golge(new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.2, 0.36), std(0xffc400, { roughness: 0.4 }))); alet.add(govdeA);
    const namlu = golge(new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.0, 8), std(0x222222, { metalness: 0.7 }))); namlu.rotation.x = Math.PI / 2; namlu.position.z = 0.65; alet.add(namlu);
    uc = new THREE.Object3D(); uc.position.z = 1.15; alet.add(uc);
    alet.rotation.x = 0.55; govde.add(alet);
    // Hortum (yerde sürüklenen)
    const hortum = new THREE.Mesh(new THREE.TorusGeometry(0.35, 0.03, 6, 20, Math.PI), std(0x111111)); hortum.position.set(0.2, 0.75, 0.0); hortum.rotation.y = Math.PI / 2; govde.add(hortum);
  }
  kok.scale.setScalar(boy);
  return { kok, govde, bacaklar, kollar, alet, uc };
}

export class Yuruyen {
  constructor(kulup, model, { hiz = 2.4, temizlemeYaricap = 1.3, temizlemeGucu = 1.2 } = {}) {
    this.kulup = kulup; this.m = model; this.kok = model.kok;
    this.hiz = hiz; this.temizlemeYaricap = temizlemeYaricap; this.temizlemeGucu = temizlemeGucu;
    this.yolNoktalari = []; this.hedef = null; this.yuruyor = false; this.faz = Math.random() * 10;
    this.temizliyor = false; this.dans = false; this.carpan = 1;
  }
  get x() { return this.kok.position.x; }
  get z() { return this.kok.position.z; }
  git(x, z) {
    this.hedef = { x, z };
    this.yolNoktalari = this.kulup.yol({ x: this.x, z: this.z }, { x, z });
  }
  dur() { this.yolNoktalari = []; this.hedef = null; }
  hedefeUzaklik() { return this.hedef ? Math.hypot(this.hedef.x - this.x, this.hedef.z - this.z) : 0; }
  bakis(x, z, dt, hiz = 8) {
    const a = Math.atan2(x - this.x, z - this.z);
    let d = a - this.kok.rotation.y; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2;
    this.kok.rotation.y += d * Math.min(1, dt * hiz);
  }
  hareket(dt) {
    this.yuruyor = false;
    if (!this.yolNoktalari.length) return;
    const n = this.yolNoktalari[0], dx = n.x - this.x, dz = n.z - this.z, d = Math.hypot(dx, dz);
    const adim = this.hiz * this.carpan * dt;
    if (d <= adim) { this.kok.position.x = n.x; this.kok.position.z = n.z; this.yolNoktalari.shift(); }
    else { this.kok.position.x += dx / d * adim; this.kok.position.z += dz / d * adim; this.bakis(n.x, n.z, dt); }
    this.yuruyor = true;
  }
  animasyon(dt, t) {
    const m = this.m;
    if (m.kontrol) {
      m.kontrol.guncelle(dt, { yuruyor: this.yuruyor, hizli: this.carpan > 1.3, dans: this.dans, hiz: this.yuruyor ? Math.min(1.6, this.carpan) : 1 });
      if (m.alet) { m.alet.visible = !this.dans; m.alet.rotation.y = this.temizliyor ? Math.sin(t * 5) * 0.3 : 0; }
      if (this.dans) m.govde.position.y = Math.abs(Math.sin(t * 6.5 + this.faz)) * 0.08; else m.govde.position.y = 0;
      return;
    }
    if (!m.bacaklar) return;
    if (this.dans) {
      const b = Math.sin(t * 13 + this.faz);
      m.govde.position.y = Math.abs(b) * 0.12; m.govde.rotation.z = b * 0.08;
      m.kollar[0].rotation.z = Math.PI * 0.85 + b * 0.3; m.kollar[1].rotation.z = -Math.PI * 0.85 - b * 0.3;
      m.kollar[0].rotation.x = m.kollar[1].rotation.x = 0;
      m.bacaklar[0].rotation.x = b * 0.25; m.bacaklar[1].rotation.x = -b * 0.25;
      if (m.alet) m.alet.visible = false;
      return;
    }
    if (m.alet) m.alet.visible = true;
    m.govde.rotation.z = 0;
    this.faz += dt * (this.yuruyor ? 9 * this.carpan : 0);
    const s = this.yuruyor ? Math.sin(this.faz) : 0;
    m.bacaklar[0].rotation.x = s * 0.6; m.bacaklar[1].rotation.x = -s * 0.6;
    m.govde.position.y = this.yuruyor ? Math.abs(Math.cos(this.faz)) * 0.06 : 0;
    if (m.alet) {
      // İki el tabancada
      m.kollar[0].rotation.x = -0.9; m.kollar[1].rotation.x = -0.9; m.kollar[0].rotation.z = -0.35; m.kollar[1].rotation.z = 0.1;
      m.alet.rotation.y = this.temizliyor ? Math.sin(t * 5) * 0.35 : 0;
    } else {
      m.kollar[0].rotation.x = -s * 0.5; m.kollar[1].rotation.x = s * 0.5; m.kollar[0].rotation.z = m.kollar[1].rotation.z = 0;
    }
  }
}

// Otonom temizlik ajanı (ana karakter ve yardımcılar)
export class Temizlikci extends Yuruyen {
  constructor(kulup, kir, model, ayar = {}) {
    super(kulup, model, ayar);
    this.kir = kir; this.hedefKir = null; this.yenidenPlan = 0; this.komut = null; this.bekleme = 0; this.gezinti = 0;
  }
  komutVer(bolge, sure) { this.komut = { bolge, bitis: performance.now() + sure * 1000 }; this.hedefKir = null; this.yenidenPlan = 0; }

  dusun(dt) {
    if (this.komut && performance.now() > this.komut.bitis) this.komut = null;
    this.yenidenPlan -= dt;
    const gecerli = this.hedefKir && this.hedefKir.hp > 0 && !this.hedefKir.silindi;
    if (gecerli && this.yenidenPlan > 0) return;
    this.yenidenPlan = 0.8;
    const bolge = this.komut?.bolge || null;
    const yeni = this.kir.enIyiHedef(this.x, this.z, bolge, this);
    if (yeni) {
      if (yeni !== this.hedefKir || !this.yolNoktalari.length) {
        this.hedefKir = yeni;
        // Kirin kenarına git
        const a = Math.atan2(this.x - yeni.x, this.z - yeni.z), r = Math.min(yeni.yaricap * 0.6, 0.9);
        const p = this.kulup.enYakinBos(yeni.x + Math.sin(a) * r, yeni.z + Math.cos(a) * r);
        this.git(p.x, p.z);
      }
    } else {
      this.hedefKir = null;
      const sh = this.saldiriHedefi?.();
      if (sh && !bolge) { // kir yoksa canavara saldır
        const d = Math.hypot(this.x - sh.x, this.z - sh.z);
        if (d > 4.2 || d < 2.4) { const a = Math.atan2(this.x - sh.x, this.z - sh.z) + (Math.random() - 0.5) * 0.8; const p = this.kulup.enYakinBos(sh.x + Math.sin(a) * 3.2, sh.z + Math.cos(a) * 3.2); this.git(p.x, p.z); }
      } else if (bolge) {
        if (!this.yolNoktalari.length && Math.hypot(this.x - bolge.x, this.z - bolge.z) > 1.5) this.git(bolge.x, bolge.z);
      } else if (!this.yolNoktalari.length) {
        this.gezinti -= 0.8;
        if (this.gezinti <= 0) { this.gezinti = 4 + Math.random() * 5; const p = this.kulup.rastgeleBos(); this.git(p.x, p.z); }
      }
    }
  }

  guncelle(dt, t, efekt) {
    if (this.dans) { this.animasyon(dt, t); return; }
    this.dusun(dt);
    this.hareket(dt);
    // Temizleme: yakındaki kirlere püskürt
    this.temizliyor = false;
    const yakin = this.kir.yakindakiler(this.x, this.z, this.temizlemeYaricap + 0.9);
    if (yakin.length) {
      const k = yakin[0];
      if (!this.yuruyor || Math.hypot(k.x - this.x, k.z - this.z) < this.temizlemeYaricap + 0.6) {
        this.temizliyor = true;
        if (!this.yuruyor) this.bakis(k.x, k.z, dt, 5);
        for (const y of yakin) this.kir.temizle(y, this.temizlemeGucu * this.carpan * dt);
        if (efekt && this.m.uc) efekt(this.m.uc, k);
      }
    } else if (!this.yuruyor) {
      const sh = this.saldiriHedefi?.();
      if (sh && Math.hypot(sh.x - this.x, sh.z - this.z) < 4.6) {
        this.temizliyor = true; this.bakis(sh.x, sh.z, dt, 5);
        sh.vur(dt * 1.0 * this.carpan);
        if (efekt && this.m.uc) efekt(this.m.uc, sh);
      }
    }
    this.animasyon(dt, t);
  }
}

// Robot süpürge (Parfüm hediyesi)
export function robotModel() {
  const kok = new THREE.Group();
  const g = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.6, 0.22, 32), std(0xf2f2f5, { roughness: 0.3, metalness: 0.2 }));
  g.position.y = 0.14; g.castShadow = true; kok.add(g);
  const ust = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.06, 32), std(0x222233, { roughness: 0.2, metalness: 0.5 })); ust.position.y = 0.27; kok.add(ust);
  const led = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.025, 6, 40), new THREE.MeshBasicMaterial({ color: 0x00e5ff, toneMapped: false }));
  led.rotation.x = Math.PI / 2; led.position.y = 0.2; kok.add(led);
  const goz = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.05, 0.05), new THREE.MeshBasicMaterial({ color: 0x00ff9d, toneMapped: false })); goz.position.set(0, 0.22, 0.56); kok.add(goz);
  const fircalar = [];
  for (const x of [-0.42, 0.42]) {
    const f = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.02, 6), std(0x444444)); f.position.set(x, 0.04, 0.35); kok.add(f); fircalar.push(f);
  }
  return { kok, fircalar, led };
}

export class Robot extends Temizlikci {
  constructor(kulup, kir) {
    const m = robotModel();
    super(kulup, kir, m, { hiz: 2.6, temizlemeYaricap: 1.1, temizlemeGucu: 1.4 });
  }
  animasyon(dt, t) {
    for (const f of this.m.fircalar) f.rotation.y += dt * 25;
    this.m.led.material.color.setHSL(0.5 + Math.sin(t * 4) * 0.05, 1, 0.5);
  }
}
