// Ícone do app: Tobias gritando e dando um soco, com contorno de adesivo, sobre uma explosão de quadrinho. Gera o adaptável (Android 8+) e os comuns.
import { createRequire } from 'node:module'; import fs from 'node:fs'; import path from 'node:path';
const { chromium } = createRequire(import.meta.url)('playwright'); const out = process.argv[2];
const b = await chromium.launch({ args: ['--allow-file-access-from-files', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), p = await b.newPage();
await p.goto('file://' + path.resolve('dist/index.html') + '#arte'); await p.waitForFunction(() => window.__CZ, null, { timeout: 60000 });
const r = await p.evaluate(async () => {
  __CZ.G.manual = true; const i = new Image(); i.src = __CZ.poster(__CZ.ROSTER[2]); await i.decode(); const o = {}, N = 864, mk = (w, f) => { const k = document.createElement('canvas'); k.width = k.height = w; const x = k.getContext('2d'); x.imageSmoothingQuality = 'high'; f(x); return k; };
  // fundo: raios roxos e uma explosão atrás do lutador
  const bg = mk(N, x => { x.fillStyle = '#3a1466'; x.fillRect(0, 0, N, N); x.translate(N / 2, N / 2); x.fillStyle = '#5a1f8f'; for (let a = 0; a < 14; a++) { x.beginPath(); x.moveTo(0, 0); x.arc(0, 0, N, a * Math.PI / 7, a * Math.PI / 7 + Math.PI / 14); x.fill(); }
    // explosão de quadrinho em duas camadas
    const star = (n, R, r, c, l) => { x.beginPath(); for (let i = 0; i < n * 2; i++) { const a = i * Math.PI / n - 1.45, q = i % 2 ? r : R * (i % 4 ? 0.86 : 1.08); x.lineTo(Math.cos(a) * q, Math.sin(a) * q - 25); } x.closePath(); x.fillStyle = c; x.fill(); if (l) { x.lineWidth = l; x.lineJoin = 'round'; x.strokeStyle = '#1a0f24'; x.stroke(); } };
    star(14, 345, 250, '#ff5a1e', 14); star(14, 288, 212, '#ffcf26', 0); });
  // lutador com contorno grosso de adesivo: escuro por fora, branco por dentro
  const W = N * 0.86, px = N * 0.5 - W * 0.53, py = N * 0.125, tint = c => mk(N, x => { x.drawImage(i, px, py, W, W); x.globalCompositeOperation = 'source-in'; x.fillStyle = c; x.fillRect(0, 0, N, N); }), ring = (x, c, r) => { const t = tint(c); for (let a = 0; a < 48; a++) x.drawImage(t, Math.cos(a * Math.PI / 24) * r, Math.sin(a * Math.PI / 24) * r); };
  const fg = mk(N, x => { ring(x, '#1a0f24', 23); ring(x, '#ffffff', 14); x.drawImage(i, px, py, W, W); });
  const full = mk(N, x => { x.drawImage(bg, 0, 0); x.drawImage(fg, 0, 0); }), u = k => k.toDataURL().split(',')[1];
  for (const [n, s] of Object.entries({ mdpi: 48, hdpi: 72, xhdpi: 96, xxhdpi: 144, xxxhdpi: 192 })) { const a = s * 2.25; o[`mipmap-${n}/ic_fg.png`] = u(mk(a, x => x.drawImage(fg, 0, 0, a, a))); o[`mipmap-${n}/ic_bg.png`] = u(mk(a, x => x.drawImage(bg, 0, 0, a, a))); for (const c of ['', '_round']) o[`mipmap-${n}/ic_launcher${c}.png`] = u(mk(s, x => { x.beginPath(); c ? x.arc(s / 2, s / 2, s / 2, 0, 7) : x.roundRect(0, 0, s, s, s * 0.22); x.clip(); x.drawImage(full, N * 0.15, N * 0.15, N * 0.7, N * 0.7, 0, 0, s, s); })); }
  return o;
});
const put = (f, d) => { fs.mkdirSync(path.join(out, path.dirname(f)), { recursive: true }); fs.writeFileSync(path.join(out, f), d); }; for (const [f, d] of Object.entries(r)) put(f, Buffer.from(d, 'base64'));
for (const c of ['', '_round']) put(`mipmap-anydpi-v26/ic_launcher${c}.xml`, '<?xml version="1.0" encoding="utf-8"?>\n<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android"><background android:drawable="@mipmap/ic_bg"/><foreground android:drawable="@mipmap/ic_fg"/></adaptive-icon>\n'); await b.close();
