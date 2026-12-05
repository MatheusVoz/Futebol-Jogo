// =============================================================================
// runtime/audio.js — Sintetizador de efeitos (estilo chiptune), músicas
// procedurais e reprodução de sons importados (dataURL). Tudo via WebAudio.
//
// Efeito (synth): { wave:'square'|'triangle'|'sine'|'saw'|'noise', freq, freqEnd, dur,
//                   attack, sustain, vol, vibRate, vibDepth, arp:[semitons], arpRate, duty }
// Música (song):  { bpm, steps, tracks:[{ wave, vol, notes:[...], len? }] }
// =============================================================================

const NOTE_RE = /^([A-G])(#|b)?(-?\d)$/;
const SEMI = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
export function noteFreq(n) {
  if (typeof n === 'number') return n;
  const m = NOTE_RE.exec(n);
  if (!m) return 0;
  let s = SEMI[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
  const oct = parseInt(m[3], 10);
  const midi = (oct + 1) * 12 + s;
  return 440 * Math.pow(2, (midi - 69) / 12);
}

class AudioEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.sfxGain = null;
    this.musicGain = null;
    this.noiseBuf = null;
    this.buffers = new Map(); // id -> AudioBuffer (sons importados)
    this.music = null;
    this.volumes = { sfx: 0.8, music: 0.55 };
    this.muted = false;
    this.cool = new Map();
  }

  ensure() {
    if (this.ctx) return this.ctx;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.9;
    const comp = this.ctx.createDynamicsCompressor();
    comp.threshold.value = -12;
    comp.ratio.value = 4;
    this.master.connect(comp);
    comp.connect(this.ctx.destination);
    this.sfxGain = this.ctx.createGain();
    this.sfxGain.gain.value = this.volumes.sfx;
    this.sfxGain.connect(this.master);
    this.musicGain = this.ctx.createGain();
    this.musicGain.gain.value = this.volumes.music;
    this.musicGain.connect(this.master);
    const len = this.ctx.sampleRate;
    this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = this.noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    return this.ctx;
  }

  unlock() {
    const c = this.ensure();
    if (c && c.state === 'suspended') c.resume().catch(() => {});
  }

  setMuted(m) {
    this.muted = m;
    if (this.master) this.master.gain.value = m ? 0 : 0.9;
  }

  suspend() { if (this.ctx && this.ctx.state === 'running') this.ctx.suspend().catch(() => {}); }
  resume() { if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume().catch(() => {}); }

  /** Decodifica sons importados (dataURL) antes de começar. */
  async loadData(id, dataUrl) {
    const c = this.ensure();
    if (!c || this.buffers.has(id)) return;
    try {
      const b64 = dataUrl.split(',')[1];
      const bin = atob(b64);
      const arr = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
      const buf = await new Promise((res, rej) => c.decodeAudioData(arr.buffer, res, rej));
      this.buffers.set(id, buf);
    } catch (e) { /* som inválido */ }
  }

  /** Toca um som do projeto (objeto de som). */
  play(sound, opts = {}) {
    if (!sound) return;
    const c = this.ensure();
    if (!c || this.muted) return;
    const now = c.currentTime;
    const key = sound.id || sound.name;
    const last = this.cool.get(key) || 0;
    if (now - last < 0.03) return;
    this.cool.set(key, now);
    if (sound.data) {
      const buf = this.buffers.get(sound.id);
      if (!buf) { this.loadData(sound.id, sound.data); return; }
      const src = c.createBufferSource();
      src.buffer = buf;
      src.playbackRate.value = opts.pitch || 1;
      const g = c.createGain();
      g.gain.value = (opts.vol ?? 1) * (sound.vol ?? 1);
      src.connect(g); g.connect(this.sfxGain);
      src.start();
      return;
    }
    if (sound.synth) this.synth(sound.synth, opts);
  }

  synth(s, opts = {}) {
    const c = this.ensure();
    if (!c) return;
    const t0 = c.currentTime + 0.005;
    const dur = Math.max(0.02, s.dur || 0.2);
    const pitch = (opts.pitch || 1) * (s.randomPitch ? 1 + (Math.random() * 2 - 1) * s.randomPitch : 1);
    const vol = (s.vol ?? 0.5) * (opts.vol ?? 1);
    const g = c.createGain();
    const atk = Math.min(s.attack ?? 0.005, dur * 0.5);
    const sus = s.sustain ?? 0.3;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(vol, t0 + atk);
    g.gain.setValueAtTime(vol, t0 + atk + (dur - atk) * sus);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    let out = g;
    if (s.lowpass) {
      const f = c.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.setValueAtTime(s.lowpass, t0);
      if (s.lowpassEnd) f.frequency.exponentialRampToValueAtTime(Math.max(40, s.lowpassEnd), t0 + dur);
      g.connect(f);
      out = f;
    }
    out.connect(this.sfxGain);
    const f0 = Math.max(20, (s.freq || 440) * pitch);
    const f1 = Math.max(20, (s.freqEnd ?? s.freq ?? 440) * pitch);
    if (s.wave === 'noise') {
      const src = c.createBufferSource();
      src.buffer = this.noiseBuf;
      src.loop = true;
      const bp = c.createBiquadFilter();
      bp.type = 'bandpass';
      bp.Q.value = 0.8;
      bp.frequency.setValueAtTime(f0 * 4, t0);
      bp.frequency.exponentialRampToValueAtTime(f1 * 4, t0 + dur);
      src.connect(bp); bp.connect(g);
      src.start(t0); src.stop(t0 + dur + 0.02);
      return;
    }
    const osc = c.createOscillator();
    osc.type = s.wave === 'saw' ? 'sawtooth' : s.wave || 'square';
    osc.frequency.setValueAtTime(f0, t0);
    if (s.arp && s.arp.length) {
      const rate = s.arpRate || 0.05;
      let t = t0, i = 0;
      while (t < t0 + dur) {
        osc.frequency.setValueAtTime(f0 * Math.pow(2, s.arp[i % s.arp.length] / 12), t);
        t += rate; i++;
      }
    } else if (f1 !== f0) {
      if (s.slide === 'lin') osc.frequency.linearRampToValueAtTime(f1, t0 + dur);
      else osc.frequency.exponentialRampToValueAtTime(f1, t0 + dur);
    }
    if (s.vibDepth) {
      const lfo = c.createOscillator();
      const lg = c.createGain();
      lfo.frequency.value = s.vibRate || 8;
      lg.gain.value = f0 * s.vibDepth;
      lfo.connect(lg); lg.connect(osc.frequency);
      lfo.start(t0); lfo.stop(t0 + dur + 0.02);
    }
    osc.connect(g);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  // ------------------------------------------------------------ música
  playMusic(song, id) {
    const c = this.ensure();
    if (!c || !song) return;
    if (this.music && this.music.id === id) return;
    this.stopMusic();
    const stepDur = 60 / (song.bpm || 120) / 4;
    const m = { id, song, step: 0, next: c.currentTime + 0.08, stepDur, timer: 0, gain: c.createGain() };
    m.gain.gain.value = 1;
    m.gain.connect(this.musicGain);
    m.timer = setInterval(() => this._schedule(m), 25);
    this.music = m;
    this._schedule(m);
  }

  _schedule(m) {
    const c = this.ctx;
    if (!c || this.music !== m) return;
    const song = m.song;
    const steps = song.steps || 64;
    while (m.next < c.currentTime + 0.15) {
      for (const tr of song.tracks) {
        const notes = tr.notes;
        const n = notes[m.step % notes.length];
        if (n && n !== '.' && n !== '-') this._note(m, tr, n, m.next, m.step);
      }
      m.next += m.stepDur;
      m.step = (m.step + 1) % (steps * 64);
    }
  }

  _note(m, tr, n, t, step) {
    const c = this.ctx;
    // duração: conta os '-' seguintes
    let len = 1;
    const notes = tr.notes;
    while (len < 16 && notes[(step + len) % notes.length] === '-') len++;
    const dur = m.stepDur * len * (tr.gate || 0.9);
    const g = c.createGain();
    const vol = tr.vol ?? 0.2;
    if (tr.wave === 'drum') {
      // n: k (bumbo), s (caixa), h (chimbal)
      const kind = n;
      if (kind === 'k') {
        const o = c.createOscillator();
        o.type = 'sine';
        o.frequency.setValueAtTime(150, t);
        o.frequency.exponentialRampToValueAtTime(40, t + 0.12);
        g.gain.setValueAtTime(vol * 1.6, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
        o.connect(g); g.connect(m.gain);
        o.start(t); o.stop(t + 0.18);
      } else {
        const src = c.createBufferSource();
        src.buffer = this.noiseBuf;
        const f = c.createBiquadFilter();
        f.type = kind === 'h' ? 'highpass' : 'bandpass';
        f.frequency.value = kind === 'h' ? 7000 : 1800;
        const d = kind === 'h' ? 0.04 : 0.12;
        g.gain.setValueAtTime(vol * (kind === 'h' ? 0.5 : 1), t);
        g.gain.exponentialRampToValueAtTime(0.001, t + d);
        src.connect(f); f.connect(g); g.connect(m.gain);
        src.start(t, Math.random() * 0.5); src.stop(t + d + 0.02);
      }
      return;
    }
    const f = noteFreq(n);
    if (!f) return;
    const o = c.createOscillator();
    o.type = tr.wave === 'saw' ? 'sawtooth' : tr.wave || 'square';
    o.frequency.setValueAtTime(f, t);
    const atk = 0.008;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + atk);
    g.gain.setValueAtTime(vol * (tr.sustain ?? 0.7), t + Math.max(atk, dur * 0.4));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(m.gain);
    o.start(t); o.stop(t + dur + 0.02);
  }

  /** Música importada (arquivo de áudio) tocando em loop. */
  async playMusicData(sound) {
    const c = this.ensure();
    if (!c || !sound || !sound.data) return;
    if (this.music && this.music.id === sound.id) return;
    this.stopMusic();
    const m = { id: sound.id, gain: c.createGain(), src: null };
    m.gain.connect(this.musicGain);
    this.music = m;
    if (!this.buffers.has(sound.id)) await this.loadData(sound.id, sound.data);
    const buf = this.buffers.get(sound.id);
    if (!buf || this.music !== m) return;
    m.gain.gain.value = (sound.vol ?? 1) * 1.6;
    const src = c.createBufferSource();
    src.buffer = buf; src.loop = true;
    src.connect(m.gain);
    src.start();
    m.src = src;
  }

  stopMusic(fade = 0.3) {
    const m = this.music;
    if (!m) return;
    this.music = null;
    clearInterval(m.timer);
    const c = this.ctx;
    if (m.src) { try { m.src.stop(c.currentTime + fade + 0.05); } catch (_) { /* */ } }
    if (c) {
      m.gain.gain.setValueAtTime(m.gain.gain.value, c.currentTime);
      m.gain.gain.linearRampToValueAtTime(0.0001, c.currentTime + fade);
      setTimeout(() => { try { m.gain.disconnect(); } catch (_) { /* */ } }, fade * 1000 + 100);
    }
  }

  stopAll() {
    this.stopMusic(0.05);
  }
}

export const audio = new AudioEngine();
