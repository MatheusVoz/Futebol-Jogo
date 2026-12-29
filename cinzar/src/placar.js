// Barras de vida, energia e defesa desenhadas junto com a luta (uma chamada só), sem repintar a página a cada quadro.
import * as THREE from 'three';
const N = 16, SK = Math.tan(Math.PI / 10), rgb = h => [h >> 16 & 255, h >> 8 & 255, h & 255];
export class Placar {
  constructor(scene) {
    const g = this.g = new THREE.BufferGeometry(), ix = []; this.p = new Float32Array(N * 12); this.c = new Uint8Array(N * 16); for (let i = 0; i < N; i++) ix.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 2, i * 4 + 1, i * 4 + 3);
    g.setAttribute('position', new THREE.BufferAttribute(this.p, 3)); g.setAttribute('c', new THREE.BufferAttribute(this.c, 4, true)); g.setIndex(ix);
    const m = this.m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, vertexShader: 'attribute vec4 c; varying vec4 v; void main(){ v=c; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: 'varying vec4 v; void main(){ gl_FragColor=v; }' })); m.frustumCulled = false; m.renderOrder = 99; m.visible = false; scene.add(m); this.key = ''; this.box = null;
  }
  // lê uma vez só onde a página reservou lugar para cada barra
  place(els) { this.els = els; this.box = null; }
  read() { const els = this.els; if (!els || !els[0][0].offsetWidth) return; this.box = els.map(e => e.map(q => { const r = q.getBoundingClientRect(); return [r.left, r.top, r.width, r.height]; })); this.W = innerWidth; this.H = innerHeight; this.key = ''; }
  // v = por lado: [vida atrasada, vida, energia, defesa], de 0 a 1
  set(v) {
    if (!this.box) this.read(); if (!this.box) return; const k = v.map(a => a.map(x => Math.round(x * 400)).join()).join(); if (k === this.key) return; this.key = k; let n = 0;
    const q = (b, m, x0, x1, y0, y1, top, bot, al = 255) => { const [l, t, w, h] = b, cy = t + h / 2, i = n * 12, j = n * 16; n++; [[x0, y0], [x1, y0], [x0, y1], [x1, y1]].forEach(([x, y], e) => { const Y = t + y * h; let X = l + (m ? 1 - x : x) * w; X += (cy - Y) * SK * (m ? -1 : 1); this.p[i + e * 3] = X / this.W * 2 - 1; this.p[i + e * 3 + 1] = 1 - Y / this.H * 2; const c = rgb(e < 2 ? top : bot); this.c.set([c[0], c[1], c[2], al], j + e * 4); }); };
    v.forEach(([lag, hp, en, gd], m) => { const [a, b, c] = this.box[m], e = 0.1, f = a[3] * e / a[2], u = x => f + (1 - 2 * f) * Math.max(0, Math.min(1, x)), low = hp < 0.25; q(a, m, 0, 1, 0, 1, 0x12151c, 0x12151c); q(a, m, f, u(lag), e, 1 - e, 0xffffff, 0xffffff); q(a, m, f, u(hp), e, 1 - e, low ? 0xff6a4e : 0xffe37a, low ? 0xe0301c : 0xff9a2e); q(b, m, 0, 1, 0, 1, 0x0e1018, 0x0e1018, 205); q(b, m, 0, en, 0, 1, en >= 1 ? 0xffd23e : 0x46c8ff, en >= 1 ? 0xffd23e : 0x46c8ff); q(c, m, 0, 1, 0, 1, 0x0e1018, 0x0e1018, 205); q(c, m, 0, gd, 0, 1, 0xd8dcea, 0xd8dcea); });
    this.g.setDrawRange(0, n * 6); this.g.attributes.position.needsUpdate = this.g.attributes.c.needsUpdate = true;
  }
}
