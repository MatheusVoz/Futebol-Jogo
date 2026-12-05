// Screenshot de uma página do projeto: node tools/shot.mjs <caminho> <saida.png> [largura] [altura] [esperarMs] [js]
import { createRequire } from 'node:module';
import { startServer } from './serve.mjs';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const [,, pagePath = 'index.html', out = 'shot.png', w = '1280', h = '800', wait = '800', js = ''] = process.argv;
const server = await startServer(0);
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: +w, height: +h }, deviceScaleFactor: 1 });
const errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', (e) => errors.push(String(e)));
await page.goto(`http://127.0.0.1:${server.address().port}/${pagePath}`);
await page.waitForTimeout(+wait);
if (js) { const r = await page.evaluate(js); if (r !== undefined) console.log('eval:', JSON.stringify(r)); await page.waitForTimeout(400); }
await page.screenshot({ path: out, fullPage: true });
console.log(errors.length ? 'ERRORS:\n' + errors.join('\n') : 'no errors');
await browser.close();
server.close();
