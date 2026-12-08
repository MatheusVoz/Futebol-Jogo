// tools/shot.mjs — screenshot automatizado (Playwright).
//   node tools/shot.mjs --page viewer.html --q "pose=run" --out .shots/a.png [--w 540 --h 960] [--wait 1500] [--actions file.json]
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
import fs from 'node:fs';
import path from 'node:path';

const a = process.argv.slice(2);
const arg = (k, d) => (a.includes('--' + k) ? a[a.indexOf('--' + k) + 1] : d);
const page = arg('page', 'index.html');
const q = arg('q', '');
const out = arg('out', '.shots/shot.png');
const w = +arg('w', 540), h = +arg('h', 960);
const wait = +arg('wait', 800);
fs.mkdirSync(path.dirname(out), { recursive: true });
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, hasTouch: true });
const p = await ctx.newPage();
const logs = [];
p.on('console', (m) => logs.push(`[${m.type()}] ${m.text()}`));
p.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}`));
const url = 'file://' + path.resolve('dist', page) + (q ? '?' + q : '');
await p.goto(url);
try { await p.waitForFunction(() => window.__ready === true, null, { timeout: 60000 }); } catch { logs.push('[timeout] __ready não ficou true'); }
await p.waitForTimeout(wait);
const actions = arg('actions', null);
if (actions) {
  const list = JSON.parse(fs.readFileSync(actions, 'utf8'));
  for (const act of list) {
    if (act.eval) await p.evaluate(act.eval);
    if (act.wait) await p.waitForTimeout(act.wait);
    if (act.shot) await p.screenshot({ path: act.shot });
    if (act.click) await p.mouse.click(act.click[0], act.click[1]);
    if (act.swipeBall) {
      // pontos relativos à posição da bola na tela (calculada na hora)
      const b = await p.evaluate(() => window.__CC.ballScreen());
      act.swipe = act.swipeBall.map(([dx, dy]) => [b.x + dx, b.y + dy]);
      console.log('swipe from', Math.round(b.x), Math.round(b.y));
    }
    if (act.swipe) {
      const pts = act.swipe;
      await p.mouse.move(pts[0][0], pts[0][1]); await p.mouse.down();
      for (const pt of pts.slice(1)) { await p.mouse.move(pt[0], pt[1], { steps: 3 }); if (act.delay) await p.waitForTimeout(act.delay); }
      await p.mouse.up();
    }
  }
}
await p.screenshot({ path: out });
if (logs.length) console.log(logs.slice(0, 40).join('\n'));
await browser.close();
console.log('ok', out);
