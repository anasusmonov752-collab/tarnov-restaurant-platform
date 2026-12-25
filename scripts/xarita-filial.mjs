// Yangi filialning tungi suratlari: public/xarita/bino_<lat>_<lng>.webp va yol_... (js/th-dunyo.js rasm() o'qiydi).
//   node scripts/xarita-filial.mjs <HR panel manzili> <chiqish papkasi> <lat,lng> [<lat,lng> ...]
// HR panelidagi 3D shahar (public/hr/shahar.js, S3) chizadi — shuning uchun kirilgan panel manzili kerak. Surat bo'lmasa ilova o'sha joyning tungi xaritasini ko'rsatadi.
import { createRequire } from 'node:module'; import { execFileSync } from 'node:child_process'; import { mkdirSync, rmSync } from 'node:fs'; import { join } from 'node:path';
const pp = createRequire(import.meta.url)('puppeteer-core'), [url, out, ...pts] = process.argv.slice(2), kut = n => new Promise(r => setTimeout(r, n));
if (!url || !out || !pts.length) { console.error('node scripts/xarita-filial.mjs <url> <papka> <lat,lng> ...'); process.exit(1); }
mkdirSync(out, { recursive: true });
const b = await pp.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: ['--hide-scrollbars', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const p = await b.newPage(); await p.setViewport({ width: 780, height: 1120 }); await p.goto(url); await p.waitForFunction('typeof S!=="undefined"&&S&&S.zakaz', { timeout: 20000 }); await kut(1200);
await p.evaluate(() => { const e = document.createElement('div'); e.id = 'maks'; e.style.cssText = 'position:fixed;left:0;top:0;width:780px;height:1120px;z-index:99999;background:#120D28'; document.body.append(e); });
// Birinchi nuqta — isitish (saqlanmaydi): shahar endi ochilganda bino yonmay qoladi
const [a0, b0] = pts[0].split(',').map(Number);
for (const [i, x] of [`${a0 + .05},${b0 + .05}`, ...pts].entries()) { const [lat, lng] = x.split(',').map(Number);
  // Avval uzoqdan: bino faqat yuklangan mahallada yonadi
  for (const [n, o] of [['yol', { ox: 0, oy: 0, d: 2600, p: .92 }], ['bino', { ox: 0, oy: .1, d: 400, p: .6 }]]) {
    await p.evaluate(async (f, o) => { const q = { ...f, mx: MX(f.lng), my: MY(f.lat), n: 1 }, el = document.getElementById('maks'); S3.yangila([q]); S3.mahalla(el, q, o); const w = n => new Promise(r => setTimeout(r, n)); await w(2500); for (let i = 0; i < 60 && S3.soni().navbat; i++) await w(200); S3.mahalla(el, q, o); await w(1500); return S3.soni(); }, { id: 'f' + x, nom: 'f', lat, lng }, o);
    if (!i) continue;
    const f = join(out, `${n}_${lat.toFixed(4)}_${lng.toFixed(4)}`); await p.screenshot({ path: f + '.png' });
    execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', f + '.png', '-c:v', 'libwebp', '-quality', '72', f + '.webp']); rmSync(f + '.png'); console.log(f + '.webp'); } }
await b.close();
