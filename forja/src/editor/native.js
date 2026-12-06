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
      const r = indexedDB.open(DB, 1);
      r.onupgradeneeded = () => { r.result.createObjectStore('projects'); r.result.createObjectStore('meta'); };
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
    if (isNative()) { const s = N().storeLoad(id); return s ? JSON.parse(s) : null; }
    const s = await tx('projects', 'readonly', (st) => st.get(id));
    return s ? JSON.parse(s) : null;
  },
  async save(project, thumb) {
    const meta = { id: project.id, name: project.name, updatedAt: project.updatedAt, thumb: thumb || null, orientation: project.settings.orientation, scenes: project.scenes.length, objects: project.objectOrder.length };
    const json = JSON.stringify(project);
    if (isNative()) { const err = N().storeSave(project.id, json, JSON.stringify(meta)); if (err) throw new Error(err); return; }
    await tx('projects', 'readwrite', (st) => st.put(json, project.id));
    await tx('meta', 'readwrite', (st) => st.put(meta, project.id));
  },
  async saveRaw(id, json, meta) {
    if (isNative()) { const err = N().storeSave(id, json, JSON.stringify(meta)); if (err) throw new Error(err); return; }
    await tx('projects', 'readwrite', (st) => st.put(json, id));
    await tx('meta', 'readwrite', (st) => st.put(meta, id));
  },
  async remove(id) {
    if (isNative()) { N().storeDelete(id); return; }
    await tx('projects', 'readwrite', (st) => st.delete(id));
    await tx('meta', 'readwrite', (st) => st.delete(id));
  },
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
