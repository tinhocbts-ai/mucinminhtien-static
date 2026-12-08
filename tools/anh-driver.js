// Ảnh chụp thật từng bước cài driver: chú thích → đóng dấu Minh Tiến → WebP ≤640px, <30KB.
//   node tools/anh-driver.js <config chu-thich.json> <slug>
// Config theo mẫu skill chu-thich-anh (shared/skills/chu-thich-anh), để ở máy (D:/DriverTOOL/...),
// vì ảnh gốc là ảnh chụp màn hình máy làm, không đưa lên repo.
// Ra: assets/img/driver/<slug>/<ten>.webp + in ra kích thước để ghi width/height vào bài.
const fs = require('fs');
const path = require('path');
const os = require('os');
const { execFileSync } = require('child_process');
const sharp = require('sharp');

const ROOT = path.join(__dirname, '..');
const CFG = require(path.join(ROOT, 'site.config.json'));
const SKILL = 'D:/AUTOMATION/shared/skills/chu-thich-anh/scripts/chu-thich-anh.js';
const LOGO = path.join(ROOT, CFG.logoPath ? CFG.logoPath.replace(/^\//, '') : 'assets/img/logo.png');
const TEN_MIEN = CFG.siteUrl.replace(/^https?:\/\//, '').replace(/\/$/, '');
const CHU = `${CFG.brandName} • ${CFG.hotlineDisplay} • ${TEN_MIEN}`;
const RONG = 640, TOI_DA = 30 * 1024;

const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');

async function dongDau(buf) {
  const anh = sharp(buf);
  const { width: W, height: H } = await anh.metadata();
  const barH = 40, fsz = 15, logoH = 28;
  const cheo = Buffer.from(`<svg width="${W}" height="${H}"><text x="${W / 2}" y="${H / 2}" text-anchor="middle" dominant-baseline="middle" transform="rotate(-24 ${W / 2} ${H / 2})" font-family="Arial, sans-serif" font-weight="bold" font-size="${Math.round(W * 0.075)}" fill="#1d4ed8" fill-opacity="0.09">${esc(TEN_MIEN)}</text></svg>`);
  const logo = await sharp(LOGO).resize({ height: logoH }).png().toBuffer();
  const lw = (await sharp(logo).metadata()).width;
  const dai = Buffer.from(`<svg width="${W}" height="${barH}"><rect width="${W}" height="${barH}" fill="#0f172a"/><text x="${Math.round((W + lw + 16) / 2)}" y="${Math.round(barH * 0.66)}" text-anchor="middle" font-family="Arial, sans-serif" font-size="${fsz}" font-weight="bold" fill="#ffffff">${esc(CHU)}</text></svg>`);
  const daiAnh = await sharp(dai).composite([{ input: logo, left: 8, top: Math.round((barH - logoH) / 2) }]).png().toBuffer();
  const giua = await anh.composite([{ input: cheo, left: 0, top: 0 }]).png().toBuffer();
  return sharp(giua).extend({ bottom: barH, background: '#0f172a' })
    .composite([{ input: daiAnh, left: 0, top: H }]).png().toBuffer();
}

(async () => {
  const [cfgPath, slug] = process.argv.slice(2);
  if (!cfgPath || !slug) { console.log('Dùng: node tools/anh-driver.js <config.json> <slug>'); process.exit(1); }
  const cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
  const tam = fs.mkdtempSync(path.join(os.tmpdir(), 'anh-driver-'));
  const cfgTam = path.join(tam, 'cfg.json');
  // chú thích ở đúng 640px để cỡ chữ nhãn khớp ảnh cuối, chất lượng cao vì còn nén lần nữa
  fs.writeFileSync(cfgTam, JSON.stringify({ ...cfg, thuMucRa: tam, rong: RONG, chatLuong: 95, ghiBienNhan: undefined,
    khoAnh: path.resolve(path.dirname(cfgPath), cfg.khoAnh || '.'),
    sharp: path.join(ROOT, 'node_modules', 'sharp') }));
  execFileSync(process.execPath, [SKILL, cfgTam], { stdio: 'inherit' });
  const ra = path.join(ROOT, 'assets', 'img', 'driver', slug);
  fs.mkdirSync(ra, { recursive: true });
  for (const a of cfg.anh) {
    const src = path.join(tam, a.ten + '.webp');
    if (!fs.existsSync(src)) continue;
    const png = await dongDau(fs.readFileSync(src));
    let q = 82, out;
    do { out = await sharp(png).webp({ quality: q, effort: 6 }).toBuffer(); q -= 6; } while (out.length > TOI_DA && q > 30);
    fs.writeFileSync(path.join(ra, a.ten + '.webp'), out);
    const m = await sharp(out).metadata();
    console.log(`  → ${slug}/${a.ten}.webp ${m.width}x${m.height} ${Math.round(out.length / 1024)} KB (q${q + 6})`);
  }
  fs.rmSync(tam, { recursive: true, force: true });
})().catch(e => { console.error('LỖI: ' + e.message); process.exit(1); });
