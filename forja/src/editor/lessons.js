// =============================================================================
// editor/lessons.js — Aulas animadas, como um vídeo curto: uma tela de mentira
// do app, um dedo que mostra onde tocar e uma legenda grande em cada passo.
// Tocam sozinhas (com pausar, voltar e avançar).
// =============================================================================
import { h, icon, iconBtn, clear, sheet } from './ui.js';
import { iconSvg } from './icons.js';

// ---------------------------------------------------------------- telas de mentira
// Cada tela é um pequeno pedaço do app; os elementos marcados com data-k
// podem ser apontados pelo dedo ou aparecer num passo.
const C = { cond: '#4c8dff', act: '#3fd18a', time: '#ff5d8f', obj: '#ff9f1c', scene: '#4c8dff', game: '#b28cff' };
const ic = (n, s = 16) => h('span.ls-ic', { html: iconSvg(n, s) });
const tabs = (on) => h('div.ls-tabs', [['scene', 'Cena', 'scene'], ['objects', 'Objetos', 'cube'], ['events', 'Eventos', 'events'], ['sounds', 'Sons', 'sound'], ['game', 'Jogo', 'gamepad']]
  .map(([id, l, i]) => h('div.ls-tab', { class: on === id ? 'on' : '', dataset: { k: 'tab-' + id } }, ic(i, 15), h('span', l))));
const blk = (k, color, iconName, text, extra = '') => h('div.ls-blk', { dataset: { k }, style: { '--c': color }, class: extra }, ic(iconName, 14), h('span', text));
const ev = (k, conds, acts) => h('div.ls-ev', { dataset: { k } },
  h('div.ls-q', h('small', 'QUANDO ISTO ACONTECER'), ...conds),
  h('div.ls-f', h('small', 'O JOGO FAZ'), ...acts));
const fav = (k, color, iconName, text) => h('div.ls-fav', { dataset: { k }, style: { '--c': color } }, ic(iconName, 16), h('span', text));
const head = (title, right) => h('div.ls-head', h('b', title), h('div.ls-sp'), right || null);
const pbtn = (k, text, color = '#e8823a') => h('div.ls-btn', { dataset: { k }, style: { background: color } }, text);
const stageGame = (k, inner) => h('div.ls-game', { dataset: { k } }, inner);

const SCREENS = {
  eventsEmpty: () => h('div.ls-screen', head('Eventos', pbtn('add', '+ Evento')), h('div.ls-empty', 'Nenhum evento ainda'), tabs('events')),
  pickCond: () => h('div.ls-screen', head('Nova condição'), h('div.ls-lbl', 'Mais usados'),
    h('div.ls-favs', fav('start', C.cond, 'flag', 'Quando a cena começar'), fav('touch', C.obj, 'cube', 'Quando um encostar no outro'), fav('tap', '#2fc28a', 'touch', 'Quando tocar no objeto'), fav('every', C.time, 'clock', 'A cada X segundos'))),
  pickAct: () => h('div.ls-screen', head('Nova ação'), h('div.ls-lbl', 'Mais usados'),
    h('div.ls-favs', fav('wait', C.time, 'clock', 'Esperar segundos'), fav('count', C.time, 'clock', 'Contagem 3, 2, 1, VAI!'), fav('goto', '#8b6cff', 'scene', 'Ir para outra cena'), fav('sound', '#f2577a', 'sound', 'Tocar som'))),
  countParams: () => h('div.ls-screen', head('Contagem regressiva'),
    h('div.ls-lbl', 'contar a partir de'), h('div.ls-num', h('span', '−'), h('b', '3'), h('span', '+')),
    h('div.ls-chips', h('span.on', '3'), h('span', '5'), h('span', '10')),
    h('div.ls-lbl', 'no final, mostrar'), h('div.ls-input', 'VAI!'),
    pbtn('ok', 'Adicionar ação', '#e8823a')),
  eventsCount: () => h('div.ls-screen', head('Eventos', pbtn('add', '+ Evento')),
    ev('e1', [blk('c1', C.cond, 'flag', 'Quando a cena começar')], [blk('a1', C.time, 'clock', 'Contagem 3, 2, 1... "VAI!"'), blk('a2', C.time, 'clock', 'Velocidade do jogo: 100%', 'hide')]), tabs('events')),
  countPlay: () => h('div.ls-screen.dark', stageGame('g', h('div.ls-count', { dataset: { k: 'n' } }, '3'))),
  eventsIntro: () => h('div.ls-screen', head('Eventos'),
    ev('e1', [blk('c1', C.cond, 'cube', 'Jogador encosta em Moeda')], [blk('a1', C.obj, 'trash', 'Destruir Moeda'), blk('a2', '#f5a524', 'plus', 'Somar 1 em pontos')]), tabs('events')),
  sceneMenu: () => h('div.ls-screen', head('Cenas'), h('div.ls-list',
    h('div.ls-row', ic('flag'), 'Fase 1'), h('div.ls-row.sep', 'Esta cena'), h('div.ls-row', ic('gear'), 'Tamanho, cor e fundo'), h('div.ls-row', { dataset: { k: 'new' } }, ic('plus'), h('b', 'Nova cena')))),
  sceneKind: () => h('div.ls-screen', head('Que tipo de cena?'), h('div.ls-list',
    h('div.ls-row.big', { dataset: { k: 'normal' } }, ic('scene', 20), h('span', h('b', 'Fase (cena normal)'), h('small', 'Onde o jogo acontece'))),
    h('div.ls-row.big', { dataset: { k: 'menu' } }, ic('home', 20), h('span', h('b', 'Menu (tela de começo)'), h('small', 'Nome do jogo e botão JOGAR'))),
    h('div.ls-row.big', { dataset: { k: 'cut' } }, ic('dialog', 20), h('span', h('b', 'Cutscene (história)'), h('small', 'Personagens falam'))))),
  sceneTop: () => h('div.ls-screen', h('div.ls-scenebar', h('div.ls-pick', { dataset: { k: 'scenes' } }, ic('scene'), 'Fase 1', ic('chevronDown', 12))), h('div.ls-canvas', h('div.ls-ground')), tabs('scene')),
  menuScene: () => h('div.ls-screen.sky', h('div.ls-title', 'MEU JOGO'), h('div.ls-play', { dataset: { k: 'play' } }, 'JOGAR')),
  sceneNew: () => h('div.ls-screen', h('div.ls-scenebar', h('div.ls-pick', ic('scene'), 'Fase 2', ic('chevronDown', 12))), h('div.ls-canvas', h('div.ls-ground'), h('div.ls-brick', { dataset: { k: 'b1' }, class: 'hide' }), h('div.ls-brick.b2', { dataset: { k: 'b2' }, class: 'hide' })),
    h('div.ls-strip', h('div.ls-thumb', { dataset: { k: 'grass' } }, ic('cube', 18)), h('div.ls-thumb', ic('coin', 18)), h('div.ls-thumb', ic('flag', 18))), tabs('scene')),
  gotoEvent: () => h('div.ls-screen', head('Eventos'),
    ev('e1', [blk('c1', C.obj, 'cube', 'Jogador encosta em Bandeira')], [blk('a1', '#8b6cff', 'scene', 'Ir para a cena Fase 2', 'hide')]), tabs('events')),
  objects: () => h('div.ls-screen', head('Objetos', pbtn('add', '+ Adicionar')), h('div.ls-grid', h('div.ls-card', ic('cube', 22), 'Jogador'), h('div.ls-card', { dataset: { k: 'obj' } }, ic('coin', 22), 'Bola')), tabs('objects')),
  objDetail: () => h('div.ls-screen', head('Bola'), h('div.ls-row2', pbtn('draw', 'Desenhar', '#e8823a'), h('div.ls-ghost', { dataset: { k: 'import' } }, 'Importar imagem')),
    h('div.ls-lbl', 'Comportamentos'), pbtn('beh', '+ Adicionar comportamento', '#e8823a'), tabs('objects')),
  importDlg: () => h('div.ls-screen', head('Importar imagem'), h('div.ls-cut', { dataset: { k: 'cut' } }, h('span', h('b', 'Tirar o fundo'), h('small', 'O branco de dentro fica')), h('i.ls-tgl.on')),
    h('div.ls-checker', h('div.ls-ball')), pbtn('ok', 'Importar', '#e8823a')),
  behDlg: () => h('div.ls-screen', head('Adicionar comportamento'), h('div.ls-idt', h('b', 'O que é isto?'), h('div.ls-row2', h('div.ls-input', { dataset: { k: 'type' } }, h('span.typing', '')), pbtn('ok', 'Pronto', '#e8823a')),
    h('div.ls-chips', h('span', 'Bola'), h('span', 'Jogador'), h('span', 'Moeda'), h('span', 'Chão'))), h('div.ls-lbl', 'Ou escolha um comportamento'), h('div.ls-row', ic('magic'), 'Plataforma'), h('div.ls-row', ic('magic'), 'Física')),
  gameTab: () => h('div.ls-screen', head('Jogo'), h('div.ls-lbl', 'Exportar'), h('div.ls-row.big', { dataset: { k: 'apk' } }, ic('download', 20), h('span', h('b', 'APK Android'), h('small', 'Instalar no celular'))), h('div.ls-row.big', ic('share', 20), h('span', h('b', 'HTML'), h('small', 'Jogar no navegador'))), tabs('game')),
  apkDone: () => h('div.ls-screen', head('APK gerado'), h('div.ls-done', ic('check', 30), h('b', 'Seu jogo está pronto!')), pbtn('install', 'Instalar', '#3fae6a'), h('div.ls-ghost', 'Compartilhar')),
};

// ---------------------------------------------------------------- aulas
// passo: { s: tela, say: legenda, to?: elemento apontado, tap?: toca, show?: [elementos que aparecem], type?: texto digitado, fx?: efeito }
export const LESSONS = [
  { id: 'evento', title: 'O que é um evento?', desc: 'Condição e ação, sem complicação', color: '#4c8dff', icon: 'events', steps: [
    { s: 'eventsIntro', say: 'Todo jogo funciona com eventos. Um evento tem duas partes.' },
    { s: 'eventsIntro', say: 'Em azul, QUANDO isto acontecer: é a condição. Aqui, o jogador encosta na moeda.', to: 'c1' },
    { s: 'eventsIntro', say: 'Em verde, O JOGO FAZ: são as ações. A moeda some...', to: 'a1' },
    { s: 'eventsIntro', say: '...e ganha 1 ponto. Pronto: você acabou de entender programação!', to: 'a2' },
  ] },
  { id: 'contagem', title: 'Contagem regressiva', desc: '3, 2, 1, VAI! no começo da fase', color: '#ff5d8f', icon: 'clock', steps: [
    { s: 'eventsEmpty', say: 'Na aba Eventos, toque em "+ Evento".', to: 'add', tap: true },
    { s: 'pickCond', say: 'Escolha "Quando a cena começar".', to: 'start', tap: true },
    { s: 'pickAct', say: 'Agora a ação: "Contagem 3, 2, 1, VAI!".', to: 'count', tap: true },
    { s: 'countParams', say: 'Deixe em 3 e toque em "Adicionar ação". O jogo fica parado enquanto conta.', to: 'ok', tap: true },
    { s: 'eventsCount', say: 'Tudo que vier embaixo da contagem só acontece depois do VAI!', to: 'a1' },
    { s: 'countPlay', say: 'Teste o jogo: 3...', fx: 'count' },
  ] },
  { id: 'menu', title: 'Tela de começo', desc: 'Menu com o nome do jogo e JOGAR', color: '#b28cff', icon: 'home', steps: [
    { s: 'sceneTop', say: 'Na aba Cena, toque no nome da cena lá em cima.', to: 'scenes', tap: true },
    { s: 'sceneMenu', say: 'Toque em "Nova cena".', to: 'new', tap: true },
    { s: 'sceneKind', say: 'Escolha "Menu (tela de começo)".', to: 'menu', tap: true },
    { s: 'menuScene', say: 'Pronto! O menu já vem com o nome do jogo e o botão JOGAR funcionando.', to: 'play' },
    { s: 'menuScene', say: 'Diga "Sim" para ele ser a primeira tela. Troque cores e textos como quiser.' },
  ] },
  { id: 'trocar', title: 'Mudar de cena', desc: 'Encostou na bandeira, vai para a próxima fase', color: '#8b6cff', icon: 'scene', steps: [
    { s: 'gotoEvent', say: 'Crie um evento: "Quando um encostar no outro", jogador e bandeira.', to: 'c1' },
    { s: 'gotoEvent', say: 'Na parte verde, toque em "+ fazer..." e escolha "Ir para outra cena".', to: 'e1', show: ['a1'] },
    { s: 'gotoEvent', say: 'Escolha a cena. Quando o jogador chegar na bandeira, a fase muda!', to: 'a1' },
  ] },
  { id: 'cena', title: 'Criar uma fase', desc: 'Uma cena nova para montar', color: '#2fc28a', icon: 'cube', steps: [
    { s: 'sceneTop', say: 'Toque no nome da cena lá em cima.', to: 'scenes', tap: true },
    { s: 'sceneKind', say: 'Em "Nova cena", escolha "Fase (cena normal)".', to: 'normal', tap: true },
    { s: 'sceneNew', say: 'Escolha um objeto na faixa de baixo...', to: 'grass', tap: true },
    { s: 'sceneNew', say: '...e toque na cena para colocar. Arraste o dedo para pintar vários!', to: 'b1', tap: true, show: ['b1', 'b2'] },
  ] },
  { id: 'importar', title: 'Importar uma imagem', desc: 'Use uma foto ou desenho seu', color: '#ff9f1c', icon: 'upload', steps: [
    { s: 'objects', say: 'Na aba Objetos, toque no objeto (ou em "+ Adicionar").', to: 'obj', tap: true },
    { s: 'objDetail', say: 'Toque em "Importar imagem" e escolha a foto.', to: 'import', tap: true },
    { s: 'importDlg', say: 'Deixe "Tirar o fundo" ligado: o fundo some e o desenho fica.', to: 'cut' },
    { s: 'importDlg', say: 'O xadrez mostra o que ficou transparente. Toque em "Importar".', to: 'ok', tap: true },
  ] },
  { id: 'oque', title: 'Dar vida a um objeto', desc: 'Escreva "bola" e ela já quica', color: '#3fd18a', icon: 'magic', steps: [
    { s: 'objDetail', say: 'Abra o objeto e toque em "Adicionar comportamento".', to: 'beh', tap: true },
    { s: 'behDlg', say: 'Em "O que é isto?", escreva o que ele é.', to: 'type', type: 'bola' },
    { s: 'behDlg', say: 'Toque em Pronto. A bola já quica, rola e pode ser chutada!', to: 'ok', tap: true },
    { s: 'behDlg', say: 'Funciona com jogador, moeda, chão, inimigo, poção de velocidade e muito mais.' },
  ] },
  { id: 'exportar', title: 'Exportar o jogo', desc: 'Vire um app de verdade no celular', color: '#e8823a', icon: 'download', steps: [
    { s: 'gameTab', say: 'Vá na aba Jogo.', to: 'tab-game', tap: true },
    { s: 'gameTab', say: 'Toque em "APK Android".', to: 'apk', tap: true },
    { s: 'apkDone', say: 'Espere um pouquinho... pronto! Toque em Instalar.', to: 'install', tap: true },
    { s: 'apkDone', say: 'Agora seu jogo aparece no celular como qualquer outro app.' },
  ] },
];

const STEP_MS = 3600;

/** Abre o player de uma aula. */
export function playLesson(id) {
  let li = Math.max(0, LESSONS.findIndex((l) => l.id === id));
  let L = LESSONS[li];
  let i = 0, playing = true, timer = null, t0 = 0, raf = 0;
  sheet({
    title: L.title,
    full: true,
    cls: 'lesson-sheet',
    onClose: () => { clearTimeout(timer); cancelAnimationFrame(raf); },
    content(body, api) {
      const phone = h('div.ls-phone');
      const finger = h('div.ls-finger', h('span.ls-ripple'));
      const stage = h('div.ls-stage', phone, finger);
      const cap = h('div.ls-cap');
      const bars = h('div.ls-bars');
      const playBtn = iconBtn('pause', () => { playing = !playing; if (playing) { schedule(); } else clearTimeout(timer); upd(); }, 'Pausar');
      const ctrls = h('div.ls-ctrls',
        iconBtn('back', () => go(i - 1), 'Voltar'),
        playBtn,
        iconBtn('chevronRight', () => go(i + 1), 'Avançar'));
      const end = h('div.ls-end');
      body.append(stage, bars, cap, ctrls, end);

      const upd = () => { clear(playBtn).append(icon(playing ? 'pause' : 'play', 22)); };
      const drawBars = () => {
        clear(bars);
        L.steps.forEach((_, k) => bars.appendChild(h('div.ls-bar', { class: k < i ? 'done' : k === i ? 'now' : '' }, h('i'))));
      };
      const tick = () => {
        const bar = bars.children[i];
        if (bar && playing) bar.firstChild.style.width = Math.min(100, ((performance.now() - t0) / STEP_MS) * 100) + '%';
        raf = requestAnimationFrame(tick);
      };
      const schedule = () => {
        clearTimeout(timer);
        t0 = performance.now();
        timer = setTimeout(() => { if (i < L.steps.length - 1) go(i + 1); else finish(); }, STEP_MS);
      };
      const finish = () => {
        playing = false; upd();
        clear(end);
        const next = LESSONS[li + 1];
        end.append(h('div.ls-fin', h('b', 'Aula concluída!'),
          h('div.ls-fin-btns',
            h('button.btn.ghost', { type: 'button', onclick: () => go(0, true) }, icon('refresh', 18), h('span', 'Ver de novo')),
            next ? h('button.btn.primary', { type: 'button', onclick: () => { li++; L = next; api.setTitle(L.title); go(0, true); } }, h('span', 'Próxima: ' + next.title)) : null)));
      };
      const go = (k, restart) => {
        clear(end);
        i = Math.max(0, Math.min(L.steps.length - 1, k));
        if (restart) playing = true;
        const st = L.steps[i];
        clear(phone).appendChild(SCREENS[st.s]());
        phone.style.setProperty('--lc', L.color);
        // elementos que aparecem neste passo
        for (const kk of st.show || []) { const e = phone.querySelector(`[data-k="${kk}"]`); if (e) setTimeout(() => e.classList.remove('hide'), 900); }
        cap.textContent = st.say;
        cap.classList.remove('in'); void cap.offsetWidth; cap.classList.add('in');
        drawBars(); upd();
        // dedo
        finger.className = 'ls-finger';
        const target = st.to ? phone.querySelector(`[data-k="${st.to}"]`) : null;
        if (target) {
          requestAnimationFrame(() => {
            const sr = stage.getBoundingClientRect(), r = target.getBoundingClientRect();
            finger.style.left = (r.left - sr.left + r.width * 0.6) + 'px';
            finger.style.top = (r.top - sr.top + r.height * 0.55) + 'px';
            finger.classList.add('show');
            target.classList.add('ls-hl');
            if (st.tap) setTimeout(() => { finger.classList.add('tap'); target.classList.add('ls-press'); }, 1500);
          });
        }
        if (st.type) {
          const sp = phone.querySelector('.typing');
          let n = 0;
          const iv = setInterval(() => { if (!sp.isConnected || n > st.type.length) { clearInterval(iv); return; } sp.textContent = st.type.slice(0, n++); }, 220);
        }
        if (st.fx === 'count') {
          const el = phone.querySelector('.ls-count');
          ['3', '2', '1', 'VAI!'].forEach((t, k) => setTimeout(() => { if (!el.isConnected) return; el.textContent = t; el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop'); if (t === 'VAI!') el.classList.add('go'); }, k * 800));
        }
        if (playing) schedule();
      };
      go(0);
      tick();
    },
  });
}
