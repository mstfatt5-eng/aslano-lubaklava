// Kulüp seviyesi: günün toplam hediye elması arttıkça kulübe kalıcı (o gün için) yükseltmeler gelir.
import * as THREE from 'three';

const rnd = (a, b) => a + Math.random() * (b - a);
const Q_ZEMIN = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0));
const Q_SAG = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, -Math.PI / 2, 0));
const Q_SOL = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, Math.PI / 2, 0));
const BIR = new THREE.Vector3(1, 1, 1), tmpRenk = new THREE.Color();

export const SEVIYELER = [
  { esik: 0,    ad: 'Mahalle Kulübü' },
  { esik: 50,   ad: 'Lazer Şov', ikon: '🟩' },
  { esik: 150,  ad: 'Altın Disko Topu', ikon: '🪩' },
  { esik: 400,  ad: 'Konfeti Topları', ikon: '🎉' },
  { esik: 1000, ad: 'Neon Kemerler', ikon: '🌈' },
  { esik: 2500, ad: 'Ateş Makineleri', ikon: '🔥' },
  { esik: 6000, ad: 'Havai Fişek Tavanı', ikon: '🎆' },
];

export function seviyeHesapla(toplam, esikler = SEVIYELER.map(s => s.esik)) {
  let s = 0; for (let i = 0; i < esikler.length; i++) if (toplam >= esikler[i]) s = i;
  return s;
}

const parlak = (renk, o = 0.6) => new THREE.MeshBasicMaterial({ color: renk, transparent: true, opacity: o, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });

export class KulupSeviye {
  constructor(sahne, kulup, parca) {
    this.sahne = sahne; this.kulup = kulup; this.parca = parca;
    this.seviye = 0; this.kurulan = new Set(); this.parcalar = {};
    this.zaman = { konfeti: 20, ates: 6, fisek: 15 };
    // Işıklar baştan (kapalı) eklenir: sonradan ışık eklemek tüm shader'ları yeniden derletir (takılma)
    this.diskoSpot = new THREE.SpotLight(0xffe08a, 0, 22, 0.45, 0.6, 1.2); this.diskoSpot.position.set(0, 5.5, -1.2);
    this.diskoHedef = new THREE.Object3D(); this.diskoHedef.position.set(0, 0, -4); sahne.add(this.diskoHedef); this.diskoSpot.target = this.diskoHedef; sahne.add(this.diskoSpot);
    this.atesIsik = new THREE.PointLight(0xff7a20, 0, 12, 1.4); this.atesIsik.position.set(0, 2.5, -10); sahne.add(this.atesIsik);
  }

  ayarla(sev) {
    for (let i = 1; i <= sev; i++) if (!this.kurulan.has(i)) { this.kurulan.add(i); this.kur(i); }
    this.seviye = sev;
  }

  kur(i) {
    const S = this.sahne;
    if (i === 1) { // DJ kabininden yelpaze lazerler
      const g = new THREE.Group(); g.position.set(0, 2.2, -11.6); S.add(g);
      const geo = new THREE.CylinderGeometry(0.025, 0.025, 26, 6); geo.translate(0, 13, 0); geo.rotateX(Math.PI / 2);
      const isinlar = [];
      for (let k = 0; k < 8; k++) {
        const m = new THREE.Mesh(geo, parlak(k % 2 ? 0x30ff60 : 0xff2050, 0.55)); g.add(m); isinlar.push(m);
      }
      const kaynak = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false })); g.add(kaynak);
      this.parcalar.lazer = { g, isinlar };
    }
    if (i === 2) { // altın disko topu: büyür, altınlaşır, sürekli dönen renkli ışık
      const top = this.kulup.diskoTopu;
      top.material = new THREE.MeshStandardMaterial({ color: 0xffc83a, metalness: 1, roughness: 0.1, flatShading: true, emissive: 0x4a3000, emissiveIntensity: 0.6 });
      top.scale.setScalar(1.25);
      const isik = this.diskoSpot, hedef = this.diskoHedef;
      // duvarlarda dönen ışık benekleri
      const benekGeo = new THREE.CircleGeometry(0.18, 8);
      const benekler = new THREE.InstancedMesh(benekGeo, parlak(0xfff2c0, 0.5), 60);
      const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), sc = new THREE.Vector3(1, 1, 1);
      const yonler = Array.from({ length: 60 }, () => new THREE.Vector3(rnd(-1, 1), rnd(-0.08, 0.3), rnd(-1, -0.15)).normalize());
      S.add(benekler);
      this.parcalar.disko = { isik, hedef, benekler, yonler, m4, q, v, sc };
    }
    if (i === 3) { // konfeti topları (pistin iki yanında)
      const toplar = [];
      for (const x of [-4.6, 4.6]) {
        const g = new THREE.Group(); g.position.set(x, 0, -8.2); S.add(g);
        const govde = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.36, 1.3, 16), new THREE.MeshStandardMaterial({ color: 0x2a2a35, metalness: 0.8, roughness: 0.3 }));
        govde.position.y = 0.9; govde.rotation.z = -Math.sign(x) * 0.35; g.add(govde);
        const halka = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.05, 8, 20), new THREE.MeshBasicMaterial({ color: 0xff2bd6, toneMapped: false }));
        halka.position.set(-Math.sign(x) * 0.22, 1.5, 0); halka.rotation.x = Math.PI / 2; halka.rotation.y = Math.sign(x) * 0.35; g.add(halka);
        toplar.push({ g, x });
      }
      this.parcalar.konfeti = { toplar };
    }
    if (i === 4) { // pist köşelerinde renk değiştiren neon direkler + tepede halkalar
      const kemerler = [];
      for (const [x, z] of [[-4.9, -9.2], [4.9, -9.2], [-4.9, 0.2], [4.9, 0.2]]) {
        const m = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 4.2, 10), new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }));
        m.position.set(x, 2.1, z); S.add(m); kemerler.push(m);
        const h = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.05, 8, 24), m.material); h.position.set(x, 4.3, z); h.rotation.x = Math.PI / 2; S.add(h);
        const t = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.3, 0.15, 12), new THREE.MeshStandardMaterial({ color: 0x1a1a22, metalness: 0.8 })); t.position.set(x, 0.08, z); S.add(t);
      }
      this.parcalar.kemer = { kemerler };
    }
    if (i === 5) { // DJ kabininin iki yanında ateş makineleri
      const memeler = [];
      for (const x of [-3.6, 3.6]) {
        const m = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.3, 0.6, 12), new THREE.MeshStandardMaterial({ color: 0x1a1a1f, metalness: 0.9, roughness: 0.3 }));
        m.position.set(x, 0.3, -10.6); S.add(m); memeler.push(m);
      }
      const isik = this.atesIsik;
      this.parcalar.ates = { memeler, isik, kalan: 0 };
    }
    // 6: havai fişek tavanı (kurulacak obje yok, kare() içinde)
  }

  // Seviye atlayınca kısa bir gösteri
  gosteri() {
    if (this.parcalar.konfeti) this.zaman.konfeti = 0;
    if (this.parcalar.ates) this.zaman.ates = 0;
    if (this.seviye >= 6) this.zaman.fisek = 0;
  }

  kare(dt, t, vurus, parti) {
    const p = this.parcalar;
    if (p.lazer) {
      const hiz = parti ? 1.6 : 0.6;
      p.lazer.isinlar.forEach((m, k) => {
        const a = (k - 3.5) * 0.16 + Math.sin(t * hiz + k * 0.3) * 0.35;
        m.rotation.set(-0.12 + Math.sin(t * hiz * 0.7 + k) * 0.08, a, 0);
        m.material.opacity = (parti ? 0.75 : 0.4) + vurus * 0.2;
        if (parti) m.material.color.setHSL((t * 0.3 + k * 0.12) % 1, 1, 0.55);
      });
    }
    if (p.disko) {
      const d = p.disko; d.hedef.position.set(Math.sin(t * 0.9) * 4, 0, -4 + Math.cos(t * 0.7) * 3);
      d.isik.color.setHSL((t * 0.07) % 1, 0.8, 0.7); d.isik.intensity = (parti ? 70 : 30) + vurus * 15;
      // benekler: topun merkezinden çıkan yönler dönerek duvarlara/zemine vurur
      const merkez = this.kulup.diskoTopu.position, ry = t * 0.6;
      const c = Math.cos(ry), s = Math.sin(ry);
      for (let k = 0; k < d.yonler.length; k++) {
        const y0 = d.yonler[k], x = y0.x * c - y0.z * s, z = y0.x * s + y0.z * c, y = y0.y;
        // önce hangi yüzeye çarpıyor: zemin (y=0.02) ya da duvarlar (|x|=10.2, z=-13.6)
        let tt = 40; if (y < 0) tt = Math.min(tt, (merkez.y - 0.03) / -y);
        if (x) tt = Math.min(tt, (10.2 * Math.sign(x) - merkez.x) / x);
        if (z < 0) tt = Math.min(tt, (-13.6 - merkez.z) / z);
        d.v.set(merkez.x + x * tt, merkez.y + y * tt, merkez.z + z * tt);
        // yüzeye göre yönelim
        if (Math.abs(d.v.y - 0.03) < 0.05) d.q.copy(Q_ZEMIN);
        else if (Math.abs(Math.abs(d.v.x) - 10.2) < 0.05) d.q.copy(d.v.x > 0 ? Q_SAG : Q_SOL);
        else d.q.identity();
        const arkaDuvar = d.v.z < -13.5; // LED ekranın olduğu arka duvara benek düşmesin (yazıyı bozar)
        d.sc.setScalar(d.v.y > 6.2 || d.v.y < 0 || arkaDuvar ? 0.0001 : 1 + tt * 0.04); // duvarın üstüne taşanlar gizli
        d.m4.compose(d.v, d.q, d.sc); d.benekler.setMatrixAt(k, d.m4);
      }
      d.benekler.instanceMatrix.needsUpdate = true;
      d.benekler.material.opacity = parti ? 0.85 : 0.45;
    }
    if (p.konfeti) {
      this.zaman.konfeti -= dt;
      if (this.zaman.konfeti <= 0) {
        this.zaman.konfeti = parti ? 6 : rnd(35, 50);
        for (const tp of p.konfeti.toplar) {
          const yon = -Math.sign(tp.x);
          for (let k = 0; k < 90; k++) this.parca.yay(tp.x + yon * 0.3, 1.6, -8.2, yon * rnd(2, 5), rnd(7, 12), rnd(-2, 3), new THREE.Color().setHSL(Math.random(), 1, 0.6), 3, 4);
          tp.g.scale.set(1.15, 0.85, 1.15);
        }
        this.patlat?.('pop');
      }
      for (const tp of p.konfeti.toplar) tp.g.scale.lerp(BIR, Math.min(1, dt * 6));
    }
    if (p.kemer) p.kemer.kemerler.forEach((m, k) => m.material.color.setHSL((t * (parti ? 0.5 : 0.12) + k * 0.25) % 1, 1, 0.45 + vurus * 0.15));
    if (p.ates) {
      const a = p.ates; this.zaman.ates -= dt;
      if (this.zaman.ates <= 0) { this.zaman.ates = parti ? rnd(2, 4) : rnd(20, 30); a.kalan = 1.1; this.patlat?.('ates'); }
      if (a.kalan > 0) {
        a.kalan -= dt; a.isik.intensity = 60 * Math.max(0, a.kalan);
        for (const m of a.memeler) for (let k = 0; k < 6; k++) {
          tmpRenk.setHSL(rnd(0.02, 0.12), 1, rnd(0.5, 0.65));
          this.parca.yay(m.position.x + rnd(-0.15, 0.15), 0.7, m.position.z, rnd(-0.6, 0.6), rnd(7, 11), rnd(-0.6, 0.6), tmpRenk, rnd(0.5, 0.8), -2);
        }
      } else a.isik.intensity = 0;
    }
    if (this.seviye >= 6) {
      this.zaman.fisek -= dt;
      if (this.zaman.fisek <= 0) {
        this.zaman.fisek = parti ? 2.5 : rnd(25, 40);
        for (let k = 0; k < 3; k++) setTimeout(() => {
          this.parca.patlama(rnd(-7, 7), rnd(5.5, 7.5), rnd(-11, 2), new THREE.Color().setHSL(Math.random(), 1, 0.6), 70, 5, 1.4, 2.5);
          this.patlat?.('pop');
        }, k * 300);
      }
    }
  }
}
