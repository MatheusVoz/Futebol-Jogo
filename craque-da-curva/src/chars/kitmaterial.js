// Material dos jogadores: pinta cada região (pele, camisa, calção, meião, chuteira...) com as cores
// do uniforme, aplica padrões (listras, faixas) e decalques (escudo, patrocinador, nome e número).
import * as THREE from 'three';
import { REGION, SLEEVE_CUT_L, SHORTS_CUT_L, SOCK_TOP_L, THIGH_DIR_L, SHIN_DIR_L, ARM_DIR_L, COLLAR } from './skeleton.js';

const v3 = (a) => `vec3(${a.map((x) => x.toFixed(5)).join(', ')})`;

export const PATTERNS = { liso: 0, listras: 1, aros: 2, faixa: 3, metades: 4, risca: 5, ombros: 6, xadrez: 7 };

export function makeKitMaterial() {
  const cols = [];
  for (let i = 0; i < 12; i++) cols.push(new THREE.Color(0xffffff));
  const uniforms = {
    uCol: { value: cols },
    uShirt2: { value: new THREE.Color(0xffffff) },
    uPattern: { value: 0 },
    uDecal: { value: null },
    uHasDecal: { value: 0 },
    uRim: { value: new THREE.Color(0x9fc8ff) },
    uRimStrength: { value: 0.22 },
  };
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.7, metalness: 0.0 });
  mat.userData.uniforms = uniforms;
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float region;\nflat varying float vRegion;\nvarying vec3 vRest;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvRegion = region;\nvRest = position;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
uniform vec3 uCol[12];
uniform vec3 uShirt2;
uniform int uPattern;
uniform sampler2D uDecal;
uniform float uHasDecal;
uniform vec3 uRim;
uniform float uRimStrength;
flat varying float vRegion;
varying vec3 vRest;
const vec3 SLV_P = ${v3(SLEEVE_CUT_L)}; const vec3 SLV_D = ${v3(ARM_DIR_L)};
const vec3 SHT_P = ${v3(SHORTS_CUT_L)}; const vec3 SHT_D = ${v3(THIGH_DIR_L)};
const vec3 SCK_P = ${v3(SOCK_TOP_L)}; const vec3 SCK_D = ${v3(SHIN_DIR_L)};
const vec3 COL_A = ${v3(COLLAR.a)}; const vec3 COL_B = ${v3(COLLAR.b)};
float segDist(vec3 p, vec3 a, vec3 b) { vec3 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0); return length(pa - ba * h); }
float aaBand(float v, float a, float b) { float f = fwidth(v) * 0.8 + 1e-5; return smoothstep(a - f, a + f, v) * (1.0 - smoothstep(b - f, b + f, v)); }
float stripe(float v, float duty) { float f = fwidth(v) + 1e-4; float x = fract(v); return smoothstep(duty - f, duty + f, x) * (1.0 - smoothstep(1.0 - f, 1.0, x)); }
`)
      .replace('vec4 diffuseColor = vec4( diffuse, opacity );', `
int rg = int(vRegion + 0.5);
vec3 kc = uCol[0];
float rough = 0.55;
vec3 Pm = vec3(abs(vRest.x), vRest.y, vRest.z);
if (rg == ${REGION.skin}) {
  // rosto pintado: sobrancelhas, lábios, leve rubor
  if (vRest.y > 1.58 && vRest.z > 0.05) {
    float X = Pm.x, Y = vRest.y;
    float yb = 1.7158 + 0.0062 * sin(3.14159 * clamp((X - 0.011) / 0.046, 0.0, 1.0)) - 0.002 * clamp((X - 0.04) / 0.02, 0.0, 1.0);
    float th = mix(0.0042, 0.0022, clamp((X - 0.012) / 0.045, 0.0, 1.0));
    float bw = aaBand(Y - yb, -th, th) * aaBand(X, 0.0125, 0.058) * step(0.075, vRest.z);
    kc = mix(kc, uCol[10], bw * 0.92);
    float up = length((vec2(X, Y) - vec2(0.0, 1.6272)) / vec2(0.0195, 0.0046));
    float lo = length((vec2(X, Y) - vec2(0.0, 1.6172)) / vec2(0.0175, 0.0056));
    float lip = (1.0 - smoothstep(0.85, 1.05, min(up, lo))) * step(0.085, vRest.z);
    kc = mix(kc, uCol[0] * vec3(0.78, 0.52, 0.5), lip * 0.85);
    float line = aaBand(Y, 1.6217, 1.6229) * (1.0 - smoothstep(0.016, 0.02, X)) * step(0.085, vRest.z);
    kc = mix(kc, uCol[0] * vec3(0.35, 0.2, 0.18), line);
    float cheek = 1.0 - smoothstep(0.0, 0.022, length(vec2(X - 0.048, Y - 1.662)));
    kc = mix(kc, kc * vec3(1.05, 0.88, 0.86), cheek * 0.35);
  }
}
else if (rg == ${REGION.hands}) { kc = uCol[1]; rough = 0.6; }
else if (rg == ${REGION.shirt}) {
  kc = uCol[2]; rough = 0.78;
  float m = 0.0;
  if (uPattern == 1) m = stripe(vRest.x / 0.09 + 0.25, 0.5);
  else if (uPattern == 2) m = stripe(vRest.y / 0.11 + 0.1, 0.5);
  else if (uPattern == 3) { float d = vRest.x * (vRest.z > 0.0 ? 1.0 : -1.0) + (vRest.y - 1.2) * 0.9; m = 1.0 - smoothstep(0.045, 0.05, abs(d)); }
  else if (uPattern == 4) m = smoothstep(-0.002, 0.002, vRest.x);
  else if (uPattern == 5) m = stripe(vRest.x / 0.045, 0.82);
  else if (uPattern == 6) m = smoothstep(1.355, 1.36, vRest.y) + smoothstep(0.255, 0.26, abs(vRest.x));
  else if (uPattern == 7) m = mod(floor(vRest.x / 0.06) + floor(vRest.y / 0.06), 2.0);
  kc = mix(kc, uShirt2, clamp(m, 0.0, 1.0));
  if (uHasDecal > 0.5 && abs(vRest.x) < 0.17 && vRest.y > 0.98 && vRest.y < 1.46) {
    vec2 uv;
    if (vRest.z > 0.0) uv = vec2((vRest.x + 0.17) / 0.34 * 0.5, (vRest.y - 0.98) / 0.48);
    else uv = vec2(0.5 + (0.17 - vRest.x) / 0.34 * 0.5, (vRest.y - 0.98) / 0.48);
    vec4 dc = texture2D(uDecal, uv);
    float side = smoothstep(0.02, 0.05, abs(vRest.z));
    kc = mix(kc, dc.rgb, dc.a * side);
  }
  // gola e punhos
  float sl = dot(Pm - SLV_P, SLV_D);
  float cuff = aaBand(sl, -0.016, 0.03) * (1.0 - step(0.12, length(Pm - SLV_P)));
  float col = (1.0 - smoothstep(0.079, 0.081, segDist(vRest, COL_A, COL_B))) * step(1.38, vRest.y);
  kc = mix(kc, uCol[3], max(cuff, col));
}
else if (rg == ${REGION.shorts}) {
  kc = uCol[4]; rough = 0.65;
  float hem = aaBand(dot(Pm - SHT_P, SHT_D), -0.014, 0.03) * (1.0 - step(0.16, length(Pm - SHT_P)));
  float side = aaBand(Pm.x, 0.152, 0.17) * step(0.7, vRest.y) * (1.0 - step(0.035, abs(vRest.z)));
  kc = mix(kc, uCol[5], max(hem, side));
}
else if (rg == ${REGION.socks}) {
  kc = uCol[6]; rough = 0.85;
  float t = dot(Pm - SCK_P, SCK_D);
  float band = max(aaBand(t, -0.01, 0.013), aaBand(t, 0.021, 0.029));
  kc = mix(kc, uCol[7], band);
}
else if (rg == ${REGION.boots}) { kc = uCol[8]; rough = 0.32; if (vRest.y < 0.075 && vRest.y > 0.03 && fract(vRest.z * 22.0) < 0.18 && vRest.z > -0.02) kc = mix(kc, uCol[9], 0.85); }
else if (rg == ${REGION.sole}) { kc = uCol[9]; rough = 0.5; }
vec4 diffuseColor = vec4( kc, opacity );`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = rough;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
float rimF = pow(1.0 - saturate(dot(normal, normalize(vViewPosition))), 3.0);
totalEmissiveRadiance += uRim * rimF * uRimStrength;`);
  };
  mat.customProgramCacheKey = () => 'kitmat-v2';
  return mat;
}

// Atualiza as cores do material. kit: { shirt, shirt2, trim, shorts, shortsTrim, socks, socksTrim, pattern }
export function applyKit(mat, { skin, hands, kit, boots, sole, hairColor }) {
  const c = mat.userData.uniforms.uCol.value;
  c[0].set(skin);
  c[1].set(hands || skin);
  c[2].set(kit.shirt);
  c[3].set(kit.trim);
  c[4].set(kit.shorts);
  c[5].set(kit.shortsTrim || kit.trim);
  c[6].set(kit.socks);
  c[7].set(kit.socksTrim || kit.trim);
  c[8].set(boots || '#111111');
  c[9].set(sole || '#f2f2f2');
  c[10].set(new THREE.Color(hairColor || '#2a1a10').multiplyScalar(0.75));
  mat.userData.uniforms.uShirt2.value.set(kit.shirt2 || kit.shirt);
  mat.userData.uniforms.uPattern.value = PATTERNS[kit.pattern] ?? 0;
}
