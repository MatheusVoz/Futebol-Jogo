// Gramado com faixas de corte e linhas do campo desenhadas no shader (nítidas em qualquer distância).
// Sistema de coordenadas: gol atacado na linha z = 0 (rede em z < 0), campo vai até z = 105, laterais em x = ±34.
import * as THREE from 'three';
// detalhe de grama real: chão do panorama "Stadium 01" (Poly Haven, CC0) reprojetado de cima e emendado
import grassJpg from '../assets/photo/grass_detail.jpg';

export const FIELD = { halfW: 34, length: 105, goalHalfW: 3.66, goalH: 2.44, boxDepth: 16.5, boxHalfW: 20.16, areaDepth: 5.5, areaHalfW: 9.16, penSpot: 11 };

export function createPitch() {
  const geo = new THREE.PlaneGeometry(170, 240, 1, 1);
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, 0, 52.5);
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.92, metalness: 0 });
  const grass = new THREE.TextureLoader().load(grassJpg);
  grass.wrapS = grass.wrapT = THREE.RepeatWrapping; grass.anisotropy = 8;
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uGrass = { value: grass };
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWP;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWP = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
varying vec3 vWP;
uniform sampler2D uGrass;
float hsh(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vns(vec2 p) { vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hsh(i), hsh(i + vec2(1, 0)), u.x), mix(hsh(i + vec2(0, 1)), hsh(i + vec2(1, 1)), u.x), u.y); }
float lineAA(float d, float w) { float f = fwidth(d) * 1.2 + 1e-4; return 1.0 - smoothstep(w - f, w + f, abs(d)); }
float segX(vec2 p, float z, float x0, float x1, float w) { return lineAA(p.y - z, w) * step(x0 - w, p.x) * step(p.x, x1 + w); }
float segZ(vec2 p, float x, float z0, float z1, float w) { return lineAA(p.x - x, w) * step(z0 - w, p.y) * step(p.y, z1 + w); }
float ring(vec2 p, vec2 c, float r, float w) { return lineAA(length(p - c) - r, w); }
float disc(vec2 p, vec2 c, float r) { float d = length(p - c) - r; float f = fwidth(d) + 1e-4; return 1.0 - smoothstep(-f, f, d); }
float fieldLines(vec2 p) {
  float w = 0.06, L = 0.0;
  L = max(L, segX(p, 0.0, -34.0, 34.0, w)); L = max(L, segX(p, 105.0, -34.0, 34.0, w)); L = max(L, segX(p, 52.5, -34.0, 34.0, w));
  L = max(L, segZ(p, -34.0, 0.0, 105.0, w)); L = max(L, segZ(p, 34.0, 0.0, 105.0, w));
  L = max(L, ring(p, vec2(0.0, 52.5), 9.15, w)); L = max(L, disc(p, vec2(0.0, 52.5), 0.18));
  for (int e = 0; e < 2; e++) {
    float g = e == 0 ? 0.0 : 105.0; float s = e == 0 ? 1.0 : -1.0;
    L = max(L, segX(p, g + s * 16.5, -20.16, 20.16, w)); L = max(L, segZ(p, -20.16, min(g, g + s * 16.5), max(g, g + s * 16.5), w)); L = max(L, segZ(p, 20.16, min(g, g + s * 16.5), max(g, g + s * 16.5), w));
    L = max(L, segX(p, g + s * 5.5, -9.16, 9.16, w)); L = max(L, segZ(p, -9.16, min(g, g + s * 5.5), max(g, g + s * 5.5), w)); L = max(L, segZ(p, 9.16, min(g, g + s * 5.5), max(g, g + s * 5.5), w));
    vec2 ps = vec2(0.0, g + s * 11.0);
    L = max(L, disc(p, ps, 0.13));
    L = max(L, ring(p, ps, 9.15, w) * step(16.5, abs(p.y - g)) * step(abs(p.y - g), 21.0));
    L = max(L, ring(p, vec2(-34.0, g), 1.0, w) * step(-34.0, p.x) * step(0.0, s * (p.y - g)));
    L = max(L, ring(p, vec2(34.0, g), 1.0, w) * step(p.x, 34.0) * step(0.0, s * (p.y - g)));
  }
  return L;
}
`)
      .replace('vec4 diffuseColor = vec4( diffuse, opacity );', `
vec2 p = vWP.xz;
float inside = step(-37.5, p.x) * step(p.x, 37.5) * step(-4.0, p.y) * step(p.y, 109.0);
float band = mod(floor((p.y + 2.625) / 5.25), 2.0);
float cross = mod(floor((p.x + 100.0) / 6.8), 2.0);
vec3 g1 = vec3(0.075, 0.215, 0.022), g2 = vec3(0.105, 0.285, 0.03);
vec3 gc = mix(g1, g2, band);
gc *= 0.96 + 0.05 * cross;
float n = vns(p * 0.35) * 0.7 + vns(p * 2.3) * 0.3;
gc *= 0.9 + 0.18 * n;
// textura de grama real em duas escalas (quebra a repetição)
float gd1 = texture2D(uGrass, p * 0.3125).r * 2.0 - 1.0;
float gd2 = texture2D(uGrass, p.yx * 0.11 + 0.37).r * 2.0 - 1.0;
gc *= 1.0 + 0.22 * gd1 + 0.10 * gd2;
// gramado gasto perto do gol e da marca do pênalti
float wear = exp(-pow(length((p - vec2(0.0, 2.5)) / vec2(5.0, 3.0)), 2.0)) * 0.35 + exp(-pow(length(p - vec2(0.0, 11.0)) / 1.2, 2.0)) * 0.25;
gc = mix(gc, vec3(0.20, 0.21, 0.07), wear * (0.5 + 0.5 * vns(p * 3.0)));
vec3 outside = vec3(0.075, 0.2, 0.022) * (0.9 + 0.15 * n) * (1.0 + 0.2 * gd1);
vec3 col = mix(outside, gc, inside);
col = mix(col, vec3(0.80, 0.82, 0.80), fieldLines(p) * 0.9);
vec4 diffuseColor = vec4( col, opacity );`);
  };
  mat.customProgramCacheKey = () => 'pitch-v2';
  const m = new THREE.Mesh(geo, mat);
  m.receiveShadow = true;
  return m;
}
