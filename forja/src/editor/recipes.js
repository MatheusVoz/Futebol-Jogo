// =============================================================================
// editor/recipes.js — Receitas prontas: regras comuns de jogo em poucos toques.
// Cada receita pergunta só o necessário (quem, o quê) e monta o evento completo,
// que depois pode ser editado como qualquer outro.
// =============================================================================
import { choose, promptDlg, toast } from './ui.js';
import { app } from './app.js';
import { pickObject } from './params.js';
import { newEvent, newCond, newAct, objList } from '../core/project.js';
import { ensureVar, ensureSound, ensureMusic, findPlayer } from '../assets/library.js';
import { SONG_LIST } from '../assets/sounds.js';

const RECIPES = [
  { id: 'collect', icon: 'coin', label: 'Pegar um item dá pontos', desc: 'O item some, toca um som e soma 1 ponto' },
  { id: 'hazard', icon: 'hazard', label: 'Encostar no perigo recomeça a fase', desc: 'A tela treme e a fase reinicia' },
  { id: 'goal', icon: 'flag', label: 'Chegar no objetivo leva para outra fase', desc: 'Bandeira, porta, saída...' },
  { id: 'win', icon: 'trophy', label: 'Juntar pontos para vencer', desc: 'Mostra uma mensagem de vitória' },
  { id: 'tap', icon: 'touch', label: 'Tocar no objeto faz ele sumir', desc: 'Bom para jogos de toque: estoure, colete, acerte' },
  { id: 'spawn', icon: 'spawner', label: 'Criar objetos de tempos em tempos', desc: 'Inimigos, moedas ou obstáculos aparecendo' },
  { id: 'intro', icon: 'dialog', label: 'Mensagem no começo da fase', desc: 'Um personagem fala com o jogador' },
  { id: 'music', icon: 'music', label: 'Música de fundo', desc: 'Toca uma música quando a fase começa' },
];

/** Mostra as receitas e adiciona o evento escolhido em `list`. */
export async function recipesFlow(list) {
  const p = app.project;
  const id = await choose('Receitas prontas', RECIPES.map((r) => ({ value: r.id, label: r.label, icon: r.icon, desc: r.desc })));
  if (!id) return false;
  const player = findPlayer(p);
  const who = async (title) => pickObject(p, { title, current: player ? player.id : null });
  const what = async (title) => pickObject(p, { title });
  let ev = null;

  if (id === 'collect') {
    const a = await who('Quem pega o item?'); if (!a) return false;
    const b = await what('Qual é o item?'); if (!b) return false;
    ensureVar(p, 'pontos', 0);
    ev = newEvent([newCond('obj.collides', a, { other: b })], [
      newAct('obj.destroy', b, {}),
      newAct('var.add', null, { var: 'pontos', value: 1 }),
      newAct('snd.play', null, { sound: ensureSound(p, 'moeda'), vol: 100 }),
    ]);
  } else if (id === 'hazard') {
    const a = await who('Quem não pode encostar?'); if (!a) return false;
    const b = await what('Qual é o perigo?'); if (!b) return false;
    ev = newEvent([newCond('obj.collides', a, { other: b })], [
      newAct('snd.play', null, { sound: ensureSound(p, 'dano'), vol: 100 }),
      newAct('cam.shake', null, { f: 6, s: 0.3 }),
      newAct('sys.restart', null, {}),
    ]);
  } else if (id === 'goal') {
    const a = await who('Quem precisa chegar?'); if (!a) return false;
    const b = await what('Qual é o objetivo (bandeira, porta...)?'); if (!b) return false;
    const sc = await choose('Ir para qual cena?', p.scenes.map((s) => ({ value: s.id, label: s.name, icon: 'scene', desc: s.id === app.sceneId ? 'esta cena' : '' })));
    if (!sc) return false;
    ev = newEvent([newCond('obj.collides', a, { other: b })], [
      newAct('snd.play', null, { sound: ensureSound(p, 'vitoria'), vol: 100 }),
      newAct('sys.goto', null, { scene: sc, trans: 'iris', dur: 0.6 }),
    ]);
  } else if (id === 'win') {
    const n = await promptDlg('Quantos pontos para vencer?', '10');
    if (n == null) return false;
    const goal = Math.max(1, Math.round(Number(n) || 10));
    ensureVar(p, 'pontos', 0);
    ev = newEvent([newCond('var.compare', null, { var: 'pontos', op: '>=', value: String(goal) }), newCond('sys.once', null, {})], [
      newAct('snd.play', null, { sound: ensureSound(p, 'vitoria'), vol: 100 }),
      newAct('sys.dialog', null, { text: 'Você venceu! Parabéns!', name: '', portrait: '', pos: 'bottom', speed: 40, tag: 'vitoria' }),
    ]);
  } else if (id === 'tap') {
    const b = await what('Qual objeto vai sumir ao tocar?'); if (!b) return false;
    ensureVar(p, 'pontos', 0);
    ev = newEvent([newCond('obj.tapped', b, {})], [
      newAct('snd.play', null, { sound: ensureSound(p, 'bolha'), vol: 100 }),
      newAct('var.add', null, { var: 'pontos', value: 1 }),
      newAct('obj.fadeOut', b, { s: 0.25 }),
    ]);
  } else if (id === 'spawn') {
    const b = await what('Qual objeto vai aparecer?'); if (!b) return false;
    const s = await promptDlg('A cada quantos segundos?', '2');
    if (s == null) return false;
    const sc = app.scene;
    ev = newEvent([newCond('sys.every', null, { s: Math.max(0.2, Number(String(s).replace(',', '.')) || 2) })], [
      newAct('sys.create', null, { object: b, x: `aleatorio(40, ${Math.max(80, sc.width - 40)})`, y: '-20' }),
    ]);
    toast('Dica: dê ao objeto o comportamento Projétil ou Física para ele se mover.');
  } else if (id === 'intro') {
    const t = await promptDlg('O que o personagem fala?', 'Bem-vindo! Pegue todas as moedas.', { multiline: true });
    if (t == null || !t.trim()) return false;
    const sp = player && player.kind === 'sprite' ? player.id : (objList(p).find((o) => o.kind === 'sprite')?.id || '');
    ev = newEvent([newCond('sys.start', null, {})], [
      newAct('sys.dialog', null, { text: t.trim(), name: '', portrait: sp, pos: 'bottom', speed: 40, tag: '' }),
    ]);
  } else if (id === 'music') {
    const ex = Object.values(p.sounds).filter((s) => s.kind === 'music');
    const opts = ex.map((s) => ({ value: s.id, label: s.name, icon: 'music' }));
    for (const s of SONG_LIST) if (!ex.some((x) => x.song === s.value)) opts.push({ value: 'song:' + s.value, label: s.label, icon: 'music', desc: 'pronta' });
    let m = await choose('Qual música?', opts);
    if (!m) return false;
    if (m.startsWith('song:')) m = ensureMusic(p, m.slice(5));
    ev = newEvent([newCond('sys.start', null, {})], [newAct('snd.music', null, { music: m })]);
  }
  if (!ev) return false;
  list.push(ev);
  app.commit();
  toast('Evento criado. Toque nele para mudar o que quiser.');
  return true;
}
