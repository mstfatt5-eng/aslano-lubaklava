// MEGA HEDİYE gösterisi (ör. 1000+ jeton): ışıklar kararır, hediye atanın karakteri altın bir platformla
// tavandan pistin ortasına iner, kamera etrafında döner, havai fişek + konfeti topları patlar.
import * as THREE from 'three';
import { isci, Yuruyen } from './karakter.js';
import { kisiEtiketi, karakterSec } from './vip.js';

const MERKEZ = { x: 0, z: -4 };
const UST_Y = 10.5;
const ALTIN = new THREE.Color(0xffc83a);
const ease = u => u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;

function platformYap() {
  const kok = new THREE.Group();
  const altin = new THREE.MeshStandardMaterial({ color: 0xffc83a, metalness: 0.9, roughness: 0.25, emissive: 0x5a3200, emissiveIntensity: 0.6 });
  const disk = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.4, 0.22, 40), altin); disk.position.y = 0.11; kok.add(disk);
  const halka = new THREE.Mesh(new THREE.TorusGeometry(1.42, 0.07, 10, 48),
    new THREE.MeshBasicMaterial({ color: 0xb07a20 }));
  halka.rotation.x = Math.PI / 2; halka.position.y = 0.2; kok.add(halka);
  return { kok, disk, halka, altin };
}

function huzmeYap() { // tavandan inen ışık konisi
  const g = new THREE.ConeGeometry(1.9, UST_Y + 1, 32, 1, true); g.translate(0, -(UST_Y + 1) / 2, 0);
  const c = document.createElement('canvas'); c.width = 4; c.height = 128; const x = c.getContext('2d');
  const gr = x.createLinearGradient(0, 0, 0, 128); gr.addColorStop(0, 'rgba(255,255,255,0.05)'); gr.addColorStop(1, 'rgba(255,255,255,1)');
  x.fillStyle = gr; x.fillRect(0, 0, 4, 128);
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0xffe2a0, map: new THREE.CanvasTexture(c), transparent: true, opacity: 0,
    blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
  m.position.set(MERKEZ.x, UST_Y + 1, MERKEZ.z); m.visible = false;
  return m;
}

export class MegaGosteri {
  // d: { sahne, kulup, parca, renderer, kamera, ses, arayuz, mudavim, odak(obj|null), sarsinti(v), havaiFisek(n), tepki(e), karanlikMi(), karakterSil(ajan), bitti() }
  constructor(d) {
    this.d = d; this.aktif = null; this.kuyruk = [];
    // Işıklar baştan sahnede (sonradan ışık eklemek tüm shader'ları yeniden derletir)
    this.spot = new THREE.SpotLight(0xffe7b0, 0, 24, 0.32, 0.45, 1.1);
    this.spot.position.set(MERKEZ.x, UST_Y, MERKEZ.z);
    this.spotHedef = new THREE.Object3D(); this.spotHedef.position.set(MERKEZ.x, 0, MERKEZ.z);
    this.spot.target = this.spotHedef; d.sahne.add(this.spot, this.spotHedef);
    this.huzme = huzmeYap(); d.sahne.add(this.huzme);
  }

  // Açılışta malzemeleri derle (ilk gösteride takılma olmasın)
  isit() {
    const p = platformYap(); p.kok.position.set(MERKEZ.x, 0, MERKEZ.z); this.d.sahne.add(p.kok);
    try { this.d.renderer.compile(this.d.sahne, this.d.kamera); } catch (e) { console.warn('gösteri ısıtma', e); }
    p.kok.removeFromParent(); // malzemeler bilerek dispose edilmiyor: derlenen program önbellekte kalsın
  }

  get calisiyor() { return !!this.aktif; }

  baslat(kullanici, hediyeAd, toplamElmas) {
    if (this.aktif) { if (this.kuyruk.length < 3) this.kuyruk.push([kullanici, hediyeAd, toplamElmas]); return; }
    const d = this.d;
    const m = isci(karakterSec(String(kullanici?.id || kullanici?.ad || 'mega')), { boy: 2.1, aletli: false, baret: null, tank: false });
    const p = platformYap();
    p.kok.position.set(MERKEZ.x, UST_Y, MERKEZ.z); d.sahne.add(p.kok);
    let ajan = null;
    if (m) {
      m.kok.position.set(0, 0.22, 0); m.kok.rotation.y = 0; p.kok.add(m.kok);
      ajan = new Yuruyen(d.kulup, m, { hiz: 2 }); ajan.dans = false;
      const et = kisiEtiketi(kullanici || { ad: 'MEGA' }, '#ffd23a', { tac: true }); et.scale.set(5.2, 1.3, 1); et.position.set(0, 3.1, 0); m.kok.add(et);
    }
    this.aktif = { kullanici, hediyeAd, toplamElmas, m, ajan, p, t: 0, faz: 0, indi: false, kalkti: false };
    d.arayuz.mega(kullanici, hediyeAd, toplamElmas);
    d.ses.efekt('gurultu'); d.ses.efekt('korna'); d.ses.setParti(true);
    this.aktif.odak = { poz: [0, 3.2, 8.5, 0, 5.2, -4], bitis: performance.now() + 4000 }; d.odak(this.aktif.odak);
  }

  kare(dt, t) {
    const a = this.aktif; if (!a) return;
    const d = this.d; a.t += dt;
    const T = a.t;
    // 1) Karartma (0-0.6 sn) — elektrik kesintisi sürüyorsa pozlamaya dokunma
    if (!d.karanlikMi()) {
      let poz = 1.05;
      if (T < 0.6) poz = 1.05 - (T / 0.6) * 0.75;
      else if (T < 3.3) poz = 0.3;
      else if (T < 3.8) poz = 0.3 + ((T - 3.3) / 0.5) * 0.75;
      d.renderer.toneMappingExposure = poz;
    }
    // 2) Huzme + iniş (0.8-3.3 sn)
    const huzmeOp = T < 0.8 ? T / 0.8 : T < 12 ? 1 : Math.max(0, 1 - (T - 12) / 1.5);
    this.huzme.visible = huzmeOp > 0.01; this.huzme.material.opacity = huzmeOp * (T < 3.3 ? 0.2 : 0.09);
    this.spot.intensity = huzmeOp * (T < 3.3 ? 160 : 70);
    if (T >= 0.8 && T < 3.3) {
      const u = ease((T - 0.8) / 2.5);
      a.p.kok.position.y = UST_Y - (UST_Y - 0.02) * u;
      a.p.kok.rotation.y = (1 - u) * Math.PI * 2;
      if (Math.random() < 0.8) d.parca.yay(MERKEZ.x + (Math.random() - 0.5) * 2.4, a.p.kok.position.y, MERKEZ.z + (Math.random() - 0.5) * 2.4, 0, -0.6, 0, ALTIN, 0.8, 0.5);
    }
    // 3) İniş anı: patlama, havai fişek, tezahürat, yörünge kamera
    if (T >= 3.3 && !a.indi) {
      a.indi = true; a.p.kok.position.y = 0.02; a.p.kok.rotation.y = 0;
      d.parca.patlama(MERKEZ.x, 0.6, MERKEZ.z, ALTIN, 140, 7, 1.6, 3);
      d.sarsinti(0.9); d.ses.efekt('pop'); d.ses.efekt('yardim');
      d.havaiFisek(12); d.mudavim.tezahurat(); d.tepki('🤩');
      d.kulup.ledKahraman(a.kullanici, `${a.hediyeAd} gönderdi!`, `${a.toplamElmas} jetonluk MEGA hediye!`, 14, '👑 MEGA HEDİYE');
      if (a.ajan) a.ajan.dans = true;
      a.odak = { yorunge: { x: MERKEZ.x, y: 1.6, z: MERKEZ.z, r: 11.5, h: 5.4, a0: 0, aci: 0.7, hiz: 0.55, t0: performance.now() }, bitis: performance.now() + 6500 };
      d.odak(a.odak);
    }
    // 4) Konfeti topları (4 köşeden, 3.3-7 sn)
    if (a.indi && T < 7) {
      for (const [x, z] of [[-7.5, -11], [7.5, -11], [-7.5, 3], [7.5, 3]]) {
        if (Math.random() < 0.55) {
          const dx = (MERKEZ.x - x) * 0.25, dz = (MERKEZ.z - z) * 0.25;
          d.parca.yay(x, 0.6, z, dx + (Math.random() - 0.5) * 1.5, 9 + Math.random() * 4, dz + (Math.random() - 0.5) * 1.5, new THREE.Color().setHSL(Math.random(), 1, 0.6), 3, 1.6);
        }
      }
    }
    if (a.indi) {
      a.p.halka.scale.setScalar(1 + Math.sin(t * 6) * 0.06);
      a.p.altin.emissiveIntensity = 0.45 + Math.sin(t * 8) * 0.2;
    }
    if (a.ajan) a.ajan.animasyon(dt, t);
    // başka bir olay (yardımcı, canavar…) kamerayı kapmasın
    if (a.odak && performance.now() < a.odak.bitis && d.odakSimdi() !== a.odak) d.odak(a.odak);
    // 5) Platform karakterle birlikte geri yükselir (12-14.5 sn)
    if (T >= 12 && T < 14.5) {
      const u = ease((T - 12) / 2.5);
      a.p.kok.position.y = 0.02 + (UST_Y + 1) * u;
      if (a.ajan) a.ajan.dans = false;
    }
    if (T >= 14.5) this.bitir();
  }

  bitir() {
    const a = this.aktif; if (!a) return;
    const d = this.d;
    this.huzme.visible = false; this.spot.intensity = 0;
    if (!d.karanlikMi()) d.renderer.toneMappingExposure = 1.05;
    if (a.ajan) { a.m.kok.removeFromParent(); d.sahne.add(a.m.kok); d.karakterSil(a.ajan); }
    a.p.kok.traverse(o => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } });
    a.p.kok.removeFromParent();
    this.aktif = null;
    d.bitti?.(a);
    const s = this.kuyruk.shift();
    if (s) setTimeout(() => this.baslat(...s), 1200);
  }
}
