// =============================================================================
// editor/native.js — Ponte com o Android (ForjaNative) e alternativas para o
// navegador: armazenamento dos projetos, salvar/compartilhar arquivos e gerar APK.
// =============================================================================
const N = () => (typeof window !== 'undefined' ? window.ForjaNative : null);
export const isNative = () => !!N();

// ---- callbacks assíncronos vindos do Java: window.__forjaCb(id, ok, dataJson)
let cbSeq = 0;
const pending = new Map();
if (typeof window !== 'undefined') {
  window.__forjaCb = (id, ok, data) => {
    const p = pending.get(id);
    if (!p) return;
    pending.delete(id);
    let d = data;
    try { d = typeof data === 'string' && data && (data[0] === '{' || data[0] === '[') ? JSON.parse(data) : data; } catch (_) { /* texto */ }
    if (ok) p.resolve(d); else p.reject(new Error(typeof d === 'string' ? d : (d && d.error) || 'Falhou'));
  };
  // progresso (gerar APK)
  window.__forjaProgress = (id, pct, msg) => { const p = pending.get(id); if (p && p.onProgress) p.onProgress(pct, msg); };
}
function call(method, args, onProgress) {
  return new Promise((resolve, reject) => {
    const id = 'cb' + (++cbSeq);
    pending.set(id, { resolve, reject, onProgress });
    try { N()[method](id, ...args); } catch (e) { pending.delete(id); reject(e); }
  });
}

// ---------------------------------------------------------------- armazenamento
const DB = 'forja';
let dbp = null;
function db() {
  if (!dbp) {
    dbp = new Promise((res, rej) => {
      const r = indexedDB.open(DB, 2);
      r.onupgradeneeded = () => { for (const st of ['projects', 'meta', 'parts']) if (!r.result.objectStoreNames.contains(st)) r.result.createObjectStore(st); };
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    });
  }
  return dbp;
}
async function tx(store, mode, fn) {
  const d = await db();
  return new Promise((res, rej) => {
    const t = d.transaction(store, mode);
    const s = t.objectStore(store);
    const r = fn(s);
    t.oncomplete = () => res(r && r.result);
    t.onerror = () => rej(t.error);
  });
}

// ---- imagens guardadas à parte: salvar o projeto não regrava imagens e vídeos que não mudaram
const savedSig = new Map(); // projeto -> Map(imagem -> assinatura)
/** Assinatura barata do conteúdo da imagem (sem copiar os textos grandes). */
function imgSig(im) {
  const { anims, video, ...rest } = im;
  let s = JSON.stringify(rest);
  for (const a of anims || []) {
    s += '|' + a.name + ',' + a.fps + ',' + a.loop + ',' + (a.end || '');
    for (const fr of a.frames) s += ',' + fr.length + fr.slice(-24);
  }
  if (video) s += '|v' + video.length + video.slice(-32);
  return s;
}
const partKey = (pid, iid) => pid + '__' + iid;
async function partSave(key, data) {
  if (isNative()) { const err = N().partSave(key, data); if (err) throw new Error(err); return; }
  await tx('parts', 'readwrite', (st) => st.put(data, key));
}
async function partLoad(key) {
  if (isNative()) return N().partLoad(key);
  return tx('parts', 'readonly', (st) => st.get(key));
}
async function partDelete(key, prefix = false) {
  if (isNative()) { N().partDelete(key, prefix); return; }
  if (!prefix) { await tx('parts', 'readwrite', (st) => st.delete(key)); return; }
  await tx('parts', 'readwrite', (st) => st.delete(IDBKeyRange.bound(key, key + '\uffff')));
}

export const storage = {
  /** Projetos (sem as versões guardadas). */
  async list() { return (await this.listAll()).filter((m) => !m.of); },
  async listAll() {
    if (isNative()) return JSON.parse(N().storeList() || '[]');
    const d = await db();
    return new Promise((res) => {
      const out = [];
      const r = d.transaction('meta').objectStore('meta').openCursor();
      r.onsuccess = () => { const c = r.result; if (c) { out.push(c.value); c.continue(); } else res(out.sort((a, b) => b.updatedAt - a.updatedAt)); };
      r.onerror = () => res(out);
    });
  },
  async load(id) {
    let s;
    if (isNative()) s = N().storeLoad(id);
    else s = await tx('projects', 'readonly', (st) => st.get(id));
    if (!s) return null;
    const p = JSON.parse(s);
    if (Array.isArray(p.imageParts)) {
      const sig = new Map();
      p.images = {};
      for (const iid of p.imageParts) {
        const raw = await partLoad(partKey(id, iid));
        if (!raw) continue;
        const im = JSON.parse(raw);
        p.images[iid] = im;
        sig.set(iid, imgSig(im));
      }
      delete p.imageParts;
      savedSig.set(id, sig);
    }
    return p;
  },
  async save(project, thumb) {
    const meta = { id: project.id, name: project.name, updatedAt: project.updatedAt, thumb: thumb || null, orientation: project.settings.orientation, scenes: project.scenes.length, objects: project.objectOrder.length };
    const pid = project.id;
    const old = savedSig.get(pid) || new Map();
    const now = new Map();
    // 1) só as imagens novas ou mudadas
    for (const [iid, im] of Object.entries(project.images)) {
      const sg = imgSig(im);
      now.set(iid, sg);
      if (old.get(iid) !== sg) await partSave(partKey(pid, iid), JSON.stringify(im));
    }
    // 2) o projeto sem as imagens (pequeno)
    const { images, ...rest } = project;
    const json = JSON.stringify({ ...rest, images: {}, imageParts: [...now.keys()] });
    if (isNative()) { const err = N().storeSave(pid, json, JSON.stringify(meta)); if (err) throw new Error(err); }
    else {
      await tx('projects', 'readwrite', (st) => st.put(json, pid));
      await tx('meta', 'readwrite', (st) => st.put(meta, pid));
    }
    // 3) apaga as imagens que saíram do projeto
    for (const iid of old.keys()) if (!now.has(iid)) await partDelete(partKey(pid, iid));
    savedSig.set(pid, now);
  },
  async saveRaw(id, json, meta) {
    if (isNative()) { const err = N().storeSave(id, json, JSON.stringify(meta)); if (err) throw new Error(err); return; }
    await tx('projects', 'readwrite', (st) => st.put(json, id));
    await tx('meta', 'readwrite', (st) => st.put(meta, id));
  },
  async remove(id) {
    savedSig.delete(id);
    await partDelete(id + '__', true);
    if (isNative()) { N().storeDelete(id); return; }
    await tx('projects', 'readwrite', (st) => st.delete(id));
    await tx('meta', 'readwrite', (st) => st.delete(id));
  },
  /** Vídeo guardado numa parte (para restaurar versões). */
  async partVideo(key) { try { const raw = await partLoad(key); return raw ? JSON.parse(raw).video || null : null; } catch (e) { return null; } },
  /** Preferências pequenas do editor. */
  getPref(k, def) { try { const v = localStorage.getItem('forja.' + k); return v == null ? def : JSON.parse(v); } catch (_) { return def; } },
  setPref(k, v) { try { localStorage.setItem('forja.' + k, JSON.stringify(v)); } catch (_) { /* */ } },
};

// ---------------------------------------------------------------- arquivos
function b64FromText(text) {
  const bytes = new TextEncoder().encode(text);
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return btoa(s);
}
function downloadBlob(name, blob) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000);
}

/** Salva um arquivo de texto (o usuário escolhe onde, no Android). */
export async function saveTextFile(name, mime, text) {
  if (isNative()) return call('saveFile', [name, mime, b64FromText(text)]);
  downloadBlob(name, new Blob([text], { type: mime }));
  return { saved: name };
}

/** Compartilha um arquivo de texto (WhatsApp, Drive...). */
export async function shareTextFile(name, mime, text) {
  if (isNative()) return call('shareFile', [name, mime, b64FromText(text)]);
  const file = new File([text], name, { type: mime });
  if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: name }); return { shared: true }; }
  downloadBlob(name, file);
  return { saved: name };
}

/**
 * Gera o APK do jogo no próprio celular.
 * info: { name, packageId, versionName, versionCode, orientation }, gameJs: conteúdo de game-data.js,
 * iconPng: base64 (512x512). Retorna { path, size }.
 */
export function buildApk(info, gameJs, iconPng, onProgress) {
  if (!isNative()) return Promise.reject(new Error('Gerar APK funciona no app Forja instalado no Android. No navegador, exporte em HTML.'));
  return call('buildApk', [JSON.stringify(info), gameJs, iconPng], onProgress);
}
export const installApk = (path) => call('installApk', [path]);
export const saveApk = (path, name) => call('saveApk', [path, name]);
export const shareApk = (path, name) => call('shareApk', [path, name]);

export function vibrate(ms) { try { if (isNative()) N().vibrate(Math.round(ms)); else if (navigator.vibrate) navigator.vibrate(ms); } catch (_) { /* */ } }
export function exitApp() { if (isNative()) N().exit(); }
export function appVersion() { try { return isNative() ? N().version() : 'web'; } catch (_) { return '?'; } }
/** Trava a orientação da tela (prévia do jogo). o: 'landscape'|'portrait'|'user' */
export function setOrientation(o) { try { if (isNative() && N().setOrientation) N().setOrientation(o); } catch (_) { /* */ } }
