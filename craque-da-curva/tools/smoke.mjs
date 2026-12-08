// tools/smoke.mjs — teste de fumaça: percorre os menus clicando como um jogador e procura erros de JS.
//   node tools/build.mjs && node tools/smoke.mjs
import { createRequire } from 'node:module';
import path from 'node:path';
import fs from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');

const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const ctx = await browser.newContext({ viewport: { width: 400, height: 760 }, hasTouch: true });
const p = await ctx.newPage();
const errors = [];
p.on('pageerror', (e) => errors.push(e.message));
p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
await p.goto('file://' + path.resolve('dist/index.html') + '?q=baixa');
await p.waitForFunction(() => window.__ready === true, null, { timeout: 60000 });
await p.evaluate(() => localStorage.clear());

const steps = [];
const click = async (text, { exact = false, nth = 0 } = {}) => {
  const loc = p.locator('#ui').getByText(text, { exact }).nth(nth);
  await loc.waitFor({ state: 'visible', timeout: 15000 });
  await loc.click({ force: true });
  steps.push(text);
  await p.waitForTimeout(350);
};
const shot = async (name) => { fs.mkdirSync('.shots', { recursive: true }); await p.screenshot({ path: `.shots/smoke_${name}.png` }); };
const state = () => p.evaluate(() => window.__CC.state());

try {
  await click('JOGAR');                       // título
  await click('VUL', { exact: true });        // escolhe um time
  await click('CONFIRMAR');
  await p.locator('input.inp').first().fill('Teste');
  await click('COMEÇAR A JOGAR');
  await click('PEGAR');                       // recompensa diária
  await shot('home');
  // carreira -> fase 1 -> pausa -> sair
  await click('CARREIRA');
  await p.locator('.lvlcell').first().click({ force: true }); await p.waitForTimeout(300);
  await shot('levelmodal');
  await click('JOGAR', { exact: false, nth: 0 });
  await p.waitForTimeout(1500);
  if ((await state()) === 'menu') throw new Error('partida não iniciou');
  await p.locator('.iconbtn').first().click({ force: true }); await p.waitForTimeout(300);
  await click('SAIR');
  await shot('career');
  await p.locator('.iconbtn').first().click({ force: true }); await p.waitForTimeout(300);   // voltar
  // campeonato
  await click('CAMPEONATOS');
  await click('Copa Regional');
  await shot('bracket');
  await click('JOGAR', { exact: false, nth: 0 });
  await p.waitForTimeout(1500);
  if ((await state()) === 'menu') throw new Error('jogo da copa não iniciou');
  await p.evaluate(() => window.__CC.androidBack());   // botão voltar = pausa
  await p.waitForTimeout(300);
  await click('SAIR');
  await click('ABANDONAR CAMPEONATO');
  await click('ABANDONAR', { exact: true });
  await p.locator('.iconbtn').first().click({ force: true }); await p.waitForTimeout(300);
  // loja: compra um boné
  await click('LOJA');
  await p.waitForTimeout(1500);
  await click('Boné Vermelho');
  await p.locator('button.btn.gold').click({ force: true }); await p.waitForTimeout(500);
  const owned = await p.evaluate(() => window.__CC.app.save.owned.includes('hat:bone:#d62828:#ffffff'));
  if (!owned) throw new Error('compra na loja falhou');
  await click('Máscaras', { exact: true }); await p.waitForTimeout(800);
  await shot('shop');
  await p.locator('.iconbtn').first().click({ force: true }); await p.waitForTimeout(300);
  // perfil: usa o ponto de habilidade
  await click('PERFIL');
  await p.locator('.skill button').first().click({ force: true }); await p.waitForTimeout(300);
  const pw = await p.evaluate(() => window.__CC.app.save.skills.power);
  if (pw !== 1) throw new Error('ponto de habilidade não aplicado');
  await shot('profile');
  await p.locator('.iconbtn').first().click({ force: true }); await p.waitForTimeout(300);
  // treino
  await click('TREINO');
  await click('Chutes Impossíveis');
  await p.waitForTimeout(1500);
  if ((await state()) === 'menu') throw new Error('treino não iniciou');
  await shot('training');
  await p.evaluate(() => window.__CC.androidBack()); await p.waitForTimeout(300);
  await click('SAIR');
  // ajustes
  await p.evaluate(() => window.__CC.androidBack()); await p.waitForTimeout(300);
  await p.locator('.topbar .iconbtn').last().click({ force: true }); await p.waitForTimeout(300);
  await click('DESLIGADO');
  await shot('settings');
  await click('FECHAR');
  console.log('OK:', steps.length, 'passos');
} catch (e) {
  errors.push('FALHA: ' + e.message + ' (após: ' + steps.slice(-3).join(' > ') + ')');
  await shot('fail');
}
if (errors.length) { console.log('ERROS:\n' + errors.join('\n')); process.exitCode = 1; }
await browser.close();
