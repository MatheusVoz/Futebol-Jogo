// =============================================================================
// assets/sounds.js — Sons prontos (sintetizados, sem arquivos) e músicas.
// =============================================================================

export const SFX_PRESETS = {
  pulo: { label: 'Pulo', synth: { wave: 'square', freq: 280, freqEnd: 720, dur: 0.18, vol: 0.28, sustain: 0.2 } },
  puloAlto: { label: 'Pulo alto', synth: { wave: 'square', freq: 220, freqEnd: 1000, dur: 0.28, vol: 0.26, sustain: 0.2 } },
  moeda: { label: 'Moeda', synth: { wave: 'square', freq: 988, dur: 0.32, vol: 0.24, arp: [0, 5], arpRate: 0.07, sustain: 0.15, duty: 0.5 } },
  gema: { label: 'Gema', synth: { wave: 'triangle', freq: 784, dur: 0.38, vol: 0.4, arp: [0, 4, 7, 12], arpRate: 0.05, sustain: 0.3 } },
  dano: { label: 'Dano', synth: { wave: 'saw', freq: 420, freqEnd: 70, dur: 0.32, vol: 0.32, lowpass: 2600, sustain: 0.1 } },
  explosao: { label: 'Explosão', synth: { wave: 'noise', freq: 220, freqEnd: 25, dur: 0.65, vol: 0.6, sustain: 0.05 } },
  tiro: { label: 'Tiro', synth: { wave: 'square', freq: 1300, freqEnd: 180, dur: 0.14, vol: 0.2, sustain: 0.05 } },
  laser: { label: 'Laser', synth: { wave: 'saw', freq: 1800, freqEnd: 300, dur: 0.2, vol: 0.16, lowpass: 5000, sustain: 0.1 } },
  powerup: { label: 'Power-up', synth: { wave: 'square', freq: 523, dur: 0.55, vol: 0.22, arp: [0, 4, 7, 12, 16, 19, 24], arpRate: 0.045, sustain: 0.6 } },
  clique: { label: 'Clique', synth: { wave: 'sine', freq: 900, freqEnd: 600, dur: 0.06, vol: 0.3, sustain: 0.1 } },
  vitoria: { label: 'Vitória', synth: { wave: 'square', freq: 523, dur: 0.9, vol: 0.22, arp: [0, 4, 7, 12, 7, 12], arpRate: 0.12, sustain: 0.85 } },
  derrota: { label: 'Derrota', synth: { wave: 'triangle', freq: 520, freqEnd: 90, dur: 1.0, vol: 0.45, vibRate: 7, vibDepth: 0.04, sustain: 0.7, slide: 'lin' } },
  passo: { label: 'Passo', synth: { wave: 'noise', freq: 160, freqEnd: 90, dur: 0.05, vol: 0.2 } },
  mola: { label: 'Mola', synth: { wave: 'sine', freq: 180, freqEnd: 1300, dur: 0.32, vol: 0.4, vibRate: 30, vibDepth: 0.06, sustain: 0.4 } },
  bolha: { label: 'Bolha', synth: { wave: 'sine', freq: 380, freqEnd: 950, dur: 0.1, vol: 0.35 } },
  magia: { label: 'Magia', synth: { wave: 'triangle', freq: 600, freqEnd: 1500, dur: 0.45, vol: 0.38, vibRate: 22, vibDepth: 0.05, sustain: 0.5 } },
  alerta: { label: 'Alerta', synth: { wave: 'square', freq: 880, dur: 0.4, vol: 0.2, arp: [0, 12, 0, 12], arpRate: 0.1, sustain: 0.9 } },
  porta: { label: 'Porta', synth: { wave: 'noise', freq: 90, freqEnd: 60, dur: 0.35, vol: 0.45, lowpass: 900, sustain: 0.5 } },
  quebrar: { label: 'Quebrar', synth: { wave: 'noise', freq: 600, freqEnd: 120, dur: 0.25, vol: 0.45 } },
  pisar: { label: 'Pisar inimigo', synth: { wave: 'square', freq: 200, freqEnd: 600, dur: 0.12, vol: 0.3, sustain: 0.1 } },
};

/** Gera um som aleatório de uma categoria (gerador de efeitos). */
export function randomSfx(kind = 'any') {
  const r = (a, b) => a + Math.random() * (b - a);
  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  const k = kind === 'any' ? pick(['moeda', 'pulo', 'tiro', 'explosao', 'powerup', 'dano', 'magia']) : kind;
  switch (k) {
    case 'moeda': return { wave: pick(['square', 'triangle']), freq: r(700, 1400), dur: r(0.18, 0.4), vol: 0.25, arp: [0, pick([4, 5, 7, 12])], arpRate: r(0.04, 0.09), sustain: 0.2 };
    case 'pulo': return { wave: pick(['square', 'triangle', 'sine']), freq: r(150, 400), freqEnd: r(600, 1200), dur: r(0.12, 0.3), vol: 0.28, sustain: 0.2 };
    case 'tiro': return { wave: pick(['square', 'saw']), freq: r(800, 2000), freqEnd: r(100, 400), dur: r(0.08, 0.25), vol: 0.2 };
    case 'explosao': return { wave: 'noise', freq: r(120, 400), freqEnd: r(15, 60), dur: r(0.3, 0.9), vol: 0.55 };
    case 'powerup': return { wave: pick(['square', 'triangle']), freq: r(300, 700), dur: r(0.3, 0.7), vol: 0.22, arp: pick([[0, 4, 7, 12], [0, 3, 7, 10, 12], [0, 5, 7, 12, 17]]), arpRate: r(0.03, 0.07), sustain: 0.6 };
    case 'dano': return { wave: pick(['saw', 'square']), freq: r(200, 600), freqEnd: r(40, 120), dur: r(0.15, 0.4), vol: 0.3, lowpass: 3000 };
    default: return { wave: 'triangle', freq: r(300, 800), freqEnd: r(900, 1800), dur: r(0.2, 0.5), vol: 0.35, vibRate: r(10, 30), vibDepth: r(0.02, 0.08), sustain: 0.4 };
  }
}

// ---------------------------------------------------------------- Músicas
// Cada faixa: 64 passos (4 compassos de semicolcheias). '.' pausa, '-' segura a nota.
const bars = (...b) => b.join(' ').trim().split(/\s+/);

export const SONGS = {
  aventura: {
    label: 'Aventura', bpm: 138,
    tracks: [
      { wave: 'square', vol: 0.09, notes: bars(
        'E5 - G5 - C6 - G5 - E5 - - - D5 - E5 -',
        'C5 - E5 - A5 - G5 - E5 - - - . . C5 -',
        'F5 - A5 - C6 - A5 - F5 - G5 - A5 - - -',
        'G5 - - - B5 - D6 - B5 - G5 - D5 - - -') },
      { wave: 'triangle', vol: 0.22, notes: bars(
        'C3 . C3 . G3 . C3 . C3 . C3 . G3 . E3 .',
        'A2 . A2 . E3 . A2 . A2 . A2 . E3 . C3 .',
        'F2 . F2 . C3 . F2 . F2 . F2 . C3 . A2 .',
        'G2 . G2 . D3 . G2 . G2 . B2 . D3 . B2 .') },
      { wave: 'square', vol: 0.035, gate: 0.5, notes: bars(
        'C4 E4 G4 E4 C4 E4 G4 E4 C4 E4 G4 E4 C4 E4 G4 E4',
        'A3 C4 E4 C4 A3 C4 E4 C4 A3 C4 E4 C4 A3 C4 E4 C4',
        'F3 A3 C4 A3 F3 A3 C4 A3 F3 A3 C4 A3 F3 A3 C4 A3',
        'G3 B3 D4 B3 G3 B3 D4 B3 G3 B3 D4 B3 G3 B3 D4 B3') },
      { wave: 'drum', vol: 0.3, notes: bars('k . h . s . h . k . k . s . h .', 'k . h . s . h . k . k . s . h .', 'k . h . s . h . k . k . s . h .', 'k . h . s . h . k . k . s . s s') },
    ],
  },
  acao: {
    label: 'Ação', bpm: 160,
    tracks: [
      { wave: 'square', vol: 0.09, notes: bars(
        'A4 . A4 C5 . A4 E5 . D5 . C5 . B4 . C5 .',
        'F4 . F4 A4 . F4 C5 . B4 . A4 . G4 . A4 .',
        'G4 . G4 B4 . G4 D5 . C5 . B4 . A4 . B4 .',
        'E5 - - - D5 - C5 - B4 - G#4 - B4 - E5 -') },
      { wave: 'saw', vol: 0.07, gate: 0.6, notes: bars(
        'A2 A2 A3 A2 A2 A2 A3 A2 A2 A2 A3 A2 A2 A2 A3 A2',
        'F2 F2 F3 F2 F2 F2 F3 F2 F2 F2 F3 F2 F2 F2 F3 F2',
        'G2 G2 G3 G2 G2 G2 G3 G2 G2 G2 G3 G2 G2 G2 G3 G2',
        'E2 E2 E3 E2 E2 E2 E3 E2 E2 E2 E3 E2 E2 E2 E3 E2') },
      { wave: 'drum', vol: 0.32, notes: bars('k . h k s . h . k k h . s . h h', 'k . h k s . h . k k h . s . h h', 'k . h k s . h . k k h . s . h h', 'k . h k s . h . k k s . s s s s') },
    ],
  },
  calma: {
    label: 'Calma', bpm: 92,
    tracks: [
      { wave: 'triangle', vol: 0.28, notes: bars(
        'A4 - - - C5 - - - F5 - - - E5 - C5 -',
        'D5 - - - F5 - - - A5 - - - G5 - F5 -',
        'D5 - - - Bb4 - - - F5 - - - D5 - - -',
        'E5 - - - G5 - - - C5 - - - - - - -') },
      { wave: 'sine', vol: 0.3, notes: bars(
        'F2 - - - C3 - - - F2 - - - C3 - - -',
        'D2 - - - A2 - - - D2 - - - A2 - - -',
        'Bb1 - - - F2 - - - Bb1 - - - F2 - - -',
        'C2 - - - G2 - - - C2 - - - G2 - - -') },
      { wave: 'square', vol: 0.03, gate: 0.4, notes: bars(
        'F4 A4 C5 A4 F4 A4 C5 A4 F4 A4 C5 A4 F4 A4 C5 A4',
        'D4 F4 A4 F4 D4 F4 A4 F4 D4 F4 A4 F4 D4 F4 A4 F4',
        'Bb3 D4 F4 D4 Bb3 D4 F4 D4 Bb3 D4 F4 D4 Bb3 D4 F4 D4',
        'C4 E4 G4 E4 C4 E4 G4 E4 C4 E4 G4 E4 C4 E4 G4 E4') },
    ],
  },
  espaco: {
    label: 'Espaço', bpm: 118,
    tracks: [
      { wave: 'saw', vol: 0.035, gate: 0.5, notes: bars(
        'D4 F4 A4 D5 A4 F4 D4 F4 A4 D5 A4 F4 D4 F4 A4 D5',
        'Bb3 D4 F4 Bb4 F4 D4 Bb3 D4 F4 Bb4 F4 D4 Bb3 D4 F4 Bb4',
        'C4 E4 G4 C5 G4 E4 C4 E4 G4 C5 G4 E4 C4 E4 G4 C5',
        'A3 C4 E4 A4 E4 C4 A3 C4 E4 A4 E4 C4 A3 C4 E4 A4') },
      { wave: 'triangle', vol: 0.22, notes: bars(
        'D5 - - - - - - - A5 - - - F5 - - -',
        'F5 - - - - - - - D5 - - - Bb4 - - -',
        'E5 - - - - - - - G5 - - - C5 - - -',
        'A4 - - - - - - - C5 - - - E5 - - -') },
      { wave: 'sine', vol: 0.32, notes: bars('D2 - - - - - - - D2 - - - - - - -', 'Bb1 - - - - - - - Bb1 - - - - - - -', 'C2 - - - - - - - C2 - - - - - - -', 'A1 - - - - - - - A1 - - - - - - -') },
      { wave: 'drum', vol: 0.22, notes: bars('k . . . h . . . s . . . h . . .', 'k . . . h . . . s . . . h . . .', 'k . . . h . . . s . . . h . . .', 'k . . . h . . . s . . . h . h h') },
    ],
  },
  chefe: {
    label: 'Chefão', bpm: 168,
    tracks: [
      { wave: 'square', vol: 0.09, notes: bars(
        'E5 . E5 . G5 . E5 . B5 - A5 - G5 - F#5 -',
        'E5 . E5 . G5 . E5 . C6 - B5 - A5 - G5 -',
        'F#5 . F#5 . A5 . F#5 . D6 - C6 - B5 - A5 -',
        'B5 - - - A5 - G5 - F#5 - - - D#5 - - -') },
      { wave: 'saw', vol: 0.07, gate: 0.55, notes: bars(
        'E2 E2 E3 E2 E2 E2 E3 E2 E2 E2 E3 E2 E2 E2 E3 E2',
        'C2 C2 C3 C2 C2 C2 C3 C2 C2 C2 C3 C2 C2 C2 C3 C2',
        'D2 D2 D3 D2 D2 D2 D3 D2 D2 D2 D3 D2 D2 D2 D3 D2',
        'B1 B1 B2 B1 B1 B1 B2 B1 B1 B1 B2 B1 B1 B1 B2 B1') },
      { wave: 'drum', vol: 0.34, notes: bars('k h s h k k s h k h s h k k s s', 'k h s h k k s h k h s h k k s s', 'k h s h k k s h k h s h k k s s', 'k h s h k k s h k s s s s s s s') },
    ],
  },
  misterio: {
    label: 'Mistério', bpm: 96,
    tracks: [
      { wave: 'triangle', vol: 0.3, notes: bars(
        'A4 - - - . . C5 - B4 - - - . . E4 -',
        'F4 - - - . . A4 - G#4 - - - . . E4 -',
        'A4 - - - . . C5 - D5 - - - . . E5 -',
        'F5 - - - E5 - - - D5 - C5 - B4 - - -') },
      { wave: 'sine', vol: 0.34, notes: bars('A2 - - - - - - - A2 - - - - - - -', 'F2 - - - - - - - F2 - - - - - - -', 'D2 - - - - - - - D2 - - - - - - -', 'E2 - - - - - - - E2 - - - G#2 - - -') },
      { wave: 'drum', vol: 0.18, notes: bars('k . . . . . . . k . . . h . . .', 'k . . . . . . . k . . . h . . .', 'k . . . . . . . k . . . h . . .', 'k . . . . . . . k . h . h . h .') },
    ],
  },
  festa: {
    label: 'Festa', bpm: 128,
    tracks: [
      { wave: 'square', vol: 0.08, notes: bars(
        'C5 . C5 . E5 . G5 . A5 . G5 . E5 . D5 .',
        'C5 . C5 . E5 . G5 . A5 - - - G5 - - -',
        'F5 . F5 . A5 . C6 . A5 . G5 . F5 . E5 .',
        'D5 . D5 . F5 . A5 . G5 - - - - - . .') },
      { wave: 'triangle', vol: 0.24, notes: bars(
        'C3 . C4 . C3 . C4 . A2 . A3 . A2 . A3 .',
        'C3 . C4 . C3 . C4 . A2 . A3 . A2 . A3 .',
        'F2 . F3 . F2 . F3 . D3 . D4 . D3 . D4 .',
        'G2 . G3 . G2 . G3 . G2 . G3 . B2 . D3 .') },
      { wave: 'drum', vol: 0.3, notes: bars('k . h . s . h . k . h . s . h h', 'k . h . s . h . k . h . s . h h', 'k . h . s . h . k . h . s . h h', 'k . h . s . h . k k s . s s s s') },
    ],
  },
};
export const SONG_LIST = Object.entries(SONGS).map(([value, s]) => ({ value, label: s.label }));
