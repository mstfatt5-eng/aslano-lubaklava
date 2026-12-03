// Ses: kayıtlı konuşmalar (öncelik kuyruğu), sentez kulüp müziği ve efektler.
// Müzik tamamen kod ile üretilir — telif sorunu yok.

export class Ses {
  constructor(ayar, altyaziGoster) {
    this.ayar = ayar.konusma || {};
    this.altyaziGoster = altyaziGoster;
    this.kayitlar = {};       // kod -> {metin, dosya}
    this.gruplar = {};        // grup -> [kod]
    this.sonKullanilan = {};  // grup -> kod
    this.kuyruk = [];
    this.konusuyor = false;
    this.sonKonusmaBitis = performance.now();
    this.ctx = null;
    this.muzikKazanc = null;
    this.parti = false;
  }

  async yukle() {
    try {
      const r = await fetch('/ses-listesi');
      this.kayitlar = await r.json();
    } catch { this.kayitlar = {}; }
    this.gruplar = {};
    for (const kod of Object.keys(this.kayitlar)) {
      const grup = kod.replace(/_\d+$/, '');
      (this.gruplar[grup] ||= []).push(kod);
    }
  }

  // ---------- WebAudio ----------
  baslatCtx() {
    if (this.ctx) return this.ctx;
    const AC = window.AudioContext || window.webkitAudioContext;
    this.ctx = new AC();
    this.ana = this.ctx.createGain(); this.ana.gain.value = 1; this.ana.connect(this.ctx.destination);
    this.muzikKazanc = this.ctx.createGain(); this.muzikKazanc.gain.value = this.ayar.muzikSesi ?? 0.35;
    this.muzikKazanc.connect(this.ana);
    this.efektKazanc = this.ctx.createGain(); this.efektKazanc.gain.value = 0.6; this.efektKazanc.connect(this.ana);
    // gürültü tamponu
    const n = this.ctx.sampleRate;
    this.gurultu = this.ctx.createBuffer(1, n, n);
    const d = this.gurultu.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    this.muzikBaslat();
    return this.ctx;
  }

  askida() { return !this.ctx || this.ctx.state !== 'running'; }
  async devam() { this.baslatCtx(); try { await this.ctx.resume(); } catch {} }

  muzikBaslat() {
    const ctx = this.ctx;
    const bpm = 124, adim = 60 / bpm / 4; // 16'lık
    let sonraki = ctx.currentTime + 0.1, sayac = 0;
    // Akor dizisi (Am - F - C - G) bas notaları
    const baslar = [45, 41, 48, 43];
    const akorlar = [[57, 60, 64], [53, 57, 60], [55, 60, 64], [55, 59, 62]];
    const mtof = m => 440 * Math.pow(2, (m - 69) / 12);
    const zamanla = () => {
      while (sonraki < ctx.currentTime + 0.25) {
        const s = sayac % 16, olcu = Math.floor(sayac / 16) % 4;
        const parti = this.parti;
        if (s % 4 === 0) this.davul(sonraki);
        if (s % 4 === 2) this.hihat(sonraki, parti ? 0.16 : 0.1, 0.05);
        if (parti && s % 2 === 1) this.hihat(sonraki, 0.05, 0.02);
        if (s === 4 || s === 12) this.clap(sonraki, parti ? 0.22 : 0.12);
        if (s % 4 === 2 || (parti && s % 4 === 3)) this.bas(sonraki, mtof(baslar[olcu]), adim * 1.6);
        if (s === 0) this.ped(sonraki, akorlar[olcu].map(mtof), adim * 16);
        if (parti && (s === 6 || s === 14 || s === 10)) this.arp(sonraki, mtof(akorlar[olcu][(s / 2) % 3 | 0] + 12), adim);
        sonraki += adim; sayac++;
      }
    };
    setInterval(zamanla, 60);
  }

  davul(t) {
    const c = this.ctx, o = c.createOscillator(), g = c.createGain();
    o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.12);
    g.gain.setValueAtTime(0.9, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
    o.connect(g); g.connect(this.muzikKazanc); o.start(t); o.stop(t + 0.32);
  }
  hihat(t, v, sure) {
    const c = this.ctx, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.gurultu; f.type = 'highpass'; f.frequency.value = 8000;
    g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.001, t + sure);
    s.connect(f); f.connect(g); g.connect(this.muzikKazanc); s.start(t, Math.random() * 0.5); s.stop(t + sure + 0.01);
  }
  clap(t, v) {
    const c = this.ctx, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.gurultu; f.type = 'bandpass'; f.frequency.value = 1500; f.Q.value = 0.8;
    g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
    s.connect(f); f.connect(g); g.connect(this.muzikKazanc); s.start(t, Math.random() * 0.5); s.stop(t + 0.2);
  }
  bas(t, frek, sure) {
    const c = this.ctx, o = c.createOscillator(), f = c.createBiquadFilter(), g = c.createGain();
    o.type = 'sawtooth'; o.frequency.value = frek; f.type = 'lowpass'; f.frequency.setValueAtTime(this.parti ? 900 : 500, t);
    f.frequency.exponentialRampToValueAtTime(120, t + sure);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.32, t + 0.01); g.gain.exponentialRampToValueAtTime(0.001, t + sure);
    o.connect(f); f.connect(g); g.connect(this.muzikKazanc); o.start(t); o.stop(t + sure + 0.02);
  }
  ped(t, frekler, sure) {
    const c = this.ctx, f = c.createBiquadFilter(), g = c.createGain();
    f.type = 'lowpass'; f.frequency.value = this.parti ? 2200 : 1100;
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.05, t + 0.4); g.gain.linearRampToValueAtTime(0.0001, t + sure);
    f.connect(g); g.connect(this.muzikKazanc);
    for (const fr of frekler) for (const dt of [-6, 6]) {
      const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = fr; o.detune.value = dt;
      o.connect(f); o.start(t); o.stop(t + sure + 0.05);
    }
  }
  arp(t, frek, sure) {
    const c = this.ctx, o = c.createOscillator(), g = c.createGain();
    o.type = 'square'; o.frequency.value = frek;
    g.gain.setValueAtTime(0.05, t); g.gain.exponentialRampToValueAtTime(0.001, t + sure * 1.5);
    o.connect(g); g.connect(this.muzikKazanc); o.start(t); o.stop(t + sure * 1.6);
  }

  setParti(p) {
    this.parti = p;
    if (!this.muzikKazanc) return;
    const hedef = (this.ayar.muzikSesi ?? 0.35) * (p ? 1.5 : 1);
    this.muzikKazanc.gain.setTargetAtTime(this.konusuyor ? hedef * 0.35 : hedef, this.ctx.currentTime, 0.3);
  }
  sustur(evet) {
    if (!this.muzikKazanc) return;
    const temel = (this.ayar.muzikSesi ?? 0.35) * (this.parti ? 1.5 : 1);
    this.muzikKazanc.gain.setTargetAtTime(evet ? temel * 0.35 : temel, this.ctx.currentTime, 0.15);
  }

  // ---------- Efektler ----------
  efekt(tur) {
    if (this.askida()) return;
    const c = this.ctx, t = c.currentTime;
    const gurultu = (sure, frek, tip, v, q = 1) => {
      const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
      s.buffer = this.gurultu; f.type = tip; f.frequency.value = frek; f.Q.value = q;
      g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.001, t + sure);
      s.connect(f); f.connect(g); g.connect(this.efektKazanc); s.start(t, Math.random() * 0.4); s.stop(t + sure);
      return f;
    };
    const ton = (frek, sure, tip = 'sine', v = 0.3, bitis = null) => {
      const o = c.createOscillator(), g = c.createGain(); o.type = tip; o.frequency.setValueAtTime(frek, t);
      if (bitis) o.frequency.exponentialRampToValueAtTime(bitis, t + sure);
      g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.001, t + sure);
      o.connect(g); g.connect(this.efektKazanc); o.start(t); o.stop(t + sure);
    };
    switch (tur) {
      case 'canavar': { // gürleme
        ton(110, 1.3, 'sawtooth', 0.22, 55); ton(165, 1.1, 'square', 0.08, 70);
        const f = gurultu(1.3, 500, 'lowpass', 0.7, 4); f.frequency.exponentialRampToValueAtTime(120, t + 1.3); break; }
      case 'canavarOl': gurultu(1.8, 300, 'lowpass', 1.2); ton(60, 1.4, 'sine', 0.6, 30);
        [523, 659, 784, 1047, 1319].forEach((f, i) => setTimeout(() => this.efektTon(f), 300 + i * 110)); break;
      case 'ates': { const f = gurultu(1.1, 400, 'lowpass', 0.9); f.frequency.exponentialRampToValueAtTime(2500, t + 0.3); break; }
      case 'tukur': ton(320, 0.3, 'sine', 0.35, 110); gurultu(0.25, 1200, 'bandpass', 0.4, 3); break;
      case 'vur': ton(200, 0.12, 'square', 0.15, 80); gurultu(0.12, 2500, 'bandpass', 0.35, 2); break;
      case 'splat': gurultu(0.35, 600, 'lowpass', 0.8); ton(180, 0.2, 'sine', 0.5, 60); break;
      case 'su': { const f = gurultu(1.6, 900, 'lowpass', 0.6); f.frequency.exponentialRampToValueAtTime(300, t + 1.6); break; }
      case 'pop': ton(500, 0.12, 'triangle', 0.3, 1400); gurultu(0.1, 3000, 'highpass', 0.2); break;
      case 'yardim': [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => this.efektTon(f), i * 90)); break;
      case 'korna': { const o = c.createOscillator(), o2 = c.createOscillator(), g = c.createGain();
        o.type = 'square'; o2.type = 'square'; o.frequency.value = 311; o2.frequency.value = 370;
        g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.18, t + 0.03); g.gain.setValueAtTime(0.18, t + 0.9); g.gain.linearRampToValueAtTime(0.0001, t + 1);
        o.connect(g); o2.connect(g); g.connect(this.efektKazanc); o.start(t); o2.start(t); o.stop(t + 1); o2.stop(t + 1); break; }
      case 'gurultu': gurultu(1.2, 200, 'lowpass', 1.0); ton(70, 1.0, 'sawtooth', 0.25, 35); break;
      case 'parlama': ton(1568, 0.25, 'sine', 0.12); setTimeout(() => this.efektTon(2093, 0.1), 80); break;
      case 'temizle': gurultu(0.12, 2500, 'bandpass', 0.06, 2); break;
      case 'ding': ton(880, 0.5, 'sine', 0.25); setTimeout(() => this.efektTon(1320, 0.2), 120); break;
    }
  }
  efektTon(f, v = 0.18) {
    if (this.askida()) return;
    const c = this.ctx, t = c.currentTime, o = c.createOscillator(), g = c.createGain();
    o.type = 'triangle'; o.frequency.value = f; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
    o.connect(g); g.connect(this.efektKazanc); o.start(t); o.stop(t + 0.3);
  }

  // ---------- Konuşma kuyruğu ----------
  // grup: 'icki', 'hosgeldin' ... ; oncelik: büyük daha önemli
  konus(grup, oncelik = 1, omur = 10) {
    const kodlar = this.gruplar[grup];
    if (!kodlar || !kodlar.length) return false;
    const simdi = performance.now();
    // Aynı gruptan bekleyen varsa ekleme
    if (this.kuyruk.some(k => k.grup === grup)) return false;
    this.kuyruk.push({ grup, oncelik, son: simdi + omur * 1000 });
    this.kuyruk.sort((a, b) => b.oncelik - a.oncelik);
    if (this.kuyruk.length > 3) this.kuyruk.length = 3;
    this.siradaki();
    return true;
  }

  bosMu() { return !this.konusuyor && this.kuyruk.length === 0; }
  sessizlikSn() { return this.konusuyor ? 0 : (performance.now() - this.sonKonusmaBitis) / 1000; }

  siradaki() {
    if (this.konusuyor) return;
    const simdi = performance.now();
    this.kuyruk = this.kuyruk.filter(k => k.son > simdi);
    const is = this.kuyruk.shift();
    if (!is) return;
    const kodlar = this.gruplar[is.grup];
    let secenek = kodlar.filter(k => k !== this.sonKullanilan[is.grup]);
    if (!secenek.length) secenek = kodlar;
    const kod = secenek[Math.floor(Math.random() * secenek.length)];
    this.sonKullanilan[is.grup] = kod;
    const kayit = this.kayitlar[kod] || {};
    const metin = kayit.metin || '';
    this.konusuyor = true;
    this.sustur(true);

    const bitir = () => {
      if (!this.konusuyor) return;
      this.konusuyor = false;
      this.sonKonusmaBitis = performance.now();
      this.sustur(false);
      this.altyaziGoster(null);
      setTimeout(() => this.siradaki(), 350);
    };

    if (kayit.dosya && !this.askida()) {
      const a = new Audio(kayit.dosya);
      a.volume = this.ayar.konusmaSesi ?? 1;
      let sure = Math.max(2, metin.length * 0.065);
      a.addEventListener('loadedmetadata', () => { if (isFinite(a.duration)) { sure = a.duration; this.altyaziGoster(metin, sure); } });
      a.addEventListener('ended', bitir);
      a.addEventListener('error', () => { this.altyaziGoster(metin, sure); setTimeout(bitir, sure * 1000); });
      a.play().catch(() => { this.altyaziGoster(metin, sure); setTimeout(bitir, sure * 1000); });
      this.altyaziGoster(metin, sure);
      setTimeout(bitir, 15000); // güvenlik
    } else {
      const sure = Math.max(2.2, metin.length * 0.07);
      this.altyaziGoster(metin, sure);
      setTimeout(bitir, sure * 1000 + 300);
    }
  }
}
