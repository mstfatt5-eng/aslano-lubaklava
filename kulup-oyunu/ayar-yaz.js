// Kullanıcı adını ayarlar.json'a yazar: node ayar-yaz.js kullanici_adi
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const dosya = path.join(path.dirname(fileURLToPath(import.meta.url)), 'ayarlar.json');
const ad = (process.argv[2] || '').trim().replace(/^@+/, '').replace(/^https?:\/\/(www\.)?tiktok\.com\/@?/i, '').replace(/[/?#].*$/, '');
if (!/^[A-Za-z0-9._]{2,24}$/.test(ad)) {
  console.log(`\n  "${ad}" gecerli bir TikTok kullanici adi gibi gorunmuyor (sadece harf, rakam, nokta ve alt cizgi olabilir).\n`);
  process.exit(1);
}
const eski = fs.readFileSync(dosya, 'utf8');
const yeni = eski.replace(/("tiktokKullaniciAdi"\s*:\s*)"[^"]*"/, `$1${JSON.stringify(ad)}`);
JSON.parse(yeni); // bozuk dosya yazmayalım
fs.writeFileSync(dosya, yeni);
console.log(`\n  Kaydedildi: @${ad}\n  (Degistirmek istersen KULLANICI-ADI.bat dosyasini calistir.)\n`);
