// Parçacıklar ve hediye efektleri
import * as THREE from 'three';

export class Parcaciklar {
  constructor(sahne, n = 4000) {
    this.n = n; this.i = 0;
    this.poz = new Float32Array(n * 3).fill(-100);
    this.renk = new Float32Array(n * 3);
    this.hiz = new Float32Array(n * 3);
    this.omur = new Float32Array(n); this.yercekimi = new Float32Array(n);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.poz, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('color', new THREE.BufferAttribute(this.renk, 3).setUsage(THREE.DynamicDrawUsage));
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const x = c.getContext('2d'), gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.4, 'rgba(255,255,255,.8)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
    this.mat = new THREE.PointsMaterial({ size: 0.22, map: new THREE.CanvasTexture(c), vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
    this.noktalar = new THREE.Points(g, this.mat); this.noktalar.frustumCulled = false;
    sahne.add(this.noktalar);
    this.g = g;
  }
  yay(x, y, z, vx, vy, vz, renk, omur = 1, yercekimi = 9) {
    const i = this.i; this.i = (this.i + 1) % this.n;
    this.poz[i * 3] = x; this.poz[i * 3 + 1] = y; this.poz[i * 3 + 2] = z;
    this.hiz[i * 3] = vx; this.hiz[i * 3 + 1] = vy; this.hiz[i * 3 + 2] = vz;
    this.renk[i * 3] = renk.r; this.renk[i * 3 + 1] = renk.g; this.renk[i * 3 + 2] = renk.b;
    this.omur[i] = omur; this.yercekimi[i] = yercekimi;
  }
  patlama(x, y, z, renk, adet = 30, guc = 4, omur = 0.9, yercekimi = 9) {
    const c = new THREE.Color(renk);
    for (let k = 0; k < adet; k++) {
      const a = Math.random() * Math.PI * 2, u = Math.random() * guc;
      this.yay(x, y, z, Math.cos(a) * u, Math.random() * guc * 1.2, Math.sin(a) * u, c, omur * (0.6 + Math.random() * 0.6), yercekimi);
    }
  }
  guncelle(dt) {
    for (let i = 0; i < this.n; i++) {
      if (this.omur[i] <= 0) continue;
      this.omur[i] -= dt;
      if (this.omur[i] <= 0) { this.poz[i * 3 + 1] = -100; continue; }
      this.hiz[i * 3 + 1] -= this.yercekimi[i] * dt;
      this.poz[i * 3] += this.hiz[i * 3] * dt; this.poz[i * 3 + 1] += this.hiz[i * 3 + 1] * dt; this.poz[i * 3 + 2] += this.hiz[i * 3 + 2] * dt;
      if (this.poz[i * 3 + 1] < 0.05) { this.poz[i * 3 + 1] = 0.05; this.hiz[i * 3 + 1] *= -0.3; this.hiz[i * 3] *= 0.6; this.hiz[i * 3 + 2] *= 0.6; }
    }
    this.g.attributes.position.needsUpdate = true; this.g.attributes.color.needsUpdate = true;
  }
}

// Kenney çöp kamyonu (varsa) — ön tarafı +z'ye bakacak şekilde
export function kenneyKamyon(nesneFn) {
  const dis = nesneFn('garbage_truck', 7.2, 'max'); if (!dis) return null;
  const ic = dis.children[0]; const dugum = {}; ic.traverse(o => { if (o.name) dugum[o.name] = o; });
  dis.updateMatrixWorld(true);
  const on = new THREE.Vector3(), arka = new THREE.Vector3();
  dugum['wheel-front-left']?.getWorldPosition(on); dugum['wheel-back-left']?.getWorldPosition(arka);
  const kok = new THREE.Group(); kok.add(dis);
  dis.rotation.y = Math.atan2(on.x - arka.x, on.z - arka.z); // önü +z
  const tekerler = ['wheel-front-left', 'wheel-front-right', 'wheel-back-left', 'wheel-back-right'].map(n => dugum[n]).filter(Boolean);
  const tepe = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.18, 0.3), new THREE.MeshBasicMaterial({ color: 0xff8a00, toneMapped: false }));
  const b = new THREE.Box3().setFromObject(kok); tepe.position.set(0, b.max.y + 0.08, 0); kok.add(tepe);
  const kol = dugum.arm || new THREE.Object3D();
  return { kok, damper: kol, kolBas: kol.rotation.clone(), tekerler, tepe, kenney: true };
}

// Çöp kamyonu modeli (yedek)
export function kamyonModel() {
  const std = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.5, ...o });
  const kok = new THREE.Group();
  const kutu = (w, h, d, m, x, y, z, p = kok) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); b.castShadow = true; p.add(b); return b; };
  // Kabin (önde, +z)
  kutu(2.5, 1.9, 1.9, std(0x1f9e4a), 0, 1.55, 2.6);
  kutu(2.3, 0.8, 0.05, std(0x88ccff, { metalness: 0.8, roughness: 0.1, emissive: 0x112233 }), 0, 2.05, 3.56);
  kutu(2.6, 0.5, 6.4, std(0x222222, { metalness: 0.6 }), 0, 0.6, 0.4);
  for (const x of [-0.9, 0.9]) { const f = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.2, 0.05), new THREE.MeshBasicMaterial({ color: 0xffffcc, toneMapped: false })); f.position.set(x, 1.1, 3.56); kok.add(f); }
  // Damper (arkada, -z) — menteşe arka uçta
  const damper = new THREE.Group(); damper.position.set(0, 0.85, -2.6); kok.add(damper);
  const dm = std(0x23b856, { roughness: 0.4 });
  kutu(2.6, 0.15, 4.4, dm, 0, 0.1, 2.2, damper); kutu(0.12, 1.8, 4.4, dm, -1.25, 1, 2.2, damper); kutu(0.12, 1.8, 4.4, dm, 1.25, 1, 2.2, damper);
  kutu(2.6, 1.8, 0.12, dm, 0, 1, 4.35, damper);
  // Yük: çöp poşetleri
  for (let i = 0; i < 9; i++) { const p = new THREE.Mesh(new THREE.SphereGeometry(0.45, 10, 8), std(0x111115, { roughness: 0.3, metalness: 0.3 })); p.position.set(-0.7 + (i % 3) * 0.7, 1.1 + Math.random() * 0.4, 0.8 + Math.floor(i / 3) * 1.3); p.castShadow = true; damper.add(p); }
  for (const x of [-1.32, 1.32]) { const serit = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.16, 4.3), new THREE.MeshBasicMaterial({ color: 0xffe94a, toneMapped: false })); serit.position.set(x, 1.5, 2.2); damper.add(serit); }
  const tekerler = [];
  for (const [x, z] of [[-1.25, 2.4], [1.25, 2.4], [-1.25, -1.2], [1.25, -1.2], [-1.25, -2.4], [1.25, -2.4]]) {
    const t = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.4, 16), std(0x111111)); t.rotation.z = Math.PI / 2; t.position.set(x, 0.55, z); t.castShadow = true; kok.add(t); tekerler.push(t);
  }
  const tepe = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.15, 0.3), new THREE.MeshBasicMaterial({ color: 0xff8a00, toneMapped: false })); tepe.position.set(0, 2.6, 2.6); kok.add(tepe);
  return { kok, damper, tekerler, tepe };
}
