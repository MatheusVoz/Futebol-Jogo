// =============================================================================
// android/make_icons.mjs — Desenha os ícones do Android (PNG) com o Chromium.
//   node android/make_icons.mjs <pasta-res> forja|player
// Gera mipmap-*/ic_launcher.png (ícone clássico, cantos arredondados) e
// mipmap-*/ic_launcher_full.png (camada do ícone adaptável, 108dp, sangrado).
// Também pode gerar um PNG solto: node android/make_icons.mjs --png saida.png forja 512
// =============================================================================
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync, readFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright'); // instalado globalmente ou em node_modules

const LEGACY = { mdpi: 48, hdpi: 72, xhdpi: 96, xxhdpi: 144, xxxhdpi: 192 };
const FULL = { mdpi: 108, hdpi: 162, xhdpi: 216, xxhdpi: 324, xxxhdpi: 432 };

// Desenho feito dentro da página (canvas 2D). mode: 'legacy' | 'full' | 'flat'
function draw(kind, size, mode) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  const S = size / 100;
  const colors = kind === 'forja' ? ['#ffb04a', '#f0612e', '#c63a24'] : ['#5fa8ff', '#3a6ff0', '#2747b8'];
  const bg = () => {
    const grd = g.createLinearGradient(0, 0, size * 0.3, size);
    grd.addColorStop(0, colors[0]); grd.addColorStop(0.55, colors[1]); grd.addColorStop(1, colors[2]);
    return grd;
  };
  if (mode === 'legacy') {
    const m = 4 * S, r = 22 * S, w = size - 2 * m;
    g.save();
    g.shadowColor = 'rgba(0,0,0,0.35)'; g.shadowBlur = 3 * S; g.shadowOffsetY = 1.5 * S;
    g.beginPath(); g.roundRect(m, m, w, w, r); g.fillStyle = bg(); g.fill();
    g.restore();
    g.save(); g.beginPath(); g.roundRect(m, m, w, w, r); g.clip();
    const shine = g.createLinearGradient(0, m, 0, size * 0.55);
    shine.addColorStop(0, 'rgba(255,255,255,0.28)'); shine.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = shine; g.fillRect(0, 0, size, size * 0.55);
    g.restore();
  } else {
    g.fillStyle = bg(); g.fillRect(0, 0, size, size);
    const shine = g.createRadialGradient(size * 0.35, size * 0.25, 0, size * 0.35, size * 0.25, size * 0.7);
    shine.addColorStop(0, 'rgba(255,255,255,0.22)'); shine.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = shine; g.fillRect(0, 0, size, size);
  }
  // área da arte: clássico usa 74%, adaptável fica dentro da zona segura (~58%)
  const k = mode === 'full' ? 0.58 : mode === 'flat' ? 0.8 : 0.74;
  g.save();
  g.translate(size / 2, size / 2);
  g.scale(S * k, S * k);
  g.translate(-50, -50);
  g.lineJoin = 'round'; g.lineCap = 'round';
  if (kind === 'forja') {
    // faíscas
    g.strokeStyle = '#fff3b0'; g.lineWidth = 3.2;
    for (const [x1, y1, x2, y2] of [[50, 22, 50, 8], [38, 26, 30, 14], [62, 26, 70, 14], [30, 32, 18, 26], [70, 32, 82, 26]]) {
      g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke();
    }
    g.fillStyle = '#fff'; g.beginPath(); g.arc(50, 30, 4.2, 0, Math.PI * 2); g.fill();
    // bigorna (sombra)
    const anvil = () => {
      g.beginPath();
      g.moveTo(4, 38); g.quadraticCurveTo(14, 37, 24, 37); g.lineTo(90, 37); g.lineTo(90, 48); g.lineTo(70, 48);
      g.quadraticCurveTo(62, 52, 62, 62); g.lineTo(74, 66); g.lineTo(78, 78); g.lineTo(22, 78); g.lineTo(26, 66);
      g.lineTo(38, 62); g.quadraticCurveTo(38, 52, 30, 48); g.lineTo(24, 48); g.quadraticCurveTo(12, 47, 4, 38); g.closePath();
    };
    g.save(); g.translate(0, 3); anvil(); g.fillStyle = 'rgba(0,0,0,0.25)'; g.fill(); g.restore();
    anvil(); g.fillStyle = '#231d33'; g.fill();
    g.fillStyle = '#4a4063'; g.beginPath(); g.moveTo(24, 37); g.lineTo(90, 37); g.lineTo(90, 41); g.lineTo(24, 41); g.closePath(); g.fill();
    g.fillStyle = '#ff9a3d'; g.beginPath(); g.roundRect(40, 32, 20, 6, 2); g.fill(); // metal quente
  } else {
    // controle de videogame
    g.save(); g.translate(0, 3);
    g.fillStyle = 'rgba(0,0,0,0.25)'; g.beginPath(); g.roundRect(10, 30, 80, 44, 22); g.fill(); g.restore();
    g.fillStyle = '#fff'; g.beginPath(); g.roundRect(10, 30, 80, 44, 22); g.fill();
    g.fillStyle = colors[2];
    g.fillRect(24, 48, 18, 6); g.fillRect(30, 42, 6, 18);
    for (const [x, y, col] of [[66, 46, '#ff5d5d'], [74, 54, '#ffd23f'], [58, 54, '#3ddc84'], [66, 62, colors[1]]]) {
      g.fillStyle = col; g.beginPath(); g.arc(x, y, 4.2, 0, Math.PI * 2); g.fill();
    }
  }
  g.restore();
  return c.toDataURL('image/png').split(',')[1];
}

const args = process.argv.slice(2);
const browser = await chromium.launch();
const page = await browser.newPage();
await page.setContent('<!doctype html><body></body>');
// ícone da Forja: a arte em android/forja_icon.png (cantos já transparentes)
const ART = join(dirname(fileURLToPath(import.meta.url)), 'forja_icon.png');
const artUrl = existsSync(ART) ? 'data:image/png;base64,' + readFileSync(ART).toString('base64') : null;
async function drawArt(url, size, mode) {
  const im = new Image();
  await new Promise((r) => { im.onload = r; im.src = url; });
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  g.imageSmoothingQuality = 'high';
  if (mode === 'full') {
    // ícone adaptável: fundo escuro sangrado e a arte dentro da zona visível
    g.fillStyle = '#140f10'; g.fillRect(0, 0, size, size);
    const k = 0.8 * size, o = (size - k) / 2;
    g.drawImage(im, o, o, k, k);
  } else if (mode === 'legacy') {
    const m = size * 0.03;
    g.drawImage(im, m, m, size - 2 * m, size - 2 * m);
  } else g.drawImage(im, 0, 0, size, size);
  return c.toDataURL('image/png').split(',')[1];
}
const render = (kind, size, mode) => (kind === 'forja' && artUrl)
  ? page.evaluate(`(${drawArt.toString()})(${JSON.stringify(artUrl)}, ${size}, ${JSON.stringify(mode)})`)
  : page.evaluate(`(${draw.toString()})(${JSON.stringify(kind)}, ${size}, ${JSON.stringify(mode)})`);

if (args[0] === '--png') {
  const [, out, kind = 'forja', size = '512'] = args;
  writeFileSync(out, Buffer.from(await render(kind, Number(size), 'flat'), 'base64'));
} else {
  const [resDir, kind = 'forja'] = args;
  for (const [d, s] of Object.entries(LEGACY)) {
    mkdirSync(join(resDir, 'mipmap-' + d), { recursive: true });
    writeFileSync(join(resDir, 'mipmap-' + d, 'ic_launcher.png'), Buffer.from(await render(kind, s, 'legacy'), 'base64'));
  }
  for (const [d, s] of Object.entries(FULL)) {
    writeFileSync(join(resDir, 'mipmap-' + d, 'ic_launcher_full.png'), Buffer.from(await render(kind, s, 'full'), 'base64'));
  }
}
await browser.close();
