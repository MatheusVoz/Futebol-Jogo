// android/make_icons.mjs — Gera os ícones do app (mipmaps): bola com o rastro da curva sobre o gramado.
// Desenhado em canvas dentro do Chromium do Playwright. Executado pelo build_apk.sh.
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const SIZES = { mdpi: 48, hdpi: 72, xhdpi: 96, xxhdpi: 144, xxxhdpi: 192 };
const outRes = path.resolve(process.argv[2] || 'android/build/res');
const browser = await chromium.launch();
const page = await browser.newPage();
const images = await page.evaluate((SIZES) => {
  const S = 512;
  const base = document.createElement('canvas'); base.width = base.height = S;
  const g = base.getContext('2d');
  // gramado com faixas
  const bg = g.createRadialGradient(S * 0.5, S * 0.35, 20, S * 0.5, S * 0.5, S * 0.75);
  bg.addColorStop(0, '#3fae4f'); bg.addColorStop(1, '#0d4a22');
  g.fillStyle = bg; g.fillRect(0, 0, S, S);
  g.globalAlpha = 0.12; g.fillStyle = '#ffffff';
  for (let i = 0; i < 8; i += 2) g.fillRect(0, i * 64, S, 64);
  g.globalAlpha = 1;
  // trave ao fundo
  g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = 14; g.lineJoin = 'round';
  g.beginPath(); g.moveTo(96, 236); g.lineTo(96, 92); g.lineTo(416, 92); g.lineTo(416, 236); g.stroke();
  g.strokeStyle = 'rgba(255,255,255,.25)'; g.lineWidth = 3;
  for (let x = 120; x < 416; x += 26) { g.beginPath(); g.moveTo(x, 100); g.lineTo(x, 236); g.stroke(); }
  for (let y = 118; y < 236; y += 26) { g.beginPath(); g.moveTo(100, y); g.lineTo(412, y); g.stroke(); }
  // rastro em curva
  g.lineCap = 'round';
  for (const [w, a, c] of [[70, 0.18, '#d9ff9e'], [40, 0.45, '#c6f78f'], [16, 1, '#ffffff']]) {
    g.strokeStyle = c; g.globalAlpha = a; g.lineWidth = w;
    g.beginPath(); g.moveTo(250, 470); g.bezierCurveTo(470, 400, 470, 210, 330, 150); g.stroke();
  }
  g.globalAlpha = 1;
  // bola
  const cx = 322, cy = 160, r = 62;
  const bgr = g.createRadialGradient(cx - 20, cy - 24, 8, cx, cy, r);
  bgr.addColorStop(0, '#ffffff'); bgr.addColorStop(1, '#cfd6d2');
  g.fillStyle = bgr; g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.fill();
  g.lineWidth = 5; g.strokeStyle = '#0b1a10'; g.stroke();
  g.fillStyle = '#111';
  const pent = (x, y, rr, rot) => { g.beginPath(); for (let i = 0; i < 5; i++) { const a = rot + i * 1.2566; g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } g.closePath(); g.fill(); };
  pent(cx, cy, 22, -Math.PI / 2);
  for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + i * 1.2566 + 0.63; pent(cx + Math.cos(a) * 52, cy + Math.sin(a) * 52, 14, a + Math.PI); }
  g.save(); g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.clip();
  g.strokeStyle = '#111'; g.lineWidth = 4;
  for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + i * 1.2566; g.beginPath(); g.moveTo(cx + Math.cos(a) * 22, cy + Math.sin(a) * 22); g.lineTo(cx + Math.cos(a) * 44, cy + Math.sin(a) * 44); g.stroke(); }
  g.restore();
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
}, SIZES);
for (const [key, url] of Object.entries(images)) {
  if (key === 'preview') { fs.writeFileSync(path.join(outRes, '..', 'icon_preview.png'), Buffer.from(url.split(',')[1], 'base64')); continue; }
  const [dpi, round] = key.split('_');
  const dir = path.join(outRes, `mipmap-${dpi}`);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, round ? 'ic_launcher_round.png' : 'ic_launcher.png'), Buffer.from(url.split(',')[1], 'base64'));
}
console.log('icons ->', outRes);
await browser.close();
