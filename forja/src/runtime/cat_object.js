// =============================================================================
// runtime/cat_object.js — Blocos de objeto: colisão, toque no objeto, posição,
// variáveis da instância, aparência, movimento simples, criação e destruição.
// =============================================================================
import { defCond, defAct, compare, EASES, BUTTON_KEYS, CONDS } from './catalog.js';
import { particleOptions } from './cat_system.js';

const cmpParam = { id: 'op', label: 'comparação', type: 'compare', default: '=' };
const ALL = ['sprite', 'shape', 'tiled', 'text', 'bar', 'button', 'joystick'];
const VISUAL = ['sprite', 'shape', 'tiled', 'text', 'bar'];

// ================================================================ CONDIÇÕES
function collide(trigger) {
  return (rt, ctx, c, P) => {
    const otherId = P.raw('other');
    if (!otherId) return false;
    const A = rt.picked(ctx, c.obj);
    const B = rt.picked(ctx, otherId);
    const pa = new Set(), pb = new Set();
    const mem = trigger ? (rt.collMem.get(c.id) || new Set()) : null;
    const now = trigger ? new Set() : null;
    for (const a of A) {
      const hits = rt.overlapsIn(a, B, otherId);
      for (const b of hits) {
        if (trigger) {
          const k = a.uid + ':' + b.uid;
          now.add(k);
          if (mem.has(k)) continue;
        }
        pa.add(a); pb.add(b);
      }
    }
    if (trigger) rt.collMem.set(c.id, now);
    if (c.not && !trigger) {
      const out = A.filter((a) => !pa.has(a));
      ctx.sol.set(c.obj, out);
      return out.length > 0;
    }
    if (otherId === c.obj) {
      const u = [...new Set([...pa, ...pb])];
      ctx.sol.set(c.obj, u);
    } else {
      ctx.sol.set(c.obj, [...pa]);
      ctx.sol.set(otherId, [...pb]);
    }
    return pa.size > 0;
  };
}

defCond('obj.collides', {
  cat: 'obj', scope: 'object', label: 'Ao colidir com', text: '{obj} colide com {other}', trigger: true, icon: 'collide', kinds: VISUAL,
  help: 'Dispara no momento em que os dois se encostam.',
  params: [{ id: 'other', label: 'com', type: 'object' }],
  custom: collide(true),
});
defCond('obj.overlaps', {
  cat: 'obj', scope: 'object', label: 'Está encostando em', text: '{obj} está encostando em {other}', icon: 'collide', kinds: VISUAL,
  help: 'Verdadeiro enquanto estiverem encostados (todo quadro).',
  params: [{ id: 'other', label: 'em', type: 'object' }],
  custom: collide(false),
});
defCond('obj.tapped', {
  cat: 'touch', scope: 'object', label: 'Ao tocar no objeto', text: 'Ao tocar em {obj}', trigger: true, icon: 'touch', kinds: ALL,
  custom: (rt, ctx, c) => {
    const taps = rt.input.tapEvents;
    if (!taps.length && !(c.obj && rt.project.objects[c.obj]?.kind === 'button')) return false;
    const list = rt.picked(ctx, c.obj);
    let out;
    if (rt.project.objects[c.obj]?.kind === 'button') out = list.filter((i) => i.pressed && !i.pressedPrev);
    else out = list.filter((i) => i.visible && !i.held && taps.some((p) => rt.hitTest(i, p.x, p.y)));
    if (out.length > 1) out = [out.reduce((a, b) => (a.z > b.z ? a : b))];
    ctx.sol.set(c.obj, out);
    return out.length > 0;
  },
});
defCond('obj.heldTouch', {
  cat: 'touch', scope: 'object', label: 'Quando o que está no dedo tocar em', text: 'Quando {held} no dedo tocar em {obj}', trigger: true, icon: 'touch', kinds: ALL,
  help: 'Ex.: a planta está no dedo e o dedo toca (ou solta) num quadradinho do gramado. Depois coloque as ações, como "Soltar o que está no dedo em". Deixe "o que está no dedo" vazio para qualquer coisa.',
  params: [{ id: 'held', label: 'o que está no dedo (opcional)', type: 'object', optional: true }],
  custom: (rt, ctx, c, P) => {
    const h = rt.held;
    if (!h || h.dead) return false;
    const want = P && P.raw('held');
    if (want && h.obj.id !== want) return false;
    if (h.heldSince === rt.frame) return false; // o toque que pegou não conta
    const pts = rt.input.tapEvents.slice();
    // arrastar com o dedo e soltar em cima também vale
    for (const p of rt.input.releaseEvents) if (Math.hypot(p.x - p.sx, p.y - p.sy) > 12) pts.push(p);
    if (!pts.length) return false;
    let out = rt.picked(ctx, c.obj).filter((i) => i !== h && i.visible && pts.some((p) => rt.hitTest(i, p.x, p.y)));
    if (out.length > 1) out = [out.reduce((a, b) => (a.z > b.z ? a : b))];
    if (!out.length) return false;
    ctx.sol.set(c.obj, out);
    if (h.obj.id !== c.obj) ctx.sol.set(h.obj.id, [h]);
    return true;
  },
});
defCond('obj.isHeld', {
  cat: 'touch', scope: 'object', label: 'Está no dedo', text: '{obj} está no dedo', icon: 'touch', kinds: ALL,
  help: 'Use "não" (inverter) para "não está no dedo": ex.: a planta só atira depois de plantada.',
  pick: (rt, inst) => !!inst.held,
});
defCond('obj.holding', {
  cat: 'touch', scope: 'object', label: 'Enquanto toca no objeto', text: 'Enquanto toca em {obj}', icon: 'touch', kinds: ALL,
  pick: (rt, inst) => {
    if (inst.obj.kind === 'button' || inst.obj.kind === 'joystick') return inst.pressed;
    for (const p of rt.input.pointers.values()) if (!p.claim && rt.hitTest(inst, p.x, p.y)) return true;
    return false;
  },
});
defCond('obj.released', {
  cat: 'touch', scope: 'object', label: 'Ao soltar o objeto', text: 'Ao soltar o dedo de {obj}', trigger: true, icon: 'touch', kinds: ALL,
  pick: (rt, inst) => {
    if (inst.obj.kind === 'button') return !inst.pressed && inst.pressedPrev;
    return rt.input.releaseEvents.some((p) => rt.hitTest(inst, p.x, p.y));
  },
});
defCond('obj.created', {
  cat: 'obj', scope: 'object', label: 'Quando é criado', text: 'Quando {obj} é criado', trigger: true, icon: 'plus', kinds: ALL,
  pick: (rt, inst) => inst.created,
});
defCond('obj.comparePos', {
  cat: 'obj', scope: 'object', label: 'Comparar posição', text: '{obj}: {axis} {op} {value}', icon: 'position', kinds: ALL,
  params: [{ id: 'axis', label: 'eixo', type: 'choice', options: [{ value: 'x', label: 'X' }, { value: 'y', label: 'Y' }], default: 'x' }, cmpParam, { id: 'value', label: 'valor', type: 'number', default: 0 }],
  pick: (rt, inst, P) => compare(P.raw('axis') === 'y' ? inst.y : inst.x, P.raw('op'), P.n('value')),
});
defCond('obj.compareVar', {
  cat: 'var', scope: 'object', label: 'Comparar variável do objeto', text: '{obj}: {ivar} {op} {value}', icon: 'variable', kinds: ALL,
  params: [{ id: 'ivar', label: 'variável', type: 'ivar' }, cmpParam, { id: 'value', label: 'valor', type: 'expr', default: '0' }],
  pick: (rt, inst, P) => compare(inst.vars[String(P.raw('ivar')).toLowerCase()], P.raw('op'), P.v('value')),
});
defCond('obj.outside', {
  cat: 'obj', scope: 'object', label: 'Está fora da tela', text: '{obj} está fora da tela', icon: 'outside', kinds: VISUAL,
  pick: (rt, inst) => {
    const L = rt.camLeft(), T = rt.camTop(), W = rt.view.visW / rt.cam.zoom, H = rt.view.visH / rt.cam.zoom;
    const b = inst.box();
    return b.l + b.w < L || b.l > L + W || b.t + b.h < T || b.t > T + H;
  },
});
defCond('obj.outsideScene', {
  cat: 'obj', scope: 'object', label: 'Saiu da cena', text: '{obj} saiu da área da cena', icon: 'outside', kinds: VISUAL,
  pick: (rt, inst) => { const b = inst.box(); return b.l + b.w < 0 || b.l > rt.scene.width || b.t + b.h < 0 || b.t > rt.scene.height; },
});
defCond('obj.visible', {
  cat: 'look', scope: 'object', label: 'Está visível', text: '{obj} está visível', icon: 'eye', kinds: ALL,
  pick: (rt, inst) => inst.visible,
});
defCond('obj.flipped', {
  cat: 'look', scope: 'object', label: 'Está espelhado', text: '{obj} está virado para a esquerda', icon: 'flip', kinds: ['sprite', 'tiled'],
  pick: (rt, inst) => inst.flip,
});
defCond('obj.animIs', {
  cat: 'look', scope: 'object', label: 'Animação atual é', text: '{obj} está com a animação {anim}', icon: 'film', kinds: ['sprite'],
  params: [{ id: 'anim', label: 'animação', type: 'anim' }],
  pick: (rt, inst, P) => inst.anim === P.raw('anim'),
});
defCond('obj.animEnded', {
  cat: 'look', scope: 'object', label: 'Quando a animação terminar', text: 'Quando a animação de {obj} terminar', trigger: true, icon: 'film', kinds: ['sprite'],
  help: 'Funciona com animações sem repetição.',
  pick: (rt, inst) => inst.animJustEnded === rt.frame - 1 || inst.animJustEnded === rt.frame,
});
defCond('obj.count', {
  cat: 'obj', scope: 'object', label: 'Quantidade na cena', text: 'Quantidade de {obj} {op} {n}', icon: 'count', kinds: ALL,
  params: [cmpParam, { id: 'n', label: 'quantidade', type: 'number', default: 0 }],
  custom: (rt, ctx, c, P) => compare(rt.instancesOf(c.obj).length, P.raw('op'), P.n('n')) !== !!c.not,
});
defCond('obj.near', {
  cat: 'obj', scope: 'object', label: 'Está perto de', text: '{obj} está a menos de {d} px de {other}', icon: 'near', kinds: VISUAL,
  params: [{ id: 'd', label: 'distância', type: 'number', default: 100 }, { id: 'other', label: 'de', type: 'object' }],
  pick: (rt, inst, P, ctx) => {
    const d = P.n('d');
    return rt.picked(ctx, P.raw('other')).some((o) => o !== inst && Math.hypot(o.x - inst.x, o.y - inst.y) < d);
  },
});
defCond('obj.pickRandom', {
  cat: 'obj', scope: 'object', label: 'Escolher um aleatório', text: 'Escolher um {obj} aleatório', icon: 'dice', kinds: ALL,
  custom: (rt, ctx, c) => {
    const l = rt.picked(ctx, c.obj);
    if (!l.length) return false;
    ctx.sol.set(c.obj, [l[Math.floor(Math.random() * l.length)]]);
    return true;
  },
});
defCond('obj.pickNearest', {
  cat: 'obj', scope: 'object', label: 'Escolher o mais perto', text: 'Escolher o {obj} mais perto de X {x}, Y {y}', icon: 'near', kinds: ALL,
  params: [{ id: 'x', label: 'X', type: 'number', default: 0 }, { id: 'y', label: 'Y', type: 'number', default: 0 }],
  custom: (rt, ctx, c, P) => {
    const l = rt.picked(ctx, c.obj);
    if (!l.length) return false;
    const x = P.n('x'), y = P.n('y');
    let best = null, bd = Infinity;
    for (const i of l) { const d = Math.hypot(i.x - x, i.y - y); if (d < bd) { bd = d; best = i; } }
    ctx.sol.set(c.obj, [best]);
    return true;
  },
});
defCond('obj.forEach', {
  cat: 'obj', scope: 'object', label: 'Para cada', text: 'Para cada {obj}', icon: 'repeat', kinds: ALL,
  help: 'Roda as ações separadamente para cada um.',
  loop: (rt, ctx, c, P, next) => {
    const l = rt.picked(ctx, c.obj);
    const prev = rt.loopIndex;
    l.forEach((inst, i) => {
      rt.loopIndex = i;
      const sol = new Map(ctx.sol);
      sol.set(c.obj, [inst]);
      next({ sol });
    });
    rt.loopIndex = prev;
  },
});
defCond('obj.btnPressed', {
  cat: 'ctl', scope: 'object', label: 'Botão está apertado', text: '{obj} está apertado', icon: 'gamepad', kinds: ['button'],
  pick: (rt, inst) => inst.pressed,
});

// ================================================================ AÇÕES
// ---------------------------------------------------------------- criar / destruir
defAct('obj.destroy', {
  cat: 'obj', scope: 'object', label: 'Destruir', text: 'Destruir {obj}', icon: 'trash', kinds: ALL,
  run: (rt, inst) => rt.destroy(inst),
});
defAct('obj.spawn', {
  cat: 'obj', scope: 'object', label: 'Criar outro objeto aqui', text: '{obj} cria {object} (deslocamento {dx}, {dy})', icon: 'plus', kinds: VISUAL,
  help: 'Cria um objeto na posição deste (ex.: o herói atira uma bala). Com "espelhado", o deslocamento X inverte.',
  params: [{ id: 'object', label: 'objeto', type: 'object' }, { id: 'dx', label: 'desloc. X', type: 'number', default: 0 }, { id: 'dy', label: 'desloc. Y', type: 'number', default: 0 }, { id: 'aim', label: 'mesmo ângulo/direção', type: 'bool', default: true }],
  run: (rt, inst, P, ctx) => {
    const obj = rt.project.objects[P.raw('object')];
    if (!obj) return;
    const dx = P.n('dx') * (inst.flip ? -1 : 1);
    const n = rt.createInstance(obj, inst.x + dx, inst.y + P.n('dy'), obj.kind === 'button' || obj.kind === 'joystick' ? null : inst.layer);
    if (P.raw('aim') !== false && P.raw('aim') !== 'false') {
      n.angle = inst.angle + (obj.defaultAngle || 0);
      if (inst.flip && !inst.angle) { n.flip = true; n.angle = obj.defaultAngle ? 180 - obj.defaultAngle : 0; n.moveAngle = 180; }
      const b = n.behs.find((x) => x.type === 'bullet');
      if (b) { b.angle = inst.flip && !inst.angle ? 180 : n.angle; b.inited = false; if (inst.flip && !inst.angle && b.params.rotate) n.flip = false; }
    }
    const cur = ctx.sol.get(obj.id);
    ctx.sol.set(obj.id, cur && ctx.spawnedThis ? [...cur, n] : [n]);
    ctx.spawnedThis = true;
  },
});
defAct('obj.spawnAt', {
  cat: 'obj', scope: 'object', label: 'Criar outro objeto no ponto (pivô)', text: '{obj} cria {object} no ponto {point}', icon: 'plus', kinds: VISUAL,
  help: 'Os pontos são marcados no objeto (aba Objetos, card "Pontos"). Ex.: a ervilha sai da boca da planta.',
  params: [{ id: 'object', label: 'objeto', type: 'object' }, { id: 'point', label: 'ponto', type: 'point', default: '' }, { id: 'aim', label: 'mesmo ângulo/direção', type: 'bool', default: true }],
  run: (rt, inst, P, ctx) => {
    const obj = rt.project.objects[P.raw('object')];
    if (!obj) return;
    const pt = rt.pointOf(inst, P.raw('point'));
    const n = rt.createInstance(obj, pt.x, pt.y, obj.kind === 'button' || obj.kind === 'joystick' ? null : inst.layer);
    if (P.raw('aim') !== false && P.raw('aim') !== 'false') {
      n.angle = inst.angle + (obj.defaultAngle || 0);
      if (inst.flip && !inst.angle) { n.flip = true; n.angle = obj.defaultAngle ? 180 - obj.defaultAngle : 0; n.moveAngle = 180; }
      const b = n.behs.find((x) => x.type === 'bullet');
      if (b) { b.angle = inst.flip && !inst.angle ? 180 : n.angle; b.inited = false; if (inst.flip && !inst.angle && b.params.rotate) n.flip = false; }
    }
    const cur = ctx.sol.get(obj.id);
    ctx.sol.set(obj.id, cur && ctx.spawnedThis ? [...cur, n] : [n]);
    ctx.spawnedThis = true;
  },
});
defAct('obj.toPoint', {
  cat: 'obj', scope: 'object', label: 'Ir para o ponto de outro objeto', text: '{obj} vai para o ponto {point2} de {other}', icon: 'move', kinds: VISUAL,
  params: [{ id: 'other', label: 'outro objeto', type: 'object' }, { id: 'point2', label: 'nome do ponto', type: 'text', default: '' }],
  run: (rt, inst, P, ctx) => {
    const o = rt.picked(ctx, P.raw('other')).find((i) => i !== inst);
    if (!o) return;
    const pt = rt.pointOf(o, String(P.s('point2') || '').trim());
    inst.x = pt.x; inst.y = pt.y;
  },
});
defAct('obj.fadeOut', {
  cat: 'look', scope: 'object', label: 'Sumir aos poucos', text: 'Sumir {obj} em {s} s e destruir', icon: 'fade', kinds: VISUAL,
  params: [{ id: 's', label: 'segundos', type: 'number', default: 0.5 }],
  run: (rt, inst, P) => rt.tween(inst, 'opacity', 0, P.n('s'), 'linear', 'destroy'),
});

// ---------------------------------------------------------------- posição
defAct('obj.setPos', {
  cat: 'move', scope: 'object', label: 'Definir posição', text: 'Colocar {obj} em X {x}, Y {y}', icon: 'position', kinds: ALL,
  params: [{ id: 'x', label: 'X', type: 'number', default: 0 }, { id: 'y', label: 'Y', type: 'number', default: 0 }],
  run: (rt, inst, P) => { inst.x = P.n('x'); inst.y = P.n('y'); },
});
defAct('obj.moveBy', {
  cat: 'move', scope: 'object', label: 'Mover um pouco', text: 'Mover {obj} {dx} em X e {dy} em Y', icon: 'move', kinds: ALL,
  params: [{ id: 'dx', label: 'X', type: 'number', default: 10 }, { id: 'dy', label: 'Y', type: 'number', default: 0 }],
  run: (rt, inst, P) => { inst.x += P.n('dx'); inst.y += P.n('dy'); },
});
defAct('obj.moveForward', {
  cat: 'move', scope: 'object', label: 'Mover para frente', text: 'Mover {obj} {d} px para frente (no ângulo)', icon: 'move', kinds: VISUAL,
  params: [{ id: 'd', label: 'pixels', type: 'number', default: 5 }],
  run: (rt, inst, P) => { const a = (inst.angle * Math.PI) / 180; const d = P.n('d'); inst.x += Math.cos(a) * d; inst.y += Math.sin(a) * d; },
});
defAct('obj.moveToObj', {
  cat: 'move', scope: 'object', label: 'Ir até outro objeto', text: 'Colocar {obj} na posição de {other}', icon: 'position', kinds: ALL,
  params: [{ id: 'other', label: 'objeto', type: 'object' }],
  run: (rt, inst, P, ctx) => { const o = rt.picked(ctx, P.raw('other'))[0]; if (o) { inst.x = o.x; inst.y = o.y; } },
});
defAct('obj.followTouch', {
  cat: 'move', scope: 'object', label: 'Seguir o dedo', text: '{obj} segue o dedo ({axis})', icon: 'touch', kinds: ALL,
  help: 'Com "Ao tocar em..." o objeto gruda no dedo até ser solto (use "Soltar o que está no dedo em..."). Com "Enquanto toca a tela" ele segue o dedo enquanto o dedo estiver na tela.',
  params: [{ id: 'axis', label: 'direção', type: 'choice', default: 'xy', options: [{ value: 'xy', label: 'para todo lado' }, { value: 'x', label: 'só para os lados' }, { value: 'y', label: 'só para cima e baixo' }] }],
  run: (rt, inst, P, ctx) => {
    const p = rt.screenToWorld(rt.input.lastX, rt.input.lastY);
    const ax = P.raw('axis') || 'xy';
    // bloco de um toque só (ex.: "Ao tocar em Carta"): o objeto fica grudado no dedo
    const oneShot = ctx && ctx.ev && ctx.ev.conds && ctx.ev.conds.some((c) => CONDS[c.type] && CONDS[c.type].trigger);
    if (oneShot) {
      if (rt.held && rt.held !== inst && !rt.held.dead) rt.dropHeld(null, true);
      if (!inst.held) inst.heldFrom = { x: inst.x, y: inst.y };
      inst.held = true; inst.heldAxis = null; inst.heldSince = rt.frame; // grudado no dedo: segue para todo lado
      inst.z = rt.zCounter++;
      rt.held = inst;
    }
    const hw = Math.abs(inst.w) / 2, hh = Math.abs(inst.h) / 2;
    const W = rt.scene.width, H = rt.scene.height;
    if (ax !== 'y') inst.x = Math.max(hw, Math.min(W - hw, p.x));
    if (ax !== 'x') inst.y = Math.max(hh, Math.min(H - hh, p.y));
  },
});
defAct('obj.moveToward', {
  cat: 'move', scope: 'object', label: 'Andar em direção a', text: 'Mover {obj} {d} px em direção a {other}', icon: 'near', kinds: VISUAL,
  params: [{ id: 'd', label: 'pixels por quadro', type: 'number', default: 2 }, { id: 'other', label: 'objeto', type: 'object' }],
  run: (rt, inst, P, ctx) => {
    const o = rt.picked(ctx, P.raw('other'))[0];
    if (!o || o === inst) return;
    const dx = o.x - inst.x, dy = o.y - inst.y, len = Math.hypot(dx, dy);
    const d = Math.min(len, P.n('d'));
    if (len > 0) { inst.x += (dx / len) * d; inst.y += (dy / len) * d; }
  },
});
defAct('obj.tween', {
  cat: 'move', scope: 'object', label: 'Animar (deslizar)', text: 'Animar {obj}: {prop} até {to} em {s} s ({ease})', icon: 'tween', kinds: ALL,
  help: 'Muda suavemente uma propriedade. Ótimo para portas, menus e efeitos.',
  params: [
    { id: 'prop', label: 'propriedade', type: 'choice', default: 'y', options: [{ value: 'x', label: 'X' }, { value: 'y', label: 'Y' }, { value: 'angle', label: 'ângulo' }, { value: 'opacity', label: 'opacidade %' }, { value: 'scale', label: 'escala' }, { value: 'w', label: 'largura' }, { value: 'h', label: 'altura' }] },
    { id: 'to', label: 'até', type: 'number', default: 100 },
    { id: 's', label: 'segundos', type: 'number', default: 0.5 },
    { id: 'ease', label: 'estilo', type: 'ease', options: EASES, default: 'outQuad' },
  ],
  run: (rt, inst, P) => rt.tween(inst, P.raw('prop'), P.n('to'), P.n('s'), P.raw('ease')),
});

// ---------------------------------------------------------------- ângulo
defAct('obj.setAngle', {
  cat: 'move', scope: 'object', label: 'Definir ângulo', text: 'Ângulo de {obj} = {a}°', icon: 'rotate', kinds: VISUAL,
  params: [{ id: 'a', label: 'graus', type: 'number', default: 0 }],
  run: (rt, inst, P) => { inst.angle = P.n('a'); },
});
defAct('obj.rotate', {
  cat: 'move', scope: 'object', label: 'Girar', text: 'Girar {obj} {a}°', icon: 'rotate', kinds: VISUAL,
  params: [{ id: 'a', label: 'graus', type: 'number', default: 15 }],
  run: (rt, inst, P) => { inst.angle += P.n('a'); },
});
defAct('obj.lookAt', {
  cat: 'move', scope: 'object', label: 'Olhar para objeto', text: '{obj} olha para {other}', icon: 'eye', kinds: VISUAL,
  params: [{ id: 'other', label: 'objeto', type: 'object' }],
  run: (rt, inst, P, ctx) => { const o = rt.picked(ctx, P.raw('other'))[0]; if (o) inst.angle = (Math.atan2(o.y - inst.y, o.x - inst.x) * 180) / Math.PI; },
});
defAct('obj.lookAtPoint', {
  cat: 'move', scope: 'object', label: 'Olhar para ponto', text: '{obj} olha para X {x}, Y {y}', icon: 'eye', kinds: VISUAL,
  params: [{ id: 'x', label: 'X', type: 'number', default: 'toqueX' }, { id: 'y', label: 'Y', type: 'number', default: 'toqueY' }],
  run: (rt, inst, P) => { inst.angle = (Math.atan2(P.n('y') - inst.y, P.n('x') - inst.x) * 180) / Math.PI; },
});

// ---------------------------------------------------------------- aparência
defAct('obj.setVisible', {
  cat: 'look', scope: 'object', label: 'Mostrar / esconder', text: '{show} {obj}', icon: 'eye', kinds: ALL,
  params: [{ id: 'show', label: 'ação', type: 'choice', options: [{ value: 'show', label: 'Mostrar' }, { value: 'hide', label: 'Esconder' }, { value: 'toggle', label: 'Alternar' }], default: 'hide' }],
  run: (rt, inst, P) => { const s = P.raw('show'); inst.visible = s === 'toggle' ? !inst.visible : s === 'show'; },
});
defAct('obj.setOpacity', {
  cat: 'look', scope: 'object', label: 'Transparência', text: 'Opacidade de {obj} = {v}%', icon: 'fade', kinds: ALL,
  params: [{ id: 'v', label: 'opacidade %', type: 'number', default: 50 }],
  run: (rt, inst, P) => { inst.opacity = Math.max(0, Math.min(1, P.n('v') / 100)); },
});
defAct('obj.setSize', {
  cat: 'look', scope: 'object', label: 'Definir tamanho', text: 'Tamanho de {obj}: {w} × {h}', icon: 'resize', kinds: ALL,
  params: [{ id: 'w', label: 'largura', type: 'number', default: 32 }, { id: 'h', label: 'altura', type: 'number', default: 32 }],
  run: (rt, inst, P) => { inst.w = P.n('w'); inst.h = P.n('h'); },
});
defAct('obj.scale', {
  cat: 'look', scope: 'object', label: 'Escala', text: 'Escala de {obj} = {s}% do tamanho original', icon: 'resize', kinds: ALL,
  params: [{ id: 's', label: 'escala %', type: 'number', default: 150 }],
  run: (rt, inst, P) => { const k = P.n('s') / 100; inst.w = inst.obj.w * k; inst.h = inst.obj.h * k; },
});
defAct('obj.flip', {
  cat: 'look', scope: 'object', label: 'Espelhar', text: 'Espelhar {obj}: {mode}', icon: 'flip', kinds: ['sprite', 'tiled'],
  params: [{ id: 'mode', label: 'modo', type: 'choice', options: [{ value: 'left', label: 'olhar p/ esquerda' }, { value: 'right', label: 'olhar p/ direita' }, { value: 'toggle', label: 'inverter' }], default: 'toggle' }],
  run: (rt, inst, P) => { const m = P.raw('mode'); inst.flip = m === 'toggle' ? !inst.flip : m === 'left'; },
});
defAct('obj.anim', {
  cat: 'look', scope: 'object', label: 'Tocar animação', text: 'Tocar a animação {anim} em {obj}', icon: 'film', kinds: ['sprite'],
  params: [{ id: 'anim', label: 'animação', type: 'anim' }, { id: 'restart', label: 'recomeçar se já estiver tocando', type: 'bool', default: false }],
  run: (rt, inst, P) => { inst.setAnim(P.raw('anim'), P.b('restart')); inst.animLocked = rt.time + 0.05; inst.manualAnim = P.raw('anim'); },
});
defAct('obj.animSpeed', {
  cat: 'look', scope: 'object', label: 'Velocidade da animação', text: 'Velocidade da animação de {obj} = {v}%', icon: 'speed', kinds: ['sprite'],
  params: [{ id: 'v', label: '%', type: 'number', default: 100 }],
  run: (rt, inst, P) => { inst.animSpeed = Math.max(0, P.n('v') / 100); },
});
defAct('obj.blink', {
  cat: 'look', scope: 'object', label: 'Piscar', text: 'Piscar {obj} por {s} s', icon: 'flash', kinds: ALL,
  params: [{ id: 's', label: 'segundos', type: 'number', default: 1 }],
  run: (rt, inst, P) => { inst.blinkT = P.n('s'); },
});
defAct('obj.tint', {
  cat: 'look', scope: 'object', label: 'Colorir', text: 'Colorir {obj} com {color}', icon: 'palette', kinds: VISUAL,
  help: 'Em textos e formas troca a cor. Em sprites pinta por cima (use "nenhuma" para voltar).',
  params: [{ id: 'color', label: 'cor', type: 'color', default: '#ff4d4d' }, { id: 'none', label: 'remover cor', type: 'bool', default: false }],
  run: (rt, inst, P) => { inst.tint = P.b('none') ? null : P.raw('color'); },
});
defAct('obj.toFront', {
  cat: 'look', scope: 'object', label: 'Trazer para frente', text: 'Trazer {obj} para {where}', icon: 'layers', kinds: ALL,
  params: [{ id: 'where', label: 'onde', type: 'choice', options: [{ value: 'front', label: 'a frente' }, { value: 'back', label: 'trás' }], default: 'front' }],
  run: (rt, inst, P) => { inst.z = P.raw('where') === 'back' ? -(rt.zCounter++) : rt.zCounter++; },
});
defAct('obj.particles', {
  cat: 'look', scope: 'object', label: 'Partículas no objeto', text: 'Partículas {preset} em {obj}', icon: 'sparkle', kinds: VISUAL,
  params: [{ id: 'preset', label: 'efeito', type: 'particle', options: particleOptions, default: 'brilho' }],
  run: (rt, inst, P) => rt.particles.emit(P.raw('preset'), inst.x, inst.y),
});
defAct('obj.setText', {
  cat: 'look', scope: 'object', label: 'Mudar texto', text: 'Mudar texto de {obj} para "{text}"', icon: 'text', kinds: ['text'],
  help: 'Use {variável} dentro do texto. Ex.: Pontos: {pontos}',
  params: [{ id: 'text', label: 'texto', type: 'text', default: 'Texto {pontos}' }],
  run: (rt, inst, P) => { inst.text = String(P.raw('text') ?? ''); },
});
defAct('obj.setTextNow', {
  cat: 'look', scope: 'object', label: 'Fixar texto calculado', text: 'Fixar texto de {obj} como "{text}" (calculado agora)', icon: 'text', kinds: ['text'],
  params: [{ id: 'text', label: 'texto', type: 'text', default: '{pontos}' }],
  run: (rt, inst, P) => { inst.text = P.s('text').replace(/[{}]/g, ''); },
});

// ---------------------------------------------------------------- variáveis da instância
defAct('obj.setVar', {
  cat: 'var', scope: 'object', label: 'Definir variável do objeto', text: '{obj}: definir {ivar} = {value}', icon: 'variable', kinds: ALL,
  params: [{ id: 'ivar', label: 'variável', type: 'ivar' }, { id: 'value', label: 'valor', type: 'expr', default: '0' }],
  run: (rt, inst, P) => { inst.vars[String(P.raw('ivar')).toLowerCase()] = P.v('value'); },
});
defAct('obj.addVar', {
  cat: 'var', scope: 'object', label: 'Somar na variável do objeto', text: '{obj}: somar {value} em {ivar}', icon: 'plus', kinds: ALL,
  params: [{ id: 'ivar', label: 'variável', type: 'ivar' }, { id: 'value', label: 'quanto', type: 'number', default: 1 }],
  run: (rt, inst, P) => { const k = String(P.raw('ivar')).toLowerCase(); inst.vars[k] = (Number(inst.vars[k]) || 0) + P.n('value'); },
});

// ---------------------------------------------------------------- comportamentos
defAct('obj.behEnable', {
  cat: 'beh', scope: 'object', label: 'Ligar/desligar comportamento', text: '{on} o comportamento {beh} de {obj}', icon: 'magic', kinds: ALL,
  params: [{ id: 'on', label: 'ação', type: 'choice', options: [{ value: 'on', label: 'Ligar' }, { value: 'off', label: 'Desligar' }], default: 'off' }, { id: 'beh', label: 'comportamento', type: 'behavior' }],
  run: (rt, inst, P) => { const b = inst.behs.find((x) => x.type === P.raw('beh')); if (b) { b.enabled = P.raw('on') === 'on'; rt.invalidateSolids(); } },
});

export { BUTTON_KEYS };
