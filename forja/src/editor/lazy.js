// =============================================================================
// editor/lazy.js — Miniaturas feitas aos poucos, sem travar a tela.
// Cada miniatura é feita num pedacinho de tempo; a tela continua respondendo.
// As de fundos ficam guardadas no aparelho (abrem na hora da próxima vez).
// =============================================================================
const MEM = new Map();
const queue = [];
let running = false;
const LS = 'forja.th.';

/** Coloca em img.src o resultado de make() (pode ser Promise) quando der tempo. */
export function lazySrc(img, key, make, { keep = false } = {}) {
  let s = MEM.get(key);
  if (!s && keep) { try { s = localStorage.getItem(LS + key); } catch (e) { /* */ } if (s) MEM.set(key, s); }
  if (s) { img.src = s; return; }
  queue.push({ img, key, make, keep });
  pump();
}

function pump() {
  if (running) return;
  running = true;
  const step = async () => {
    const t0 = performance.now();
    while (queue.length && performance.now() - t0 < 10) {
      const j = queue.shift();
      if (!j.img.isConnected) { j.miss = (j.miss || 0) + 1; if (j.miss < 3) queue.push(j); continue; } // janela fechada: não faz
      if (MEM.has(j.key)) { j.img.src = MEM.get(j.key); continue; }
      try {
        const s = await j.make();
        if (!s) continue;
        MEM.set(j.key, s);
        j.img.src = s;
        if (j.keep) { try { localStorage.setItem(LS + j.key, s); } catch (e) { /* sem espaço */ } }
      } catch (e) { /* segue */ }
    }
    if (queue.length) setTimeout(step, 0); else running = false;
  };
  setTimeout(step, 0);
}

/** Reduz uma imagem (dataURL) para uma miniatura JPEG pequena. */
export function smallThumb(src, max = 140) {
  return new Promise((res) => {
    const im = new Image();
    im.onload = () => {
      const k = Math.min(1, max / Math.max(im.width, im.height));
      const c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(im.width * k)); c.height = Math.max(1, Math.round(im.height * k));
      c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
      res(c.toDataURL('image/jpeg', 0.8));
    };
    im.onerror = () => res(null);
    im.src = src;
  });
}
