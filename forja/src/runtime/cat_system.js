// =============================================================================
// runtime/cat_system.js — Blocos gerais: sistema, variáveis, toque, controles,
// som, câmera e tela.
// =============================================================================
import { defCond, defAct, compare, COMPARE_OPS, DIRECTIONS, BUTTON_KEYS, KEYS } from './catalog.js';
import { PARTICLE_PRESETS } from './particles.js';

export const TRANSITIONS = [
  { value: 'fade', label: 'Escurecer' },
  { value: 'white', label: 'Clarão branco' },
  { value: 'iris', label: 'Círculo (íris)' },
  { value: 'wipe', label: 'Cortina' },
  { value: 'blocks', label: 'Quadrados' },
  { value: 'none', label: 'Nenhuma' },
];

const cmpParam = { id: 'op', label: 'comparação', type: 'compare', default: '=' };
const particleOptions = Object.entries(PARTICLE_PRESETS).map(([value, p]) => ({ value, label: p.label }));
export { particleOptions };

// ================================================================ CONDIÇÕES
// ---------------------------------------------------------------- Sistema
defCond('sys.start', {
  cat: 'sys', label: 'No início da cena', text: 'No início da cena', trigger: true, icon: 'flag',
  help: 'Roda uma vez, quando a cena começa.',
  test: (rt) => rt.firstTick,
});
defCond('sys.always', {
  cat: 'sys', label: 'A cada quadro', text: 'A cada quadro (sempre)', icon: 'refresh',
  help: 'Roda o tempo todo, cerca de 60 vezes por segundo.',
  test: () => true,
});
defCond('sys.every', {
  cat: 'sys', label: 'A cada X segundos', text: 'A cada {s} segundos', icon: 'clock',
  params: [{ id: 's', label: 'segundos', type: 'number', default: 1 }],
  test: (rt, P, ctx, c) => {
    const m = rt.mem(c.id);
    const s = Math.max(0.016, P.n('s'));
    if (m.next === undefined) m.next = rt.time + s;
    if (rt.time >= m.next) { m.next += s; if (m.next < rt.time) m.next = rt.time + s; return true; }
    return false;
  },
});
defCond('sys.after', {
  cat: 'sys', label: 'Depois de X segundos', text: 'Depois de {s} segundos de cena (uma vez)', icon: 'clock', trigger: true,
  params: [{ id: 's', label: 'segundos', type: 'number', default: 2 }],
  test: (rt, P, ctx, c) => {
    const m = rt.mem(c.id);
    if (m.done) return false;
    if (rt.time >= P.n('s')) { m.done = true; return true; }
    return false;
  },
});
defCond('sys.compare', {
  cat: 'sys', label: 'Comparar dois valores', text: '{a} {op} {b}', icon: 'compare',
  params: [{ id: 'a', label: 'valor', type: 'expr', default: '0' }, cmpParam, { id: 'b', label: 'com', type: 'expr', default: '0' }],
  test: (rt, P) => compare(P.v('a'), P.raw('op'), P.v('b')),
});
defCond('sys.chance', {
  cat: 'sys', label: 'Com chance de X%', text: 'Com chance de {p}%', icon: 'dice',
  params: [{ id: 'p', label: 'porcentagem', type: 'number', default: 50 }],
  test: (rt, P) => Math.random() * 100 < P.n('p'),
});
defCond('sys.repeat', {
  cat: 'sys', label: 'Repetir X vezes', text: 'Repetir {n} vezes', icon: 'repeat',
  help: 'Roda as ações várias vezes no mesmo quadro. Use "índice" na fórmula para saber a volta.',
  params: [{ id: 'n', label: 'vezes', type: 'number', default: 3 }],
  loop: (rt, ctx, c, P, next) => {
    const n = Math.min(1000, Math.max(0, Math.floor(P.n('n'))));
    const prev = rt.loopIndex;
    for (let i = 0; i < n; i++) {
      rt.loopIndex = i;
      next({ sol: new Map(ctx.sol) });
    }
    rt.loopIndex = prev;
  },
});
defCond('sys.once', {
  cat: 'sys', label: 'Só uma vez enquanto verdadeiro', text: 'Só uma vez enquanto as condições acima forem verdadeiras', icon: 'once', trigger: true,
  help: 'Coloque por último. Evita repetir as ações a cada quadro.',
  test: (rt, P, ctx, c) => {
    const m = rt.mem(c.id);
    const was = m.f === rt.frame - 1;
    m.f = rt.frame;
    return !was;
  },
});
defCond('sys.sceneIs', {
  cat: 'sys', label: 'Cena atual é', text: 'A cena atual é {scene}', icon: 'scene',
  params: [{ id: 'scene', label: 'cena', type: 'scene' }],
  test: (rt, P) => rt.scene.id === P.raw('scene'),
});

// ---------------------------------------------------------------- Variáveis
defCond('var.compare', {
  cat: 'var', label: 'Comparar variável', text: '{var} {op} {value}', icon: 'variable',
  params: [{ id: 'var', label: 'variável', type: 'var' }, cmpParam, { id: 'value', label: 'valor', type: 'expr', default: '0' }],
  test: (rt, P) => compare(rt.getVar(P.raw('var')), P.raw('op'), P.v('value')),
});

// ---------------------------------------------------------------- Toque
defCond('touch.tap', {
  cat: 'touch', label: 'Ao tocar na tela', text: 'Ao tocar na tela', trigger: true, icon: 'touch',
  test: (rt) => rt.input.tapEvents.length > 0,
});
defCond('touch.release', {
  cat: 'touch', label: 'Ao soltar o dedo', text: 'Ao soltar o dedo da tela', trigger: true, icon: 'touch',
  test: (rt) => rt.input.releaseEvents.length > 0,
});
defCond('touch.holding', {
  cat: 'touch', label: 'Enquanto toca a tela', text: 'Enquanto um dedo está na tela', icon: 'touch',
  test: (rt) => rt.input.freePointers().length > 0,
});
// ---- Pegar com o dedo (como escolher uma carta e plantar no canteiro)
defCond('touch.hasHeld', {
  cat: 'touch', label: 'Tem algo no dedo', text: 'Tem {object} no dedo', icon: 'touch',
  help: 'Deixe o objeto vazio para "qualquer coisa".',
  params: [{ id: 'object', label: 'objeto (opcional)', type: 'object', optional: true }],
  test: (rt, P) => { const h = rt.held; if (!h || h.dead) return false; const o = P.raw('object'); return !o || h.obj.id === o; },
});
defCond('touch.placed', {
  cat: 'touch', label: 'Quando colocar o que estava no dedo', text: 'Quando colocar {object} no lugar', trigger: true, icon: 'touch',
  params: [{ id: 'object', label: 'objeto (opcional)', type: 'object', optional: true }],
  test: (rt, P) => { const d = rt.placedNow; if (!d || d.frame < rt.frame - 1) return false; const o = P.raw('object'); return !o || d.inst.obj.id === o; },
});
defAct('touch.grab', {
  cat: 'touch', label: 'Objeto fica no dedo', text: '{object} fica no dedo ({mode})', icon: 'touch',
  help: 'Ex.: ao tocar na carta, a planta fica no dedo. Depois use "Soltar o que está no dedo em..." ao tocar no lugar.',
  params: [
    { id: 'object', label: 'objeto', type: 'object' },
    { id: 'mode', label: 'qual', type: 'choice', default: 'copy', options: [{ value: 'copy', label: 'uma cópia nova' }, { value: 'same', label: 'o próprio objeto' }] },
  ],
  run: (rt, _, P, ctx) => {
    const obj = rt.project.objects[P.raw('object')];
    if (!obj) return;
    if (rt.held && !rt.held.dead) rt.dropHeld(null, true); // já tinha algo: larga
    const p = rt.screenToWorld(rt.input.lastX, rt.input.lastY);
    let inst;
    if (P.raw('mode') === 'same') {
      const list = rt.picked(ctx, obj.id);
      inst = list.reduce((b, i) => (!b || Math.hypot(i.x - p.x, i.y - p.y) < Math.hypot(b.x - p.x, b.y - p.y) ? i : b), null);
      if (!inst) return;
      inst.heldFrom = { x: inst.x, y: inst.y };
    } else {
      inst = rt.createInstance(obj, p.x, p.y);
      inst.heldCopy = true;
    }
    inst.held = true; inst.heldSince = rt.frame;
    inst.z = rt.zCounter++;
    rt.held = inst;
    ctx.sol.set(obj.id, [inst]);
  },
});
defAct('touch.dropOn', {
  cat: 'touch', label: 'Soltar o que está no dedo em', text: 'Soltar o que está no dedo em {target}', icon: 'touch',
  help: 'Use junto com "Ao tocar em (lugar)". O objeto vai para o meio do lugar tocado.',
  params: [
    { id: 'target', label: 'lugar (objeto)', type: 'object' },
    { id: 'free', label: 'só se o lugar estiver vazio', type: 'bool', default: true },
  ],
  run: (rt, _, P, ctx) => {
    const h = rt.held;
    if (!h || h.dead || h.heldSince === rt.frame) return;
    const tid = P.raw('target');
    const p = rt.screenToWorld(rt.input.lastX, rt.input.lastY);
    const under = (i) => Math.abs(p.x - i.x) <= Math.abs(i.w) / 2 + 6 && Math.abs(p.y - i.y) <= Math.abs(i.h) / 2 + 6;
    const list = tid ? rt.picked(ctx, tid).filter((i) => i !== h && i.visible && under(i)) : [];
    const t = list.reduce((b, i) => (!b || Math.hypot(i.x - p.x, i.y - p.y) < Math.hypot(b.x - p.x, b.y - p.y) ? i : b), null);
    if (tid && !t) return;
    if (t && P.raw('free') !== false) {
      const busy = rt.instances.some((i) => i !== h && !i.dead && i.obj.id === h.obj.id && Math.abs(i.x - t.x) < Math.abs(t.w) / 2 && Math.abs(i.y - t.y) < Math.abs(t.h) / 2);
      if (busy) return; // lugar ocupado: continua no dedo
    }
    rt.dropHeld(t);
  },
});
defAct('touch.unhold', {
  cat: 'touch', label: 'Tirar do dedo', text: 'Tirar do dedo ({how})', icon: 'touch',
  params: [{ id: 'how', label: 'como', type: 'choice', default: 'cancel', options: [{ value: 'cancel', label: 'cancelar (a cópia some)' }, { value: 'here', label: 'deixar onde está' }] }],
  run: (rt, _, P) => { if (rt.held && !rt.held.dead && rt.held.heldSince !== rt.frame) rt.dropHeld(null, P.raw('how') !== 'here'); }, // o toque que acabou de pegar não solta
});
defCond('touch.swipe', {
  cat: 'touch', label: 'Ao deslizar o dedo', text: 'Ao deslizar o dedo para {dir}', trigger: true, icon: 'swipe',
  params: [{ id: 'dir', label: 'direção', type: 'choice', options: DIRECTIONS, default: 'left' }],
  test: (rt, P) => rt.input.swipe === P.raw('dir'),
});
defCond('touch.side', {
  cat: 'touch', label: 'Tocando no lado da tela', text: 'Enquanto toca no lado {side} da tela', icon: 'touch',
  params: [{ id: 'side', label: 'lado', type: 'choice', options: [{ value: 'left', label: 'esquerdo' }, { value: 'right', label: 'direito' }, { value: 'top', label: 'de cima' }, { value: 'bottom', label: 'de baixo' }], default: 'left' }],
  test: (rt, P) => {
    const side = P.raw('side'), W = rt.canvas.width, H = rt.canvas.height;
    return rt.input.freePointers().some((p) => (side === 'left' ? p.x < W / 2 : side === 'right' ? p.x >= W / 2 : side === 'top' ? p.y < H / 2 : p.y >= H / 2));
  },
});

// ---------------------------------------------------------------- Controles
const btnParam = { id: 'btn', label: 'botão', type: 'button', options: BUTTON_KEYS, default: 'A' };
defCond('ctl.pressed', {
  cat: 'ctl', label: 'Ao apertar botão', text: 'Ao apertar o botão {btn}', trigger: true, icon: 'gamepad',
  help: 'Botões da tela, teclado (A=Espaço/Z, B=X, C=C, D=V) ou controle.',
  params: [btnParam],
  test: (rt, P) => rt.input.pressed(P.raw('btn')),
});
defCond('ctl.down', {
  cat: 'ctl', label: 'Enquanto segura botão', text: 'Enquanto segura o botão {btn}', icon: 'gamepad',
  params: [btnParam],
  test: (rt, P) => rt.input.down(P.raw('btn')),
});
defCond('ctl.released', {
  cat: 'ctl', label: 'Ao soltar botão', text: 'Ao soltar o botão {btn}', trigger: true, icon: 'gamepad',
  params: [btnParam],
  test: (rt, P) => rt.input.released(P.raw('btn')),
});
defCond('ctl.stick', {
  cat: 'ctl', label: 'Analógico/setas para', text: 'Analógico para {dir}', icon: 'joystick',
  params: [{ id: 'dir', label: 'direção', type: 'choice', options: [...DIRECTIONS, { value: 'any', label: 'qualquer lado' }, { value: 'none', label: 'solto (parado)' }], default: 'right' }],
  test: (rt, P) => {
    const { x, y } = rt.input.axis;
    switch (P.raw('dir')) {
      case 'left': return x < -0.3;
      case 'right': return x > 0.3;
      case 'up': return y < -0.3;
      case 'down': return y > 0.3;
      case 'any': return Math.hypot(x, y) > 0.3;
      default: return Math.hypot(x, y) <= 0.3;
    }
  },
});
defCond('ctl.keyPressed', {
  cat: 'ctl', label: 'Ao apertar tecla', text: 'Ao apertar a tecla {key}', trigger: true, icon: 'keyboard',
  params: [{ id: 'key', label: 'tecla', type: 'choice', options: KEYS.map((k) => ({ value: k, label: k })), default: 'Espaço' }],
  test: (rt, P) => rt.input.keyPressed(P.raw('key')),
});
defCond('ctl.keyDown', {
  cat: 'ctl', label: 'Enquanto segura tecla', text: 'Enquanto segura a tecla {key}', icon: 'keyboard',
  params: [{ id: 'key', label: 'tecla', type: 'choice', options: KEYS.map((k) => ({ value: k, label: k })), default: 'Espaço' }],
  test: (rt, P) => rt.input.keyDown(P.raw('key')),
});

// ================================================================ AÇÕES
// ---------------------------------------------------------------- Sistema
defAct('sys.goto', {
  cat: 'sys', label: 'Ir para cena', text: 'Ir para a cena {scene}', icon: 'scene',
  params: [
    { id: 'scene', label: 'cena', type: 'scene' },
    { id: 'trans', label: 'transição', type: 'choice', default: 'fade', options: TRANSITIONS },
    { id: 'dur', label: 'duração (s)', type: 'number', default: 0.45, showIf: (v) => v.trans !== 'none' },
  ],
  run: (rt, _, P) => {
    const sc = rt.findScene(P.raw('scene'));
    const dur = P.raw('dur');
    if (sc) rt.goto(sc.id, P.raw('trans') || 'fade', dur === undefined || dur === '' ? 0.45 : P.n('dur'));
  },
});
defAct('sys.restart', {
  cat: 'sys', label: 'Reiniciar cena', text: 'Reiniciar a cena', icon: 'restart',
  run: (rt) => { rt.pendingRestart = true; },
});
defAct('sys.wait', {
  cat: 'sys', label: 'Esperar', text: 'Esperar {s} segundos', icon: 'clock',
  help: 'As ações seguintes deste evento rodam depois da espera.',
  params: [{ id: 's', label: 'segundos', type: 'number', default: 1 }],
  run: () => {},
});
defAct('sys.create', {
  cat: 'sys', label: 'Criar objeto', text: 'Criar {object} em X {x}, Y {y}', icon: 'plus',
  params: [{ id: 'object', label: 'objeto', type: 'object' }, { id: 'x', label: 'X', type: 'number', default: 100 }, { id: 'y', label: 'Y', type: 'number', default: 100 }],
  run: (rt, _, P, ctx) => {
    const obj = rt.project.objects[P.raw('object')];
    if (!obj) return;
    const inst = rt.createInstance(obj, P.n('x'), P.n('y'));
    ctx.sol.set(obj.id, [inst]);
  },
});
defAct('sys.message', {
  cat: 'sys', label: 'Mostrar mensagem', text: 'Mostrar mensagem "{text}"', icon: 'message',
  help: 'Caixa de diálogo. O jogo pausa até tocar na tela.',
  params: [{ id: 'text', label: 'texto', type: 'text', default: 'Olá!' }],
  run: (rt, _, P) => { rt.say({ text: P.s('text') }); },
});
defAct('sys.timeScale', {
  cat: 'sys', label: 'Velocidade do jogo', text: 'Velocidade do jogo: {v}%', icon: 'speed',
  help: '0 = pausado, 100 = normal, 50 = câmera lenta.',
  params: [{ id: 'v', label: 'porcentagem', type: 'number', default: 100 }],
  run: (rt, _, P) => { rt.timeScale = Math.max(0, P.n('v') / 100); },
});
defAct('sys.vibrate', {
  cat: 'sys', label: 'Vibrar celular', text: 'Vibrar por {ms} ms', icon: 'vibrate',
  params: [{ id: 'ms', label: 'milissegundos', type: 'number', default: 80 }],
  run: (rt, _, P) => {
    const ms = P.n('ms');
    if (rt.opts.vibrate) rt.opts.vibrate(ms);
    else if (navigator.vibrate) try { navigator.vibrate(ms); } catch (_) { /* */ }
  },
});
defAct('sys.particles', {
  cat: 'sys', label: 'Efeito de partículas', text: 'Partículas {preset} em X {x}, Y {y}', icon: 'sparkle',
  params: [{ id: 'preset', label: 'efeito', type: 'particle', options: particleOptions, default: 'explosao' }, { id: 'x', label: 'X', type: 'number', default: 100 }, { id: 'y', label: 'Y', type: 'number', default: 100 }],
  run: (rt, _, P) => rt.particles.emit(P.raw('preset'), P.n('x'), P.n('y')),
});
defAct('sys.clearSave', {
  cat: 'sys', label: 'Apagar dados salvos', text: 'Apagar os dados salvos no aparelho', icon: 'trash',
  run: (rt) => rt.clearSaved(),
});
defAct('sys.exit', {
  cat: 'sys', label: 'Sair do jogo', text: 'Sair do jogo', icon: 'exit',
  run: (rt) => { if (rt.opts.onExit) rt.opts.onExit(); },
});

// ---------------------------------------------------------------- Variáveis
defAct('var.set', {
  cat: 'var', label: 'Definir variável', text: 'Definir {var} = {value}', icon: 'variable',
  params: [{ id: 'var', label: 'variável', type: 'var' }, { id: 'value', label: 'valor', type: 'expr', default: '0' }],
  run: (rt, _, P) => rt.setVar(P.raw('var'), P.v('value')),
});
defAct('var.add', {
  cat: 'var', label: 'Somar na variável', text: 'Somar {value} em {var}', icon: 'plus',
  params: [{ id: 'var', label: 'variável', type: 'var' }, { id: 'value', label: 'quanto', type: 'number', default: 1 }],
  run: (rt, _, P) => rt.setVar(P.raw('var'), (Number(rt.getVar(P.raw('var'))) || 0) + P.n('value')),
});
defAct('var.sub', {
  cat: 'var', label: 'Subtrair da variável', text: 'Subtrair {value} de {var}', icon: 'minus',
  params: [{ id: 'var', label: 'variável', type: 'var' }, { id: 'value', label: 'quanto', type: 'number', default: 1 }],
  run: (rt, _, P) => rt.setVar(P.raw('var'), (Number(rt.getVar(P.raw('var'))) || 0) - P.n('value')),
});
defAct('var.toggle', {
  cat: 'var', label: 'Alternar (0/1)', text: 'Alternar {var} entre 0 e 1', icon: 'toggle',
  params: [{ id: 'var', label: 'variável', type: 'var' }],
  run: (rt, _, P) => rt.setVar(P.raw('var'), rt.getVar(P.raw('var')) ? 0 : 1),
});
defAct('var.record', {
  cat: 'var', label: 'Guardar recorde', text: 'Se {value} for maior, guardar em {var}', icon: 'trophy',
  help: 'Bom para recorde: guarda o maior valor (marque a variável como "salvar no aparelho").',
  params: [{ id: 'var', label: 'variável do recorde', type: 'var' }, { id: 'value', label: 'valor', type: 'expr', default: 'pontos' }],
  run: (rt, _, P) => { const v = Number(P.v('value')) || 0; if (v > (Number(rt.getVar(P.raw('var'))) || 0)) rt.setVar(P.raw('var'), v); },
});

// ---------------------------------------------------------------- Som
defAct('snd.play', {
  cat: 'snd', label: 'Tocar som', text: 'Tocar som {sound}', icon: 'sound',
  params: [{ id: 'sound', label: 'som', type: 'sound' }, { id: 'vol', label: 'volume %', type: 'number', default: 100, advanced: true }],
  run: (rt, _, P) => rt.playSound(P.raw('sound'), { vol: (P.raw('vol') === undefined ? 100 : P.n('vol')) / 100 }),
});
defAct('snd.music', {
  cat: 'snd', label: 'Tocar música', text: 'Tocar música {music}', icon: 'music',
  params: [{ id: 'music', label: 'música', type: 'music' }],
  run: (rt, _, P) => rt.playMusic(P.raw('music')),
});
defAct('snd.stopMusic', {
  cat: 'snd', label: 'Parar música', text: 'Parar a música', icon: 'stop',
  run: (rt) => rt.audio.stopMusic(),
});

// ---------------------------------------------------------------- Câmera e tela
defAct('cam.shake', {
  cat: 'cam', label: 'Tremer a tela', text: 'Tremer a tela (força {f}, {s} s)', icon: 'shake',
  params: [{ id: 'f', label: 'força', type: 'number', default: 6 }, { id: 's', label: 'segundos', type: 'number', default: 0.3 }],
  run: (rt, _, P) => rt.shake(P.n('f'), P.n('s')),
});
defAct('cam.flash', {
  cat: 'cam', label: 'Piscar a tela', text: 'Piscar a tela com a cor {color}', icon: 'flash',
  params: [{ id: 'color', label: 'cor', type: 'color', default: '#ffffff' }, { id: 's', label: 'segundos', type: 'number', default: 0.25 }],
  run: (rt, _, P) => { const d = Math.max(0.05, P.raw('s') === undefined ? 0.25 : P.n('s')); rt.flash = { color: P.raw('color') || '#fff', t: d, dur: d }; },
});
defAct('cam.transition', {
  cat: 'cam', label: 'Efeito de transição', text: 'Efeito {trans} na tela ({mode})', icon: 'flash',
  help: 'Abrir: a tela começa coberta e vai se abrindo (bom no começo da cena). Fechar e abrir: cobre e descobre.',
  params: [
    { id: 'trans', label: 'efeito', type: 'choice', default: 'wipe', options: TRANSITIONS.filter((t) => t.value !== 'none') },
    { id: 'mode', label: 'como', type: 'choice', default: 'in', options: [{ value: 'in', label: 'Abrir' }, { value: 'both', label: 'Fechar e abrir' }] },
    { id: 'dur', label: 'duração (s)', type: 'number', default: 0.8 },
  ],
  run: (rt, _, P) => {
    if (rt.trans) return;
    const d = Math.max(0.1, P.raw('dur') === undefined || P.raw('dur') === '' ? 0.8 : P.n('dur'));
    const kind = P.raw('trans') || 'wipe';
    rt.trans = P.raw('mode') === 'both' ? { phase: 'out', t: 0, dur: d / 2, target: null, kind } : { phase: 'in', t: 0, dur: d, kind };
  },
});
defAct('cam.zoom', {
  cat: 'cam', label: 'Zoom da câmera', text: 'Zoom da câmera: {z}%', icon: 'zoom',
  params: [{ id: 'z', label: 'zoom %', type: 'number', default: 150 }],
  run: (rt, _, P) => { rt.cam.targetZoom = Math.max(0.25, Math.min(5, P.n('z') / 100)); },
});
defAct('cam.moveTo', {
  cat: 'cam', label: 'Mover câmera', text: 'Mover a câmera para X {x}, Y {y}', icon: 'camera',
  help: 'Desliga o "seguir" da câmera.',
  params: [{ id: 'x', label: 'X', type: 'number', default: 0 }, { id: 'y', label: 'Y', type: 'number', default: 0 }],
  run: (rt, _, P) => { rt.cam.follow = null; rt.cam.locked = true; rt.cam.x = P.n('x'); rt.cam.y = P.n('y'); },
});
defAct('cam.follow', {
  cat: 'cam', label: 'Câmera seguir objeto', text: 'A câmera segue {object}', icon: 'camera',
  params: [{ id: 'object', label: 'objeto', type: 'object' }],
  run: (rt, _, P, ctx) => {
    const list = rt.picked(ctx, P.raw('object'));
    if (list[0]) { rt.cam.follow = list[0]; rt.cam.locked = false; }
  },
});
defAct('cam.bgColor', {
  cat: 'cam', label: 'Cor de fundo', text: 'Mudar a cor de fundo para {color}', icon: 'palette',
  params: [{ id: 'color', label: 'cor', type: 'color', default: '#5fb8ff' }],
  run: (rt, _, P) => { rt.bgColor = P.raw('color'); },
});
defAct('cam.layerVisible', {
  cat: 'cam', label: 'Mostrar/esconder camada', text: '{show} a camada {layer}', icon: 'layers',
  params: [{ id: 'show', label: 'ação', type: 'choice', options: [{ value: 'show', label: 'Mostrar' }, { value: 'hide', label: 'Esconder' }], default: 'hide' }, { id: 'layer', label: 'camada', type: 'layer', default: 'hud' }],
  run: (rt, _, P) => { const l = rt.layerById[P.raw('layer')]; if (l) rt.layerById[l.id] = { ...l, visible: P.raw('show') === 'show' }; },
});

export { COMPARE_OPS };
