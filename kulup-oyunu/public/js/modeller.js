// 3D modeller (Kenney + Quaternius, CC0) — bir kere yüklenir, kopyalanarak kullanılır.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { kalici } from './bellek.js';

export const KARAKTERLER = ['mini_male_a', 'mini_male_b', 'mini_male_c', 'mini_male_d', 'mini_male_e', 'mini_male_f',
  'mini_female_a', 'mini_female_b', 'mini_female_c', 'mini_female_d', 'mini_female_e', 'mini_female_f'];
const DIGER = ['garbage_truck', 'donut', 'cake'];

const yuklenen = {};

export async function modelleriYukle() {
  const l = new GLTFLoader(); l.setMeshoptDecoder(MeshoptDecoder);
  await Promise.all([...KARAKTERLER, ...DIGER].map(async ad => {
    try {
      const g = await l.loadAsync(`/modeller/${ad}.glb`);
      g.scene.traverse(o => {
        if (o.isMesh) {
          o.castShadow = true; o.receiveShadow = true;
          kalici(o.geometry);
          for (const m of [].concat(o.material)) { kalici(m); if (m.map) kalici(m.map); }
        }
      });
      yuklenen[ad] = g;
    } catch (e) { console.warn('Model yüklenemedi:', ad, e); }
  }));
}

export function var_(ad) { return !!yuklenen[ad]; }

// Statik model kopyası, istenen boyuta ölçekli. eksen: 'y' (yükseklik) veya 'max'
export function nesne(ad, boyut, eksen = 'max') {
  const g = yuklenen[ad]; if (!g) return null;
  const kopya = g.scene.clone(true);
  const kutu = new THREE.Box3().setFromObject(kopya), b = kutu.getSize(new THREE.Vector3());
  const olcek = boyut / (eksen === 'y' ? b.y : Math.max(b.x, b.y, b.z));
  kopya.scale.setScalar(olcek);
  const kok = new THREE.Group(); kok.add(kopya);
  kopya.position.y = -kutu.min.y * olcek;
  return kok;
}

const ALT = /^(root|leg-)/, UST = /^(torso|arm-|head)/;
function suz(clip, re, ad) { return new THREE.AnimationClip(ad, clip.duration, clip.tracks.filter(t => re.test(t.name.split('.')[0]))); }

// Animasyonlu Kenney karakteri
export function karakter(ad, { boy = 1.9 } = {}) {
  const g = yuklenen[ad]; if (!g) return null;
  const sahne = SkeletonUtils.clone(g.scene);
  const kutu = new THREE.Box3().setFromObject(sahne), b = kutu.getSize(new THREE.Vector3());
  const olcek = boy / b.y;
  const kok = new THREE.Group(), govde = new THREE.Group();
  kok.add(govde); govde.add(sahne); sahne.scale.setScalar(olcek); sahne.position.y = -kutu.min.y * olcek;
  const kemik = {}; sahne.traverse(o => { if (o.name) kemik[o.name] = o; });
  const mixer = new THREE.AnimationMixer(sahne);
  const klip = Object.fromEntries(g.animations.map(a => [a.name, a]));
  const eylem = (c) => { const a = mixer.clipAction(c); a.enabled = true; return a; };
  const e = {
    idle: eylem(klip.idle), walk: eylem(klip.walk), sprint: eylem(klip.sprint),
    idleAlt: eylem(suz(klip.idle, ALT, 'idleAlt')), walkAlt: eylem(suz(klip.walk, ALT, 'walkAlt')), sprintAlt: eylem(suz(klip.sprint, ALT, 'sprintAlt')),
    tutUst: eylem(suz(klip['holding-both'], UST, 'tutUst')),
    dans: ['emote-yes', 'jump', 'interact-left', 'interact-right', 'pick-up', 'emote-no'].filter(n => klip[n]).map(n => eylem(klip[n])),
    alkis: klip['emote-yes'] ? eylem(klip['emote-yes']) : null,
    otur: klip.sit ? eylem(klip.sit) : null,
  };
  return { kok, govde, sahne, kemik, mixer, e, olcek, ad, kenney: true, kafaUst: kutu.max.y * olcek };
}

// Animasyon durum makinesi
export class AnimKontrol {
  constructor(m, { aletli = false } = {}) {
    this.m = m; this.aletli = aletli; this.aktifAlt = null; this.aktifTam = null; this.dansSayac = 0; this.dansAktif = null;
    if (aletli) { m.e.tutUst.play(); this.gec('idleAlt'); } else this.gecTam(m.e.idle);
    m.mixer.update(Math.random() * 2);
  }
  gec(ad, sure = 0.25) {
    const a = this.m.e[ad]; if (this.aktifAlt === a) return;
    a.reset().fadeIn(sure).play(); if (this.aktifAlt) this.aktifAlt.fadeOut(sure);
    this.aktifAlt = a;
  }
  gecTam(a, sure = 0.25) {
    if (this.aktifTam === a) return;
    a.reset().fadeIn(sure).play(); if (this.aktifTam) this.aktifTam.fadeOut(sure);
    this.aktifTam = a;
  }
  guncelle(dt, { yuruyor, hizli, dans, hiz = 1 }) {
    const e = this.m.e;
    if (dans) {
      if (this.aletli && this.aktifAlt) { this.aktifAlt.fadeOut(0.2); this.aktifAlt = null; e.tutUst.fadeOut(0.2); this.tutKapali = true; }
      this.dansSayac -= dt;
      if (this.dansSayac <= 0 || !this.aktifTam || this.aktifTam === e.idle || this.aktifTam === e.walk) {
        this.dansSayac = 0.9 + Math.random() * 1.2;
        this.gecTam(e.dans[Math.floor(Math.random() * e.dans.length)], 0.2);
      }
    } else if (this.aletli) {
      if (this.tutKapali) { e.tutUst.reset().fadeIn(0.2).play(); this.tutKapali = false; if (this.aktifTam) { this.aktifTam.fadeOut(0.2); this.aktifTam = null; } }
      this.gec(yuruyor ? (hizli ? 'sprintAlt' : 'walkAlt') : 'idleAlt');
    } else {
      this.gecTam(yuruyor ? (hizli ? e.sprint : e.walk) : e.idle);
    }
    this.m.mixer.update(dt * hiz);
  }
}
