// =============================================================================
// editor/media.js — Importar GIFs e vídeos (MP4, WebM, MOV) como animação:
// cada quadro vira um quadro do sprite. Tudo no aparelho, sem internet.
// =============================================================================

/** É um GIF ou um vídeo? */
export function mediaKind(file) {
  const n = (file.name || '').toLowerCase(), t = file.type || '';
  if (t === 'image/gif' || n.endsWith('.gif')) return 'gif';
  if (t.startsWith('video/') || /\.(mp4|m4v|webm|mov|3gp|mkv)$/.test(n)) return 'video';
  return 'image';
}

const MAX_DIM = 256;     // lado maior de cada quadro
const MAX_FRAMES = 60;   // quadros no máximo (vídeos longos são amostrados)

function canvasOf(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
function fitSize(w, h, max = MAX_DIM) { const k = Math.min(1, max / Math.max(w, h)); return [Math.max(1, Math.round(w * k)), Math.max(1, Math.round(h * k))]; }

// ---------------------------------------------------------------- GIF
/** Lê um GIF animado: { frames: [canvas], fps, w, h }. */
export function decodeGif(buf) {
  const d = new Uint8Array(buf);
  let pos = 0;
  const u8 = () => d[pos++];
  const u16 = () => { const v = d[pos] | (d[pos + 1] << 8); pos += 2; return v; };
  const sig = String.fromCharCode(...d.slice(0, 6));
  if (!sig.startsWith('GIF')) throw new Error('Arquivo GIF inválido');
  pos = 6;
  const W = u16(), H = u16();
  const flags = u8(); u8(); u8();
  let gct = null;
  if (flags & 0x80) { const n = 2 << (flags & 7); gct = d.slice(pos, pos + n * 3); pos += n * 3; }
  const screen = canvasOf(W, H), sg = screen.getContext('2d');
  const frames = [], delays = [];
  let gce = { delay: 10, trans: -1, disposal: 0 };
  let prevSnap = null;
  while (pos < d.length) {
    const b = u8();
    if (b === 0x3b) break; // fim
    if (b === 0x21) {      // extensão
      const label = u8();
      if (label === 0xf9) {
        u8(); const pf = u8(); const delay = u16(); const ti = u8(); u8();
        gce = { delay: delay || 10, trans: pf & 1 ? ti : -1, disposal: (pf >> 2) & 7 };
      } else { let s; while ((s = u8())) pos += s; }
      continue;
    }
    if (b !== 0x2c) break;
    const ix = u16(), iy = u16(), iw = u16(), ih = u16(), f2 = u8();
    let ct = gct;
    if (f2 & 0x80) { const n = 2 << (f2 & 7); ct = d.slice(pos, pos + n * 3); pos += n * 3; }
    const interlaced = !!(f2 & 0x40);
    const minCode = u8();
    // junta os blocos de dados
    const chunks = []; let len = 0, s;
    while ((s = u8())) { chunks.push(d.subarray(pos, pos + s)); len += s; pos += s; }
    const data = new Uint8Array(len); let o = 0; for (const c of chunks) { data.set(c, o); o += c.length; }
    const idx = lzw(data, minCode, iw * ih);
    if (gce.disposal === 3) prevSnap = sg.getImageData(0, 0, W, H);
    // desenha o quadro
    const img = sg.getImageData(ix, iy, iw, ih);
    const rowOrder = interlaced ? interlaceRows(ih) : null;
    for (let r = 0; r < ih; r++) {
      const dy = rowOrder ? rowOrder[r] : r;
      for (let x = 0; x < iw; x++) {
        const ci = idx[r * iw + x];
        if (ci === gce.trans || ci === undefined || !ct) continue;
        const p = (dy * iw + x) * 4;
        img.data[p] = ct[ci * 3]; img.data[p + 1] = ct[ci * 3 + 1]; img.data[p + 2] = ct[ci * 3 + 2]; img.data[p + 3] = 255;
      }
    }
    sg.putImageData(img, ix, iy);
    const snap = canvasOf(W, H); snap.getContext('2d').drawImage(screen, 0, 0);
    frames.push(snap); delays.push(gce.delay);
    // descarte antes do próximo quadro
    if (gce.disposal === 2) sg.clearRect(ix, iy, iw, ih);
    else if (gce.disposal === 3 && prevSnap) sg.putImageData(prevSnap, 0, 0);
    gce = { delay: 10, trans: -1, disposal: 0 };
  }
  if (!frames.length) throw new Error('GIF sem quadros');
  const avg = delays.reduce((a, b) => a + b, 0) / delays.length; // centésimos de segundo
  return { frames, fps: Math.max(1, Math.min(30, Math.round(100 / Math.max(2, avg)))), w: W, h: H };
}
function interlaceRows(h) {
  const order = [];
  for (const [start, step] of [[0, 8], [4, 8], [2, 4], [1, 2]]) for (let y = start; y < h; y += step) order.push(y);
  return order;
}
function lzw(data, minCode, npix) {
  const out = new Uint8Array(npix);
  const clear = 1 << minCode, eoi = clear + 1;
  let size = minCode + 1, mask = (1 << size) - 1, next = eoi + 1;
  const prefix = new Int32Array(4096), suffix = new Uint8Array(4096), stack = new Uint8Array(4097);
  for (let i = 0; i < clear; i++) { prefix[i] = -1; suffix[i] = i; }
  let bits = 0, acc = 0, p = 0, op = 0, old = -1, first = 0;
  while (op < npix) {
    while (bits < size) { if (p >= data.length) return out; acc |= data[p++] << bits; bits += 8; }
    let code = acc & mask; acc >>>= size; bits -= size;
    if (code === clear) { size = minCode + 1; mask = (1 << size) - 1; next = eoi + 1; old = -1; continue; }
    if (code === eoi) break;
    let sp = 0, c = code;
    if (old === -1) { out[op++] = suffix[code]; old = code; first = code; continue; }
    if (code >= next) { stack[sp++] = first; c = old; }
    while (c >= clear) { stack[sp++] = suffix[c]; c = prefix[c]; }
    first = suffix[c]; stack[sp++] = first;
    while (sp && op < npix) out[op++] = stack[--sp];
    if (next < 4096) { prefix[next] = old; suffix[next] = first; next++; if ((next & mask) === 0 && next < 4096) { size++; mask = (1 << size) - 1; } }
    old = code;
  }
  return out;
}

// ---------------------------------------------------------------- vídeo
const VIDEO_TYPES = { mp4: 'video/mp4', m4v: 'video/mp4', mov: 'video/quicktime', webm: 'video/webm', '3gp': 'video/3gpp', mkv: 'video/x-matroska' };
const once = (el, evs, ms) => new Promise((res) => {
  let t = 0;
  const done = (e) => { clearTimeout(t); for (const ev of evs) el.removeEventListener(ev, done); res(e ? e.type : 'timeout'); };
  for (const ev of evs) el.addEventListener(ev, done);
  if (ms) t = setTimeout(() => done(null), ms);
});

/**
 * Lê um vídeo e tira quadros: { frames, fps, w, h, duration }.
 * 1) toca o vídeo mudo e captura enquanto toca (rápido e confiável no Android);
 * 2) se não der para tocar, pula de ponto em ponto (mais lento).
 */
export async function decodeVideo(file, { fps = 10, onProgress, maxFrames = MAX_FRAMES, maxDim = MAX_DIM } = {}) {
  const ext = ((file.name || '').toLowerCase().match(/\.([a-z0-9]+)$/) || [])[1];
  const blob = file.type ? file : new Blob([file], { type: VIDEO_TYPES[ext] || 'video/mp4' });
  const url = URL.createObjectURL(blob);
  const v = document.createElement('video');
  v.muted = true; v.defaultMuted = true; v.playsInline = true; v.preload = 'auto';
  v.setAttribute('muted', ''); v.setAttribute('playsinline', ''); v.setAttribute('webkit-playsinline', '');
  // alguns aparelhos só decodificam vídeos que estão na página
  Object.assign(v.style, { position: 'fixed', left: '-10px', top: '-10px', width: '2px', height: '2px', opacity: '0.01', pointerEvents: 'none' });
  document.body.appendChild(v);
  const cleanup = () => { try { v.pause(); } catch (e) { /* nada */ } v.removeAttribute('src'); v.load(); v.remove(); URL.revokeObjectURL(url); };
  try {
    v.src = url; v.load();
    const opened = await once(v, ['loadeddata', 'canplay', 'error'], 45000);
    if (opened === 'error' || v.error) throw new Error('Este celular não consegue ler este vídeo. Ele pode estar em HEVC/H.265; tente um MP4 comum (H.264) ou um GIF.');
    if (opened === 'timeout' || !v.videoWidth) throw new Error('Não foi possível abrir o vídeo. Tente um MP4 comum (H.264) ou um GIF.');
    let dur = v.duration;
    if (!isFinite(dur) || !dur) { // vídeos gravados sem duração no cabeçalho
      v.currentTime = 1e7; await once(v, ['seeked', 'durationchange'], 4000);
      dur = isFinite(v.duration) && v.duration ? v.duration : v.currentTime;
      v.currentTime = 0; await once(v, ['seeked'], 3000);
    }
    if (!dur) throw new Error('Vídeo vazio');
    let n = Math.max(1, Math.round(dur * fps));
    if (n > maxFrames) n = maxFrames;
    const times = Array.from({ length: n }, (_, i) => Math.min(dur - 0.02, (i + 0.5) * (dur / n)));
    const [w, h] = fitSize(v.videoWidth, v.videoHeight, maxDim);
    const grab = () => { const c = canvasOf(w, h); c.getContext('2d').drawImage(v, 0, 0, w, h); return c; };
    let frames = await captureWhilePlaying(v, times, dur, grab, onProgress);
    if (frames.length < n) frames = frames.concat(await captureBySeeking(v, times.slice(frames.length), grab, (k) => onProgress && onProgress((frames.length + k) / n)));
    if (!frames.length) throw new Error('Não foi possível tirar quadros deste vídeo');
    return { frames, fps: Math.max(1, Math.round(frames.length / dur)), w, h, duration: dur };
  } finally { cleanup(); }
}

/** Abre o vídeo escondido na página. Devolve { v, dur, cleanup }. */
async function openVideo(file) {
  const ext = ((file.name || '').toLowerCase().match(/\.([a-z0-9]+)$/) || [])[1];
  const blob = file.type ? file : new Blob([file], { type: VIDEO_TYPES[ext] || 'video/mp4' });
  const url = URL.createObjectURL(blob);
  const v = document.createElement('video');
  v.muted = true; v.defaultMuted = true; v.playsInline = true; v.preload = 'auto';
  v.setAttribute('muted', ''); v.setAttribute('playsinline', '');
  Object.assign(v.style, { position: 'fixed', left: '-10px', top: '-10px', width: '2px', height: '2px', opacity: '0.01', pointerEvents: 'none' });
  document.body.appendChild(v);
  const cleanup = () => { try { v.pause(); } catch (e) { /* nada */ } v.removeAttribute('src'); v.load(); v.remove(); URL.revokeObjectURL(url); };
  v.src = url; v.load();
  const opened = await once(v, ['loadeddata', 'canplay', 'error'], 45000);
  if (opened === 'error' || v.error || opened === 'timeout' || !v.videoWidth) {
    cleanup();
    throw new Error(opened === 'timeout' ? 'Não foi possível abrir o vídeo. Tente um MP4 comum (H.264).' : 'Este celular não consegue ler este vídeo. Ele pode estar em HEVC/H.265; tente um MP4 comum (H.264).');
  }
  let dur = v.duration;
  if (!isFinite(dur) || !dur) {
    v.currentTime = 1e7; await once(v, ['seeked', 'durationchange'], 4000);
    dur = isFinite(v.duration) && v.duration ? v.duration : v.currentTime;
  }
  return { v, dur: dur || 0, cleanup };
}

const VIDEO_DIM = 1920;  // lado maior do vídeo regravado (1080p)
const KEEP_BYTES = 80 * 1024 * 1024; // até isso o arquivo entra como está (qualidade original)

/**
 * Modo vídeo: o vídeo toca liso dentro do jogo.
 * Devolve { src (data URL), first, last (canvas), w, h, duration }.
 * Vídeos grandes são regravados menores (WebM) para não pesar o jogo.
 */
export async function prepareVideo(file, { onProgress } = {}) {
  const { v, dur, cleanup } = await openVideo(file);
  try {
    const [w, h] = fitSize(v.videoWidth, v.videoHeight, VIDEO_DIM);
    const grabAt = async (t) => {
      v.currentTime = Math.max(0, Math.min(dur - 0.05, t));
      await once(v, ['seeked'], 4000);
      const c = canvasOf(w, h); c.getContext('2d').drawImage(v, 0, 0, w, h); return c;
    };
    const first = await grabAt(0.05);
    const last = await grabAt(dur);
    let blob = file;
    // 4K ou maior trava o celular para decodificar: regrava em até 1920 px
    if (file.size > KEEP_BYTES || Math.max(v.videoWidth, v.videoHeight) > VIDEO_DIM) {
      try { blob = await reencode(v, dur, w, h, onProgress); } catch (e) { if (file.size > KEEP_BYTES) throw e; }
    }
    const src = await new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(blob); });
    const ext = ((file.name || '').toLowerCase().match(/\.([a-z0-9]+)$/) || [])[1];
    const fixed = src.startsWith('data:application/octet-stream') || src.startsWith('data:;') ? src.replace(/^data:[^;,]*/, 'data:' + (VIDEO_TYPES[ext] || 'video/mp4')) : src;
    return { src: fixed, first, last, w, h, duration: dur, bytes: blob.size };
  } finally { cleanup(); }
}

/** Regrava o vídeo menor tocando e gravando um canvas (leva o tempo do vídeo). */
async function reencode(v, dur, w, h, onProgress) {
  const c = canvasOf(w, h);
  if (!c.captureStream || typeof MediaRecorder === 'undefined') throw new Error('Vídeo grande demais (mais de 25 MB). Corte ou diminua o vídeo, ou importe como GIF.');
  const g = c.getContext('2d');
  const type = ['video/webm;codecs=vp8,opus', 'video/webm;codecs=vp8', 'video/webm', 'video/mp4'].find((t) => MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(t));
  const stream = c.captureStream(30);
  // o som vai junto: o áudio do vídeo passa pelo gravador (sem tocar no alto-falante)
  let actx = null;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    actx = new AC();
    const srcNode = actx.createMediaElementSource(v);
    const dest = actx.createMediaStreamDestination();
    srcNode.connect(dest);
    for (const t of dest.stream.getAudioTracks()) stream.addTrack(t);
    v.muted = false;
  } catch (e) { actx = null; }
  const rec = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 12000000 });
  const chunks = [];
  rec.ondataavailable = (e) => { if (e.data && e.data.size) chunks.push(e.data); };
  const stopped = new Promise((res) => { rec.onstop = res; });
  v.currentTime = 0; await once(v, ['seeked'], 4000);
  rec.start(500);
  await v.play();
  await new Promise((resolve) => {
    const step = () => {
      g.drawImage(v, 0, 0, w, h);
      onProgress && onProgress(Math.min(1, v.currentTime / dur));
      if (v.ended || v.currentTime >= dur - 0.01) return resolve();
      requestAnimationFrame(step);
    };
    v.addEventListener('ended', resolve, { once: true });
    step();
  });
  rec.stop(); await stopped;
  v.muted = true;
  if (actx) actx.close().catch(() => {});
  return new Blob(chunks, { type: (type || 'video/webm').split(';')[0] });
}

/** Toca mudo e guarda um quadro sempre que o vídeo passa do próximo tempo. */
async function captureWhilePlaying(v, times, dur, grab, onProgress) {
  const frames = [];
  v.currentTime = 0;
  v.playbackRate = dur > 20 ? 4 : dur > 8 ? 2 : 1;
  try { await v.play(); } catch (e) { return frames; } // não deixou tocar: usa o outro jeito
  await new Promise((resolve) => {
    let last = performance.now(), lastT = -1, stop = false;
    const finish = () => { if (stop) return; stop = true; v.pause(); resolve(); };
    const step = () => {
      if (stop) return;
      const t = v.currentTime;
      while (frames.length < times.length && t >= times[frames.length]) { frames.push(grab()); onProgress && onProgress(frames.length / times.length); }
      if (t !== lastT) { lastT = t; last = performance.now(); }
      if (frames.length >= times.length || v.ended) return finish();
      if (performance.now() - last > 5000) return finish(); // travou: o resto vai pulando
      if (v.requestVideoFrameCallback) v.requestVideoFrameCallback(step); else requestAnimationFrame(step);
    };
    v.addEventListener('ended', () => { step(); finish(); }, { once: true });
    step();
  });
  return frames;
}

/** Pula para cada tempo e espera o quadro aparecer. */
async function captureBySeeking(v, times, grab, onProgress) {
  const frames = [];
  v.pause();
  for (let i = 0; i < times.length; i++) {
    v.currentTime = times[i];
    await once(v, ['seeked'], 4000);
    frames.push(grab());
    onProgress && onProgress(i + 1);
  }
  return frames;
}

/** Arquivos sem nome nem tipo (alguns celulares): olha os primeiros bytes. */
export async function sniffKind(file) {
  const b = new Uint8Array(await file.slice(0, 16).arrayBuffer());
  const s = String.fromCharCode(...b);
  if (s.startsWith('GIF8')) return 'gif';
  if (s.slice(4, 8) === 'ftyp' || (b[0] === 0x1a && b[1] === 0x45 && b[2] === 0xdf && b[3] === 0xa3)) return 'video';
  return 'image';
}

/** Lê GIF ou vídeo do arquivo escolhido. */
export async function decodeMedia(file, opts) {
  let kind = mediaKind(file);
  if (kind === 'image') kind = await sniffKind(file);
  if (kind === 'gif') {
    const r = decodeGif(await file.arrayBuffer());
    // reduz quadros grandes e GIFs muito longos
    const [w, h] = fitSize(r.w, r.h);
    let list = r.frames, fps = r.fps;
    if (list.length > MAX_FRAMES) { const step = list.length / MAX_FRAMES; list = Array.from({ length: MAX_FRAMES }, (_, i) => r.frames[Math.floor(i * step)]); fps = Math.max(1, Math.round(fps / step)); }
    if (w !== r.w || h !== r.h) list = list.map((f) => { const c = canvasOf(w, h); const g = c.getContext('2d'); g.imageSmoothingEnabled = true; g.drawImage(f, 0, 0, w, h); return c; });
    return { kind, frames: list, fps, w, h };
  }
  if (kind === 'video') return { kind, ...(await decodeVideo(file, { fps: 15, maxFrames: 120, maxDim: 320, ...opts })) };
  return null;
}
