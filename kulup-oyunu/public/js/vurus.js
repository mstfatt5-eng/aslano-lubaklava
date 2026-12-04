// Hediye vuruşu ("juice"): lejant kartı tepkisi, sahneye uçan hediye ikonu, kısa kare donması (hit-stop),
// ekran kenarı renkli parlama, kirin düştüğü yerde şok halkası, hafif FOV/bloom darbesi.
// Her şey sabit havuzlarla çalışır (yeni DOM/mesh üretmez). Ayarlar: ayar.gorsel.ucanIkon, ayar.gorsel.vurus, ayar.gorsel.vurusFlas
import * as THREE from 'three';
import { kalici } from './bellek.js';

const RENK = { yaprak: '#ff2b55', pasta: '#ff7ac8', donut: '#ff9a2b', icki: '#b05cff', robot: '#00ff9d', ekip: '#00ff9d', kamyon: '#ff2bd6', konfeti: '#ffe94a' };
const IKON_HAVUZ = 4, AYNI_ANDA_IKON = 3, HALKA_HAVUZ = 6;
const PIST = { x: 0, z: -4.5 }, KAPI = { x: 0, z: 13 };

export class Vurus {
  constructor({ sahne, kamera, renderer, bloom, kir, parca, oyuncu, gorsel = {} }) {
    this.kamera = kamera; this.bloom = bloom; this.parca = parca; this.oyuncu = oyuncu;
    this.ikonAcik = gorsel.ucanIkon ?? true;
    this.vurusAcik = gorsel.vurus ?? true;
    this.flasGuc = Math.max(0, Math.min(1, gorsel.vurusFlas ?? 1));
    this.kok = document.getElementById('sahne');
    this.bekleyen = []; this.ikonlar = []; this.sonHediye = -1e9;
    this.hitBitis = 0; this.sonHit = -1e9; this.sonFlas = -1e9; this.kartSon = new Map();
    this.fov = { ek: 0, taban: kamera.fov, son: kamera.fov, t: 1, guc: 0 };
    this.blm = { ek: 0, taban: bloom?.strength ?? 0, son: bloom?.strength ?? 0, t: 1, guc: 0 };
    this.vKare = new THREE.Vector3(); this.sonKare = performance.now();

    if (this.ikonAcik) {
      for (let i = 0; i < IKON_HAVUZ; i++) {
        const el = document.createElement('div'); el.className = 'ucan-ikon';
        el.innerHTML = '<b></b><small></small>'; this.kok.appendChild(el);
        this.ikonlar.push({ el, b: el.firstChild, s: el.lastChild, mesgul: false, anim: null });
      }
      // Kirin eklendiği an: bekleyen bir hediye ikonu varsa o noktaya uçur
      const onceki = kir.eklenince;
      kir.eklenince = k => { onceki?.(k); this.kirEklendi(k); };
    }
    if (this.vurusAcik) {
      this.flas = document.createElement('div'); this.flas.id = 'vurus-flas';
      document.getElementById('tuval').after(this.flas); // arayüzün altında, sahnenin üstünde
      // Şok halkası havuzu (tek geometri, açılışta derlenir)
      const geo = kalici(new THREE.RingGeometry(0.8, 1, 56));
      this.halkalar = Array.from({ length: HALKA_HAVUZ }, () => {
        const m = new THREE.Mesh(geo, kalici(new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })));
        m.rotation.x = -Math.PI / 2; m.position.y = 0.08; m.renderOrder = 3; m.layers.set(1); // zemin yansımasına girmesin
        return { m, t: -1, r: 2, sure: 0.5 };
      });
      const g = new THREE.Group(); for (const h of this.halkalar) g.add(h.m);
      try { renderer.compile(g, kamera, sahne); } catch (e) { console.warn('vuruş ısıtma', e); } // ilk vuruşta takılma olmasın
      for (const h of this.halkalar) { h.m.visible = false; sahne.add(h.m); }
      const oncekiD = kir.yereDusunce;
      kir.yereDusunce = k => { oncekiD?.(k); this.kirDustu(k); };
    }
  }

  // Oyun zamanı ölçeği: hit-stop sırasında oyun neredeyse durur (gerçek döngü devam eder)
  zamanOlcek() { return performance.now() < this.hitBitis ? 0.05 : 1; }

  // ana.js hediyeGeldi'den: etki, ikon, toplam elmas, gönderen, mega mı
  hediye(etki, ikon, elmas, kullanici, mega) {
    const simdi = performance.now(); this.sonHediye = simdi;
    const guc = mega ? 3 : etki === 'kamyon' || elmas >= 100 ? 2 : elmas >= 10 ? 1 : 0;
    const renk = mega ? '#ffd23a' : RENK[etki] || '#ffe94a';
    const kart = this.ikonAcik ? this.kartVur(etki) : null;
    if (this.ikonAcik && this.bekleyen.length < AYNI_ANDA_IKON)
      this.bekleyen.push({ etki, ikon, ad: kullanici?.ad || '', kart, t0: simdi });
    if (!this.vurusAcik) return;
    // Hit-stop: saniyede en fazla 1, en fazla 70 ms
    if (simdi - this.sonHit > 1000) { this.sonHit = simdi; this.hitBitis = simdi + [30, 50, 70, 70][guc]; }
    // Kenar parlaması: saniyede en fazla 2, yumuşak giriş/çıkış, yalnız kenar vinyeti
    if (this.flasGuc > 0 && simdi - this.sonFlas >= 500) {
      this.sonFlas = simdi;
      this.flas.style.setProperty('--r', renk);
      const tepe = Math.min(0.6, 0.3 + 0.1 * guc) * this.flasGuc;
      this.flas.animate([{ opacity: 0 }, { opacity: tepe, offset: 0.2 }, { opacity: 0 }], { duration: 420 + guc * 60, easing: 'ease-out' });
    }
    // Hafif FOV ve bloom darbesi (daha güçlüsü gelene kadar zayıfıyla ezilmez)
    const fg = 0.8 + 0.6 * guc; if (this.fov.t >= 1 || fg >= this.fov.guc * (1 - this.fov.t)) { this.fov.guc = fg; this.fov.t = 0; }
    const bg = 0.08 + 0.05 * guc; if (this.blm.t >= 1 || bg >= this.blm.guc * (1 - this.blm.t)) { this.blm.guc = bg; this.blm.t = 0; }
  }

  kartVur(etki) {
    const lj = document.getElementById('lejant');
    const kart = lj?.querySelector(etki === 'kamyon' ? '.lj.buyuk' : `.lj[data-etki="${etki}"]`);
    if (!kart) return null;
    const simdi = performance.now();
    if (simdi - (this.kartSon.get(kart) || 0) > 650) { // akında yeniden başlatma, animasyon sürsün
      this.kartSon.set(kart, simdi);
      kart.classList.remove('vur'); void kart.offsetWidth; kart.classList.add('vur');
      clearTimeout(kart._vurZ); kart._vurZ = setTimeout(() => kart.classList.remove('vur'), 700);
    }
    return kart;
  }

  kirEklendi(k) {
    if (!this.bekleyen.length) return;
    const b = this.bekleyen.shift();
    this.ucur(b, k.x, k.z);
  }

  kirDustu(k) {
    if (performance.now() - this.sonHediye > 4000) return; // yalnız hediye anlarında
    const buyuk = k.tur === 'donut' || k.tur === 'pasta';
    let h = this.halkalar.find(x => x.t < 0) || this.halkalar.reduce((a, x) => (x.t > a.t ? x : a));
    h.t = 0; h.r = buyuk ? 3.4 : 1.9; h.sure = buyuk ? 0.6 : 0.45;
    h.m.position.x = k.x; h.m.position.z = k.z; h.m.material.color.set(RENK[k.tur] || '#ffffff'); h.m.visible = true;
    if (this.parca) { // 12 parçacıklı toz yüzüğü
      const c = new THREE.Color(0xd8c8ff), n = buyuk ? 12 : 8;
      for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; this.parca.yay(k.x + Math.cos(a) * 0.4, 0.15, k.z + Math.sin(a) * 0.4, Math.cos(a) * 3.2, 0.6, Math.sin(a) * 3.2, c, 0.5, 0); }
    }
  }

  // Ekran (sahne kutusu) koordinatı: 3D dünya noktası → piksel
  ekranNokta(x, z) {
    const r = this.kok.getBoundingClientRect(), s = r.width / (this.kok.offsetWidth || r.width || 1);
    const v = this.vKare.set(x, 0.3, z).project(this.kamera);
    const w = r.width / s, hh = r.height / s;
    return { x: Math.max(0.05, Math.min(0.95, (v.x + 1) / 2)) * w, y: Math.max(0.3, Math.min(0.92, (1 - v.y) / 2)) * hh };
  }

  ucur(b, hx, hz) {
    const slot = this.ikonlar.find(x => !x.mesgul); if (!slot) return;
    const r = this.kok.getBoundingClientRect(), s = r.width / (this.kok.offsetWidth || r.width || 1);
    let bas;
    if (b.kart) { const kr = b.kart.getBoundingClientRect(); bas = { x: (kr.left + kr.width / 2 - r.left) / s, y: (kr.top + kr.height * 0.35 - r.top) / s }; }
    else bas = { x: r.width / s / 2, y: r.height / s * 0.27 };
    const son = this.ekranNokta(hx, hz);
    // Kavisli yol: kontrol noktası yolun üstünde ve yana kaymış (ikinci dereceden bezier, 9 anahtar kare)
    const kx = (bas.x + son.x) / 2 + (son.x > bas.x ? -1 : 1) * r.width / s * 0.18, ky = Math.min(bas.y, son.y) - r.height / s * 0.04;
    const kare = [];
    for (let i = 0; i <= 8; i++) {
      const u = i / 8, a = (1 - u) * (1 - u), m = 2 * u * (1 - u), c = u * u;
      const x = a * bas.x + m * kx + c * son.x, y = a * bas.y + m * ky + c * son.y;
      const olc = u < 0.15 ? 1 + u / 0.15 * 0.5 : 1.5 - (u - 0.15) / 0.85 * 0.9; // önce kabarır, inerken küçülür
      kare.push({ transform: `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-50%) scale(${olc.toFixed(3)}) rotate(${(u * 25 * (son.x > bas.x ? 1 : -1)).toFixed(1)}deg)`, opacity: u > 0.9 ? 1 - (u - 0.9) * 6 : 1, offset: u });
    }
    // Varışta patlama: büyüyüp söner
    kare[8].opacity = 0.4;
    kare.push({ transform: `translate(${son.x.toFixed(1)}px,${son.y.toFixed(1)}px) translate(-50%,-50%) scale(1.3)`, opacity: 0, offset: 1 });
    kare[8].offset = 0.88; for (let i = 0; i < 8; i++) kare[i].offset *= 0.88;
    slot.b.textContent = b.ikon; slot.s.textContent = b.ad.slice(0, 16); slot.s.style.display = b.ad ? '' : 'none';
    slot.mesgul = true; slot.anim?.cancel();
    slot.anim = slot.el.animate(kare, { duration: 820, easing: 'cubic-bezier(.45,0,.75,.6)', fill: 'forwards' });
    slot.anim.onfinish = () => { slot.mesgul = false; };
    slot.anim.oncancel = () => { slot.mesgul = false; };
  }

  // Her karede (render öncesi, kameraGuncelle sonrası) çağrılır
  kare() {
    const simdi = performance.now(), dt = Math.min(0.1, (simdi - this.sonKare) / 1000); this.sonKare = simdi;
    // Kir gelmeyen hediyeler (yardımcılar, kamyon, kurye, mega): ikon pist ortasına / kapıya / temizlikçiye uçar
    while (this.bekleyen.length && simdi - this.bekleyen[0].t0 > 450) {
      const b = this.bekleyen.shift();
      const h = b.etki === 'pasta' && this.oyuncu ? { x: this.oyuncu.x, z: this.oyuncu.z } : ['robot', 'ekip', 'kamyon'].includes(b.etki) ? KAPI : PIST;
      this.ucur(b, h.x, h.z);
    }
    if (!this.vurusAcik) return;
    for (const h of this.halkalar) {
      if (h.t < 0) continue;
      h.t += dt; const u = Math.min(1, h.t / h.sure), e = 1 - Math.pow(1 - u, 3);
      h.m.scale.setScalar(0.3 + (h.r - 0.3) * e); h.m.material.opacity = 0.85 * (1 - u) * (1 - u);
      if (u >= 1) { h.t = -1; h.m.visible = false; }
    }
    this.darbe(this.fov, dt, 2.5, ek => { this.kamera.fov = ek; this.kamera.updateProjectionMatrix(); }, () => this.kamera.fov, -1);
    if (this.bloom) this.darbe(this.blm, dt, 3.2, ek => { this.bloom.strength = ek; }, () => this.bloom.strength, 1);
  }

  // Taban değere eklenen kısa darbe; başka kod tabanı değiştirirse (ör. kamera fov) onu yeni taban kabul eder
  darbe(d, dt, hiz, yaz, oku, yon) {
    const simdiki = oku();
    if (Math.abs(simdiki - d.son) > 1e-6) d.taban = simdiki;
    if (d.t >= 1) { if (d.ek !== 0) { d.ek = 0; yaz(d.taban); d.son = d.taban; } return; }
    d.t = Math.min(1, d.t + dt * hiz);
    d.ek = yon * d.guc * Math.sin(Math.PI * Math.min(1, d.t * 1.6)) * (1 - d.t); // hızlı vuruş, yumuşak dönüş
    const deger = d.taban + d.ek; yaz(deger); d.son = deger;
  }
}
