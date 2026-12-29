// Ícone do app: o Caramelo do próprio jogo sobre raios de brasa e a lua partida. Gera o adaptável (Android 8+) e os comuns.
import { createRequire } from 'node:module'; import fs from 'node:fs'; import path from 'node:path';
const { chromium } = createRequire(import.meta.url)('playwright'); const out = process.argv[2];
const b = await chromium.launch({ args: ['--allow-file-access-from-files', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), p = await b.newPage();
await p.goto('file://' + path.resolve('dist/index.html')); await p.waitForFunction(() => window.__CZ, null, { timeout: 60000 });
const r = await p.evaluate(async () => {
  __CZ.G.manual = true; const i = new Image(); i.src = __CZ.probe(__CZ.ROSTER[1], 0.5, 'icone'); await i.decode(); const o = {}, N = 432, mk = (w, f) => { const k = document.createElement('canvas'); k.width = k.height = w; const x = k.getContext('2d'); x.imageSmoothingQuality = 'high'; f(x); return k; };
  const bg = mk(N, x => { x.fillStyle = '#c8371f'; x.fillRect(0, 0, N, N); x.translate(N / 2, N * 0.5); x.fillStyle = '#8f1f2c'; for (let a = 0; a < 16; a++) { x.beginPath(); x.moveTo(0, 0); x.arc(0, 0, N, a * Math.PI / 8, a * Math.PI / 8 + Math.PI / 16); x.fill(); } const g = x.createRadialGradient(0, 0, 20, 0, 0, N * 0.55); g.addColorStop(0, '#ffd84a'); g.addColorStop(0.45, 'rgba(255,140,40,.75)'); g.addColorStop(1, 'rgba(255,90,30,0)'); x.fillStyle = g; x.fillRect(-N, -N, 2 * N, 2 * N);
    const cr = [[14, -150], [-16, -80], [20, -20], [-14, 40], [16, 90], [-6, 150]]; for (const s of [-1, 1]) { x.save(); x.beginPath(); cr.forEach(([a, c], q) => q ? x.lineTo(a + s * 7, c) : x.moveTo(a + s * 7, c)); x.lineTo(s * 200, 150); x.lineTo(s * 200, -150); x.closePath(); x.clip(); x.beginPath(); x.arc(s * 5, 0, 132, 0, 7); x.fillStyle = s < 0 ? '#ffe9b0' : '#fff6de'; x.fill(); x.restore(); } });
  const fg = mk(N, x => { const s = N * 0.86; x.drawImage(i, (N - s) / 2, N * 0.145, s, s); });
  const full = mk(N, x => { x.drawImage(bg, 0, 0); x.drawImage(fg, 0, 0); }), u = k => k.toDataURL().split(',')[1];
  for (const [n, s] of Object.entries({ mdpi: 48, hdpi: 72, xhdpi: 96, xxhdpi: 144, xxxhdpi: 192 })) { const a = s * 2.25; o[`mipmap-${n}/ic_fg.png`] = u(mk(a, x => x.drawImage(fg, 0, 0, a, a))); o[`mipmap-${n}/ic_bg.png`] = u(mk(a, x => x.drawImage(bg, 0, 0, a, a))); for (const c of ['', '_round']) o[`mipmap-${n}/ic_launcher${c}.png`] = u(mk(s, x => { x.beginPath(); c ? x.arc(s / 2, s / 2, s / 2, 0, 7) : x.roundRect(0, 0, s, s, s * 0.22); x.clip(); x.drawImage(full, N * 0.15, N * 0.15, N * 0.7, N * 0.7, 0, 0, s, s); })); }
  return o;
});
const put = (f, d) => { fs.mkdirSync(path.join(out, path.dirname(f)), { recursive: true }); fs.writeFileSync(path.join(out, f), d); }; for (const [f, d] of Object.entries(r)) put(f, Buffer.from(d, 'base64'));
for (const c of ['', '_round']) put(`mipmap-anydpi-v26/ic_launcher${c}.xml`, '<?xml version="1.0" encoding="utf-8"?>\n<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android"><background android:drawable="@mipmap/ic_bg"/><foreground android:drawable="@mipmap/ic_fg"/></adaptive-icon>\n'); await b.close();
