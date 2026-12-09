// HUD da partida: tentativas, pontos, placar, faixas de resultado e dicas.
import { h, icon, svg } from './dom.js';

const OUT_TEXT = { gol: 'GOL', defesa: 'DEFESA', barreira: 'NA BARREIRA', trave: 'NA TRAVE', fora: 'PRA FORA', desarme: 'DESARMADO', interceptado: 'INTERCEPTADO', bloqueado: 'BLOQUEADO', perdeu: 'PASSOU DIRETO', tempo: 'TEMPO ESGOTADO' };

// Comemorações: [nome, tipo da animação, desenho do bonequinho (SVG 32x32)]
const FIG = (arms, legs = 'M16 19L12 28M16 19L20 28', body = 'M16 9.5V19', head = [16, 6]) =>
  `<svg viewBox="0 0 32 32"><g fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><circle cx="${head[0]}" cy="${head[1]}" r="3.2" fill="#fff" stroke="none"/><path d="${body}"/><path d="${arms}"/><path d="${legs}"/></g></svg>`;
export const CELEBRATIONS = [
  ['Aviãozinho', 1, FIG('M4 9L28 15')],
  ['Joelhada', 4, FIG('M16 12L8 4M16 12L24 4', 'M16 20L11 24L4 25M16 20L19 25L25 26', 'M16 9.5V20', [16, 6])],
  ['Orelha', 5, FIG('M16 12L21 11L19.5 5.5M16 12L8 15')],
  ['Dancinha', 6, FIG('M16 12L22 4M16 12L9 17', 'M16 19L11 23L13 28M16 19L21 28')],
  ['Marra', 7, FIG('M10 12.5L22 15M22 12.5L10 15')],
  ['Soco no ar', 2, FIG('M16 12L21 10L21 3M16 12L11 17')],
  ['Pro céu', 3, FIG('M16 12L13 2M16 12L19 2', undefined, undefined, [16, 6.4])],
  ['Pulo', 0, FIG('M16 12L10 3M16 12L22 3', 'M16 19L13 23L12 28M16 19L19 23L20 28')],
];

export const FIG_HEADER = FIG('M16 12L10 15M16 12L22 15', 'M16 19L12 25L13 29M16 19L20 25L19 29', 'M16 9.5V19', [16, 6]).replace('</g>', '<circle cx="16" cy="1.6" r="2" fill="#ffe45c" stroke="none"/></g>');
export const FIG_VOLLEY = FIG('M16 12L9 9M16 12L23 14', 'M16 19L12 28M16 19L25 15', 'M16 9.5V19', [16, 6]).replace('</g>', '<circle cx="28" cy="13" r="2.2" fill="#ffe45c" stroke="none"/></g>');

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
  destroy() { this.closePicker(); this.el.remove(); clearTimeout(this.bt); clearTimeout(this.it); }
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
  // escolha da comemoração depois do gol
  celebrationPicker(fav, onPick, ms = 2600) {
    this.closePicker();
    const bar = h('i', { class: 'cbar' });
    const box = h('div', { class: 'celeb' }, h('div', { class: 'ct' }, 'ESCOLHA A COMEMORAÇÃO'));
    const grid = h('div', { class: 'cg' });
    let done = false;
    const pick = (kind) => { if (done) return; done = true; onPick(kind); this.closePicker(); };
    for (const [name, kind, fig] of CELEBRATIONS) {
      const b = h('div', { class: 'cb' + (kind === fav ? ' fav' : ''), onpointerdown: (e) => { e.stopPropagation(); pick(kind); } }, svg(fig), h('span', {}, name));
      grid.append(b);
    }
    box.append(grid, h('div', { class: 'ctrack' }, bar));
    this.el.append(box);
    this.pickerEl = box;
    bar.style.animationDuration = ms + 'ms';
    this.pt = setTimeout(() => pick(fav ?? CELEBRATIONS[Math.floor(Math.random() * CELEBRATIONS.length)][1]), ms);
  }
  // escolha simples com botões grandes (ex.: cabeceio ou chute no escanteio)
  choice(title, options, onPick, ms = 6500) {
    this.closePicker();
    const bar = h('i', { class: 'cbar' });
    const box = h('div', { class: 'celeb' }, h('div', { class: 'ct' }, title));
    const grid = h('div', { class: 'cg two' });
    let done = false;
    const pick = (id) => { if (done) return; done = true; onPick(id); this.closePicker(); };
    for (const [id, name, fig] of options) grid.append(h('div', { class: 'cb big', onpointerdown: (e) => { e.stopPropagation(); pick(id); } }, svg(fig), h('span', {}, name)));
    box.append(grid, h('div', { class: 'ctrack' }, bar));
    this.el.append(box); this.pickerEl = box;
    bar.style.animationDuration = ms + 'ms';
    this.pt = setTimeout(() => pick(options[0][0]), ms);
  }
  closePicker() { clearTimeout(this.pt); if (this.pickerEl) { this.pickerEl.remove(); this.pickerEl = null; } }
  message(big, small, good = true) {
    const b = this.bannerEl; b.innerHTML = '';
    b.append(h('div', { class: 'big h1' + (good ? '' : ' bad'), style: { fontSize: '44px' } }, big));
    if (small) b.append(h('div', { class: 'bonus' }, small));
    clearTimeout(this.bt); this.bt = setTimeout(() => { b.innerHTML = ''; }, 1800);
  }
}
