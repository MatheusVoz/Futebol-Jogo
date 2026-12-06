// =============================================================================
// editor/guide.js — Guia rápido: como fazer um jogo em 4 passos (linguagem simples).
// Abre sozinho na primeira vez e depois pelo botão de ajuda no topo.
// =============================================================================
import { h, icon, sheet } from './ui.js';
import { storage } from './native.js';

const STEPS = [
  { icon: 'scene', title: 'Monte a fase', text: 'Na aba Cena, toque num objeto da barra de baixo e toque na tela para colocar. Arraste para mover.' },
  { icon: 'cube', title: 'Escolha como cada um se mexe', text: 'Na aba Objetos, toque num objeto e dê um comportamento: Plataforma (anda e pula), Patrulha (vai e volta), Coletável...' },
  { icon: 'events', title: 'Diga as regras do jogo', text: 'Na aba Eventos, use uma Receita pronta (como "Pegar um item dá pontos") ou monte: QUANDO isto acontecer, FAÇA aquilo.' },
  { icon: 'play', title: 'Teste e compartilhe', text: 'Toque em Testar para jogar na hora. Quando estiver pronto, vá em Jogo e gere o APK para instalar e mandar para os amigos.' },
];

export function showGuide() {
  sheet({
    title: 'Como fazer seu jogo',
    content(body) {
      const list = h('ol.guide');
      STEPS.forEach((s, i) => list.appendChild(h('li.guide-step',
        h('span.guide-n', String(i + 1)),
        h('div.guide-tx', h('b', icon(s.icon, 16), s.title), h('p', s.text)))));
      body.append(list, h('p.help', 'Errou? Use o botão de desfazer no topo. Tudo é salvo sozinho.'));
    },
    actions: [{ label: 'Entendi', primary: true, onClick: (x) => x.close() }],
    onClose: () => storage.setPref('guideSeen', true),
  });
}

export function maybeShowGuide() {
  if (!storage.getPref('guideSeen', false)) setTimeout(showGuide, 400);
}
