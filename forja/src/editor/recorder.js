// =============================================================================
// editor/recorder.js — Gravar efeitos sonoros pelo microfone.
// Grava com MediaRecorder, corta o silêncio, normaliza, aplica um efeito de voz
// opcional e salva como WAV mono (cabe no projeto e roda em qualquer aparelho).
// =============================================================================
import { h, btn, sheet, toast, field, segmented, toggle } from './ui.js';
import { audio } from '../runtime/audio.js';

const MAX_SECS = 8;
let previewN = 0;
const OUT_RATE = 22050;

const VOICES = [
  { value: 'normal', label: 'Normal' },
  { value: 'grave', label: 'Grave' },
  { value: 'aguda', label: 'Aguda' },
  { value: 'robo', label: 'Robô' },
];

/** Abre o gravador. Resolve com { data, secs } ou null. */
export function recordSound() {
  return new Promise((resolve) => {
    let stream = null, rec = null, chunks = [], raw = null, timer = 0, meterRaf = 0, analyser = null, t0 = 0;
    let result = null;
    const opts = { voice: 'normal', trim: true };
    const time = h('div.rec-time', '0.0 s');
    const meterBar = h('div');
    const meter = h('div.rec-meter', meterBar);
    const wave = h('canvas.wave');
    const status = h('p.help', 'Toque em Gravar e fale perto do microfone. Máximo de ' + MAX_SECS + ' segundos.');
    const recBtn = btn('Gravar', toggleRec, { icon: 'circle', cls: 'primary wide' });
    const playBtn = btn('Ouvir', play, { icon: 'play', cls: 'wide' });
    playBtn.disabled = true;

    const sh = sheet({
      title: 'Gravar som',
      content(body) {
        body.append(time, meter, wave, status, recBtn,
          field('Voz', segmented(opts.voice, VOICES, (v) => { opts.voice = v; rebuild(true); })),
          toggle(opts.trim, (v) => { opts.trim = v; rebuild(true); }, 'Cortar silêncio do começo e do fim'),
          playBtn);
      },
      actions: [
        { label: 'Cancelar', onClick: (x) => x.close() },
        { label: 'Salvar', primary: true, icon: 'check', onClick: (x) => { if (!result) { toast('Grave um som primeiro'); return; } const r = result; result = null; done(r); x.close(); } },
      ],
      onClose: () => { cleanup(); done(null); },
    });
    let finished = false;
    function done(v) { if (finished) return; finished = true; resolve(v); }

    function cleanup() {
      clearInterval(timer);
      cancelAnimationFrame(meterRaf);
      try { if (rec && rec.state !== 'inactive') rec.stop(); } catch (e) { /* já parou */ }
      if (stream) stream.getTracks().forEach((t) => t.stop());
      stream = null;
    }

    async function toggleRec() {
      if (rec && rec.state === 'recording') { rec.stop(); return; }
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || typeof MediaRecorder === 'undefined') {
        status.textContent = 'Este aparelho não permite gravar áudio aqui.';
        return;
      }
      try {
        stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
      } catch (e) {
        status.textContent = 'Sem acesso ao microfone. Permita o uso do microfone para a Forja e tente de novo.';
        return;
      }
      const ctx = audio.ensure();
      audio.unlock && audio.unlock();
      try {
        const src = ctx.createMediaStreamSource(stream);
        analyser = ctx.createAnalyser();
        analyser.fftSize = 512;
        src.connect(analyser);
      } catch (e) { analyser = null; }
      chunks = [];
      rec = new MediaRecorder(stream);
      rec.ondataavailable = (e) => { if (e.data && e.data.size) chunks.push(e.data); };
      rec.onstop = async () => {
        clearInterval(timer);
        cancelAnimationFrame(meterRaf);
        meterBar.style.width = '0';
        if (stream) stream.getTracks().forEach((t) => t.stop());
        stream = null;
        recBtn.querySelector('.bl').textContent = 'Gravar de novo';
        status.textContent = 'Processando...';
        try {
          const blob = new Blob(chunks, { type: rec.mimeType || 'audio/webm' });
          const arr = await blob.arrayBuffer();
          const c = audio.ensure();
          raw = await new Promise((res, rej) => c.decodeAudioData(arr, res, rej));
          rebuild(true);
        } catch (e) {
          status.textContent = 'Não foi possível ler a gravação.';
        }
      };
      rec.start(100);
      t0 = performance.now();
      recBtn.querySelector('.bl').textContent = 'Parar';
      status.textContent = 'Gravando...';
      time.innerHTML = '';
      time.append(h('span.rec-dot'), '0.0 s');
      timer = setInterval(() => {
        const s = (performance.now() - t0) / 1000;
        time.lastChild.textContent = s.toFixed(1) + ' s';
        if (s >= MAX_SECS && rec.state === 'recording') rec.stop();
      }, 100);
      const buf = new Uint8Array(256);
      const loop = () => {
        meterRaf = requestAnimationFrame(loop);
        if (!analyser) return;
        analyser.getByteTimeDomainData(buf);
        let pk = 0;
        for (let i = 0; i < buf.length; i++) pk = Math.max(pk, Math.abs(buf[i] - 128) / 128);
        meterBar.style.width = Math.min(100, pk * 140) + '%';
      };
      loop();
    }

    function rebuild(autoplay) {
      if (!raw) return;
      const pcm = process(raw, opts);
      if (!pcm.length) { status.textContent = 'A gravação ficou em silêncio. Tente falar mais perto.'; result = null; playBtn.disabled = true; return; }
      const secs = pcm.length / OUT_RATE;
      time.textContent = secs.toFixed(2) + ' s';
      drawWave(wave, pcm);
      result = { data: wavDataUrl(pcm, OUT_RATE), secs };
      status.textContent = 'Pronto. Salve para usar nos eventos (bloco Tocar som).';
      playBtn.disabled = false;
      if (autoplay) play();
    }

    async function play() {
      if (!result) return;
      const id = '__rec' + (++previewN);
      await audio.loadData(id, result.data);
      audio.play({ id, data: result.data, kind: 'sfx', vol: 1 });
    }
    void sh;
  });
}

/** Mono, corte de silêncio, efeito de voz, reamostragem e normalização. */
function process(buf, opts) {
  const n = buf.length, ch = buf.numberOfChannels;
  let mono = new Float32Array(n);
  for (let c = 0; c < ch; c++) { const d = buf.getChannelData(c); for (let i = 0; i < n; i++) mono[i] += d[i] / ch; }
  let rate = buf.sampleRate;
  if (opts.trim) {
    let pk = 0;
    for (let i = 0; i < n; i++) pk = Math.max(pk, Math.abs(mono[i]));
    const th = Math.max(0.015, pk * 0.06);
    let a = 0, b = n - 1;
    while (a < n && Math.abs(mono[a]) < th) a++;
    while (b > a && Math.abs(mono[b]) < th) b--;
    const padS = Math.floor(rate * 0.03);
    a = Math.max(0, a - padS); b = Math.min(n - 1, b + padS * 2);
    mono = b > a ? mono.slice(a, b + 1) : new Float32Array(0);
  }
  if (!mono.length) return mono;
  // efeito de voz: mudar o tom = reamostrar mais rápido/devagar
  let speed = 1;
  if (opts.voice === 'grave') speed = 0.72;
  if (opts.voice === 'aguda') speed = 1.45;
  const step = (rate / OUT_RATE) * speed;
  const outLen = Math.max(1, Math.floor(mono.length / step));
  const out = new Float32Array(outLen);
  for (let i = 0; i < outLen; i++) {
    const x = i * step, i0 = Math.floor(x), f = x - i0;
    const s0 = mono[i0] || 0, s1 = mono[Math.min(mono.length - 1, i0 + 1)] || 0;
    out[i] = s0 + (s1 - s0) * f;
  }
  if (opts.voice === 'robo') {
    for (let i = 0; i < outLen; i++) out[i] *= Math.sin((2 * Math.PI * 55 * i) / OUT_RATE) * 0.6 + 0.4 * Math.sign(Math.sin((2 * Math.PI * 110 * i) / OUT_RATE));
  }
  // fade nas pontas e normalização
  const fade = Math.min(Math.floor(OUT_RATE * 0.01), outLen >> 2);
  for (let i = 0; i < fade; i++) { const k = i / fade; out[i] *= k; out[outLen - 1 - i] *= k; }
  let pk = 0;
  for (let i = 0; i < outLen; i++) pk = Math.max(pk, Math.abs(out[i]));
  if (pk > 0.001) { const g = 0.92 / pk; for (let i = 0; i < outLen; i++) out[i] *= g; }
  return out;
}

function drawWave(cv, pcm) {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = Math.max(1, Math.round(cv.clientWidth * dpr)), hh = Math.max(1, Math.round(cv.clientHeight * dpr));
  cv.width = w; cv.height = hh;
  const g = cv.getContext('2d');
  g.clearRect(0, 0, w, hh);
  g.fillStyle = '#e8823a';
  const per = pcm.length / w;
  for (let x = 0; x < w; x++) {
    let mn = 1, mx = -1;
    const a = Math.floor(x * per), b = Math.min(pcm.length, Math.floor((x + 1) * per) + 1);
    for (let i = a; i < b; i++) { const v = pcm[i]; if (v < mn) mn = v; if (v > mx) mx = v; }
    if (mn > mx) continue;
    const y0 = (1 - (mx * 0.5 + 0.5)) * hh, y1 = (1 - (mn * 0.5 + 0.5)) * hh;
    g.fillRect(x, y0, 1, Math.max(1, y1 - y0));
  }
}

/** PCM float -> WAV 16 bits mono em data URL. */
export function wavDataUrl(pcm, rate) {
  const n = pcm.length;
  const buf = new ArrayBuffer(44 + n * 2);
  const v = new DataView(buf);
  const str = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
  str(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); str(8, 'WAVE');
  str(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, rate, true); v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true);
  str(36, 'data'); v.setUint32(40, n * 2, true);
  for (let i = 0; i < n; i++) { const s = Math.max(-1, Math.min(1, pcm[i])); v.setInt16(44 + i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true); }
  const bytes = new Uint8Array(buf);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return 'data:audio/wav;base64,' + btoa(bin);
}
