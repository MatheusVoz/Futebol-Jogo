// Cosméticos 3D (chapéus e máscaras), montados com geometria do three.js.
// Coordenadas relativas ao osso da cabeça (junta em y=1.585): topo do crânio ~ y 0.22, olhos y 0.107 z 0.09.
import * as THREE from 'three';

const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, metalness: 0, ...o });
const gold = () => std(0xffc83a, { metalness: 1, roughness: 0.28 });
const mesh = (g, m, cast = true) => { const x = new THREE.Mesh(g, m); x.castShadow = cast; return x; };

// curva uma geometria plana (no plano XY, de frente para +Z) em volta de um cilindro vertical de raio R
function wrap(geo, R, cz = 0) {
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i);
    const a = x / R, r = R + z;
    p.setXYZ(i, Math.sin(a) * r, p.getY(i), Math.cos(a) * r + cz);
  }
  geo.computeVertexNormals();
  return geo;
}
function stripesTexture(c1, c2, n = 8, vertical = false) {
  const c = document.createElement('canvas'); c.width = 128; c.height = 128;
  const g = c.getContext('2d');
  for (let i = 0; i < n; i++) { g.fillStyle = i % 2 ? c2 : c1; if (vertical) g.fillRect((i * 128) / n, 0, 128 / n + 1, 128); else g.fillRect(0, (i * 128) / n, 128, 128 / n + 1); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}

const HATS = {
  bone(look, color = '#d62828', color2 = '#ffffff') {
    const g = new THREE.Group();
    const dome = mesh(new THREE.SphereGeometry(0.1, 28, 16, 0, Math.PI * 2, 0, Math.PI * 0.5), std(color, { roughness: 0.8 }));
    dome.scale.set(0.98, 0.82, 1.06); dome.position.set(0, 0.145, -0.004); g.add(dome);
    const brimShape = new THREE.Shape(); brimShape.absellipse(0, 0, 0.09, 0.085, 0, Math.PI, true);
    const brim = mesh(new THREE.ExtrudeGeometry(brimShape, { depth: 0.006, bevelEnabled: false, curveSegments: 24 }), std(color2, { roughness: 0.8 }));
    brim.rotation.x = Math.PI / 2 - 0.12; brim.position.set(0, 0.155, 0.075); g.add(brim);
    const button = mesh(new THREE.SphereGeometry(0.009, 10, 8), std(color2)); button.position.set(0, 0.228, -0.004); g.add(button);
    return g;
  },
  gorro(look, color = '#1d4ed8', color2 = '#ffffff') {
    const g = new THREE.Group();
    const tex = stripesTexture(color, color2, 6);
    const dome = mesh(new THREE.SphereGeometry(0.1, 28, 18, 0, Math.PI * 2, 0, Math.PI * 0.55), std(0xffffff, { map: tex, roughness: 0.95 }));
    dome.scale.set(1.0, 1.12, 1.06); dome.position.set(0, 0.125, -0.004); g.add(dome);
    const band = mesh(new THREE.CylinderGeometry(0.103, 0.106, 0.04, 28, 1, true), std(color, { roughness: 0.95, side: THREE.DoubleSide }));
    band.scale.set(1, 1, 1.06); band.position.set(0, 0.13, -0.004); g.add(band);
    const pom = mesh(new THREE.IcosahedronGeometry(0.03, 2), std(color2, { roughness: 1 })); pom.position.set(0, 0.25, -0.004); g.add(pom);
    return g;
  },
  cartola(look, color = '#151515', band = '#b91c1c') {
    const g = new THREE.Group();
    const m = std(color, { roughness: 0.45 });
    const top = mesh(new THREE.CylinderGeometry(0.082, 0.078, 0.16, 28), m); top.position.set(0, 0.275, -0.004); g.add(top);
    const b = mesh(new THREE.CylinderGeometry(0.0795, 0.0795, 0.03, 28), std(band)); b.position.set(0, 0.215, -0.004); g.add(b);
    const brim = mesh(new THREE.CylinderGeometry(0.135, 0.135, 0.006, 32), m); brim.scale.z = 1.1; brim.position.set(0, 0.198, -0.004); g.add(brim);
    g.rotation.x = -0.08;
    return g;
  },
  cowboy(look, color = '#8b5a2b') {
    const g = new THREE.Group();
    const m = std(color, { roughness: 0.85, side: THREE.DoubleSide });
    const pts = [];
    for (let i = 0; i <= 16; i++) { const t = i / 16; const r = 0.19 * t + 0.0; pts.push(new THREE.Vector2(0.075 + r * 0.6, 0.02 * Math.pow(t, 3) * 3 - 0.0)); }
    const brim = mesh(new THREE.LatheGeometry(pts, 36), m); brim.scale.set(1, 1, 1.15);
    // abas levantadas nas laterais
    const p = brim.geometry.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); const r = Math.hypot(x, p.getZ(i)); if (r > 0.1) p.setY(i, y + Math.pow(Math.abs(x) / 0.19, 2) * 0.06 * ((r - 0.1) / 0.09)); }
    brim.geometry.computeVertexNormals();
    brim.position.set(0, 0.185, -0.004); g.add(brim);
    const crown = mesh(new THREE.CylinderGeometry(0.07, 0.09, 0.11, 28), std(color, { roughness: 0.85 })); crown.scale.z = 1.12; crown.position.set(0, 0.24, -0.004); g.add(crown);
    const dent = mesh(new THREE.SphereGeometry(0.07, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), std(color, { roughness: 0.85 })); dent.scale.set(1, 0.3, 1.12); dent.position.set(0, 0.295, -0.004); g.add(dent);
    const band = mesh(new THREE.CylinderGeometry(0.087, 0.09, 0.02, 28), std('#2b1a0e')); band.scale.z = 1.12; band.position.set(0, 0.2, -0.004); g.add(band);
    return g;
  },
  coroa() {
    const g = new THREE.Group();
    const m = gold();
    const ring = mesh(new THREE.CylinderGeometry(0.098, 0.094, 0.045, 32, 1, true), std(0xffc83a, { metalness: 1, roughness: 0.28, side: THREE.DoubleSide }));
    ring.position.set(0, 0.2, -0.004); g.add(ring);
    const gems = [0xe11d48, 0x2563eb, 0x16a34a];
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const sp = mesh(new THREE.ConeGeometry(0.018, 0.05, 8), m); sp.position.set(Math.sin(a) * 0.094, 0.245, Math.cos(a) * 0.094 - 0.004); g.add(sp);
      const ball = mesh(new THREE.SphereGeometry(0.008, 8, 6), m); ball.position.set(Math.sin(a) * 0.094, 0.273, Math.cos(a) * 0.094 - 0.004); g.add(ball);
      const gem = mesh(new THREE.OctahedronGeometry(0.01), std(gems[i % 3], { roughness: 0.1, metalness: 0.2 }));
      gem.position.set(Math.sin(a) * 0.1, 0.2, Math.cos(a) * 0.1 - 0.004); g.add(gem);
    }
    return g;
  },
  viking() {
    const g = new THREE.Group();
    const helm = mesh(new THREE.SphereGeometry(0.108, 28, 16, 0, Math.PI * 2, 0, Math.PI * 0.52), std(0x9aa3ad, { metalness: 0.9, roughness: 0.35 }));
    helm.scale.set(1, 0.95, 1.06); helm.position.set(0, 0.13, -0.004); g.add(helm);
    const rim = mesh(new THREE.TorusGeometry(0.106, 0.009, 8, 32), std(0x8a6a2a, { metalness: 0.8, roughness: 0.4 })); rim.rotation.x = Math.PI / 2; rim.scale.y = 1.06; rim.position.set(0, 0.13, -0.004); g.add(rim);
    for (const s of [-1, 1]) {
      const curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(s * 0.09, 0.17, 0), new THREE.Vector3(s * 0.19, 0.17, 0.0), new THREE.Vector3(s * 0.2, 0.3, 0.03));
      const horn = new THREE.TubeGeometry(curve, 16, 0.02, 10);
      const p = horn.attributes.position;
      // afina a ponta
      for (let i = 0; i < p.count; i++) { /* afinamento aproximado pelo índice ao longo do tubo */ }
      const hm = mesh(horn, std(0xf3ead2, { roughness: 0.5 })); g.add(hm);
      const tip = mesh(new THREE.ConeGeometry(0.02, 0.06, 10), std(0xf3ead2, { roughness: 0.5 })); tip.position.set(s * 0.2, 0.325, 0.035); tip.rotation.z = -s * 0.15; g.add(tip);
    }
    return g;
  },
  festa(look, c1 = '#f43f5e', c2 = '#facc15') {
    const g = new THREE.Group();
    const tex = stripesTexture(c1, c2, 10, true);
    const cone = mesh(new THREE.ConeGeometry(0.07, 0.2, 24, 1, true), std(0xffffff, { map: tex, side: THREE.DoubleSide }));
    cone.position.set(0.02, 0.3, -0.01); cone.rotation.z = -0.15; g.add(cone);
    const pom = mesh(new THREE.IcosahedronGeometry(0.022, 2), std(c2, { roughness: 1 })); pom.position.set(0.035, 0.4, -0.01); g.add(pom);
    return g;
  },
  faixa(look, color = '#ffffff') {
    const t = mesh(new THREE.CylinderGeometry(0.093, 0.095, 0.03, 32, 1, true), std(color, { roughness: 0.9, side: THREE.DoubleSide }));
    t.scale.set(1, 1, 1.1); t.position.set(0, 0.15, 0.0); t.rotation.x = -0.18;
    return t;
  },
  aureola() {
    const t = mesh(new THREE.TorusGeometry(0.08, 0.009, 10, 40), new THREE.MeshStandardMaterial({ color: 0xfff3b0, emissive: 0xffe066, emissiveIntensity: 1.6, roughness: 0.3 }), false);
    t.rotation.x = Math.PI / 2; t.position.set(0, 0.29, -0.01);
    return t;
  },
  louros() {
    const g = new THREE.Group();
    const m = std(0x3f8f2f, { roughness: 0.6 });
    const gm = gold();
    for (let i = 0; i < 26; i++) {
      const a = -Math.PI * 0.92 + (i / 25) * Math.PI * 1.84;
      if (Math.abs(a) < 0.18) continue;
      const leaf = mesh(new THREE.SphereGeometry(0.016, 8, 6), i % 5 === 0 ? gm : m);
      leaf.scale.set(0.5, 0.35, 1.3);
      leaf.position.set(Math.sin(a) * 0.098, 0.165 + 0.012 * Math.sin(i * 2.1), Math.cos(a) * 0.104 - 0.004);
      leaf.rotation.y = a; leaf.rotation.x = 0.5;
      g.add(leaf);
    }
    g.rotation.x = -0.12;
    return g;
  },
  chifres() {
    const g = new THREE.Group();
    const m = std(0xd61f1f, { roughness: 0.35 });
    for (const s of [-1, 1]) { const c = mesh(new THREE.ConeGeometry(0.018, 0.07, 12), m); c.position.set(s * 0.05, 0.225, 0.03); c.rotation.z = -s * 0.35; c.rotation.x = 0.2; g.add(c); }
    return g;
  },
};

const MASKS = {
  oculos(look, lens = '#111827', frame = '#111111') {
    const g = new THREE.Group();
    const lm = std(lens, { roughness: 0.05, metalness: 0.6 });
    const fm = std(frame, { roughness: 0.4 });
    for (const s of [-1, 1]) {
      const l = mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.005, 24), lm, false);
      l.rotation.x = Math.PI / 2; l.scale.set(1.15, 1, 0.9); l.position.set(s * 0.035, 0.108, 0.103); l.rotation.y = s * 0.12; g.add(l);
      const r = mesh(new THREE.TorusGeometry(0.0205, 0.0028, 6, 24), fm, false); r.scale.set(1.15, 0.9, 1); r.position.set(s * 0.035, 0.108, 0.104); r.rotation.y = s * 0.12; g.add(r);
      const temple = mesh(new THREE.BoxGeometry(0.003, 0.004, 0.095), fm, false); temple.position.set(s * 0.08, 0.112, 0.055); temple.rotation.y = -s * 0.08; g.add(temple);
    }
    const bridge = mesh(new THREE.BoxGeometry(0.022, 0.004, 0.004), fm, false); bridge.position.set(0, 0.115, 0.107); g.add(bridge);
    return g;
  },
  visor(look, color = '#22d3ee') {
    const geo = wrap(new THREE.PlaneGeometry(0.17, 0.038, 24, 2), 0.103, -0.0);
    const m = mesh(geo, std(color, { roughness: 0.05, metalness: 0.85, side: THREE.DoubleSide }), false);
    m.position.set(0, 0.11, 0.0);
    return m;
  },
  heroi(look, color = '#111111') {
    const s = new THREE.Shape();
    s.moveTo(-0.075, 0.01); s.bezierCurveTo(-0.07, 0.03, -0.03, 0.03, 0, 0.018); s.bezierCurveTo(0.03, 0.03, 0.07, 0.03, 0.075, 0.01);
    s.bezierCurveTo(0.07, -0.025, 0.03, -0.03, 0.008, -0.012); s.lineTo(-0.008, -0.012); s.bezierCurveTo(-0.03, -0.03, -0.07, -0.025, -0.075, 0.01);
    for (const sx of [-1, 1]) { const h = new THREE.Path(); h.absellipse(sx * 0.035, 0.002, 0.016, 0.011, 0, Math.PI * 2, false); s.holes.push(h); }
    const geo = wrap(new THREE.ExtrudeGeometry(s, { depth: 0.003, bevelEnabled: false, curveSegments: 16 }), 0.101);
    const m = mesh(geo, std(color, { roughness: 0.5 }), false);
    m.position.set(0, 0.106, 0.0);
    return m;
  },
  luchador(look, c1 = '#1d4ed8', c2 = '#facc15') {
    const c = document.createElement('canvas'); c.width = 256; c.height = 128;
    const g = c.getContext('2d');
    g.fillStyle = c1; g.fillRect(0, 0, 256, 128);
    // u=0.25 é a frente; olhos e boca vazados (alpha)
    g.fillStyle = c2;
    g.beginPath(); g.moveTo(64, 10); g.lineTo(40, 60); g.lineTo(64, 50); g.lineTo(88, 60); g.closePath(); g.fill();
    for (const sx of [-1, 1]) { g.beginPath(); g.ellipse(64 + sx * 14, 62, 14, 10, sx * 0.3, 0, Math.PI * 2); g.fill(); }
    g.fillRect(0, 118, 256, 10);
    g.globalCompositeOperation = 'destination-out';
    for (const sx of [-1, 1]) { g.beginPath(); g.ellipse(64 + sx * 12, 62, 9, 6, sx * 0.3, 0, Math.PI * 2); g.fill(); }
    g.beginPath(); g.ellipse(64, 92, 11, 5, 0, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.ellipse(64, 78, 5, 6, 0, 0, Math.PI * 2); g.fill();
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
    const geo = new THREE.SphereGeometry(0.1, 32, 20, 0, Math.PI * 2, 0, Math.PI * 0.86);
    const m = mesh(geo, std(0xffffff, { map: tex, alphaTest: 0.5, roughness: 0.4, side: THREE.DoubleSide }));
    m.scale.set(0.97, 1.16, 1.08); m.position.set(0, 0.105, 0.006);
    return m;
  },
  palhaco() {
    const m = mesh(new THREE.SphereGeometry(0.017, 16, 12), std(0xe11d1d, { roughness: 0.25 }), false);
    m.position.set(0, 0.073, 0.123);
    return m;
  },
  ninja(look, color = '#111111') {
    const geo = wrap(new THREE.PlaneGeometry(0.25, 0.07, 32, 4), 0.083);
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) { const z = p.getZ(i); if (z > 0.06) p.setZ(i, z + 0.022 * Math.max(0, 1 - Math.abs(p.getX(i)) / 0.05)); }
    geo.computeVertexNormals();
    const m = mesh(geo, std(color, { roughness: 0.95, side: THREE.DoubleSide }), false);
    m.position.set(0, 0.05, 0.02);
    return m;
  },
  pintura(look, c1 = '#16a34a', c2 = '#facc15') {
    const g = new THREE.Group();
    for (const s of [-1, 1]) for (let k = 0; k < 2; k++) {
      const geo = wrap(new THREE.PlaneGeometry(0.03, 0.006), 0.104);
      const m = mesh(geo, std(k ? c2 : c1, { roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -2 }), false);
      m.position.set(0, 0.086 - k * 0.009, -0.003);
      m.rotation.y = s * 0.36;
      g.add(m);
    }
    return g;
  },
};

export const COSMETIC_BUILDERS = { hat: HATS, mask: MASKS };
// id pode ter variação de cor: "bone:#d62828:#ffffff"
export function buildCosmetic(slot, id, look) {
  const [base, ...args] = id.split(':');
  const fn = COSMETIC_BUILDERS[slot] && COSMETIC_BUILDERS[slot][base];
  if (!fn) return null;
  const obj = fn(look, ...args);
  obj.userData.cosmetic = id;
  return obj;
}
export const HAT_HIDES_HAIR = new Set(['bone', 'gorro', 'cartola', 'cowboy', 'viking']);
export const MASK_HIDES_HAIR = new Set(['luchador']);
