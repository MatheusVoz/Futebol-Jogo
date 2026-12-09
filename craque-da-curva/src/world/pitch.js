// Gramado com faixas de corte e linhas do campo desenhadas no shader (nítidas em qualquer distância).
// Sistema de coordenadas: gol atacado na linha z = 0 (rede em z < 0), campo vai até z = 105, laterais em x = ±34.
import * as THREE from 'three';
// detalhe de grama real: chão do panorama "Stadium 01" (Poly Haven, CC0) reprojetado de cima e emendado
import grassJpg from '../assets/photo/grass_detail.jpg';

export const FIELD = { halfW: 34, length: 105, goalHalfW: 3.66, goalH: 2.44, boxDepth: 16.5, boxHalfW: 20.16, areaDepth: 5.5, areaHalfW: 9.16, penSpot: 11 };

// O desenho do gramado (faixas, manchas, desgaste e linhas) é feito uma vez numa textura:
// o shader por pixel fica levíssimo (uma leitura da textura + um detalhe de grama).
const BAKE = { x0: -40, z0: -8, size: 80 };
const lin2srgb = (v) => (v <= 0.0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - 0.055);
const rgb = (r, g, b, a = 1) => `rgba(${Math.round(lin2srgb(r) * 255)},${Math.round(lin2srgb(g) * 255)},${Math.round(lin2srgb(b) * 255)},${a})`;
function bakePitch(N, grassImg) {
  const c = document.createElement('canvas'); c.width = c.height = N;
  const g = c.getContext('2d');
  const px = N / BAKE.size;
  const X = (x) => (x - BAKE.x0) * px, Z = (z) => (z - BAKE.z0) * px;
  g.fillStyle = rgb(0.075, 0.2, 0.022); g.fillRect(0, 0, N, N);
  // faixas de corte
  for (let k = -2; k < 30; k++) {
    const z0 = -2.625 + k * 5.25;
    const band = ((k % 2) + 2) % 2;
    g.fillStyle = band ? rgb(0.13, 0.4, 0.04) : rgb(0.085, 0.29, 0.03);
    g.fillRect(X(-37.5), Z(Math.max(-4, z0)), 75 * px, (Math.min(z0 + 5.25, 109) - Math.max(-4, z0)) * px);
  }
  g.fillStyle = 'rgba(0,0,0,0.035)';
  for (let x = -100; x < 100; x += 13.6) g.fillRect(X(x), Z(-4), 6.8 * px, 113 * px);
  // manchas grandes (claras e escuras)
  let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 420; i++) {
    const x = BAKE.x0 + rnd() * BAKE.size, z = BAKE.z0 + rnd() * BAKE.size, r = (0.8 + rnd() * 3.2) * px;
    const gr = g.createRadialGradient(X(x), Z(z), 0, X(x), Z(z), r);
    const dark = rnd() < 0.5;
    gr.addColorStop(0, dark ? 'rgba(0,20,0,0.10)' : 'rgba(200,255,120,0.07)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.fillRect(X(x) - r, Z(z) - r, 2 * r, 2 * r);
  }
  // textura de grama real por cima
  if (grassImg) {
    g.save(); g.globalCompositeOperation = 'overlay'; g.globalAlpha = 0.35;
    const t = 3.2 * px;
    for (let y = 0; y < N; y += t) for (let x = 0; x < N; x += t) g.drawImage(grassImg, x, y, t, t);
    g.restore();
  }
  // desgaste perto do gol e da marca do pênalti
  const wear = (x, z, rx, rz, a) => { g.save(); g.translate(X(x), Z(z)); g.scale(rx * px, rz * px); const gr = g.createRadialGradient(0, 0, 0, 0, 0, 1); gr.addColorStop(0, rgb(0.2, 0.21, 0.07, a)); gr.addColorStop(1, rgb(0.2, 0.21, 0.07, 0)); g.fillStyle = gr; g.fillRect(-1, -1, 2, 2); g.restore(); };
  wear(0, 2.5, 5, 3, 0.3); wear(0, 11, 1.4, 1.4, 0.3);
  // linhas
  g.strokeStyle = rgb(0.8, 0.82, 0.8, 0.95); g.fillStyle = g.strokeStyle; g.lineWidth = 0.12 * px; g.lineCap = 'butt';
  const L = (x0, z0, x1, z1) => { g.beginPath(); g.moveTo(X(x0), Z(z0)); g.lineTo(X(x1), Z(z1)); g.stroke(); };
  const arc = (cx, cz, r, a0, a1) => { g.beginPath(); g.arc(X(cx), Z(cz), r * px, a0, a1); g.stroke(); };
  L(-34, 0, 34, 0); L(-34, 52.5, 34, 52.5); L(-34, 0, -34, 105); L(34, 0, 34, 105);
  L(-20.16, 16.5, 20.16, 16.5); L(-20.16, 0, -20.16, 16.5); L(20.16, 0, 20.16, 16.5);
  L(-9.16, 5.5, 9.16, 5.5); L(-9.16, 0, -9.16, 5.5); L(9.16, 0, 9.16, 5.5);
  arc(0, 52.5, 9.15, 0, Math.PI * 2);
  const a = Math.acos(5.5 / 9.15); arc(0, 11, 9.15, Math.PI / 2 - a, Math.PI / 2 + a);
  arc(-34, 0, 1, 0, Math.PI / 2); arc(34, 0, 1, Math.PI / 2, Math.PI);
  for (const [x, z, r] of [[0, 11, 0.13], [0, 52.5, 0.18]]) { g.beginPath(); g.arc(X(x), Z(z), r * px, 0, Math.PI * 2); g.fill(); }
  return c;
}

export function createPitch(quality = 'media') {
  const geo = new THREE.PlaneGeometry(170, 240, 1, 1);
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, 0, 52.5);
  const N = quality === 'baixa' ? 1024 : 2048;
  const bake = new THREE.CanvasTexture(bakePitch(N, null));
  bake.anisotropy = quality === 'baixa' ? 2 : 4; bake.colorSpace = THREE.NoColorSpace;
  const grass = new THREE.TextureLoader().load(grassJpg, (t) => { bake.image = bakePitch(N, t.image); bake.needsUpdate = true; });
  grass.wrapS = grass.wrapT = THREE.RepeatWrapping; grass.anisotropy = 4;
  // sem sombras de verdade, a luz no chão plano é constante: material sem iluminação, cor já "acesa"
  const lit = quality === 'alta';
  const uLight = { value: new THREE.Color(1, 1, 1) };
  const mat = lit ? new THREE.MeshLambertMaterial({ color: 0xffffff }) : new THREE.MeshBasicMaterial({ color: 0xffffff });
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uGrass = { value: grass };
    sh.uniforms.uBake = { value: bake };
    sh.uniforms.uLight = uLight;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWP;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWP = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWP;\nuniform sampler2D uGrass;\nuniform sampler2D uBake;\nuniform vec3 uLight;')
      .replace('vec4 diffuseColor = vec4( diffuse, opacity );', `
vec2 p = vWP.xz;
vec2 ub = (p - vec2(${BAKE.x0.toFixed(1)}, ${BAKE.z0.toFixed(1)})) / ${BAKE.size.toFixed(1)};
vec3 col;
if (ub.x > 0.0 && ub.x < 1.0 && ub.y > 0.0 && ub.y < 1.0) {
  vec3 t = texture2D(uBake, vec2(ub.x, 1.0 - ub.y)).rgb;
  col = t * t * (t * 0.305 + 0.683);   // sRGB -> linear (aprox.)
} else {
  float inside = step(-37.5, p.x) * step(p.x, 37.5) * step(-4.0, p.y) * step(p.y, 109.0);
  float band = mod(floor((p.y + 2.625) / 5.25), 2.0);
  col = mix(vec3(0.075, 0.2, 0.022), mix(vec3(0.085, 0.29, 0.03), vec3(0.13, 0.4, 0.04), band), inside);
}
col *= 1.0 + 0.2 * (texture2D(uGrass, p * 0.3125).r * 2.0 - 1.0);
${lit ? '' : 'col *= uLight;'}
vec4 diffuseColor = vec4( col, opacity );`);
  };
  mat.customProgramCacheKey = () => 'pitch-v4' + (lit ? 'l' : 'u');
  const m = new THREE.Mesh(geo, mat);
  m.receiveShadow = true;
  m.userData.uLight = uLight;
  return m;
}
