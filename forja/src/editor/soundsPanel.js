// =============================================================================
// editor/soundsPanel.js — Aba SONS: efeitos prontos, gerador de efeitos
// (sintetizador), músicas prontas e importação de arquivos de áudio.
// =============================================================================
import { h, icon, iconBtn, btn, clear, sheet, choose, confirmDlg, promptDlg, toast, field, numberInput, segmented, pickFile, readAsDataURL } from './ui.js';
import { app, registerPanel } from './app.js';
import { SFX_PRESETS, SONGS, SONG_LIST, randomSfx } from '../assets/sounds.js';
import { ensureSound, ensureMusic } from '../assets/library.js';
import { audio } from '../runtime/audio.js';
import { uid, uniqueName, clone } from '../core/util.js';
import { recordSound } from './recorder.js';

let playing = null;

function mount(el) { el.classList.add('scroll'); }
function hide() { audio.stopMusic(0.1); playing = null; }

function usesOf(id) {
  let n = 0;
  const walk = (list) => { for (const ev of list) { for (const x of [...(ev.conds || []), ...(ev.acts || [])]) if (Object.values(x.params || {}).includes(id)) n++; if (ev.subs) walk(ev.subs); } };
  for (const s of app.project.scenes) walk(s.events);
  walk(app.project.globalEvents || []);
  for (const o of Object.values(app.project.objects)) for (const b of o.behaviors) if (Object.values(b.params || {}).includes(id)) n++;
  return n;
}

function render() {
  const el = clear(SP.el);
  const p = app.project;
  const sfx = Object.values(p.sounds).filter((s) => s.kind !== 'music');
  const mus = Object.values(p.sounds).filter((s) => s.kind === 'music');
  el.appendChild(h('div.panel-head', h('h2', 'Sons'), h('div.top-sp'), btn('Efeito', addSfx, { icon: 'plus', cls: 'primary' }), btn('Música', addMusic, { icon: 'music', cls: 'ghost' })));

  const s1 = h('section.card', h('h3', 'Efeitos', h('small.cnt', String(sfx.length))));
  const l1 = h('div.snd-list');
  if (!sfx.length) s1.appendChild(h('p.help', 'Nenhum efeito.'));
  else s1.appendChild(l1);
  for (const s of sfx) {
    const row = h('div.snd-row',
      iconBtn('play', () => { audio.unlock(); audio.play(s); }, 'Ouvir', 'play'),
      h('div.snd-tx', h('b', s.name), h('small', (s.data ? (s.recorded ? 'gravado' : 'importado') : 'sintetizado') + ' · ' + usesOf(s.id) + ' uso(s)')),
      !s.data ? iconBtn('wand', () => editSfx(s), 'Editar no gerador') : null,
      iconBtn('more', () => soundMenu(s), 'Opções'));
    row.querySelector('.snd-tx').addEventListener('click', () => { audio.unlock(); audio.play(s); });
    l1.appendChild(row);
  }
  el.appendChild(s1);

  const s2 = h('section.card', h('h3', 'Músicas', h('small.cnt', String(mus.length))));
  const l2 = h('div.snd-list');
  if (!mus.length) s2.appendChild(h('p.help', 'Nenhuma música.'));
  else s2.appendChild(l2);
  for (const s of mus) {
    const isP = playing === s.id;
    const row = h('div.snd-row',
      iconBtn(isP ? 'stop' : 'play', () => toggleMusic(s), isP ? 'Parar' : 'Ouvir', 'play' + (isP ? ' on' : '')),
      h('div.snd-tx', h('b', s.name), h('small', (s.data ? 'importada' : (SONGS[s.song]?.label || s.song) + ' · ' + (SONGS[s.song]?.bpm || '') + ' bpm') + ' · ' + usesOf(s.id) + ' uso(s)')),
      iconBtn('more', () => soundMenu(s), 'Opções'));
    l2.appendChild(row);
  }
  el.appendChild(s2);
}

function toggleMusic(s) {
  audio.unlock();
  if (playing === s.id) { audio.stopMusic(0.2); playing = null; }
  else {
    playing = s.id;
    if (s.data) audio.playMusicData(s);
    else audio.playMusic(SONGS[s.song], 'pv:' + s.id);
  }
  render();
}

async function soundMenu(s) {
  const v = await choose(s.name, [
    { value: 'rename', label: 'Renomear', icon: 'text' },
    !s.data && s.kind !== 'music' ? { value: 'edit', label: 'Editar no gerador', icon: 'wand' } : null,
    s.kind !== 'music' ? { value: 'dup', label: 'Duplicar', icon: 'copy' } : null,
    { value: 'vol', label: 'Volume: ' + Math.round((s.vol ?? 1) * 100) + '%', icon: 'sound' },
    { value: 'del', label: 'Excluir', icon: 'trash', danger: true },
  ].filter(Boolean));
  const p = app.project;
  if (v === 'rename') { const n = await promptDlg('Nome do som', s.name); if (n && n.trim()) { s.name = n.trim().slice(0, 30); app.commit(); } }
  if (v === 'edit') editSfx(s);
  if (v === 'dup') { const id = uid('sd'); p.sounds[id] = { ...clone(s), id, name: uniqueName(s.name, Object.values(p.sounds).map((x) => x.name)), preset: undefined }; app.commit(); }
  if (v === 'vol') { const n = await promptDlg('Volume (0 a 200%)', String(Math.round((s.vol ?? 1) * 100))); if (n && !isNaN(+n)) { s.vol = Math.max(0, Math.min(2, +n / 100)); if (s.synth) s.synth.vol = Math.min(1, (SFX_PRESETS[s.preset]?.synth.vol ?? s.synth.vol)); app.commit(); } }
  if (v === 'del') {
    const n = usesOf(s.id);
    if (await confirmDlg(`Excluir "${s.name}"?` + (n ? ` Ele é usado ${n} vez(es); esses blocos ficarão sem som.` : ''), { danger: true, ok: 'Excluir' })) { delete p.sounds[s.id]; app.commit(); }
  }
}

async function addSfx() {
  const p = app.project;
  const opts = [
    { value: '__gen', label: 'Gerador de efeitos', icon: 'wand', desc: 'Crie um som novo ajustando o sintetizador' },
    { value: '__rec', label: 'Gravar com o microfone', icon: 'mic', desc: 'Sua voz ou qualquer barulho, com efeitos de voz' },
    { value: '__import', label: 'Importar arquivo de áudio', icon: 'upload', desc: 'MP3, OGG ou WAV curto' },
    { header: 'Sons prontos' },
  ];
  for (const [k, pr] of Object.entries(SFX_PRESETS)) opts.push({ value: k, label: pr.label, icon: Object.values(p.sounds).some((s) => s.preset === k) ? 'check' : 'sound' });
  const v = await choose('Novo efeito sonoro', opts, { search: true });
  if (!v) return;
  if (v === '__gen') {
    const id = uid('sd');
    p.sounds[id] = { id, name: uniqueName('som', Object.values(p.sounds).map((x) => x.name)), kind: 'sfx', synth: randomSfx('any') };
    app.commit();
    editSfx(p.sounds[id]);
  } else if (v === '__rec') {
    const r = await recordSound();
    if (!r) return;
    const id = uid('sd');
    p.sounds[id] = { id, name: uniqueName('gravacao', Object.values(p.sounds).map((x) => x.name)), kind: 'sfx', data: r.data, recorded: true };
    await audio.loadData(id, r.data);
    app.commit();
    toast('Som gravado (' + r.secs.toFixed(1) + ' s)');
  } else if (v === '__import') {
    const s = await importAudio('sfx');
    if (s) { app.commit(); audio.play(s); }
  } else {
    const id = ensureSound(p, v);
    app.commit();
    audio.unlock(); audio.play(p.sounds[id]);
  }
}

async function addMusic() {
  const p = app.project;
  const opts = [{ value: '__import', label: 'Importar arquivo de música', icon: 'upload', desc: 'MP3 ou OGG (deixa o jogo maior)' }, { header: 'Músicas prontas (chiptune)' }];
  for (const s of SONG_LIST) opts.push({ value: s.value, label: s.label, icon: Object.values(p.sounds).some((x) => x.song === s.value) ? 'check' : 'music', desc: SONGS[s.value].bpm + ' bpm' });
  const v = await choose('Nova música', opts);
  if (!v) return;
  if (v === '__import') { const s = await importAudio('music'); if (s) app.commit(); return; }
  ensureMusic(p, v);
  app.commit();
}

async function importAudio(kind) {
  const f = await pickFile('audio/*');
  if (!f) return null;
  if (f.size > 6 * 1024 * 1024) { toast('Arquivo muito grande (máximo 6 MB)', 'err'); return null; }
  const data = await readAsDataURL(f);
  const p = app.project;
  const id = uid('sd');
  const base = f.name.replace(/\.[^.]+$/, '').replace(/[^\p{L}\p{N}_ -]/gu, '').slice(0, 24) || 'som';
  p.sounds[id] = { id, name: uniqueName(base, Object.values(p.sounds).map((x) => x.name)), kind, data };
  await audio.loadData(id, data);
  toast('Áudio importado');
  return p.sounds[id];
}

// ---------------------------------------------------------------- gerador
const WAVES = [
  { value: 'square', label: 'Quadrada' }, { value: 'triangle', label: 'Triângulo' }, { value: 'sine', label: 'Suave' },
  { value: 'saw', label: 'Serra' }, { value: 'noise', label: 'Ruído' },
];
const ARPS = [
  { label: 'Nenhum', v: null }, { label: 'Moeda', v: [0, 5] }, { label: 'Acorde', v: [0, 4, 7, 12] }, { label: 'Subida', v: [0, 4, 7, 12, 16, 19, 24] }, { label: 'Menor', v: [0, 3, 7, 10, 12] },
];
const KINDS = [
  { value: 'moeda', label: 'Moeda' }, { value: 'pulo', label: 'Pulo' }, { value: 'tiro', label: 'Tiro' }, { value: 'explosao', label: 'Explosão' },
  { value: 'powerup', label: 'Power-up' }, { value: 'dano', label: 'Dano' }, { value: 'magia', label: 'Magia' },
];

function editSfx(s) {
  const orig = clone(s.synth);
  const sy = s.synth;
  sheet({
    title: 'Gerador: ' + s.name,
    content(body) {
      const play = () => { audio.unlock(); audio.synth(sy); };
      const wave = () => { clear(form); build(); };
      const form = h('div.pform');
      const slider = (label, key, min, max, step, fmt = (v) => v) => {
        const val = h('span.sl-v', fmt(sy[key] ?? min));
        const r = h('input.sl', { type: 'range', min, max, step });
        r.value = sy[key] ?? min;
        r.addEventListener('input', () => { sy[key] = +r.value; val.textContent = fmt(+r.value); });
        r.addEventListener('change', play);
        return h('div.field', h('span.fl', label, val), r);
      };
      const build = () => {
        form.append(
          field('Forma da onda', segmented(sy.wave || 'square', WAVES, (v) => { sy.wave = v; play(); })),
          slider('Frequência inicial', 'freq', 40, 2400, 10, (v) => Math.round(v) + ' Hz'),
          h('div.tgl-row', h('span', 'Deslizar a frequência'), h('button.tgl', { type: 'button', class: sy.freqEnd ? 'on' : '', onclick: (e) => { sy.freqEnd = sy.freqEnd ? undefined : Math.round(sy.freq * 2); wave(); play(); } }, h('span.tgl-k'))),
          sy.freqEnd ? slider('Frequência final', 'freqEnd', 20, 2400, 10, (v) => Math.round(v) + ' Hz') : null,
          slider('Duração', 'dur', 0.03, 1.5, 0.01, (v) => (+v).toFixed(2) + ' s'),
          slider('Volume', 'vol', 0.05, 0.8, 0.01, (v) => Math.round(v * 100) + '%'),
          slider('Sustentação', 'sustain', 0, 1, 0.05, (v) => Math.round(v * 100) + '%'),
          field('Arpejo (notas em sequência)', segmented(ARPS.findIndex((a) => JSON.stringify(a.v) === JSON.stringify(sy.arp || null)) + '', ARPS.map((a, i) => ({ value: i + '', label: a.label })), (v) => { const a = ARPS[+v].v; if (a) { sy.arp = a.slice(); sy.arpRate = sy.arpRate || 0.06; } else delete sy.arp; play(); })),
          sy.arp ? slider('Velocidade do arpejo', 'arpRate', 0.02, 0.2, 0.005, (v) => Math.round(v * 1000) + ' ms') : null,
          slider('Vibrato', 'vibDepth', 0, 0.15, 0.005, (v) => Math.round(v * 100) + '%'),
          sy.vibDepth ? slider('Velocidade do vibrato', 'vibRate', 1, 40, 1, (v) => v + ' Hz') : null,
          slider('Abafar (filtro)', 'lowpass', 0, 8000, 100, (v) => (+v ? Math.round(v) + ' Hz' : 'desligado')),
          slider('Variação aleatória do tom', 'randomPitch', 0, 0.3, 0.01, (v) => Math.round(v * 100) + '%'));
      };
      const kinds = h('div.chips');
      for (const k of KINDS) {
        const c = h('button.chip', { type: 'button' }, icon('dice', 14), k.label);
        c.addEventListener('click', () => { const n = randomSfx(k.value); for (const key of Object.keys(sy)) delete sy[key]; Object.assign(sy, n); wave(); play(); });
        kinds.appendChild(c);
      }
      build();
      body.append(btn('Tocar', play, { icon: 'play', cls: 'primary wide' }), h('div.expr-h', 'Sortear um som de:'), kinds, form);
    },
    actions: [
      { label: 'Desfazer mudanças', onClick: (x) => { for (const key of Object.keys(sy)) delete sy[key]; Object.assign(sy, orig); x.close(); } },
      { label: 'Pronto', primary: true, icon: 'check', onClick: (x) => { if (s.preset) delete s.preset; x.close(); } },
    ],
    onClose: () => app.commit(),
  });
}

const SP = { mount, render, hide };
registerPanel('sounds', SP);
