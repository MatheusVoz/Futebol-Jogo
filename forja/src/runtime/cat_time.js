// =============================================================================
// runtime/cat_time.js — Tempo: contagem regressiva, cronômetro, pausar.
// Tudo em segundos inteiros e com nomes simples.
// =============================================================================
import { defCond, defAct, CONDS, ACTS } from './catalog.js';

const SECS = [1, 2, 3, 5, 10];

// os blocos de tempo que já existiam passam para a categoria Tempo
for (const t of ['sys.every', 'sys.after']) if (CONDS[t]) { CONDS[t].cat = 'time'; for (const p of CONDS[t].params) if (p.id === 's') { p.quick = SECS; p.step = 1; } }
for (const t of ['sys.wait', 'sys.timeScale']) if (ACTS[t]) ACTS[t].cat = 'time';
if (ACTS['sys.wait']) {
  ACTS['sys.wait'].help = 'Espera de verdade (1 = um segundo). As ações de baixo rodam depois.';
  for (const p of ACTS['sys.wait'].params) if (p.id === 's') { p.quick = SECS; p.step = 1; p.label = 'quantos segundos'; }
}
if (ACTS['sys.timeScale']) {
  ACTS['sys.timeScale'].help = '0 = tudo parado, 50 = câmera lenta, 100 = normal, 200 = rápido.';
  for (const p of ACTS['sys.timeScale'].params) if (p.id === 'v') { p.quick = [0, 50, 100, 200]; p.step = 10; p.label = 'velocidade (%)'; }
}

defAct('sys.countdown', {
  cat: 'time', label: 'Contagem regressiva', text: 'Contagem regressiva {from}, 2, 1... "{final}"', icon: 'clock',
  help: 'Mostra 3, 2, 1 e "VAI!" bem grande na tela. As ações de baixo rodam depois que a contagem acaba.',
  params: [
    { id: 'from', label: 'contar a partir de', type: 'number', default: 3, quick: [3, 5, 10], step: 1 },
    { id: 'final', label: 'no final, mostrar', type: 'text', default: 'VAI!' },
    { id: 'freeze', label: 'jogo parado enquanto conta', type: 'bool', default: true },
    { id: 'color', label: 'cor do final', type: 'color', default: '#ffd166', advanced: true },
  ],
  run: () => {}, // tratado pelo motor (segura as ações seguintes)
});

defCond('sys.countdownEnd', {
  cat: 'time', label: 'Quando a contagem acabar', text: 'Quando a contagem regressiva acabar', icon: 'clock', trigger: true,
  params: [],
  test: (rt) => !!rt.cdEndNow,
});

defAct('sys.pause', {
  cat: 'time', label: 'Parar o jogo', text: 'Parar o jogo (tudo congela)', icon: 'pause',
  help: 'Os objetos param de se mexer. Use "Continuar o jogo" para voltar.',
  params: [],
  run: (rt) => { rt.timeScale = 0; },
});
defAct('sys.resume', {
  cat: 'time', label: 'Continuar o jogo', text: 'Continuar o jogo', icon: 'play',
  params: [],
  run: (rt) => { rt.timeScale = 1; },
});

// ------------------------------------------------------------ cronômetro
defAct('time.timer', {
  cat: 'time', label: 'Cronômetro (tempo para acabar)', text: 'Cronômetro: {var} começa em {s} e diminui 1 por segundo', icon: 'clock',
  help: 'Ex.: 60 segundos para terminar a fase. Mostre a variável num texto com {tempo}.',
  params: [
    { id: 'var', label: 'variável do tempo', type: 'var', default: 'tempo' },
    { id: 's', label: 'segundos', type: 'number', default: 60, quick: [10, 30, 60, 120], step: 1 },
  ],
  run: (rt, _, P) => {
    const name = String(P.raw('var') || 'tempo');
    const s = Math.max(0, Math.round(P.n('s')));
    rt.timers.set(name.toLowerCase(), { name, left: s, stop: false });
    rt.setVar(name, s);
  },
});
defAct('time.timerStop', {
  cat: 'time', label: 'Parar cronômetro', text: 'Parar o cronômetro {var}', icon: 'stop',
  params: [{ id: 'var', label: 'variável do tempo', type: 'var', default: 'tempo' }],
  run: (rt, _, P) => { rt.timers.delete(String(P.raw('var') || 'tempo').toLowerCase()); },
});
defCond('time.timerEnd', {
  cat: 'time', label: 'Quando o tempo acabar', text: 'Quando o cronômetro {var} chegar a 0', icon: 'clock', trigger: true,
  params: [{ id: 'var', label: 'variável do tempo', type: 'var', default: 'tempo' }],
  test: (rt, P) => rt.timerEndNow.has(String(P.raw('var') || 'tempo').toLowerCase()),
});
