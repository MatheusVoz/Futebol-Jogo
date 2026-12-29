// Malhas prontas de fábrica (tools/arte.mjs grava, o jogo só lê): evita montar geometria no celular.
const TIPO = { f: Float32Array, i: Int8Array, u: Uint8Array, s: Uint16Array, l: Uint32Array }, nome = a => Object.keys(TIPO).find(k => a instanceof TIPO[k]);
export function empacota(meta, arrs) {
  let n = 0; const idx = {}; for (const k in arrs) { const a = arrs[k]; idx[k] = [nome(a), n, a.length]; n += Math.ceil(a.byteLength / 4) * 4; }
  const b = new Uint8Array(n); for (const k in arrs) b.set(new Uint8Array(arrs[k].buffer, arrs[k].byteOffset, arrs[k].byteLength), idx[k][1]);
  let s = ''; for (let i = 0; i < n; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192)); return { meta, idx, b: btoa(s) };
}
export function abre(k) {
  const e = window.__MALHA?.[k]; if (!e) return null; const s = atob(e.b), b = new Uint8Array(s.length); for (let i = 0; i < b.length; i++) b[i] = s.charCodeAt(i); delete window.__MALHA[k];
  const o = { meta: e.meta }; for (const q in e.idx) { const [t, p, n] = e.idx[q]; o[q] = new TIPO[t](b.buffer, p, n); } return o;
}
// arquivos grandes entram por <script>, porque fetch não funciona em file://
const ja = {};
export const traz = n => ja[n] ||= new Promise(ok => { const e = document.createElement('script'); e.src = n + '.js'; e.async = true; e.onload = e.onerror = () => { e.remove(); ok(); }; document.head.append(e); });
