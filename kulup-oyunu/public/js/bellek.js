// Bellek yönetimi: sahneden kaldırılan objelerin GPU kaynaklarını serbest bırakır.
// Paylaşılan (önbellekteki) geometri/malzeme/dokular userData.kalici = true ile işaretlenir ve atlanır.

export function kalici(x) { if (x) x.userData.kalici = true; return x; }

function malzemeBirak(m) {
  if (!m || m.userData?.kalici) return;
  for (const k of ['map', 'emissiveMap', 'alphaMap', 'normalMap', 'roughnessMap']) {
    const d = m[k];
    if (d && !d.userData?.kalici) d.dispose();
  }
  m.dispose();
}

export function serbestBirak(obj) {
  if (!obj) return;
  obj.removeFromParent();
  const iskelet = new Set();
  obj.traverse(o => {
    if (o.geometry && !o.geometry.userData?.kalici) o.geometry.dispose();
    if (o.isSkinnedMesh && o.skeleton && !iskelet.has(o.skeleton)) { iskelet.add(o.skeleton); o.skeleton.dispose(); } // kemik dokusu (GPU)
    if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach(malzemeBirak);
  });
}
