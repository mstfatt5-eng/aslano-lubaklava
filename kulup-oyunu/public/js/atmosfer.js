// Kulübün "üst katı" ve havası:
//  - Tavan: kafes kirişler (truss), sarkan ampul zincirleri, asılı neon süsler, folyo balonlar
//  - Hazer: görünür (yumuşak kenarlı, dalgalı) ışık hüzmeleri, yerde ışık lekeleri, havada toz zerreleri, yer sisi
// Hepsi açılışta kurulur; yeni ışık yok (yalnız emissive/additive malzemeler), az draw call (InstancedMesh / tek LineSegments).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const tmpR = new THREE.Color(), tmpR2 = new THREE.Color(), tmpM = new THREE.Matrix4(), tmpQ = new THREE.Quaternion(), tmpV = new THREE.Vector3(), tmpS = new THREE.Vector3(), tmpOlcek = new THREE.Vector3();
const ASAGI = new THREE.Vector3(0, -1, 0), YUKARI = new THREE.Vector3(0, 1, 0);
const SICAK = new THREE.Color(0xffa850);

function kanvas(w, h, ciz) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; ciz(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

const GLSL_GURULTU = /* glsl */`
  float hs(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float gurultu(vec2 p) {
    vec2 i = floor(p), f = fract(p), u = f * f * (3.0 - 2.0 * f);
    return mix(mix(hs(i), hs(i + vec2(1.0, 0.0)), u.x), mix(hs(i + vec2(0.0, 1.0)), hs(i + vec2(1.0, 1.0)), u.x), u.y);
  }`;

// ====================================================================================
// TAVAN
// ====================================================================================
export class Tavan {
  constructor(sahne, kulup) {
    this.kulup = kulup;
    const g = this.grup = new THREE.Group(); g.name = 'tavan'; sahne.add(g);
    this.kirisKur(); this.zincirKur(); this.susKur();
    this._renkZaman = -1; this.salinim = 0;
  }

  // --- Kafes kirişler: tek birleşik geometri, alfa-testli kafes dokusu (1 draw call) ---
  kirisKur() {
    const doku = kanvas(256, 64, (g, w, h) => {
      g.strokeStyle = '#c4c4d2'; g.lineCap = 'round';
      g.lineWidth = 9; g.beginPath(); g.moveTo(0, 6); g.lineTo(w, 6); g.moveTo(0, h - 6); g.lineTo(w, h - 6); g.stroke();
      g.lineWidth = 5; g.beginPath();
      for (let x = 0; x <= w; x += 64) { g.moveTo(x, 6); g.lineTo(x + 32, h - 6); g.lineTo(x + 64, 6); g.moveTo(x, 6); g.lineTo(x, h - 6); }
      g.stroke();
    });
    doku.wrapS = THREE.RepeatWrapping; doku.anisotropy = 4;
    const K = 0.36, parcalar = [];
    const kiris = (L, x, y, z, boyuna = false) => { // boyuna: z ekseni boyunca
      const geo = new THREE.BoxGeometry(L, K, K), uv = geo.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * L / (K * 4));
      if (boyuna) geo.rotateY(Math.PI / 2);
      geo.translate(x, y, z); parcalar.push(geo);
    };
    kiris(20.4, 0, 7.15, -13.55);          // arka duvarın üstü
    kiris(18, 0, 6.62, -12.3);             // eski tek kiriş (arka kafalar buna asılı)
    kiris(26, -9.35, 6.62, -1, true);      // sol yan (yan kafalar asılı)
    kiris(26, 9.35, 6.62, -1, true);       // sağ yan
    for (const x of [-9.75, 9.75]) { const geo = new THREE.BoxGeometry(K, 7.15, K); geo.translate(x, 3.58, -13.55); parcalar.push(geo); } // köşe ayakları
    const geo = mergeGeometries(parcalar); parcalar.forEach(p => p.dispose());
    this.kirisMat = new THREE.MeshStandardMaterial({ color: 0x9a9aaa, map: doku, alphaTest: 0.5, side: THREE.DoubleSide, metalness: 0.75, roughness: 0.35, emissive: 0x000000 });
    this.kiris = new THREE.Mesh(geo, this.kirisMat); this.grup.add(this.kiris);
  }

  // --- Ampul zincirleri (festoon): tek InstancedMesh + tek LineSegments kablo ---
  zincirKur() {
    // [başlangıç, bitiş, sarkma, ampul sayısı]
    const zincirler = [
      [[-9.6, 7.0, -13.25], [-3.2, 7.0, -13.25], 0.55, 14],
      [[-3.2, 7.0, -13.25], [3.2, 7.0, -13.25], 0.6, 14],
      [[3.2, 7.0, -13.25], [9.6, 7.0, -13.25], 0.55, 14],
      [[-9.25, 6.75, -7.5], [-2.4, 7.0, -13.25], 0.75, 18],
      [[9.25, 6.75, -7.5], [2.4, 7.0, -13.25], 0.75, 18],
      [[-9.25, 6.75, -10.5], [-6.2, 7.0, -13.25], 0.35, 8],
      [[9.25, 6.75, -10.5], [6.2, 7.0, -13.25], 0.35, 8],
      [[-9.25, 6.75, -3.5], [-4.6, 7.0, -13.25], 1.0, 16],
      [[9.25, 6.75, -3.5], [4.6, 7.0, -13.25], 1.0, 16],
    ];
    const N = zincirler.reduce((a, z) => a + z[3], 0);
    const nokta = (A, B, sarkma, u) => new THREE.Vector3(A[0] + (B[0] - A[0]) * u, A[1] + (B[1] - A[1]) * u - sarkma * 4 * u * (1 - u), A[2] + (B[2] - A[2]) * u);
    this.ampul = new THREE.InstancedMesh(new THREE.SphereGeometry(0.1, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff }), N);
    this.ampulBilgi = []; // { zincir, sira (0-1), faz }
    const kablo = [];
    let i = 0;
    zincirler.forEach(([A, B, s, n], zi) => {
      const P = 20; for (let k = 0; k < P; k++) { kablo.push(nokta(A, B, s, k / P), nokta(A, B, s, (k + 1) / P)); }
      for (let k = 0; k < n; k++) {
        const u = (k + 0.5) / n, p = nokta(A, B, s, u); p.y -= 0.1;
        tmpM.makeTranslation(p.x, p.y, p.z); this.ampul.setMatrixAt(i, tmpM);
        this.ampul.setColorAt(i, SICAK);
        this.ampulBilgi.push({ zi, u, k, faz: Math.random() * 6.28 }); i++;
      }
    });
    this.ampul.instanceMatrix.needsUpdate = true; this.ampul.computeBoundingSphere(); this.grup.add(this.ampul);
    this.kabloNoktalar = kablo;
    this.zincirSayisi = zincirler.length;
  }

  // --- Asılı neon süsler + folyo balonlar ---
  susKur() {
    const neon = (ciz) => kanvas(256, 256, g => {
      g.strokeStyle = '#fff'; g.lineWidth = 12; g.lineCap = 'round'; g.lineJoin = 'round'; g.shadowColor = '#fff'; g.shadowBlur = 22; ciz(g);
      g.shadowBlur = 4; g.lineWidth = 4; ciz(g);
    });
    const yildiz = neon(g => { g.beginPath(); for (let k = 0; k <= 10; k++) { const a = -Math.PI / 2 + k * Math.PI / 5, r = k % 2 ? 46 : 104; g.lineTo(128 + Math.cos(a) * r, 132 + Math.sin(a) * r); } g.stroke(); });
    const halka = neon(g => { g.beginPath(); g.arc(128, 128, 96, 0, 6.29); g.stroke(); g.beginPath(); g.arc(128, 128, 62, 0.4, 5.2); g.stroke(); });
    const kablo = this.kabloNoktalar;
    this.susler = [];
    const sus = (doku, x, y, z, boy, k) => {
      const piv = new THREE.Group(); piv.position.set(x, 7.0, z); this.grup.add(piv);
      const m = new THREE.Mesh(new THREE.PlaneGeometry(boy, boy), new THREE.MeshBasicMaterial({ map: doku, transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
      m.position.y = y - 7.0 - boy / 2; piv.add(m);
      kablo.push(new THREE.Vector3(x, 7.0, z), new THREE.Vector3(x, y, z));
      this.susler.push({ piv, m, k, faz: Math.random() * 6, ipBoy: 7.0 - y });
    };
    sus(yildiz, -6.6, 6.2, -11.2, 1.15, 0);
    sus(halka, 5.0, 6.45, -12.6, 1.0, 1);
    sus(yildiz, -1.5, 6.95, -13.0, 0.7, 3);
    // Kablolar (zincirler + süs ipleri) tek çizgi grubu. Süs ipleri sallanınca güncellenmez (ince, fark edilmez)
    // Folyo balonlar: tek InstancedMesh, matcap ile parlak folyo görünümü (ışıktan bağımsız)
    const matcap = kanvas(128, 128, (g, w) => {
      const gr = g.createRadialGradient(44, 40, 4, 64, 64, 64);
      gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.18, '#d8d8e0'); gr.addColorStop(0.55, '#55556a'); gr.addColorStop(0.85, '#9a9ab0'); gr.addColorStop(1, '#202028');
      g.fillStyle = gr; g.fillRect(0, 0, w, w);
    });
    const bal = [ // x, y, z, r, tema renk no
      [-8.7, 6.55, -12.6, 0.36, 0], [-8.1, 6.9, -13.1, 0.32, 1], [-9.1, 7.15, -12.9, 0.3, 3],
      [8.8, 6.6, -13.0, 0.34, 1], [8.3, 7.0, -13.2, 0.3, 0],
      [-3.9, 6.55, -13.2, 0.26, 2], [3.6, 6.6, -13.2, 0.26, 3],
    ];
    this.balon = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 16, 12), new THREE.MeshMatcapMaterial({ matcap, color: 0xffffff }), bal.length);
    this.balonBilgi = bal.map(([x, y, z, r, k]) => {
      kablo.push(new THREE.Vector3(x, y - r * 1.15, z), new THREE.Vector3(x, Math.max(y - r * 1.15 - 0.9, 5.4), z));
      return { x, y, z, r, k, faz: Math.random() * 6 };
    });
    this.balon.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.grup.add(this.balon);
    this.balonBilgi.forEach((b, i) => this.balon.setColorAt(i, tmpR.setRGB(1, 1, 1)));
    this.balonGuncelle(0, 0);
    const kgeo = new THREE.BufferGeometry().setFromPoints(kablo);
    this.kablo = new THREE.LineSegments(kgeo, new THREE.LineBasicMaterial({ color: 0x2a2a36 })); this.grup.add(this.kablo);
  }

  balonGuncelle(t, s) {
    this.balonBilgi.forEach((b, i) => {
      const a = Math.sin(t * 0.8 + b.faz) * 0.05 + s * Math.sin(t * 7 + b.faz) * 0.35;
      tmpQ.setFromAxisAngle(tmpV.set(1, 0, 0.6).normalize(), a);
      tmpM.compose(tmpS.set(b.x + a * 0.6, b.y + Math.sin(t * 0.6 + b.faz) * 0.04, b.z), tmpQ, tmpV.set(b.r, b.r * 1.15, b.r)); this.balon.setMatrixAt(i, tmpM);
    });
    this.balon.instanceMatrix.needsUpdate = true;
  }

  guncelle(t, dt, vurus, parti, durum, temaRenk) {
    const karanlik = !!durum?.karanlik;
    // sarsıntı: hızlı yükselir, yavaş söner (sönümlü salınım genliği)
    const hedef = Math.min(1, (durum?.sarsinti || 0) * 1.4);
    this.salinim = hedef > this.salinim ? hedef : this.salinim * Math.exp(-dt * 1.2);
    for (const s of this.susler) {
      s.piv.rotation.z = Math.sin(t * 0.9 + s.faz) * 0.05 + this.salinim * Math.sin(t * 6 + s.faz) * 0.35;
      s.piv.rotation.x = Math.cos(t * 0.7 + s.faz) * 0.04 + this.salinim * Math.cos(t * 5 + s.faz) * 0.2;
      s.m.rotation.y = Math.sin(t * 0.35 + s.faz) * 0.75;
      const c = parti ? tmpR.setHSL((t * 0.25 + s.k * 0.3) % 1, 1, 0.6) : tmpR.copy(temaRenk[s.k % 4]);
      s.m.material.color.copy(c).multiplyScalar(karanlik ? 0.05 : 1.15 + vurus * (parti ? 0.6 : 0.25));
      s.m.scale.setScalar(1 + vurus * (parti ? 0.1 : 0.04));
    }
    this.balonGuncelle(t, this.salinim);
    // Balonlar tema renginde folyo (renk 1/30 sn'de bir aşağıda)
    // Kirişlere tema renginde çok hafif neon yansıması
    this.kirisMat.emissive.copy(temaRenk[1]).multiplyScalar(karanlik ? 0 : 0.05 + (parti ? vurus * 0.08 : 0));
    // Ampul renkleri 1/30 sn'de bir (her kare değil)
    if (t - this._renkZaman < 1 / 30 && t >= this._renkZaman) return;
    this._renkZaman = t;
    const kosu = t * 9;
    this.ampulBilgi.forEach((b, i) => {
      let c;
      if (karanlik) c = tmpR.setRGB(0, 0, 0);
      else if (parti) { // koşan ışık: zincir boyunca dalga, tema renkleri sırayla
        const dalga = Math.pow(0.5 + 0.5 * Math.sin(b.k * 0.9 - kosu + b.zi), 4);
        c = tmpR.copy(temaRenk[(b.k + Math.floor(kosu / 6)) % 4]).multiplyScalar(0.35 + dalga * 1.6 + vurus * 0.4);
      } else { // sıcak ampuller + tema rengine hafif dönüş, vuruşla nabız, tek tük titreşme
        c = tmpR.copy(SICAK).lerp(tmpR2.copy(temaRenk[b.k % 4]), b.k % 3 === 0 ? 0.55 : 0.18);
        const titre = 0.9 + 0.1 * Math.sin(t * 2.3 + b.faz);
        c.multiplyScalar((1.1 + vurus * 0.5) * titre);
      }
      this.ampul.setColorAt(i, c);
    });
    this.ampul.instanceColor.needsUpdate = true;
    this.balonBilgi.forEach((b, i) => this.balon.setColorAt(i, karanlik ? tmpR.setRGB(0.05, 0.05, 0.05) : tmpR.copy(temaRenk[b.k % 4]).lerp(tmpR2.setRGB(1, 1, 1), 0.25).multiplyScalar(1.25)));
    this.balon.instanceColor.needsUpdate = true;
  }
}

// ====================================================================================
// HAZER
// ====================================================================================
const HUZME_VS = /* glsl */`
  varying vec2 vUv; varying vec3 vN; varying vec3 vV; varying vec3 vW;
  void main() {
    vUv = uv;
    vec4 dw = modelMatrix * vec4(position, 1.0); vW = dw.xyz;
    vec4 mv = viewMatrix * dw;
    vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz);
    gl_Position = projectionMatrix * mv;
  }`;
const HUZME_FS = /* glsl */`
  uniform vec3 uRenk; uniform float uOpak; uniform float uZaman;
  varying vec2 vUv; varying vec3 vN; varying vec3 vV; varying vec3 vW;
  ${GLSL_GURULTU}
  void main() {
    float s = 1.0 - vUv.y;                                   // 0: kafa, 1: koni ucu
    float yuz = abs(dot(normalize(vN), normalize(vV)));      // kameraya bakan orta dolu, kenarlar yumuşak
    float kenar = pow(yuz, 1.6);
    float boy = smoothstep(0.0, 0.07, s) * (1.0 - 0.8 * s) * (1.0 - 0.6 * smoothstep(0.85, 1.0, s));
    float n = gurultu(vec2(vW.x + vW.z, vW.y) * 0.9 + vec2(uZaman * 0.25, -uZaman * 0.4)) * 0.6
            + gurultu(vec2(vW.x - vW.z, vW.y) * 2.1 - vec2(uZaman * 0.5, uZaman * 0.15)) * 0.4;
    float a = uOpak * boy * kenar * (0.55 + 0.75 * n);
    gl_FragColor = vec4(uRenk, a);
  }`;

const TOZ_VS = /* glsl */`
  attribute vec4 aVeri;   // faz, hız, boyut, parlaklık
  uniform float uZaman, uEkranH, uBos, uKonOpak;
  uniform vec3 uKonPoz[6]; uniform vec3 uKonYon[6]; uniform vec3 uKonRenk[6];
  varying vec3 vRenk;
  void main() {
    float f = aVeri.x, h = aVeri.y;
    vec3 p = position;
    p.x += sin(uZaman * 0.13 * h + f) * 0.7 + sin(uZaman * 0.31 * h + f * 2.3) * 0.15;
    p.z += cos(uZaman * 0.11 * h + f * 0.7) * 0.7;
    p.y = 0.4 + mod(p.y - 0.4 + uZaman * 0.06 * h + sin(uZaman * 0.2 + f) * 0.2, 6.0);
    vec3 isik = vec3(0.0);
    for (int i = 0; i < 6; i++) {
      vec3 v = p - uKonPoz[i]; float boy = dot(v, uKonYon[i]);
      if (boy > 0.2 && boy < 9.0) {
        float r = length(v - uKonYon[i] * boy), R = 1.1 * boy / 9.0;
        isik += uKonRenk[i] * (1.0 - smoothstep(R * 0.35, R, r)) * (1.0 - boy / 11.0);
      }
    }
    float uc = smoothstep(0.4, 0.9, p.y) * (1.0 - smoothstep(5.8, 6.3, p.y));  // tepede/dipte sönerek döngüye girer
    vRenk = (isik * uKonOpak + vec3(uBos)) * aVeri.w * uc;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = max(1.5, aVeri.z * uEkranH * 0.5 * projectionMatrix[1][1] / -mv.z);
  }`;
const TOZ_FS = /* glsl */`
  varying vec3 vRenk;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    float a = smoothstep(0.5, 0.0, d);
    gl_FragColor = vec4(vRenk, a);
  }`;

const SIS_VS = /* glsl */`
  varying vec2 vUv; varying vec3 vW;
  void main() { vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
const SIS_FS = /* glsl */`
  uniform vec3 uRenk; uniform float uOpak, uZaman, uKat;
  varying vec2 vUv; varying vec3 vW;
  ${GLSL_GURULTU}
  void main() {
    vec2 p = vW.xz + uKat * 7.3;
    float n = gurultu(p * 0.28 + vec2(uZaman * 0.05, uZaman * 0.032)) * 0.62 + gurultu(p * 0.75 - vec2(uZaman * 0.07, -uZaman * 0.045)) * 0.38;
    n = smoothstep(0.3, 0.85, n);
    vec2 q = abs(vUv * 2.0 - 1.0);
    float kenar = (1.0 - smoothstep(0.72, 1.0, q.x)) * (1.0 - smoothstep(0.7, 1.0, q.y));
    // oyun alanının ortası (temizlikçinin dolaştığı yer) daha seyrek; duvar dipleri ve DJ tarafı daha yoğun
    float duvar = smoothstep(6.0, 9.5, abs(vW.x));
    float dj = smoothstep(-5.0, -12.5, vW.z);
    float a = uOpak * n * kenar * (0.12 + 0.88 * max(duvar, dj));
    gl_FragColor = vec4(uRenk, a);
  }`;

export class Hazer {
  constructor(sahne, kulup, { yogunluk = 1, toz = 300, yerSisi = true } = {}) {
    this.kulup = kulup; this.yogunluk = yogunluk;
    this.zaman = { value: 0 };
    this.huzmeMatlar = [];
    // Hüzmenin yere değdiği yer: additive ışık lekesi (gobo), tek InstancedMesh
    const goboDoku = kanvas(128, 128, (g, w) => {
      const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
      gr.addColorStop(0, 'rgba(255,255,255,.9)'); gr.addColorStop(0.45, 'rgba(255,255,255,.55)'); gr.addColorStop(0.7, 'rgba(255,255,255,.75)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr; g.fillRect(0, 0, w, w);
      g.globalCompositeOperation = 'destination-out'; g.fillStyle = 'rgba(0,0,0,.55)';
      for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3; g.beginPath(); g.arc(64 + Math.cos(a) * 26, 64 + Math.sin(a) * 26, 9, 0, 6.29); g.fill(); }
    });
    const ggeo = new THREE.CircleGeometry(1, 32); ggeo.rotateX(-Math.PI / 2);
    this.gobo = new THREE.InstancedMesh(ggeo, new THREE.MeshBasicMaterial({ map: goboDoku, transparent: true, opacity: 0.4, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }), 6);
    for (let i = 0; i < 6; i++) this.gobo.setColorAt(i, tmpR.setRGB(0, 0, 0));
    this.gobo.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.gobo.frustumCulled = false;
    this.gobo.layers.set(1); this.gobo.renderOrder = 4; sahne.add(this.gobo);

    // Toz zerreleri: tüm hareket GPU'da
    const n = Math.max(0, toz | 0);
    if (n) {
      const poz = new Float32Array(n * 3), veri = new Float32Array(n * 4);
      for (let i = 0; i < n; i++) {
        poz.set([-9 + Math.random() * 18, 0.4 + Math.random() * 6, -13 + Math.random() * 21], i * 3);
        veri.set([Math.random() * 6.28, 0.5 + Math.random(), 0.025 + Math.random() * 0.035, 0.6 + Math.random() * 0.6], i * 4);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(poz, 3)); g.setAttribute('aVeri', new THREE.BufferAttribute(veri, 4));
      this.konPoz = Array.from({ length: 6 }, () => new THREE.Vector3(0, -50, 0));
      this.konYon = Array.from({ length: 6 }, () => new THREE.Vector3(0, -1, 0));
      this.konRenk = Array.from({ length: 6 }, () => new THREE.Color());
      this.tozMat = new THREE.ShaderMaterial({
        vertexShader: TOZ_VS, fragmentShader: TOZ_FS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
        uniforms: { uZaman: this.zaman, uEkranH: { value: 960 }, uBos: { value: 0.05 }, uKonOpak: { value: 1 }, uKonPoz: { value: this.konPoz }, uKonYon: { value: this.konYon }, uKonRenk: { value: this.konRenk } },
      });
      this.toz = new THREE.Points(g, this.tozMat); this.toz.frustumCulled = false; this.toz.layers.set(1); this.toz.renderOrder = 6;
      const boyut = new THREE.Vector2();
      this.toz.onBeforeRender = (r) => { r.getDrawingBufferSize(boyut); this.tozMat.uniforms.uEkranH.value = boyut.y; };
      sahne.add(this.toz);
    }

    // Yer sisi: zemine paralel 2 büyük düzlem, kayan gürültü. Yansımaya girmez (katman 1)
    this.sisler = [];
    if (yerSisi) for (const [y, kat] of [[0.35, 0], [0.8, 1]]) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(20, 25), new THREE.ShaderMaterial({
        vertexShader: SIS_VS, fragmentShader: SIS_FS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
        uniforms: { uZaman: this.zaman, uKat: { value: kat }, uOpak: { value: 0.1 }, uRenk: { value: new THREE.Color(0x8060ff) } },
      }));
      m.rotation.x = -Math.PI / 2; m.position.set(0, y, -1.5); m.layers.set(1); m.renderOrder = 3; sahne.add(m); this.sisler.push(m);
    }
  }

  // Kulübün hareketli kafaları için hüzme malzemesi (hepsi aynı programı paylaşır). .color doğrudan uniform'a bağlı
  huzmeMalzeme(renk) {
    const m = new THREE.ShaderMaterial({
      vertexShader: HUZME_VS, fragmentShader: HUZME_FS, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
      uniforms: { uRenk: { value: new THREE.Color(renk) }, uOpak: { value: 0.16 }, uZaman: this.zaman },
    });
    m.color = m.uniforms.uRenk.value; this.huzmeMatlar.push(m);
    return m;
  }
  // Hüzme opaklığı (normal ~0.16, partide ~0.3)
  opak(parti, vurus) { return ((parti ? 0.3 : 0.16) + vurus * (parti ? 0.08 : 0.03)) * this.yogunluk; }

  guncelle(t, dt, vurus, parti, durum, huzmeler, temaRenk, temaHue) {
    this.zaman.value = t;
    const karanlik = !!durum?.karanlik;
    huzmeler.forEach((h, i) => {
      const u = h.mat.uniforms; if (!u) return;
      u.uOpak.value = karanlik ? 0 : h.mat.opacity * (h.carpan ?? 1);
      // yerdeki ışık lekesi
      const yon = tmpV.copy(ASAGI).applyQuaternion(h.piv.quaternion), p = h.piv.position;
      const mesafe = -yon.y > 0.25 ? (p.y - 0.03) / -yon.y : 99;
      const guc = karanlik ? 0 : (1 - THREE.MathUtils.smoothstep(mesafe, 7.5, 9.5)) * (parti ? 0.8 : 0.6) * this.yogunluk * (h.carpan ?? 1);
      const r = 1.1 * Math.min(mesafe, 9) / 9;
      tmpS.set(p.x + yon.x * mesafe, 0.03, p.z + yon.z * mesafe);
      tmpQ.setFromAxisAngle(YUKARI, Math.atan2(yon.x, yon.z)); // eğik hüzmede leke hüzme yönünde uzar
      tmpM.compose(tmpS, tmpQ, tmpOlcek.set(r, 1, r * (1 + (1 + yon.y) * 1.2)));
      this.gobo.setMatrixAt(i, tmpM);
      this.gobo.setColorAt(i, tmpR.copy(h.mat.color).multiplyScalar(guc));
      if (this.toz) { this.konPoz[i].copy(p); this.konYon[i].copy(yon); this.konRenk[i].copy(h.mat.color).multiplyScalar(karanlik ? 0 : h.carpan ?? 1); }
    });
    this.gobo.instanceMatrix.needsUpdate = true; this.gobo.instanceColor.needsUpdate = true;
    if (this.toz) {
      this.tozMat.uniforms.uKonOpak.value = karanlik ? 0 : (parti ? 1.6 : 1.0) * this.yogunluk;
      this.tozMat.uniforms.uBos.value = karanlik ? 0.02 : 0.05;
    }
    for (const s of this.sisler) {
      const u = s.material.uniforms;
      // partide pist ışıklarının rengini alır (tek doygun renk; karışık renkler sisi gri/çamur gösterir)
      if (parti) u.uRenk.value.setHSL((temaHue + t * 0.1) % 1, 1, 0.45);
      else u.uRenk.value.copy(temaRenk[2]).lerp(tmpR.setRGB(0.5, 0.5, 0.65), 0.3);
      u.uOpak.value = karanlik ? 0.01 : ((parti ? 0.14 : 0.11) + vurus * 0.02) * this.yogunluk;
    }
  }
}
