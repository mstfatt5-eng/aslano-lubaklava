// Sağlık Müfettişi: kulüp uzun süre çok kirli kalınca takım elbiseli, şapkalı, panolu müfettiş gelir.
// Bu dosya yalnız karakteri ve görsellerini yönetir (giriş, bölge bölge gezip not alma, damga anı, çıkış).
// Geri sayım / hedef / kurtaranlar mantığı ana.js'te.
import * as THREE from 'three';
import { isci, isimEtiketi, Yuruyen } from './karakter.js';
import { AnimKontrol } from './modeller.js';
import { kalici } from './bellek.js';
import { BOLGELER } from './kulup.js';

const KAPI = { x: 0, z: 16.5 };
const rnd = (a, b) => a + Math.random() * (b - a);

// Kalıcı (bir kez oluşturulan, her ziyarette yeniden kullanılan) mesh: serbestBirak bunları atlamaz
function km(geo, mat) { const m = new THREE.Mesh(kalici(geo), kalici(mat)); m.castShadow = true; return m; }
const std = (renk, o = {}) => new THREE.MeshStandardMaterial({ color: renk, roughness: 0.6, ...o });

function emojiDoku(emoji, zemin) {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  g.fillStyle = zemin; g.strokeStyle = '#1a0030'; g.lineWidth = 6;
  g.beginPath(); g.arc(64, 58, 50, 0, Math.PI * 2); g.moveTo(52, 102); g.lineTo(64, 124); g.lineTo(76, 102); g.fill(); g.stroke();
  g.beginPath(); g.arc(64, 58, 46, 0, Math.PI * 2); g.fill();
  g.font = '62px "Segoe UI Emoji","Apple Color Emoji","Noto Color Emoji",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(emoji, 64, 62);
  const d = new THREE.CanvasTexture(c); d.colorSpace = THREE.SRGBColorSpace; return kalici(d);
}

export class Mufettis {
  constructor(sahne, kulup, { karakterSil, parca, model = 'mini_male_c' }) {
    this.sahne = sahne; this.kulup = kulup; this.karakterSil = karakterSil; this.parca = parca; this.modelAd = model;
    this.ajan = null; this.durum = null; // 'giris' | 'gez' | 'not' | 'damga' | 'cikis'
    this.kur();
  }

  // Aksesuarlar bir kez kurulur (şapka, pano, rozet, kravat, not balonu); her ziyarette yeni karaktere takılır
  kur() {
    const koyu = std(0x23232e, { roughness: 0.55 }), serit = std(0x8a1022, { roughness: 0.5 });
    // Fötr şapka (kafa kemiğine takılır; boyutlar karaktere göre takarken ölçeklenir: birim = 1)
    const s = new THREE.Group();
    const tepe = km(new THREE.CylinderGeometry(0.52, 0.6, 0.55, 20), koyu); tepe.position.y = 0.3; s.add(tepe);
    const cukur = km(new THREE.BoxGeometry(0.12, 0.1, 0.9), koyu); cukur.position.y = 0.56; s.add(cukur); // tepe ortasındaki ezik
    const kenar = km(new THREE.CylinderGeometry(1.0, 1.0, 0.05, 28), koyu); kenar.position.y = 0.03; kenar.scale.set(1, 1, 1.08); s.add(kenar);
    const bant = km(new THREE.CylinderGeometry(0.61, 0.61, 0.13, 20, 1, true), serit); bant.position.y = 0.12; s.add(bant);
    this.sapka = s;
    // Klipsli pano (rapor kâğıdı: çizgiler + kırmızı başlık)
    const c = document.createElement('canvas'); c.width = 96; c.height = 128; const g = c.getContext('2d');
    g.fillStyle = '#f6f3ea'; g.fillRect(0, 0, 96, 128); g.fillStyle = '#c0102a'; g.fillRect(10, 14, 76, 12);
    g.fillStyle = '#4a4a60'; for (let y = 38; y < 120; y += 12) g.fillRect(10, y, y % 24 ? 56 : 72, 4);
    g.strokeStyle = '#c0102a'; g.lineWidth = 5; g.beginPath(); g.moveTo(66, 92); g.lineTo(84, 114); g.moveTo(84, 92); g.lineTo(66, 114); g.stroke();
    const kagitDoku = kalici(new THREE.CanvasTexture(c)); kagitDoku.colorSpace = THREE.SRGBColorSpace;
    const p = new THREE.Group();
    const tahta = km(new THREE.BoxGeometry(0.34, 0.44, 0.025), std(0x7a4a22, { roughness: 0.7 })); p.add(tahta);
    const kagit = km(new THREE.PlaneGeometry(0.3, 0.38), new THREE.MeshStandardMaterial({ map: kagitDoku, roughness: 0.8 }));
    kagit.position.set(0, -0.015, 0.014); kagit.castShadow = false; p.add(kagit);
    const klips = km(new THREE.BoxGeometry(0.14, 0.06, 0.05), std(0xc8ccd8, { metalness: 0.85, roughness: 0.3 })); klips.position.set(0, 0.2, 0.02); p.add(klips);
    this.pano = p;
    // Altın rozet (göğüste) + kravat
    const r = new THREE.Group();
    const disk = km(new THREE.CylinderGeometry(0.5, 0.5, 0.12, 6), std(0xffc23a, { metalness: 0.9, roughness: 0.25, emissive: 0x3a2200 })); disk.rotation.x = Math.PI / 2; r.add(disk);
    const yildiz = km(new THREE.CylinderGeometry(0.26, 0.26, 0.16, 5), std(0xfff2b0, { metalness: 0.7, roughness: 0.3, emissive: 0x403010 })); yildiz.rotation.x = Math.PI / 2; r.add(yildiz);
    this.rozet = r;
    const k = new THREE.Group();
    const dugum = km(new THREE.BoxGeometry(0.26, 0.2, 0.12), serit); dugum.position.y = 0.05; k.add(dugum);
    const uzun = km(new THREE.BoxGeometry(0.2, 1.0, 0.08), serit); uzun.position.y = -0.52; k.add(uzun);
    this.kravat = k;
    // Kafa üstünde not balonu (❌ kirli / ✅ temiz / 📝 yazıyor)
    this.balonDoku = { kirli: emojiDoku('❌', '#ffffff'), temiz: emojiDoku('✅', '#ffffff'), not: emojiDoku('📝', '#ffffff') };
    this.balon = new THREE.Sprite(kalici(new THREE.SpriteMaterial({ map: this.balonDoku.not, transparent: true, depthTest: false, toneMapped: false, color: 0xb0b0b0 })));
    this.balon.scale.set(1.3, 1.3, 1); this.balon.renderOrder = 12; this.balon.layers.set(1); this.balon.visible = false;
    this.balonT = 0;
  }

  // Açılışta aksesuar malzemelerini derle (ilk ziyarette takılma olmasın)
  isit(renderer, kamera) {
    const g = new THREE.Group(); g.position.set(0, -20, 0);
    for (const o of [this.sapka, this.pano, this.rozet, this.kravat, this.balon]) g.add(o);
    this.balon.visible = true; this.sahne.add(g);
    try { renderer.compile(this.sahne, kamera); } catch (e) { console.warn('müfettiş ısıtma', e); }
    for (const o of [this.sapka, this.pano, this.rozet, this.kravat, this.balon]) o.removeFromParent();
    this.balon.visible = false; g.removeFromParent();
  }

  get aktif() { return !!this.ajan; }
  get x() { return this.ajan?.x ?? 0; }
  get z() { return this.ajan?.z ?? 0; }

  // Kapıdan girer ve kapı önüne yürür
  gir() {
    if (this.ajan) this.sil();
    const H = 1.95;
    const m = isci(this.modelAd, { boy: H, aletli: false, baret: null, tank: false });
    if (!m) return false;
    // Panoyu iki eliyle önünde tutsun: üst gövde "iki elle tutma" pozunda
    m.mixer.stopAllAction(); m.kontrol = new AnimKontrol(m, { aletli: true });
    m.sahne.updateMatrixWorld(true);
    if (m.kemik.head) { // şapka: baretle aynı hesap
      const kafa = m.kemik.head, hb = new THREE.Vector3(); kafa.getWorldPosition(hb);
      const ust = (m.kafaUst - hb.y) / m.olcek, gen = 0.30 * H / m.olcek;
      this.sapka.position.set(0, ust - gen * 0.2, 0); this.sapka.rotation.set(-0.08, 0, 0); this.sapka.scale.setScalar(gen * 0.78); kafa.add(this.sapka);
    }
    if (m.kemik.torso) { // rozet sol göğüste, kravat ortada (gövde kemiğinin önü +z)
      const gen = 0.2 * H / m.olcek;
      this.rozet.position.set(gen * 0.42, gen * 1.55, gen * 0.78); this.rozet.scale.setScalar(gen * 0.2); m.kemik.torso.add(this.rozet);
      this.kravat.position.set(0, gen * 1.95, gen * 0.8); this.kravat.scale.setScalar(gen * 0.42); m.kemik.torso.add(this.kravat);
    }
    this.pano.position.set(0, 0.42 * H, 0.27 * H); this.pano.rotation.set(-0.75, 0, 0); this.pano.scale.setScalar(H / 1.9); m.govde.add(this.pano);
    this.balon.position.set(0, H + 1.05, 0); this.balon.visible = false; m.kok.add(this.balon);
    const et = isimEtiketi('MÜFETTİŞ', '#ff5a6e'); et.position.y = H + 0.35; et.scale.multiplyScalar(0.7); m.kok.add(et); this.etiket = et;
    m.kok.position.set(rnd(-1, 1), 0, KAPI.z); this.sahne.add(m.kok);
    this.ajan = new Yuruyen(this.kulup, m, { hiz: 2.3 });
    this.ajan.git(0, 10.5);
    this.durum = 'giris'; this.t = 0; this.zipla = 0;
    this.duraklar = this.rotaYap();
    return true;
  }

  rotaYap() { // kirli bölgeleri sırayla gezer (karışık sıra)
    const b = [BOLGELER.bar, BOLGELER.pist, BOLGELER.vip, BOLGELER.dj, BOLGELER.pist];
    for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; }
    return b;
  }

  balonGoster(tur, sure = 2) { this.balon.material.map = this.balonDoku[tur]; this.balon.visible = true; this.balonT = sure; }

  // Gezmeye başla (giriş bitince ana.js çağırır; son şansta yeniden)
  gez() { if (!this.ajan) return; this.durum = 'gez'; this.duraklar = this.rotaYap(); this.sonrakiDurak(); }
  sonrakiDurak() {
    const b = this.duraklar.shift() || (this.duraklar = this.rotaYap()).shift();
    const p = this.kulup.rastgeleBos({ x: b.x, z: b.z, yaricap: Math.min(2, b.yaricap) });
    this.ajan.git(p.x, p.z); this.durum = 'gez';
  }

  // Damga anı: durur, kameraya döner, panoya sert vurur. onay: true/false
  damgala(onay) {
    if (!this.ajan) return;
    this.ajan.dur(); this.durum = 'damga'; this.t = 0; this.onay = onay; this.zipla = 0.5;
    this.balonGoster(onay ? 'temiz' : 'kirli', 4);
  }

  cik() { if (!this.ajan) return; this.durum = 'cikis'; this.ajan.carpan = 1.35; this.ajan.git(rnd(-1.2, 1.2), KAPI.z + 0.5); }

  sil() {
    if (!this.ajan) return;
    for (const o of [this.sapka, this.pano, this.rozet, this.kravat, this.balon]) o.removeFromParent(); // kalıcılar: sonraki ziyarette yeniden takılır
    this.balon.visible = false; this.etiket = null;
    this.karakterSil(this.ajan); this.ajan = null; this.durum = null;
  }

  // kirliMi(x, z): bulunduğu yer kirli mi (not almak için). Döner: 'cikti' (sahneden çıktı) ya da undefined
  kare(dt, t, kirliMi) {
    const a = this.ajan; if (!a) return;
    this.t += dt;
    if (this.balonT > 0) { this.balonT -= dt; this.balon.position.y = 1.95 + 1.05 + Math.sin(t * 4) * 0.05; if (this.balonT <= 0) this.balon.visible = false; }
    if (this.durum === 'damga') { // panoyu kaldırıp sertçe "damga" vurur
      a.bakis(0, 30, dt, 4);
      const u = this.t;
      this.pano.rotation.x = u < 0.35 ? -0.75 - u * 3 : u < 0.5 ? -1.8 + (u - 0.35) * 14 : -0.75;
      if (this.zipla > 0) this.zipla = Math.max(0, this.zipla - dt);
      a.animasyon(dt, t); a.m.govde.position.y = this.zipla > 0 ? Math.sin((0.5 - this.zipla) / 0.5 * Math.PI) * 0.25 : 0;
      return;
    }
    if (this.durum === 'not') { // durakta panoya not alır
      this.notT -= dt; a.bakis(this.bakX, this.bakZ, dt, 4);
      this.pano.rotation.x = -0.75 + Math.sin(t * 9) * 0.06;
      a.animasyon(dt, t);
      if (this.notT <= 0) this.sonrakiDurak();
      return;
    }
    a.hareket(dt); a.animasyon(dt, t);
    this.pano.rotation.x = -0.75;
    if (this.durum === 'gez' && !a.yolNoktalari.length) {
      this.durum = 'not'; this.notT = rnd(2.2, 3.2);
      const kirli = kirliMi?.(a.x, a.z);
      this.bakX = kirli?.x ?? a.x + rnd(-2, 2); this.bakZ = kirli?.z ?? a.z + 3;
      this.balonGoster(kirli ? 'kirli' : 'temiz', 2.2);
    }
    if (this.durum === 'cikis' && (a.z > KAPI.z - 0.1 || !a.yolNoktalari.length)) { this.sil(); return 'cikti'; }
  }
}
