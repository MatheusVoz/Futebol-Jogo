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
/** Lê um vídeo tirando quadros em intervalos: { frames, fps, w, h, duration }. */
export function decodeVideo(file, { fps = 10, onProgress } = {}) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const v = document.createElement('video');
    v.muted = true; v.playsInline = true; v.preload = 'auto'; v.crossOrigin = 'anonymous';
    v.setAttribute('playsinline', ''); v.setAttribute('webkit-playsinline', '');
    let done = false;
    const fail = (msg) => { if (done) return; done = true; URL.revokeObjectURL(url); reject(new Error(msg)); };
    const timer = setTimeout(() => fail('O vídeo demorou demais para abrir'), 20000);
    v.onerror = () => { clearTimeout(timer); fail('Este formato de vídeo não abre neste aparelho'); };
    v.onloadedmetadata = async () => {
      try {
        const dur = isFinite(v.duration) ? v.duration : 0;
        if (!dur || !v.videoWidth) throw new Error('Vídeo vazio');
        let n = Math.max(1, Math.round(dur * fps));
        let realFps = fps;
        if (n > MAX_FRAMES) { n = MAX_FRAMES; realFps = Math.max(1, Math.round(n / dur)); }
        const [w, h] = fitSize(v.videoWidth, v.videoHeight);
        const frames = [];
        for (let i = 0; i < n; i++) {
          const t = Math.min(dur - 0.001, (i + 0.5) * (dur / n));
          await seek(v, t);
          const c = canvasOf(w, h); c.getContext('2d').drawImage(v, 0, 0, w, h);
          frames.push(c);
          onProgress && onProgress((i + 1) / n);
        }
        clearTimeout(timer); done = true; URL.revokeObjectURL(url);
        resolve({ frames, fps: Math.round(n / dur) || realFps, w, h, duration: dur });
      } catch (e) { clearTimeout(timer); fail(e.message || String(e)); }
    };
    v.src = url;
  });
}
function seek(v, t) {
  return new Promise((res) => {
    const on = () => { v.removeEventListener('seeked', on); res(); };
    v.addEventListener('seeked', on);
    v.currentTime = t;
    setTimeout(on, 3000); // alguns aparelhos não avisam: segue em frente
  });
}

/** Lê GIF ou vídeo do arquivo escolhido. */
export async function decodeMedia(file, opts) {
  const kind = mediaKind(file);
  if (kind === 'gif') {
    const r = decodeGif(await file.arrayBuffer());
    // reduz quadros grandes e GIFs muito longos
    const [w, h] = fitSize(r.w, r.h);
    let list = r.frames, fps = r.fps;
    if (list.length > MAX_FRAMES) { const step = list.length / MAX_FRAMES; list = Array.from({ length: MAX_FRAMES }, (_, i) => r.frames[Math.floor(i * step)]); fps = Math.max(1, Math.round(fps / step)); }
    if (w !== r.w || h !== r.h) list = list.map((f) => { const c = canvasOf(w, h); const g = c.getContext('2d'); g.imageSmoothingEnabled = true; g.drawImage(f, 0, 0, w, h); return c; });
    return { kind, frames: list, fps, w, h };
  }
  if (kind === 'video') return { kind, ...(await decodeVideo(file, opts)) };
  return null;
}
