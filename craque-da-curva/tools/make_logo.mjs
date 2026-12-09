// tools/make_logo.mjs — renderiza a arte do ícone/logo no próprio motor do jogo:
// craque em blocos de costas batendo na bola, curva brilhante contornando até o ângulo, goleiro voando,
// gol grande, faixa vermelha atrás e fundo azul com estrelas e malha de pontos ondulada.
//   node tools/make_logo.mjs   (precisa do dist/ gerado) -> src/assets/logo.jpg (1024x1024)
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
const { chromium } = createRequire(import.meta.url)('playwright');
const S = 1024;
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await (await browser.newContext({ viewport: { width: S, height: S }, deviceScaleFactor: 1 })).newPage();
page.on('pageerror', (e) => console.log('pageerror', e.message));
await page.goto('file://' + path.resolve('dist/index.html') + '?debug=penalti&q=alta');
await page.waitForFunction(() => window.__ready === true, null, { timeout: 90000 });
await page.waitForTimeout(2500);
const trail = await page.evaluate(() => {
  const w = window.__CC.world, P = w.Poses, V = w.camera.position.constructor;
  document.getElementById('ui').style.display = 'none';
  w.adapt = () => {}; w.resize = () => {};
  if (w.sideline) w.sideline.group.visible = false;
  w.updaters.clear(); w.trail.reset(); w.pathLine.clear();
  // só gramado e gol (sem placas, sem arquibancada)
  w.stadium.group.children.forEach((c) => { c.visible = c === w.stadium.pitch || c === w.stadium.goal.group; });
  w.scene.traverse((o) => { if (o.renderOrder === 1000) o.visible = false; });
  w.scene.fog = null;
  w.wall.roots.forEach((r) => (r.visible = false));
  // câmera baixa, colada nas costas do batedor; gol grande
  w.camera.fov = 52; w.camera.updateProjectionMatrix();
  w.rig.frame(new V(-2.2, 0.85, 8.55), new V(-0.35, 1.7, -0.4), true);
  w.rig.update(0); w.camera.updateMatrixWorld();
  const hz = new V(0, 0, -300).project(w.camera); const horizon = (1 - hz.y) / 2 * 1024;
  // fundo: azul, estrelas, malha de pontos ondulada e faixa vermelha no horizonte (atrás do gol)
  const c = document.createElement('canvas'); c.width = c.height = 1024; const g = c.getContext('2d');
  const bg = g.createLinearGradient(0, 0, 1024, 1024); bg.addColorStop(0, '#0a2a8c'); bg.addColorStop(0.5, '#1846d6'); bg.addColorStop(1, '#0b2a8f');
  g.fillStyle = bg; g.fillRect(0, 0, 1024, 1024);
  const glow = g.createRadialGradient(760, 260, 20, 760, 260, 520); glow.addColorStop(0, 'rgba(110,170,255,0.55)'); glow.addColorStop(1, 'rgba(110,170,255,0)');
  g.fillStyle = glow; g.fillRect(0, 0, 1024, 1024);
  // malha de pontos ondulada (como uma bandeira tremulando)
  for (let r = 0; r < 34; r++) for (let q = 0; q < 70; q++) {
    const x = q * 16 + 8 * (r % 2), base = 40 + r * 13;
    const y = base + Math.sin(q * 0.16 + r * 0.22) * 26 + Math.sin(q * 0.05 - r * 0.1) * 30;
    if (y > horizon - 70) continue;
    const a = 0.10 + 0.22 * Math.max(0, Math.sin(q * 0.16 + r * 0.22 + 1.2));
    g.fillStyle = `rgba(150,200,255,${a.toFixed(3)})`; g.beginPath(); g.arc(x, y, 1.9, 0, Math.PI * 2); g.fill();
  }
  const star = (x, y, r, a) => { g.save(); g.translate(x, y); g.fillStyle = `rgba(255,255,255,${a})`; g.beginPath(); for (let k = 0; k < 10; k++) { const rr = k % 2 ? r * 0.42 : r; const an = -Math.PI / 2 + k * Math.PI / 5; g.lineTo(Math.cos(an) * rr, Math.sin(an) * rr); } g.fill(); g.restore(); };
  [[600, 90, 46, 0.22], [770, 60, 30, 0.2], [930, 150, 52, 0.24], [690, 230, 26, 0.16], [880, 330, 34, 0.18], [480, 170, 22, 0.14], [990, 300, 20, 0.15]].forEach((s) => star(...s));
  // faixa vermelha e branca ondulada no horizonte
  const band = (y0, h, col) => { g.fillStyle = col; g.beginPath(); g.moveTo(0, y0); for (let x = 0; x <= 1024; x += 16) g.lineTo(x, y0 + Math.sin(x * 0.008) * 10); for (let x = 1024; x >= 0; x -= 16) g.lineTo(x, y0 + h + Math.sin(x * 0.008 + 0.4) * 10); g.closePath(); g.fill(); };
  band(horizon - 150, 26, 'rgba(255,255,255,0.9)');
  band(horizon - 124, 130, '#d7192a');
  const sh = g.createLinearGradient(0, horizon - 124, 0, horizon + 10); sh.addColorStop(0, 'rgba(255,255,255,0.12)'); sh.addColorStop(1, 'rgba(0,0,0,0.25)');
  g.fillStyle = sh; g.fillRect(0, horizon - 124, 1024, 140);
  const T = w.stadium.adMat.map.constructor; const t = new T(c); t.colorSpace = 'srgb';
  w.scene.background = t;
  // craque: camisa vermelha 7, calção verde, meião vermelho
  const look = { ...w.kicker.player.look, kit: { ...w.kicker.player.look.kit } };
  Object.assign(look.kit, { shirt: '#e0202a', shirt2: '#e0202a', trim: '#ffffff', shorts: '#159a44', shortsTrim: '#ffffff', socks: '#e0202a', socksTrim: '#ffffff', pattern: 'liso', text: '#ffffff' });
  Object.assign(look, { number: 7, hair: 'curto', hairColor: '#2a1a10', beard: 'nenhuma', cosmetics: {}, boots: '#f4f4f4', sponsor: '', name: '', crest: null, skin: '#c98d5f' });
  w.kicker.player.setLook(look);
  const k = w.kicker; k.state = 'pose';
  k.pos.set(-2.5, 0, 5.95); k.faceYaw = Math.PI - 0.5; k.sync();
  const kp0 = P.kickPose(P.KICK_CONTACT - 0.05); kp0.armL.raise = 1.35; kp0.armR.raise = 1.0; kp0.armR.fwd = -0.7;
  k.player.setPose(kp0);
  k.root.updateMatrixWorld(true);
  const foot = k.player.bones.footR.getWorldPosition(new V());
  const ballP = new V(foot.x + 0.38, 0.11, foot.z - 0.28);
  w.ball.setSkin('classica'); w.ball.place(ballP); w.ball.mesh.rotation.set(0.4, 1.1, 0.3);
  // goleiro (amarelo) voando para o ângulo direito
  const kp = w.keeper; kp.state = 'pose'; kp.pos.set(1.85, 0, 0.45); kp.sync();
  kp.player.setLook({ ...kp.player.look, kit: { ...kp.player.look.kit, shirt: '#f7d417', shirt2: '#f7d417', trim: '#14532d', shorts: '#f7d417', shortsTrim: '#14532d', socks: '#f7d417', socksTrim: '#14532d', pattern: 'liso', text: '#14532d' }, gloves: '#ffffff', name: '', sponsor: '', crest: null, number: 1 });
  const pz = P.keeperFly(1, 1, 0); pz.root.y = 1.45 - kp.player.rest.hips.y; pz.root.rz = -1.05; kp.player.setPose(pz);
  // curva: sai da bola, abre para a direita por fora e entra no ângulo
  const pts = [];
  const A = ballP.clone().setY(0.16), B = new V(3.05, 2.12, 0.1), C1 = new V(0.4, 0.6, 3.9), C2 = new V(4.9, 3.5, 1.4);
  for (let i = 0; i <= 60; i++) {
    const u = i / 60, a = (1 - u) ** 3, b = 3 * u * (1 - u) ** 2, cc = 3 * u * u * (1 - u), d = u ** 3;
    const p = A.clone().multiplyScalar(a).add(C1.clone().multiplyScalar(b)).add(C2.clone().multiplyScalar(cc)).add(B.clone().multiplyScalar(d));
    p.project(w.camera); pts.push([(p.x + 1) / 2 * 1024, (1 - p.y) / 2 * 1024]);
  }
  return pts;
});
await page.waitForTimeout(1500);
const shot = 'data:image/png;base64,' + (await page.screenshot()).toString('base64');
const out = await page.evaluate(async ([shot, trail]) => {
  const img = new Image(); img.src = shot; await img.decode();
  const c = document.createElement('canvas'); c.width = c.height = 1024; const g = c.getContext('2d');
  g.drawImage(img, 0, 0);
  // rastro de luz: largo e azul por fora, branco no meio, afinando perto do gol
  g.globalCompositeOperation = 'lighter'; g.lineCap = 'round'; g.lineJoin = 'round';
  const passes = [[90, 'rgba(40,140,255,0.10)'], [60, 'rgba(60,170,255,0.16)'], [36, 'rgba(120,210,255,0.32)'], [18, 'rgba(200,240,255,0.7)'], [8, 'rgba(255,255,255,0.95)']];
  for (const [wd, col] of passes) {
    for (let i = 1; i < trail.length; i++) {
      const u = i / trail.length; g.strokeStyle = col; g.lineWidth = Math.max(1.5, wd * (1 - 0.82 * u));
      g.beginPath(); g.moveTo(...trail[i - 1]); g.lineTo(...trail[i]); g.stroke();
    }
  }
  // núcleo de fogo: laranja e amarelo no começo do rastro (bola pegando fogo)
  const fire = [[30, 'rgba(255,90,20,0.22)'], [16, 'rgba(255,170,40,0.45)'], [6, 'rgba(255,240,170,0.9)']];
  const nFire = Math.floor(trail.length * 0.45);
  for (const [wd, col] of fire) for (let i = 1; i < nFire; i++) {
    const u = i / nFire; g.strokeStyle = col; g.lineWidth = Math.max(1, wd * (1 - u));
    g.beginPath(); g.moveTo(...trail[i - 1]); g.lineTo(...trail[i]); g.stroke();
  }
  // faíscas soltando do rastro
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 70; i++) {
    const j = Math.floor(rnd() * (trail.length - 4)) + 2, [tx, ty] = trail[j];
    const a = rnd() * 6.28, d = 10 + rnd() * 55 * (1 - j / trail.length + 0.3), r = 1.5 + rnd() * 3.5;
    const x = tx + Math.cos(a) * d, y = ty + Math.sin(a) * d;
    const sg = g.createRadialGradient(x, y, 0, x, y, r * 3); sg.addColorStop(0, j < nFire ? 'rgba(255,220,120,1)' : 'rgba(200,240,255,1)'); sg.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = sg; g.beginPath(); g.arc(x, y, r * 3, 0, 7); g.fill();
  }
  // estrelinhas de 4 pontas
  const star = (x, y, r, col) => { g.fillStyle = col; g.beginPath(); for (let k = 0; k < 8; k++) { const ang = k * Math.PI / 4, rr = k % 2 ? r * 0.22 : r; g.lineTo(x + Math.cos(ang) * rr, y + Math.sin(ang) * rr); } g.closePath(); g.fill(); };
  for (const [u, r] of [[0.3, 26], [0.55, 18], [0.78, 22], [0.95, 34]]) { const [x, y] = trail[Math.floor(u * (trail.length - 1))]; star(x + 14, y - 22, r, 'rgba(255,255,255,0.95)'); }
  // explosão de luz no ângulo (onde a bola entra)
  const [gx, gy] = trail[trail.length - 1];
  const gl = g.createRadialGradient(gx, gy, 0, gx, gy, 150); gl.addColorStop(0, 'rgba(255,255,255,0.75)'); gl.addColorStop(0.3, 'rgba(255,230,120,0.35)'); gl.addColorStop(1, 'rgba(255,200,60,0)');
  g.fillStyle = gl; g.fillRect(gx - 150, gy - 150, 300, 300);
  for (let k = 0; k < 12; k++) { const ang = k * Math.PI / 6 + 0.2; g.strokeStyle = 'rgba(255,240,180,0.55)'; g.lineWidth = 4; g.beginPath(); g.moveTo(gx + Math.cos(ang) * 40, gy + Math.sin(ang) * 40); g.lineTo(gx + Math.cos(ang) * (90 + (k % 2) * 40), gy + Math.sin(ang) * (90 + (k % 2) * 40)); g.stroke(); }
  // brilho na saída da bola
  const [bx, by] = trail[2];
  const fl = g.createRadialGradient(bx, by, 0, bx, by, 110); fl.addColorStop(0, 'rgba(255,255,255,0.5)'); fl.addColorStop(1, 'rgba(120,200,255,0)');
  g.fillStyle = fl; g.fillRect(bx - 110, by - 110, 220, 220);
  g.globalCompositeOperation = 'source-over';
  // linhas de velocidade atrás do batedor (estilo desenho animado)
  g.strokeStyle = 'rgba(255,255,255,0.5)'; g.lineCap = 'round';
  for (const [x, y, l, wd] of [[40, 300, 120, 5], [20, 360, 170, 4], [60, 420, 100, 6], [30, 480, 150, 3], [70, 900, 130, 5], [30, 950, 180, 4]]) { g.lineWidth = wd; g.beginPath(); g.moveTo(x, y); g.lineTo(x + l, y - l * 0.12); g.stroke(); }
  // impacto do chute: anel de choque em volta da bola
  g.strokeStyle = 'rgba(255,255,255,0.8)'; g.lineWidth = 6; g.beginPath(); g.ellipse(bx, by + 6, 70, 26, -0.15, 0, Math.PI * 2); g.stroke();
  g.strokeStyle = 'rgba(255,220,120,0.6)'; g.lineWidth = 3; g.beginPath(); g.ellipse(bx, by + 6, 100, 38, -0.15, 0.3, Math.PI * 1.7); g.stroke();
  const v = g.createRadialGradient(512, 512, 420, 512, 512, 760); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,10,40,0.35)');
  g.fillStyle = v; g.fillRect(0, 0, 1024, 1024);
  return c.toDataURL('image/jpeg', 0.92);
}, [shot, trail]);
fs.writeFileSync('src/assets/logo.jpg', Buffer.from(out.split(',')[1], 'base64'));
console.log('logo -> src/assets/logo.jpg');
await browser.close();
