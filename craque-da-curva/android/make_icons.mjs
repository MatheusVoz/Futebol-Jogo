// android/make_icons.mjs — Gera os ícones do app (mipmaps) a partir de uma imagem renderizada pelo próprio jogo
// (bola no gramado, estádio fotográfico ao fundo). Precisa do dist/ já gerado. Executado pelo build_apk.sh.
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const SIZES = { mdpi: 48, hdpi: 72, xhdpi: 96, xxhdpi: 144, xxxhdpi: 192 };
const outRes = path.resolve(process.argv[2] || 'android/build/res');
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await (await browser.newContext({ viewport: { width: 512, height: 512 }, deviceScaleFactor: 1 })).newPage();
// renderiza o ícone no próprio motor do jogo: bola no gramado real, estádio fotográfico ao fundo
await page.goto('file://' + path.resolve('dist/index.html') + '?debug=title&q=alta');
await page.waitForFunction(() => window.__ready === true, null, { timeout: 90000 });
await page.evaluate(() => {
  const w = window.__CC.world; document.getElementById('ui').style.display = 'none';
  w.kicker.root.visible = false;
  const c = document.createElement('canvas'); c.width = c.height = 4; const g = c.getContext('2d'); g.fillStyle = '#10151b'; g.fillRect(0, 0, 4, 4);
  const T = w.stadium.adMat.map.constructor; const t = new T(c); t.colorSpace = w.stadium.adMat.map.colorSpace; w.stadium.adTex = t; w.stadium.adMat.map = t;
  w.ball.setSkin('classica');
  w.ball.place(w.ball.pos.clone().set(0.6, 0.11, 14));
  w.ball.mesh.rotation.set(0.5, 0.9, 0.2);
  w.rig.frame(w.camera.position.clone().set(0.78, 0.26, 14.85), w.camera.position.clone().set(0.2, 0.36, 12.0), true);
});
await page.waitForTimeout(5000);
const shot = 'data:image/png;base64,' + (await page.screenshot()).toString('base64');
const images = await page.evaluate(async ([SIZES, shot]) => {
  const S = 512;
  const img = new Image(); img.src = shot; await img.decode();
  const base = document.createElement('canvas'); base.width = base.height = S;
  base.getContext('2d').drawImage(img, 0, 0, S, S);
  const out = {};
  for (const [name, size] of Object.entries(SIZES)) {
    for (const round of [false, true]) {
      const c = document.createElement('canvas'); c.width = c.height = size;
      const x = c.getContext('2d');
      if (round) { x.beginPath(); x.arc(size / 2, size / 2, size / 2, 0, Math.PI * 2); x.clip(); }
      else { const rr = size * 0.18; x.beginPath(); x.moveTo(rr, 0); x.arcTo(size, 0, size, size, rr); x.arcTo(size, size, 0, size, rr); x.arcTo(0, size, 0, 0, rr); x.arcTo(0, 0, size, 0, rr); x.clip(); }
      x.imageSmoothingQuality = 'high';
      x.drawImage(base, 0, 0, S, S, 0, 0, size, size);
      out[`${name}${round ? '_round' : ''}`] = c.toDataURL('image/png');
    }
  }
  out.preview = base.toDataURL('image/png');
  return out;
}, [SIZES, shot]);
for (const [key, url] of Object.entries(images)) {
  if (key === 'preview') { fs.writeFileSync(path.join(outRes, '..', 'icon_preview.png'), Buffer.from(url.split(',')[1], 'base64')); continue; }
  const [dpi, round] = key.split('_');
  const dir = path.join(outRes, `mipmap-${dpi}`);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, round ? 'ic_launcher_round.png' : 'ic_launcher.png'), Buffer.from(url.split(',')[1], 'base64'));
}
console.log('icons ->', outRes);
await browser.close();
