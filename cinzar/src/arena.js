// Cinzar: planeta destruído. Chão rachado com lava, cidade em ruínas e lua partida.
import * as THREE from 'three';
import chao from '../assets/chao.jpg';
import rocha from '../assets/rocha.jpg';
import ruina from '../assets/ruina.jpg';

export const ARENA_R = 15;

let seed = 7;
const rnd = (a = 1, b) => { seed = (seed * 16807) % 2147483647; const r = seed / 2147483647; return b === undefined ? r * a : a + r * (b - a); };

function load(src, rep) {
  const t = new THREE.TextureLoader().load(src);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep, rep); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

function crackTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 1024; const x = c.getContext('2d');
  x.fillStyle = '#000'; x.fillRect(0, 0, 1024, 1024); x.lineCap = 'round';
  const paths = [];
  const walk = (px, py, a, w, n) => {
    const pts = [[px, py, w]];
    for (let i = 0; i < n; i++) {
      a += rnd(-0.55, 0.55); const l = rnd(9, 24); px += Math.cos(a) * l; py += Math.sin(a) * l; w *= 0.965; pts.push([px, py, w]);
      if (rnd() < 0.13 && w > 1.2) walk(px, py, a + rnd(-1.2, 1.2), w * 0.6, n - i);
    }
    paths.push(pts);
  };
  for (let i = 0; i < 11; i++) { const a = i / 11 * Math.PI * 2 + rnd(0.4); walk(512 + Math.cos(a) * rnd(60, 230), 512 + Math.sin(a) * rnd(60, 230), a, rnd(4, 8), 38); }
  for (const [mul, col] of [[7, 'rgba(120,14,4,.16)'], [3.2, 'rgba(230,50,10,.4)'], [1.3, '#ff7a1e'], [0.5, '#ffe9a0']]) {
    x.strokeStyle = col;
    for (const p of paths) for (let i = 1; i < p.length; i++) { x.lineWidth = Math.max(0.6, p[i][2] * mul); x.beginPath(); x.moveTo(p[i - 1][0], p[i - 1][1]); x.lineTo(p[i][0], p[i][1]); x.stroke(); }
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

const height = (x, z) => {
  const r = Math.hypot(x, z); if (r < ARENA_R + 1.5) return 0;
  const k = Math.min(1, (r - ARENA_R - 1.5) / 16);
  const n = Math.sin(x * 0.31 + 1.3) * Math.cos(z * 0.27) + Math.sin(x * 0.11 - z * 0.17) * 1.6 + Math.sin(x * 0.7 + z * 0.6) * 0.35;
  return k * (n * 1.5 - 0.6) + Math.max(0, r - 62) * 0.28;
};

function rockGeo(d = 1) {
  const g = new THREE.IcosahedronGeometry(1, d), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), n = 1 + 0.24 * Math.sin(x * 5 + y * 3.1) + 0.18 * Math.cos(z * 6 - y * 4); p.setXYZ(i, x * n, y * n, z * n); }
  g.computeVertexNormals(); return g;
}

export function buildArena(scene) {
  scene.fog = new THREE.FogExp2(0x7a4f4a, 0.0135);
  const W = { group: new THREE.Group(), float: [] }; scene.add(W.group); const g = W.group;

  // céu
  const sky = new THREE.Mesh(new THREE.SphereGeometry(230, 32, 20), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { t: { value: 0 } },
    vertexShader: 'varying vec3 d; void main(){ d = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec3 d; uniform float t;
      float h(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5);}
      float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
      float fb(vec2 p){return n(p)*.5+n(p*2.1)*.27+n(p*4.3)*.15+n(p*8.7)*.08;}
      void main(){ float y=d.y; vec3 c=mix(vec3(.98,.58,.32),vec3(.55,.24,.3),smoothstep(-.02,.22,y)); c=mix(c,vec3(.07,.12,.2),smoothstep(.15,.62,y));
        vec2 q=d.xz/(abs(y)+.22); float s=step(.9965,h(floor(q*70.)))*smoothstep(.3,.7,y); c+=s*vec3(.9,.9,.8);
        float m=fb(q*1.3+vec2(t*.012,0.)); c=mix(c,vec3(.2,.1,.13),smoothstep(.48,.78,m)*.75*smoothstep(0.,.15,y)*(1.-smoothstep(.5,.95,y)));
        c+=vec3(.5,.2,.05)*smoothstep(.12,0.,abs(y-.02)); gl_FragColor=vec4(c,1.); }`,
  })); g.add(sky); W.sky = sky;

  // lua partida: duas metades e estilhaços
  const tr = load(rocha, 1), moonM = new THREE.MeshLambertMaterial({ map: tr, color: 0xd9cfe0, fog: false, emissive: 0x2c1f35 });
  const moon = new THREE.Group(); moon.position.set(-58, 52, -150); moon.rotation.set(0.2, 0.3, 0.5); g.add(moon); W.moon = moon;
  const coreM = new THREE.MeshBasicMaterial({ color: 0xff7436, fog: false });
  for (const s of [0, 1]) {
    const h = new THREE.Group(); h.position.x = s ? 6 : -5; h.rotation.z = s ? -0.16 : 0.1; moon.add(h);
    const half = new THREE.Mesh(new THREE.SphereGeometry(28, 28, 20, s ? Math.PI / 2 : -Math.PI / 2, Math.PI), moonM); h.add(half);
    const cap = new THREE.Mesh(new THREE.CircleGeometry(27.6, 30), coreM); cap.rotation.y = s ? -Math.PI / 2 : Math.PI / 2; h.add(cap);
  }
  const rg = rockGeo(1), shards = new THREE.InstancedMesh(rg, moonM, 60), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), V = new THREE.Vector3(), Sc = new THREE.Vector3();
  const put = (im, i, x, y, z, rx, ry, rz, sx, sy = sx, sz = sx) => im.setMatrixAt(i, M.compose(V.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz)), Sc.set(sx, sy, sz)));
  for (let i = 0; i < 60; i++) { const a = rnd(6.28), r = rnd(4, 52); put(shards, i, rnd(-5, 5) + Math.cos(a) * r * 0.5, Math.sin(a) * r, rnd(-10, 26), rnd(6), rnd(6), 0, rnd(0.5, 3.4)); }
  moon.add(shards);

  // chão
  const tg = load(chao, 26), gg = new THREE.PlaneGeometry(200, 200, 110, 110); gg.rotateX(-Math.PI / 2);
  const gp = gg.attributes.position; for (let i = 0; i < gp.count; i++) gp.setY(i, height(gp.getX(i), gp.getZ(i))); gg.computeVertexNormals();
  const ground = new THREE.Mesh(gg, new THREE.MeshLambertMaterial({ map: tg, color: 0xd6b5a2 })); ground.receiveShadow = true; g.add(ground);
  const lava = new THREE.Mesh(new THREE.CircleGeometry(ARENA_R * 1.12, 48), new THREE.MeshBasicMaterial({ map: crackTexture(), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false }));
  lava.rotation.x = -Math.PI / 2; lava.position.y = 0.015; g.add(lava); W.lava = lava;
  const edge = new THREE.Mesh(new THREE.RingGeometry(ARENA_R + 0.35, ARENA_R + 0.5, 72), new THREE.MeshBasicMaterial({ color: 0xffd23e, transparent: true, opacity: 0.55, depthWrite: false }));
  edge.rotation.x = -Math.PI / 2; edge.position.y = 0.025; g.add(edge);

  // pedras na borda, montanhas e pedras flutuando
  const rm = new THREE.MeshLambertMaterial({ map: tr, color: 0xffe2d2 }), rocks = new THREE.InstancedMesh(rg, rm, 130); rocks.castShadow = true;
  for (let i = 0; i < 130; i++) {
    const a = rnd(6.28), near = i < 46, r = near ? ARENA_R + rnd(1.6, 4) : rnd(22, 85), x = Math.cos(a) * r, z = Math.sin(a) * r, s = near ? rnd(0.3, 1.05) : rnd(0.6, 3.5);
    put(rocks, i, x, height(x, z), z, rnd(6), rnd(6), rnd(6), s, s * rnd(0.6, 1.2), s);
  }
  g.add(rocks);
  const pk = new THREE.InstancedMesh(rockGeo(2), rm, 16);
  for (let i = 0; i < 16; i++) { const a = i / 16 * 6.28 + rnd(0.2), r = rnd(84, 98); put(pk, i, Math.cos(a) * r, 0, Math.sin(a) * r, 0, rnd(6), rnd(-0.2, 0.2), rnd(9, 17), rnd(14, 30), rnd(9, 15)); }
  g.add(pk);
  for (let i = 0; i < 12; i++) {
    const m = new THREE.Mesh(rg, rm), a = rnd(6.28), r = rnd(24, 62), s = rnd(0.8, 4); m.position.set(Math.cos(a) * r, rnd(7, 24), Math.sin(a) * r); m.scale.set(s, s * 0.7, s); g.add(m);
    W.float.push([m, m.position.y, rnd(6), rnd(0.05, 0.25)]);
  }

  // cidade em ruínas: esqueletos de prédios que vão se desfazendo no topo
  const tb = load(ruina, 1), bm = new THREE.MeshLambertMaterial({ map: tb, color: 0x9c8791 }), items = [];
  for (let b = 0; b < 26; b++) {
    const a = b / 26 * 6.28 + rnd(0.18), r = rnd(27, 66), cx = Math.cos(a) * r, cz = Math.sin(a) * r, n = 2 + Math.floor(rnd(2)), fl = 3 + Math.floor(rnd(9)), ry = rnd(6.28), tl = rnd() < 0.35 ? rnd(-0.3, 0.3) : rnd(-0.05, 0.05), y0 = height(cx, cz) - 1;
    const base = new THREE.Matrix4().compose(new THREE.Vector3(cx, y0, cz), new THREE.Quaternion().setFromEuler(new THREE.Euler(tl, ry, tl * 0.6)), new THREE.Vector3(1, 1, 1));
    for (let f = 0; f < fl; f++) {
      const gone = Math.pow(f / fl, 1.7);
      for (let i = 0; i < n; i++) for (let k = 0; k < n; k++) {
        if (rnd() < gone) continue; const x = (i - (n - 1) / 2) * 3, z = (k - (n - 1) / 2) * 3, y = f * 2.3;
        items.push([base, x, y, z, 3, 0.3, 3, rnd(-0.04, 0.04)]);
        for (const [dx, dz] of [[-1.35, -1.35], [1.35, 1.35], [1.35, -1.35]]) if (rnd() > gone * 0.6) items.push([base, x + dx, y + 1.15, z + dz, 0.3, 2.3, 0.3, 0]);
        if (rnd() < 0.55) items.push([base, x, y + 1 + rnd(0.3), z + 1.4, 2.7, rnd(0.8, 2.1), 0.16, 0]);
        if (rnd() < 0.4) items.push([base, x + 1.4, y + 1, z, 0.16, rnd(0.8, 2.1), 2.7, 0]);
      }
    }
  }
  const city = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), bm, items.length), M2 = new THREE.Matrix4();
  items.forEach(([b, x, y, z, sx, sy, sz, r], i) => { M2.compose(V.set(x, y, z), Q.setFromEuler(E.set(r, 0, r)), Sc.set(sx, sy, sz)); city.setMatrixAt(i, M.multiplyMatrices(b, M2)); });
  g.add(city);

  // colunas quebradas em volta da arena
  const cm = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.55, 0.62, 1, 12), bm, 18); cm.castShadow = true;
  for (let i = 0; i < 18; i++) { const a = i / 18 * 6.28, r = ARENA_R + 2.1, h = rnd() < 0.3 ? 0.8 : rnd(1.6, 5); put(cm, i, Math.cos(a) * r, h / 2 - 0.1, Math.sin(a) * r, rnd(-0.12, 0.12), rnd(6), rnd(-0.12, 0.12), 1, h, 1); }
  g.add(cm);

  // luz
  g.add(new THREE.HemisphereLight(0xb8c4e8, 0x9a4a30, 1.7));
  const sun = new THREE.DirectionalLight(0xffdcb0, 2.6); sun.position.set(-9, 16, 7); sun.shadow.mapSize.set(1024, 1024); sun.shadow.bias = -0.0008; sun.shadow.normalBias = 0.03;
  Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 1, far: 45 }); g.add(sun, sun.target); W.sun = sun;

  // brasas subindo
  const N = 220, ep = new Float32Array(N * 3); for (let i = 0; i < N; i++) { ep[i * 3] = rnd(-24, 24); ep[i * 3 + 1] = rnd(0, 13); ep[i * 3 + 2] = rnd(-24, 24); }
  const eg = new THREE.BufferGeometry(); eg.setAttribute('position', new THREE.BufferAttribute(ep, 3));
  const em = new THREE.Points(eg, new THREE.PointsMaterial({ color: 0xffa050, size: 0.075, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false })); em.frustumCulled = false; g.add(em);

  W.update = (dt, t, focus) => {
    sky.material.uniforms.t.value = t; moon.rotation.y = 0.3 + Math.sin(t * 0.03) * 0.1;
    lava.material.color.setScalar(0.5 + Math.sin(t * 1.7) * 0.12);
    for (const [m, y, o, v] of W.float) { m.position.y = y + Math.sin(t * 0.4 + o) * 0.8; m.rotation.y += dt * v; }
    for (let i = 0; i < N; i++) { ep[i * 3 + 1] += dt * (0.5 + (i % 7) * 0.16); ep[i * 3] += Math.sin(t + i) * dt * 0.35; if (ep[i * 3 + 1] > 13) ep[i * 3 + 1] = 0; } eg.attributes.position.needsUpdate = true;
    if (focus) { sun.target.position.copy(focus); sun.position.set(focus.x - 9, 16, focus.z + 7); }
  };
  return W;
}
