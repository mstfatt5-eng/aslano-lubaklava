// Ekran üstü arayüz (HTML katmanı)
const $ = s => document.querySelector(s);

function avatarHtml(k) {
  if (k?.foto) return `<img src="${k.foto}" alt="" onerror="this.outerHTML='<div class=ph>👤</div>'">`;
  const harf = (k?.ad || '?').trim().charAt(0).toUpperCase() || '?';
  return `<div class="ph" style="background:hsl(${hash(k?.ad || '') % 360} 70% 45%)">${kacis(harf)}</div>`;
}
export function hash(s) { let h = 0; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) | 0; return Math.abs(h); }
export function kacis(s) { return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }

export class Arayuz {
  constructor(ayar) {
    this.ayar = ayar;
    const adParca = (ayar.oyunAdi || 'GECE KULÜBÜ TEMİZLİĞİ').trim().split(/\s+/);
    const son = adParca.length > 1 ? adParca.pop() : '';
    const kucuk = w => w.toLocaleLowerCase('tr').replace(/(^|\s)\p{L}/gu, m => m.toLocaleUpperCase('tr'));
    $('#baslik').innerHTML = `<span class="b1">${kacis(kucuk(adParca.join(' ')))}</span>${son ? `<span class="b2">${kacis(son.toLocaleUpperCase('tr'))}</span>` : ''}`;
    document.title = ayar.oyunAdi || document.title;
    const yardimci = new Set(['robot', 'ekip']);
    const lj = $('#lejant');
    for (const h of ayar.hediyeler || []) {
      lj.insertAdjacentHTML('beforeend', `<div class="lj ${yardimci.has(h.etki) ? 'yardim' : ''}" data-etki="${kacis(h.etki)}"><span class="i">${h.ikon}</span><span class="a">${kacis(h.yazi)}</span><span class="e">${kacis(h.aciklama)}</span></div>`);
    }
    const b = ayar.buyukHediyeAciklama;
    if (b) lj.insertAdjacentHTML('beforeend', `<div class="lj buyuk"><span class="i">${b.ikon}</span><span class="a">${kacis(b.yazi)}</span><span class="e">${kacis(b.aciklama)}</span></div>`);
    lj.insertAdjacentHTML('beforeend', `<div class="lj begeni"><span class="i">❤️</span><span class="a">Beğeni</span><span class="e">${ayar.hizIcinBegeni ?? 100}'de turbo</span></div>`);
    // Komut şeridi: komutlar ile oyun ipuçları sırayla döner (yeni gelenler oyunu anlasın)
    const kom = $('#komut-yardim'); this.komutHtml = kom.innerHTML;
    this.ipuclari = ayar.ipuclari || [
      '👑 En çok hediye atan <b>3</b> kişi VİP koltuğuna oturur',
      '⭐ Hediyeler kulübü <b>seviye</b> atlatır, yeni ışıklar açılır',
      '🦠 Canavar gelince sohbete <b>VUR</b> yaz!',
      '💬 Yazdıkların kulüpte <b>balon</b> olarak çıkar',
      '🏃 Hediye atınca <b>senin karakterin</b> içeri koşar',
      ...(ayar.ilkHediye?.aktif === false ? [] : ['🎉 İlk hediyene <b>özel karşılama</b> var!']),
      ...(ayar.patron?.aktif === false ? [] : ['👑 Patrondan <b>büyük tek hediye</b> at, tahta sen otur!']),
      ...(ayar.mufettis?.aktif === false ? [] : ['🕵️ Müfettiş gelirse <b>🧴 Parfüm</b>, <b>🧸 Mishka</b> ya da <b>TEMİZLE</b> yaz!']),
    ];
    this.ipucuAdim = 0; this.ipucuNo = 0;
    setInterval(() => {
      if (this.ipucuKilit || !this.ipuclari.length) return;
      const sonraki = ++this.ipucuAdim % 2 ? this.ipuclari[this.ipucuNo++ % this.ipuclari.length] : this.komutHtml; // komutlar her iki adımda bir
      kom.classList.add('degis'); setTimeout(() => { kom.innerHTML = sonraki; kom.classList.remove('degis'); }, 300);
    }, (ayar.ipucuSn ?? 7) * 1000);
    this.altyaziMetin = null;
    this.altyaziZaman = [];
    this.begeniHedef(0, ayar.begeniHedefi ?? 1000);
    if (!(ayar.begeniHedefi > 0)) $('#begeni-hedef').style.display = 'none';
  }

  temizlik(yuzde) {
    const y = Math.round(yuzde);
    $('#temizlik-dolgu').style.width = Math.max(3, y) + '%';
    $('#temizlik-dolgu').style.background = y > 70 ? 'linear-gradient(90deg,#00e5ff,#00ff9d)'
      : y > 35 ? 'linear-gradient(90deg,#ffb700,#ffe94a)' : 'linear-gradient(90deg,#ff2b4a,#ff7a2b)';
    $('#temizlik-yazi').textContent = `%${y} TEMİZ`;
  }

  akis(kullanici, metin) {
    const el = document.createElement('div');
    el.className = 'ak';
    el.innerHTML = `${avatarHtml(kullanici)}<span>${kacis(metin)}</span>`;
    const kutu = $('#akis');
    kutu.prepend(el);
    while (kutu.children.length > 3) kutu.lastChild.remove();
    setTimeout(() => { el.classList.add('cik'); setTimeout(() => el.remove(), 600); }, 9000);
  }

  hediyeAfis(kullanici, ust, alt) {
    const el = $('#hediye-afis');
    el.innerHTML = `${avatarHtml(kullanici)}<div>${kacis(ust)}<small>${kacis(alt)}</small></div>`;
    el.classList.remove('goster'); void el.offsetWidth; el.classList.add('goster');
  }

  // Konuşma altyazısı: kelimeler sırayla belirir, bazıları mavi vurgulu
  altyazi(metin, sure) {
    const el = $('#altyazi');
    this.altyaziZaman.forEach(clearTimeout); this.altyaziZaman = [];
    if (!metin) { el.classList.add('cik'); this.altyaziMetin = null; return; }
    if (metin === this.altyaziMetin) return; // aynı cümle, yeniden başlatma
    this.altyaziMetin = metin;
    el.classList.remove('cik');
    const kelimeler = metin.split(/\s+/).filter(Boolean);
    el.style.fontSize = kelimeler.length > 14 ? '4.2cqw' : kelimeler.length > 9 ? '4.8cqw' : '';
    const uzun = kelimeler.map((k, i) => [k.replace(/[^\p{L}]/gu, '').length, i]).sort((a, b) => b[0] - a[0]);
    const mavi = new Set(uzun.slice(0, Math.max(1, Math.round(kelimeler.length / 4))).map(x => x[1]));
    el.innerHTML = kelimeler.map((k, i) => `<span class="k ${mavi.has(i) ? 'm' : ''}">${kacis(k)}</span>`).join(' ');
    const adim = Math.min(0.32, (sure * 0.8) / Math.max(1, kelimeler.length));
    [...el.children].forEach((s, i) => this.altyaziZaman.push(setTimeout(() => s.classList.add('v'), i * adim * 1000)));
  }

  durum(baglandi, mesaj, test) {
    const el = $('#durum-rozet');
    // Yayında izleyiciler ayrıntılı hata görmesin: test dışında kısa bir uyarı (ayrıntı siyah pencerede)
    el.textContent = (baglandi ? '🟢 ' : '🟠 ') + (test || baglandi ? mesaj : 'TikTok bağlantısı bekleniyor… (ayrıntı siyah pencerede)');
    el.classList.toggle('ok', !!baglandi && !test);
  }

  begeniHedef(n, hedef) {
    $('#begeni-dolgu').style.width = Math.min(100, 100 * n / hedef) + '%';
    $('#begeni-yazi').textContent = n >= hedef ? '❤️ HEDEF TAMAM → PARTİ!' : `❤️ ${n} / ${hedef} BEĞENİ → PARTİ`;
    $('#begeni-hedef').classList.toggle('dolu', n >= hedef);
  }

  kombo(n) {
    const el = $('#kombo');
    el.querySelector('b').textContent = 'x' + n;
    el.classList.remove('cik', 'vur'); void el.offsetWidth; el.classList.add('goster', 'vur');
    clearTimeout(this.komboZaman);
    this.komboZaman = setTimeout(() => { el.classList.add('cik'); el.classList.remove('goster'); }, 5000);
  }

  canavar(c) {
    const el = $('#canavar-bar');
    el.classList.toggle('goster', c.aktif);
    if (!c.aktif) { this.canavarHp = null; return; }
    const hp = Math.max(0, Math.ceil(c.hp));
    $('#canavar-bar .cb-dolgu').style.width = (100 * c.oran) + '%';
    $('#canavar-bar .cb-yazi').textContent = `${hp} / ${c.maxHp}`;
    const s = Math.ceil(c.kalanSn); $('#canavar-bar .cb-sure').textContent = `⏱ ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
    el.classList.toggle('kritik', c.oran < 0.25);
    if (this.canavarHp != null && hp < this.canavarHp) { el.classList.remove('vuruldu'); void el.offsetWidth; el.classList.add('vuruldu'); }
    this.canavarHp = hp;
  }

  seviye(sev, toplam, simdiki, sonraki, atladi) {
    const el = $('#seviye');
    if (sonraki) {
      $('#seviye-dolgu').style.width = Math.min(100, 100 * (toplam - simdiki.esik) / (sonraki.esik - simdiki.esik)) + '%';
      $('#seviye-yazi').textContent = `⭐ SV ${sev + 1} · ${toplam}/${sonraki.esik}💎 → ${sonraki.ikon}`;
    } else { $('#seviye-dolgu').style.width = '100%'; $('#seviye-yazi').textContent = `⭐ SEVİYE ${sev + 1} · MAKSİMUM!`; }
    if (atladi) { el.classList.remove('atladi'); void el.offsetWidth; el.classList.add('atladi'); }
  }

  kalpler(n) { // beğeni geldikçe kalp süzülür (aynı anda en fazla 24)
    const kutu = $('#kalpler'); if (!kutu) return;
    const adet = Math.min(4, Math.ceil(n / 5));
    for (let i = 0; i < adet; i++) {
      if (kutu.childElementCount >= 24) break;
      const el = document.createElement('i');
      el.textContent = ['❤️', '💖', '💗', '💜', '🩷', '💛'][Math.floor(Math.random() * 6)];
      el.style.left = (Math.random() * 60) + '%';
      el.style.setProperty('--x', ((Math.random() - 0.5) * 10).toFixed(1) + 'cqw');
      el.style.setProperty('--r', ((Math.random() - 0.5) * 50).toFixed(0) + 'deg');
      el.style.setProperty('--s', (2.2 + Math.random() * 1.2).toFixed(2) + 's');
      el.style.animationDelay = (i * 0.12) + 's';
      el.addEventListener('animationend', () => el.remove());
      kutu.appendChild(el);
    }
  }

  cilgin(aktif, kalanSn) {
    const el = $('#cilgin'); el.classList.toggle('goster', aktif);
    if (aktif) { const s = Math.max(0, Math.ceil(kalanSn)); el.querySelector('span').textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; }
  }

  mega(kullanici, hediyeAd, jeton) {
    const el = $('#mega');
    el.querySelector('.kim').innerHTML = `${avatarHtml(kullanici || {})}<span>${kacis(kullanici?.ad || 'Biri')}</span>`;
    el.querySelector('small').textContent = `${hediyeAd} · ${Number(jeton).toLocaleString('tr-TR')} jeton`;
    el.classList.remove('goster'); void el.offsetWidth; el.classList.add('goster');
  }

  // Sıradaki olay şeridi: o = { ikon, ad, deger, acil } ya da null (gizle). DOM yalnız değişince güncellenir.
  siradaki(o) {
    const el = $('#siradaki');
    el.classList.toggle('goster', !!o);
    if (!o) { this.siradakiAd = null; return; }
    el.classList.toggle('acil', !!o.acil);
    const b = el.querySelector('b');
    if (this.siradakiAd !== o.ad) { // olay değişti: kısa geçiş, yazılar görünmezken değişir
      this.siradakiAd = o.ad; el.classList.add('degis');
      clearTimeout(this.siradakiZaman);
      this.siradakiZaman = setTimeout(() => { el.querySelector('.si-ikon').textContent = o.ikon; el.querySelector('small').textContent = o.ad; b.textContent = o.deger; el.classList.remove('degis'); }, 300);
    } else if (b.textContent !== o.deger) b.textContent = o.deger;
  }

  // Sağlık müfettişi geri sayımı: o = { kalan, temizlik, hedef, sonSans, durdu } ya da null (gizle). DOM yalnız değişince yazılır.
  mufettis(o) {
    const el = $('#mufettis-bar');
    if (!o) { if (this.mfAcik) { el.classList.remove('goster', 'kritik', 'tamam'); this.mfAcik = false; this.mfMetin = null; this.mufettisKurtaran([]); } return; }
    if (!this.mfAcik) { this.mfAcik = true; el.style.setProperty('--hedef', o.hedef + '%'); el.querySelector('.mf-hedef b').textContent = `%${o.hedef}`; el.classList.add('goster'); }
    const s = Math.ceil(o.kalan), y = Math.round(o.temizlik), tamam = y >= o.hedef;
    const metin = `${s}|${y}|${o.sonSans}|${o.durdu}`; if (metin === this.mfMetin) return; this.mfMetin = metin;
    el.querySelector('.mf-sure').textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
    el.querySelector('.mf-ad').textContent = o.sonSans ? '⏳ SON BİR ŞANS!' : '🕵️ MÜFETTİŞ KONTROLDE';
    el.querySelector('.mf-dolgu').style.width = Math.max(3, y) + '%';
    el.querySelector('.mf-yazi').textContent = tamam ? `✅ %${y} TEMİZ · TUTUN!` : `%${y} → %${o.hedef} TEMİZ OLMALI!`;
    el.classList.toggle('tamam', tamam); el.classList.toggle('kritik', s <= 10 && !tamam && !o.durdu);
  }
  mufettisKurtaran(adlar) {
    const el = document.querySelector('#mufettis-bar .mf-kurtaran');
    el.textContent = adlar.length ? '🦸 ' + adlar.join(' · ') : ''; el.classList.toggle('var', adlar.length > 0);
  }
  // Damga: ONAYLANDI ✅ ya da sahte KAPATILDI bandı (kısa; oyun durmaz)
  mufettisDamga(onay, sureSn) {
    const el = $('#muf-damga');
    el.className = ''; void el.offsetWidth;
    el.innerHTML = onay
      ? '<div class="md-damga">ONAYLANDI ✅<small>Müfettiş 5 yıldız verdi!</small></div>'
      : '<div class="md-bant b1">⚠ KAPATILDI ⚠ KAPATILDI ⚠ KAPATILDI ⚠</div><div class="md-bant b2">⚠ KAPATILDI ⚠ KAPATILDI ⚠ KAPATILDI ⚠</div><div class="md-damga">KAPATILDI<small>(şaka şaka 😅 temizlik devam!)</small></div>';
    el.classList.add(onay ? 'onay' : 'red', 'goster');
    clearTimeout(this.damgaZaman);
    this.damgaZaman = setTimeout(() => { el.className = ''; el.innerHTML = ''; }, (onay ? 3.6 : sureSn) * 1000);
  }

  turbo(aktif) { $('#turbo').classList.toggle('aktif', aktif); }
}
