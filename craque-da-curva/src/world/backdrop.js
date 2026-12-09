// Fundo fotográfico do estádio: panorama 360 real ("Stadium 01", Poly Haven, CC0, foto de Sergej Majboroda).
// A faixa das arquibancadas vem em duas metades (3072 px cada, para caber no limite de textura dos celulares)
// e o céu numa terceira imagem. Desenhado "no infinito": acompanha a câmera e fica atrás de tudo.
import * as THREE from 'three';
import panoA from '../assets/photo/pano_a.jpg';
import panoB from '../assets/photo/pano_b.jpg';
import panoSky from '../assets/photo/pano_sky.jpg';
import envJpg from '../assets/photo/env.jpg';

function tex(url) {
  const t = new THREE.TextureLoader().load(url);
  t.colorSpace = THREE.SRGBColorSpace;
  t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; t.magFilter = THREE.LinearFilter;
  t.wrapS = THREE.ClampToEdgeWrapping; t.wrapT = THREE.ClampToEdgeWrapping;
  return t;
}

const VS = `
varying vec3 vDir;
void main() {
  vDir = position;
  vec4 p = projectionMatrix * viewMatrix * vec4(position + cameraPosition, 1.0);
  gl_Position = p.xyww; // sempre no plano mais distante
}`;
const FS = `
uniform sampler2D uA, uB, uSky;
uniform float uYaw, uGain;
varying vec3 vDir;
void main() {
  vec3 d = normalize(vDir);
  float az = atan(d.x, -d.z) + uYaw;
  float el = asin(clamp(d.y, -1.0, 1.0));
  float u = fract(0.25 + az / 6.2831853);
  const float E0 = -0.13963, E1 = 0.66323; // -8 a +38 graus
  float vs = (el - E1) / (1.5707963 - E1), vp = (el - E0) / (E1 - E0);
  vec3 col;
  if (el > E1) {
    col = texture2D(uSky, vec2(u, clamp(vs, 0.004, 0.996))).rgb;
  } else {
    float v = clamp(vp, 0.003, 0.997);
    col = u < 0.5 ? texture2D(uA, vec2(u * 2.0, v)).rgb : texture2D(uB, vec2(u * 2.0 - 1.0, v)).rgb;
  }
  gl_FragColor = vec4(col * uGain, 1.0);
  #include <colorspace_fragment>
}`;

export function createBackdrop() {
  const mat = new THREE.ShaderMaterial({
    vertexShader: VS, fragmentShader: FS,
    uniforms: { uA: { value: tex(panoA) }, uB: { value: tex(panoB) }, uSky: { value: tex(panoSky) }, uYaw: { value: 0 }, uGain: { value: 1.0 } },
    depthWrite: false, toneMapped: false, side: THREE.BackSide,
  });
  const m = new THREE.Mesh(new THREE.SphereGeometry(10, 48, 24), mat);
  m.frustumCulled = false;
  m.renderOrder = 1000;   // desenhado por último entre os opacos: o gramado na frente já descarta esses pixels
  return m;
}

// mapa de ambiente (reflexos na bola, chuteiras, viseiras) a partir da mesma foto
export function photoEnvironment(renderer, done) {
  new THREE.TextureLoader().load(envJpg, (t) => {
    t.mapping = THREE.EquirectangularReflectionMapping;
    t.colorSpace = THREE.SRGBColorSpace;
    const pm = new THREE.PMREMGenerator(renderer);
    const env = pm.fromEquirectangular(t).texture;
    pm.dispose(); t.dispose();
    done(env);
  });
}
