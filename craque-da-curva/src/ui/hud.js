// HUD da partida: tentativas, pontos, placar, faixas de resultado e dicas.
import { h, icon } from './dom.js';

const OUT_TEXT = { gol: 'GOL', defesa: 'DEFESA', barreira: 'NA BARREIRA', trave: 'NA TRAVE', fora: 'PRA FORA', desarme: 'DESARMADO', interceptado: 'INTERCEPTADO', perdeu: 'PASSOU DIRETO', tempo: 'TEMPO ESGOTADO' };

export class Hud {
  constructor(root, { onPause }) {
    this.el = h('div', { class: 'screen passthrough' });
    this.top = h('div', { class: 'hud-top' });
    this.dots = h('div', { class: 'dots' });
    this.score = h('div', { class: 'score grow' });
    this.pauseBtn = h('div', { class: 'iconbtn', onclick: onPause }, icon('pause'));
    this.top.append(this.dots, this.score, this.pauseBtn);
    this.objective = h('div', { class: 'muted', style: { fontWeight: 800, fontSize: '14px', marginTop: '4px', textShadow: '0 1px 3px #000' } });
    this.timerEl = h('div', { class: 'timer', style: { alignSelf: 'center', marginTop: '14px', display: 'none' } });
    this.bannerEl = h('div', { class: 'banner' });
    this.introEl = h('div', { class: 'intro' });
    this.hintEl = h('div', { class: 'hint' });
    this.el.append(this.top, this.objective, this.timerEl, this.introEl, this.bannerEl, this.hintEl);
    root.append(this.el);
  }
  destroy() { this.el.remove(); clearTimeout(this.bt); clearTimeout(this.it); }
  hud(d) {
    this.dots.innerHTML = '';
    for (let i = 0; i < d.n; i++) {
      const r = d.results[i];
      this.dots.append(h('div', { class: 'dot' + (r ? (r.outcome === 'gol' ? ' g' : ' m') : '') + (i === d.i && !r ? ' cur' : '') }));
    }
    this.score.innerHTML = '';
    if (d.extra && d.extra.board) {
      const b = d.extra.board;
      this.score.append(h('div', { class: 'row center' }, h('div', { class: 'scoreboard' }, h('img', { src: b.myCrest }), `${b.my}  x  ${b.opp}`, h('img', { src: b.oppCrest }))));
      if (b.sub) this.score.append(h('div', { class: 'muted', style: { fontSize: '13px', fontWeight: 800, marginTop: '3px' } }, b.sub));
    } else {
      this.score.append(h('div', { class: 'pts' }, d.points.toLocaleString('pt-BR')), h('div', { class: 'muted', style: { fontSize: '12px', fontWeight: 800, marginTop: '-2px' } }, 'PONTOS'));
    }
    this.objective.textContent = d.objective || '';
  }
  attemptIntro(label, note) {
    this.bannerEl.innerHTML = '';
    this.introEl.innerHTML = '';
    this.introEl.append(h('div', { class: 'k h1' }, label));
    if (note) this.introEl.append(h('div', { class: 'n' }, note));
    clearTimeout(this.it); this.it = setTimeout(() => { this.introEl.innerHTML = ''; }, 2600);
  }
  pop(text) {
    const el = h('div', { class: 'pop h1' }, text);
    this.el.append(el); setTimeout(() => el.remove(), 1100);
  }
  hint(text) {
    this.hintEl.innerHTML = '';
    if (!text) return;
    this.hintEl.append(icon('hand', 'hand'), h('div', {}, text));
  }
  timer(sec) {
    if (sec === null || sec === undefined) { this.timerEl.style.display = 'none'; return; }
    this.timerEl.style.display = '';
    this.timerEl.textContent = Math.ceil(sec) + 's';
    this.timerEl.classList.toggle('low', sec < 4);
  }
  result(res) {
    this.introEl.innerHTML = '';
    this.hint('');
    const b = this.bannerEl; b.innerHTML = '';
    const good = res.outcome === 'gol';
    b.append(h('div', { class: 'big h1' + (good ? '' : ' bad') }, OUT_TEXT[res.outcome] || ''));
    res.bonus.filter((x) => x[0] !== 'GOL').forEach(([name, v], i) => {
      const el = h('div', { class: 'bonus' }, v ? `${name}  +${v}` : name);
      el.style.animationDelay = `${0.35 + i * 0.18}s`;
      b.append(el);
    });
    if (good) { const t = h('div', { class: 'total' }, `+${res.points}`); t.style.animationDelay = `${0.4 + res.bonus.length * 0.18}s`; b.append(t); }
    clearTimeout(this.bt); this.bt = setTimeout(() => { b.innerHTML = ''; }, good ? 2900 : 2100);
  }
  message(big, small, good = true) {
    const b = this.bannerEl; b.innerHTML = '';
    b.append(h('div', { class: 'big h1' + (good ? '' : ' bad'), style: { fontSize: '44px' } }, big));
    if (small) b.append(h('div', { class: 'bonus' }, small));
    clearTimeout(this.bt); this.bt = setTimeout(() => { b.innerHTML = ''; }, 1800);
  }
}
