// =============================================================================
// editor/rules.js — Regras escritas em português viram eventos de verdade.
//   "Toda vez que o jogador pular em cima do inimigo, ele morre"
//   -> QUANDO jogador colide com inimigo E jogador está caindo
//      FAZ  efeito no inimigo, som, destruir inimigo, jogador quica
// O texto é lido com padrões simples (verbos e objetos do jogo). O que não for
// entendido é avisado em vez de inventado.
// =============================================================================
import { newEvent, newCond, newAct, objList } from '../core/project.js';
import { matchIdentity, norm } from '../assets/identity.js';
import { findPlayer, ensureVar, ensureSound, ensureMusic } from '../assets/library.js';
import { SFX_PRESETS, SONG_LIST } from '../assets/sounds.js';

const NUM = { um: 1, uma: 1, dois: 2, duas: 2, tres: 3, quatro: 4, cinco: 5, seis: 6, sete: 7, oito: 8, nove: 9, dez: 10, quinze: 15, vinte: 20, trinta: 30, cem: 100, mil: 1000 };
const num = (s, d = 1) => { if (s == null || s === '') return d; const n = Number(s); return isNaN(n) ? (NUM[s] ?? d) : n; };
const NUMRE = '(\\d+|um|uma|dois|duas|tres|quatro|cinco|seis|sete|oito|nove|dez|quinze|vinte|trinta|cem|mil)';

// palavras que nunca são objetos (senão "vida" viraria o coração, "ponto" a moeda...)
const NOT_OBJ = new Set(['vida', 'vidas', 'ponto', 'pontos', 'tela', 'cena', 'fase', 'jogo', 'tempo', 'segundo', 'segundos', 'som', 'musica', 'mensagem', 'eu', 'ele', 'ela', 'cima', 'fundo', 'final', 'meta', 'objetivo', 'item', 'premio', 'principal', 'grande', 'pequeno', 'mini', 'rapido', 'rapida', 'velocidade', 'turbo', 'escudo', 'invencivel', 'gigante', 'crescer', 'aumentar', 'diminuir', 'encolher', 'pulo', 'super pulo', 'protecao', 'gol', 'gols', 'moedas', 'estrelas']);

const DANGER = ['inimigo', 'perseguidor', 'perigo', 'tiro', 'adversario'];
const PICKUP = ['moeda', 'vida', 'velocidade', 'superpulo', 'invencivel', 'gigante', 'pequeno'];

/** Que tipo de coisa é o objeto (pelo "O que é isto?", pelo nome ou pelos comportamentos). */
function kindOf(p, o) {
  if (o.identity) return o.identity;
  const m = matchIdentity(String(o.name).replace(/_/g, ' ')) || (o.library && matchIdentity(o.library));
  if (m) return m.id;
  const bs = o.behaviors.map((b) => b.type);
  if (o === findPlayer(p)) return 'jogador';
  if (bs.includes('hazard') || bs.includes('patrol')) return 'inimigo';
  if (bs.includes('collect')) return 'moeda';
  if (bs.includes('solid')) return 'chao';
  return null;
}

/** Objetos citados no texto, em ordem: pelo nome ("Gol_do_robô") ou pelo tipo ("inimigo"). */
function findMentions(p, t) {
  const objs = objList(p).filter((o) => o.kind !== 'joystick');
  const player = findPlayer(p);
  const out = [];
  const used = new Array(t.length).fill(false);
  const take = (start, end, o, word) => {
    for (let i = start; i < end; i++) if (used[i]) return;
    for (let i = start; i < end; i++) used[i] = true;
    out.push({ o, start, end, word });
  };
  // 1) nomes exatos (mais longos primeiro)
  const names = [];
  for (const o of objs) {
    for (const a of [norm(String(o.name).replace(/_/g, ' ')), o.identityText ? norm(o.identityText) : '']) if (a && a.length > 1 && !NOT_OBJ.has(a)) names.push([a, o]);
  }
  names.sort((x, y) => y[0].length - x[0].length);
  for (const [a, o] of names) {
    const re = new RegExp('(^|\\s)(' + a.replace(/ /g, '\\s+') + ')(s|es)?(?=\\s|$)', 'g');
    let m;
    while ((m = re.exec(t))) { const s = m.index + m[1].length; take(s, s + m[2].length + (m[3] || '').length, o, a); }
  }
  // 2) tipos ("o jogador", "um inimigo", "a moeda")
  const kinds = new Map();
  for (const o of objs) { const k = kindOf(p, o); if (k && !kinds.has(k)) kinds.set(k, o); }
  if (player) kinds.set('jogador', player);
  const words = [...t.matchAll(/[a-z0-9]+/g)];
  const missing = [];
  for (let i = 0; i < words.length; i++) {
    for (const span of [2, 1]) {
      const ws = words.slice(i, i + span);
      if (ws.length < span) continue;
      const phrase = ws.map((w) => w[0]).join(' ');
      if (NOT_OBJ.has(phrase) || (span === 1 && phrase.length < 3)) continue;
      const idt = matchIdentity(phrase);
      if (!idt) continue;
      const start = ws[0].index, end = ws[ws.length - 1].index + ws[ws.length - 1][0].length;
      if (used.slice(start, end).some(Boolean)) continue;
      const o = kinds.get(idt.id);
      if (o) { take(start, end, o, phrase); i += span - 1; break; }
      if (span === 1) missing.push(phrase);
    }
  }
  out.sort((a, b) => a.start - b.start);
  return { list: out, missing };
}

// ---------------------------------------------------------------- condições
// cada uma: re (no texto sem acento) e build(m, ctx) -> { conds, kind, A, B } | { error }
const COND_RULES = [
  { re: /(cena|fase|jogo|partida) (comecar|comeca|iniciar|inicia|abrir|abre|carregar)|^comecar|^iniciar|no inicio|no comeco/, build: () => ({ conds: [newCond('sys.start')], kind: 'start' }) },
  { re: /(video|animacao|filme|gif) (acabar|terminar|acaba|termina|parar|chegar ao fim)|(acabar|terminar) o (video|filme)/, build: (m, c) => {
    const vids = objList(c.p).filter((o) => o.image && c.p.images[o.image] && (c.p.images[o.image].video || c.p.images[o.image].anims.some((a) => a.vid)));
    const A = c.before(m)[0]?.o || c.after(m)[0]?.o || vids[0] || null;
    if (!A) return { error: 'Não achei nenhum vídeo neste jogo. Importe um vídeo num objeto primeiro.' };
    return { conds: [newCond('obj.animEnded', A.id)], kind: 'animend', A };
  } },
  { re: /contagem (regressiva )?(acabar|terminar|acaba|termina)/, build: () => ({ conds: [newCond('sys.countdownEnd')], kind: 'cdend' }) },
  { re: /(tempo|cronometro) (acabar|terminar|acaba|termina|zerar|zera|esgotar|chegar a 0)/, build: (m, c) => { ensureVar(c.p, 'tempo', 0); return { conds: [newCond('time.timerEnd', null, { var: 'tempo' })], kind: 'timer' }; } },
  { re: new RegExp('a cada ' + NUMRE + '? ?segundos?'), build: (m) => ({ conds: [newCond('sys.every', null, { s: num(m[1]) })], kind: 'every' }) },
  { re: new RegExp('(depois de|apos|passar) ' + NUMRE + ' segundos?'), build: (m) => ({ conds: [newCond('sys.after', null, { s: num(m[2]) })], kind: 'after' }) },
  { re: /(tocar|toca|tocarem|clicar|clica|apertar|aperta) (na|a|em qualquer lugar da) tela/, build: () => ({ conds: [newCond('touch.tap')], kind: 'tap' }) },
  { re: /(apertar|aperta|pressionar|pressiona|clicar|clica|tocar|toca) (o |no |em )?botao( de)? ?(a|b|pular|atirar)?\b/, build: (m) => ({ conds: [newCond('ctl.pressed', null, { btn: m[4] === 'b' || m[4] === 'atirar' ? 'B' : 'A' })], kind: 'button' }) },
  { re: new RegExp('(pontos|moedas|gols|estrelas|[a-z]+) (chegar|chegarem|chega|for|forem|ficar|ficarem|passar|passarem|atingir|atingirem|der|derem|bater)( a| em| igual a| maior que)? ' + NUMRE), build: (m, c) => varCond(c, m[1], num(m[4])) },
  { re: new RegExp('(tiver|tiverem|fizer|fizerem|juntar|juntarem|pegar|pegarem|coletar|coletarem|marcar|marcarem) ' + NUMRE + ' (pontos|moedas|gols|estrelas)'), build: (m, c) => varCond(c, m[3], num(m[2])) },
  { re: /(vida|vidas) (acabar|acabarem|acaba|chegar a 0|zerar|terminar)|perder todas as vidas/, build: (m, c) => lifeEnd(c) },
  { re: /(pular|pula|pularem|pisar|pisa|pisarem|cair|cai|saltar|salta|subir|sobe) (em cima|encima|sobre|na cabeca)/, build: (m, c) => {
    const { A, B } = c.pair(m);
    if (!B) return { error: 'Em cima de quem? Escreva o nome do objeto (ex.: "em cima do inimigo").' };
    if (!A) return { error: 'Quem pula? Escreva "o jogador" ou o nome do personagem.' };
    const hz = B.behaviors.find((b) => b.type === 'hazard');
    if (hz && has(A, 'platform')) {
      // o Perigo já sabe quando é pisado (e faz o jogador quicar): usa o gatilho dele
      const setup = () => { hz.params.stomp = true; if (!hz.params.target) hz.params.target = A.id; };
      return { conds: [newCond('b:hazard:stomped', B.id)], kind: 'stomp', A, B, viaHazard: true, setup };
    }
    const conds = [newCond('obj.collides', A.id, { other: B.id })];
    if (A.behaviors.some((b) => b.type === 'platform')) conds.push(newCond('b:platform:falling', A.id));
    return { conds, kind: 'stomp', A, B };
  } },
  { re: /(chegar|chega|ficar|fica|estiver) (perto|proximo)|se aproximar|se aproxima/, build: (m, c) => {
    const { A, B } = c.pair(m);
    if (!A || !B) return { error: 'Perto de quem? Escreva os dois objetos.' };
    return { conds: [newCond('obj.near', A.id, { d: 80, other: B.id })], kind: 'near', A, B };
  } },
  { re: /(cair|cai|sair|sai|caiu|saiu) (da tela|da cena|no buraco|num buraco|do mapa|para fora|pra fora|no abismo)/, build: (m, c) => {
    const A = c.before(m)[0]?.o || c.player;
    if (!A) return { error: 'Quem cai? Escreva o nome do objeto.' };
    return { conds: [newCond('obj.outsideScene', A.id), newCond('sys.once')], kind: 'fall', A };
  } },
  { re: /(levar|leva|tomar|toma) dano|(for|e) atingido|se machucar|se machuca/, build: (m, c) => {
    const A = c.before(m)[0]?.o || c.player;
    if (!A || !A.behaviors.some((b) => b.type === 'health')) return { error: 'Esse objeto não tem vida. Escreva "jogador" em "O que é isto?" dele.' };
    return { conds: [newCond('b:health:onHurt', A.id)], kind: 'hurt', A };
  } },
  { re: /(morrer|morre|morrerem)\b/, build: (m, c) => lifeEnd(c) },
  { re: /\b(pular|pula|pularem|saltar|salta)\b/, build: (m, c) => {
    const A = c.before(m)[0]?.o || c.player;
    if (!A || !A.behaviors.some((b) => b.type === 'platform')) return { error: 'Esse objeto não pula. Use um personagem de plataforma.' };
    return { conds: [newCond('b:platform:onJump', A.id)], kind: 'jump', A };
  } },
  { re: /(tocar|toca|tocarem|clicar|clica|apertar|aperta)( n[oa]s?| em| o| a)? /, test: (m, c) => !c.before(m).length && c.after(m).length, build: (m, c) => {
    const B = c.after(m)[0].o;
    return { conds: [newCond('obj.tapped', B.id)], kind: 'tapobj', B };
  } },
  { re: /(encostar|encosta|encostarem|tocar|toca|tocarem|colidir|colide|colidirem|bater|bate|baterem|pegar|pega|pegarem|chegar|chega|chegarem|passar|passa|entrar|entra|entrarem|esbarrar|esbarra|atingir|atinge|acertar|acerta|alcancar|alcanca|cair|cai|encontrar|encontra|se encostarem|se tocarem|coletar|coleta)\b/, build: (m, c) => {
    const { A, B } = c.pair(m);
    if (!B) return { error: 'Encostar em quê? Escreva o nome do objeto (ex.: "na moeda").' };
    if (!A) return { error: 'Quem encosta? Escreva "o jogador" ou o nome do objeto.' };
    const col = B.behaviors.find((b) => b.type === 'collect' && b.params.by === A.id);
    // um Coletável some sozinho quando é pego: usa o gatilho "ao ser pego"
    if (col) return { conds: [newCond('b:collect:collected', B.id)], kind: 'collide', A, B };
    return { conds: [newCond('obj.collides', A.id, { other: B.id })], kind: 'collide', A, B };
  } },
];

function varName(p, w) {
  const base = { ponto: 'pontos', pontos: 'pontos', moeda: 'moedas', moedas: 'moedas', gol: 'gols', gols: 'gols', estrela: 'estrelas', estrelas: 'estrelas' }[w] || w;
  const g = p.globals.find((x) => norm(x.name) === base);
  return g ? g.name : base;
}
function varCond(c, w, n) {
  const known = ['pontos', 'moedas', 'gols', 'estrelas'].includes(w) || c.p.globals.some((g) => norm(g.name) === w);
  if (!known) return { error: '"' + w + '" não é uma variável do jogo.' };
  const name = varName(c.p, w);
  ensureVar(c.p, name, 0);
  return { conds: [newCond('var.compare', null, { var: name, op: '>=', value: String(n) }), newCond('sys.once')], kind: 'var' };
}
function lifeEnd(c) {
  const pl = c.player;
  if (pl && pl.behaviors.some((b) => b.type === 'health')) return { conds: [newCond('b:health:onDeath', pl.id)], kind: 'death', A: pl };
  ensureVar(c.p, 'vidas', 3);
  return { conds: [newCond('var.compare', null, { var: 'vidas', op: '<=', value: '0' }), newCond('sys.once')], kind: 'death' };
}

// ---------------------------------------------------------------- ações
const has = (o, t) => !!o && o.behaviors.some((b) => b.type === t);

const ACT_RULES = [
  { re: new RegExp('(perde|perder|perdera|tira|tirar|menos|-)\\s*' + NUMRE + '?\\s*(vida|vidas|coracao|coracoes)\\b'), build: (m, c) => {
    const n = num(m[2]); const pl = c.who('self', true);
    if (has(pl, 'health')) return [newAct('b:health:damage', pl.id, { n })];
    ensureVar(c.p, 'vidas', 3); return [newAct('var.sub', null, { var: 'vidas', value: n })];
  } },
  { re: new RegExp('(ganha|ganhar|ganhara|mais|\\+|recupera|recuperar)\\s*' + NUMRE + '?\\s*(vida|vidas|coracao|coracoes)\\b'), build: (m, c) => {
    const n = num(m[2]); const pl = c.who('self', true);
    if (has(pl, 'health')) return [newAct('b:health:heal', pl.id, { n })];
    ensureVar(c.p, 'vidas', 3); return [newAct('var.add', null, { var: 'vidas', value: n })];
  } },
  { re: new RegExp('(ganha|ganhar|ganhara|ganhe|soma|somar|soma|mais|\\+|faz|fazer|marca|marcar|recebe|receber|conta|contar)\\s*' + NUMRE + '?\\s*(pontos?|moedas?|gols?|estrelas?)\\b'), build: (m, c) => {
    const v = varName(c.p, m[3]); ensureVar(c.p, v, 0); return [newAct('var.add', null, { var: v, value: num(m[2]) })];
  } },
  { re: new RegExp('(perde|perder|menos|tira|tirar)\\s*' + NUMRE + '?\\s*(pontos?|moedas?|gols?|estrelas?)\\b'), build: (m, c) => {
    const v = varName(c.p, m[3]); ensureVar(c.p, v, 0); return [newAct('var.sub', null, { var: v, value: num(m[2]) })];
  } },
  { re: /(proxima|seguinte) (fase|cena|tela)|passa de fase|muda de fase|passar de fase/, build: (m, c) => {
    const i = c.p.scenes.indexOf(c.scene); const next = c.p.scenes[i + 1];
    if (!next) return [newAct('snd.play', null, { sound: ensureSound(c.p, 'vitoria'), vol: 100 }), newAct('sys.dialog', null, { text: 'Você venceu! Esta era a última fase.', name: '', portrait: '', pos: 'bottom', speed: 40, tag: 'fim' })];
    return [newAct('snd.play', null, { sound: ensureSound(c.p, 'vitoria'), vol: 100 }), newAct('sys.goto', null, { scene: next.id, trans: 'iris', dur: 0.6 })];
  } },
  { re: /(vai|ir|volta|voltar|leva|levar|muda|mudar|troca|trocar) (para|pra|pro|de) (a |o )?(cena |fase |tela )?([a-z0-9]+( [0-9]+)?)/, build: (m, c) => {
    const want = m[5].trim();
    const full = ((m[4] || '') + m[5]).trim(); // "fase 1" (o nome da cena pode começar com "fase")
    const sc = c.p.scenes.find((s) => norm(s.name) === full) || c.p.scenes.find((s) => norm(s.name) === want) || c.p.scenes.find((s) => norm(s.name).startsWith(full)) || c.p.scenes.find((s) => norm(s.name).startsWith(want)) || (/(inicio|comeco|menu)/.test(want) ? c.p.scenes.find((s) => /menu|inicio/.test(norm(s.name))) : null);
    if (!sc) return { error: 'Não achei a cena "' + want + '". Cenas: ' + c.p.scenes.map((s) => s.name).join(', ') + '.' };
    return [newAct('sys.goto', null, { scene: sc.id, trans: 'fade', dur: 0.45 })];
  } },
  { re: /(reinicia|reiniciar|recomeca|recomecar|comeca de novo|comecar de novo|volta (para|pro|ao) (o )?(comeco|inicio)|tenta de novo|tentar de novo|game over)/, build: () => [newAct('sys.restart')] },
  { re: /(ganha|ganhou|ganhar|vence|venceu|vencer) (o jogo|a partida|a fase)|vitoria|\bvence\b|\bvenceu\b/, build: (m, c) => [newAct('snd.play', null, { sound: ensureSound(c.p, 'vitoria'), vol: 100 }), newAct('sys.dialog', null, { text: c.quote || 'Você venceu!', name: '', portrait: '', pos: 'bottom', speed: 40, tag: 'fim' })] },
  { re: /(perde|perdeu|perder) (o jogo|a partida)|fim de jogo|derrota/, build: (m, c) => [newAct('snd.play', null, { sound: ensureSound(c.p, 'derrota'), vol: 100 }), newAct('sys.dialog', null, { text: c.quote || 'Fim de jogo!', name: '', portrait: '', pos: 'bottom', speed: 40, tag: 'fim' })] },
  { re: /(mostra|mostrar|aparece|escreve|escrever|diz|dizer|fala|falar|mensagem|aviso|avisa)/, test: (m, c) => !!c.quote, build: (m, c) => {
    const who = c.mentions[0]?.o && /(diz|dizer|fala|falar)/.test(m[0]) ? c.mentions[0].o : null;
    return [newAct('sys.dialog', null, { text: c.quote, name: who ? who.name.replace(/_/g, ' ') : '', portrait: who && who.kind === 'sprite' ? who.id : '', pos: 'bottom', speed: 40, tag: '' })];
  } },
  { re: /(toca|tocar|tocara|comeca|liga) (a |uma )?musica/, build: (m, c) => {
    const ex = Object.values(c.p.sounds).find((s) => s.kind === 'music');
    return [newAct('snd.music', null, { music: ex ? ex.id : ensureMusic(c.p, SONG_LIST[0].value) })];
  } },
  { re: /(toca|tocar|tocara|faz|fazer|solta|soltar)( um| o)? (som|barulho)( de| da| do)? ?([a-z]+)?/, build: (m, c) => [newAct('snd.play', null, { sound: ensureSound(c.p, soundPreset(m[5])), vol: 100 })] },
  { re: /(efeito|transicao|animacao)( de| da| do)? ?(cortina|cortinas|escurecer|escurece|escuro|preto|fade|clarao|branco|luz|circulo|iris|bola|quadrados|quadradinhos|blocos)?|\b(cortina|cortinas)\b|(tela|cena) (escurece|clareia|abre|se abre)|(abre|abrir) a (tela|cena|cortina)|clarao/, test: (m) => !!(m[3] || m[4] || m[5] || m[7] || /clarao/.test(m[0])), build: (m, c) => {
    const w = m[3] || m[4] || m[8] === 'cortina' && 'cortina' || (/clare|clarao/.test(m[0]) ? 'clarao' : /escurece/.test(m[0]) ? 'escurecer' : 'cortina');
    const kind = ({ cortina: 'wipe', cortinas: 'wipe', escurecer: 'fade', escurece: 'fade', escuro: 'fade', preto: 'fade', fade: 'fade', sumir: 'fade', clarao: 'white', branco: 'white', luz: 'white', circulo: 'iris', iris: 'iris', bola: 'iris', quadrados: 'blocks', quadradinhos: 'blocks', blocos: 'blocks' })[w] || 'wipe';
    return [newAct('cam.transition', null, { trans: kind, mode: c.ctx.kind === 'start' ? 'in' : 'both', dur: 0.8 })];
  } },
  { re: /(pisca|piscar|piscada) (a |na )?tela|flash/, build: () => [newAct('cam.flash', null, { color: '#ffffff', s: 0.25 })] },
  { re: /\bzoom\b|(aproxima|aproximar) a camera/, build: () => [newAct('cam.zoom', null, { z: 150 })] },
  { re: /(para|parar|desliga|desligar|tira|tirar) a musica|sem musica/, build: () => [newAct('snd.stopMusic')] },
  { re: /(mostra|mostrar|fica visivel|ficar visivel)/, test: (m, c) => !c.quote && c.mentions.length > 0, build: (m, c) => [newAct('obj.setVisible', c.mentions[0].o.id, { show: 'show' })] },
  { re: /(tela|camera) (treme|tremer|balanca|balancar)|treme a tela|tremer a tela|\btreme\b/, build: () => [newAct('cam.shake', null, { f: 6, s: 0.3 })] },
  { re: /vibra|vibrar/, build: () => [newAct('sys.vibrate', null, { ms: 120 })] },
  { re: /(fica|ficar|ficara|ganha|ganhar|com) (super )?(rapido|rapida|veloz|velocidade|turbo)|corre mais|super velocidade/, build: (m, c) => power(c, 'speed') },
  { re: /pula mais alto|super pulo|pular mais alto/, build: (m, c) => power(c, 'jump') },
  { re: /invencivel|invencibilidade|escudo/, build: (m, c) => power(c, 'invincible') },
  { re: /(fica|ficar|ficara) (gigante|grande|enorme)|\bcresce\b|crescer/, build: (m, c) => power(c, 'giant') },
  { re: /(fica|ficar|ficara) (pequeno|pequena|mini|pequenininho)|encolhe|encolher/, build: (m, c) => power(c, 'tiny') },
  { re: /camera lenta|bem devagar|fica lento/, build: () => [newAct('sys.timeScale', null, { v: 50 })] },
  { re: /contagem/, build: () => [newAct('sys.countdown', null, { from: 3, final: 'VAI!', freeze: true })] },
  { re: new RegExp('cronometro( de)? ' + NUMRE), build: (m, c) => { ensureVar(c.p, 'tempo', 0); return [newAct('time.timer', null, { var: 'tempo', s: num(m[2], 60) })]; } },
  { re: new RegExp('(espera|esperar|aguarda|aguardar)\\s*' + NUMRE + '?\\s*segundos?'), build: (m) => [newAct('sys.wait', null, { s: num(m[2]) })] },
  { re: /(o jogo|tudo) (para|congela|pausa)|pausa o jogo|congela/, build: () => [newAct('sys.pause')] },
  { re: /(fica|ficar) invisivel|se esconde|esconde/, build: (m, c) => { const o = c.who('self'); return o ? [newAct('obj.setVisible', o.id, { show: 'hide' })] : { error: 'Quem fica invisível?' }; } },
  { re: /(cria|criar|aparece|aparecer|surge|surgir|nasce|nascer|solta|soltar|atira|atirar|joga|jogar|lanca|lancar)( um| uma| outro| outra| mais um| mais uma)? /, test: (m, c) => c.mentions.length > 0, build: (m, c) => {
    const what = c.mentions[c.mentions.length - 1].o;
    const from = c.ctx.A && c.ctx.A !== what ? c.ctx.A : null;
    if (from) return [newAct('obj.spawn', from.id, { object: what.id, dx: 0, dy: 0, aim: true })];
    return [newAct('sys.create', null, { object: what.id, x: 'aleatorio(40, cenaLargura - 40)', y: -20 })];
  } },
  { re: /(morre|morrer|morrera|morra|ira morrer|vai morrer|destruid[oa]|destroi|destruir|some\b|sumir|sumira|desaparece|desaparecer|explode|explodir|explodira|quebra|quebrar|eliminad[oa]|elimina|derrotad[oa]|perde a vida|e pego|coletad[oa])/, build: (m, c) => {
    const o = c.who('die');
    if (!o) return { error: 'Quem morre? Escreva o nome do objeto.' };
    const boom = /explod/.test(m[0]);
    if (o === c.player) {
      // jogador morreu: efeito e a fase recomeça
      return [newAct('snd.play', null, { sound: ensureSound(c.p, 'dano'), vol: 100 }), newAct('cam.shake', null, { f: 6, s: 0.3 }), newAct('obj.particles', o.id, { preset: boom ? 'explosao' : 'fumaca' }), newAct('obj.destroy', o.id), newAct('sys.wait', null, { s: 1 }), newAct('sys.restart')];
    }
    const out = [newAct('obj.particles', o.id, { preset: boom ? 'explosao' : c.ctx.kind === 'collide' && PICKUP.includes(kindOf(c.p, o)) ? 'brilho' : 'fumaca' }),
      newAct('snd.play', null, { sound: ensureSound(c.p, boom ? 'explosao' : c.ctx.kind === 'stomp' ? 'pisar' : PICKUP.includes(kindOf(c.p, o)) ? 'moeda' : 'quebrar'), vol: 100 }),
      newAct('obj.destroy', o.id)];
    if (c.ctx.kind === 'stomp' && !c.ctx.viaHazard && has(c.ctx.A, 'platform')) out.push(newAct('b:platform:jump', c.ctx.A.id, { f: 320 }));
    return out;
  } },
  { re: /\b(pula|pular|pulara|quica|quicar|salta|saltar)\b/, build: (m, c) => {
    const o = c.who('self');
    if (has(o, 'platform')) return [newAct('b:platform:jump', o.id, { f: 400 })];
    return { error: 'Esse objeto não pula. Ele precisa do comportamento Plataforma.' };
  } },
];

function power(c, kind) {
  const o = c.who('self', true);
  return o ? [newAct('obj.givePower', o.id, { power: kind, secs: 5 })] : { error: 'Quem ganha o poder?' };
}
function soundPreset(w) {
  if (!w) return 'clique';
  const k = Object.keys(SFX_PRESETS).find((x) => norm(x) === w || norm(SFX_PRESETS[x].label) === w || norm(SFX_PRESETS[x].label).startsWith(w));
  return k || 'clique';
}

// ---------------------------------------------------------------- frase -> evento
/**
 * @returns {{ ev: object|null, problems: string[], text: string }}
 */
export function parseRule(p, scene, original) {
  const text = String(original || '').trim();
  const problems = [];
  if (!text) return { ev: null, problems, text };
  const qm = text.match(/["“”']([^"“”']{1,120})["“”']/);
  const quote = qm ? qm[1].trim() : null;
  let t = norm(text.replace(/["“”'][^"“”']*["“”']/g, ' '));
  const { list: mentionsAll, missing } = findMentions(p, t);
  const player = findPlayer(p);

  // "o jogador ganha 1 ponto quando pegar a moeda": ação antes da condição
  let condText = null, actText = null, condOff = 0, actOff = 0;
  const mid = /\s(quando|toda vez que|sempre que|cada vez que|assim que|se)\s/.exec(' ' + t);
  if (mid && mid.index > 2) {
    actText = t.slice(0, mid.index - 1); actOff = 0;
    condOff = mid.index - 1 + mid[0].length - 1; condText = t.slice(condOff);
  } else {
    const intro = /^(toda vez que|todas as vezes que|sempre que|cada vez que|quando|se|assim que|caso|depois que)\s+/.exec(t);
    condOff = intro ? intro[0].length : 0;
    condText = t.slice(condOff);
  }

  const ctx = { p, scene, player, quote };
  const inRange = (a, b) => mentionsAll.filter((m) => m.start >= a && m.end <= b);
  // condição
  let cond = null, condEnd = 0;
  const split = actText == null ? /,|\bentao\b/.exec(condText) : null;
  const condZone = split ? condText.slice(0, split.index) : condText;
  // vale o verbo que aparece primeiro na frase (empate: a ordem da lista)
  const zoneEnd = condOff + condZone.length;
  const mkC = (vs, ve) => ({
    p, player,
    before: () => inRange(condOff, vs),
    after: () => inRange(ve, zoneEnd),
    pair: () => {
      const bf = inRange(condOff, vs), af = inRange(ve, zoneEnd);
      let A = bf[0]?.o || null, B = af[0]?.o || null;
      if (!B && bf.length > 1) B = bf[1].o;
      if (!A && B && player && B !== player) A = player;
      return { A, B };
    },
  });
  let best = null;
  for (const r of COND_RULES) {
    const m = r.re.exec(condZone);
    if (!m) continue;
    const vs = condOff + m.index, ve = vs + m[0].length;
    const c = mkC(vs, ve);
    if (r.test && !r.test(m, c)) continue;
    if (!best || m.index < best.m.index) best = { r, m, c, vs, ve };
  }
  if (best) {
    const { r, m, c, ve } = best;
    const res = r.build(m, c);
    if (res.error) { problems.push(res.error); cond = { conds: [], kind: 'err' }; condEnd = ve; }
    else {
      cond = res;
      const af = inRange(ve, zoneEnd);
      if (split) condEnd = condOff + split.index + split[0].length;
      else condEnd = ['stomp', 'collide', 'near', 'tapobj'].includes(res.kind) && af[0] ? af[0].end : ve;
    }
  }
  if (!cond) problems.push('Não entendi QUANDO isso acontece. Comece com "Quando..." ou "Toda vez que...", por exemplo: "Quando o jogador encostar na moeda".');
  Object.assign(ctx, cond || {});

  // ações
  if (actText == null) { actOff = condEnd; actText = t.slice(condEnd); }
  const acts = [];
  const parts = [];
  const re = /,|\s+e\s+|\s+depois\s+|\s+entao\s+|\s+tambem\s+|\s+e\s*$/g;
  let last = 0, m;
  while ((m = re.exec(actText))) { parts.push([last, m.index]); last = m.index + m[0].length; }
  parts.push([last, actText.length]);
  for (const [a, b] of parts) {
    // tira palavras que não mudam nada: "faça um efeito de cortina" -> "efeito de cortina"
    const clause = actText.slice(a, b).trim()
      .replace(/^(por favor |entao |ai |e |que |eu quero que |quero que |deve |deveria |tem que |faca com que |faz com que )+/, '')
      .replace(/^(faca|faz|fazer|fazendo|coloca|colocar|coloque|bota|botar|bote|da|dar|de|tenha|ter|tem|usa|usar|use|mostre)( um| uma| o| a)? (?=(efeito|transicao|animacao|tremida|tremer|zoom|flash|clarao|cortina|contagem|cronometro|pisca))/, '')
      .trim();
    if (!clause || /^(ele|ela|entao|e|o jogo|isso)$/.test(clause)) continue;
    const off = actOff + a + (actText.slice(a, b).length - actText.slice(a, b).trimStart().length);
    const ms = inRange(actOff + a, actOff + b);
    const cc = {
      p, scene, player, quote, ctx, mentions: ms,
      who: (role, playerFirst) => {
        if (ms.length) return ms[0].o;
        const A = ctx.A, B = ctx.B;
        if (role === 'die') {
          if (ctx.kind === 'stomp' || ctx.kind === 'tapobj') return B || A;
          if (ctx.kind === 'collide') {
            const ka = A && kindOf(p, A), kb = B && kindOf(p, B);
            if (A === player && (DANGER.includes(kb) || has(B, 'hazard'))) return A;
            if (B === player && (DANGER.includes(ka) || has(A, 'hazard'))) return B;
            return B || A;
          }
          return A || B;
        }
        if (playerFirst) return (A === player || B === player) ? player : (A || player || B);
        return A || player || B;
      },
    };
    let done = false;
    for (const r of ACT_RULES) {
      const mm = r.re.exec(clause);
      if (!mm) continue;
      if (r.test && !r.test(mm, cc)) continue;
      const res = r.build(mm, cc);
      if (res && res.error) problems.push(res.error);
      else acts.push(...res);
      done = true;
      break;
    }
    if (!done && clause.length > 2) problems.push('Não entendi: "' + clause + '".');
    void off;
  }
  if (!acts.length && !problems.some((x) => x.startsWith('Não entendi:'))) problems.push('Não entendi o que o jogo deve FAZER. Ex.: "ele morre", "ganha 1 ponto", "vai para a próxima fase".');
  for (const w of [...new Set(missing)]) problems.push('Não existe nenhum objeto "' + w + '" neste jogo ainda. Crie um e escreva "' + w + '" em "O que é isto?".');

  if (scene && cond) {
    const here = new Set(scene.instances.map((i) => i.obj));
    for (const o of [ctx.A, ctx.B]) if (o && !here.has(o.id) && o.kind !== 'sound') { problems.push('"' + o.name + '" não está na cena "' + scene.name + '". Abra a cena certa antes de escrever.'); break; }
  }
  // efeito de transição + trocar de cena: vira a transição da própria troca
  const gi = acts.findIndex((a) => a.type === 'sys.goto');
  const ti = acts.findIndex((a) => a.type === 'cam.transition');
  if (gi >= 0 && ti >= 0) { acts[gi].params.trans = acts[ti].params.trans; acts[gi].params.dur = 0.8; acts.splice(ti, 1); }
  const ok = cond && cond.conds.length && acts.length;
  const ev = ok ? newEvent(cond.conds, acts) : null;
  if (ev) ev.say = text;
  return { ev, problems, text, setup: ok && cond.setup ? cond.setup : null };
}

/** Várias regras: uma por linha (ou separadas por ponto final). */
export function parseRules(p, scene, text) {
  return String(text || '').split(/\n+|\.\s+|\.$|;/).map((s) => s.trim()).filter((s) => s.length > 3).map((s) => parseRule(p, scene, s));
}

export const RULE_EXAMPLES = [
  'Toda vez que o jogador pular em cima do inimigo, ele morre',
  'Quando o jogador pegar a moeda, ganha 1 ponto e a moeda some',
  'Quando o jogador encostar no espinho, perde 1 vida',
  'Quando a cena começar, contagem regressiva',
  'Quando a cena começar, efeito de cortina',
  'Quando o vídeo acabar, vai para a próxima fase',
  'Quando os pontos chegarem a 10, vai para a próxima fase',
  'A cada 3 segundos aparece um inimigo',
  'Quando o jogador cair no buraco, recomeça a fase',
];
