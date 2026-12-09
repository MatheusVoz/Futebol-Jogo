// Renderizador WebGL com tons cinematográficos, sombras e ambiente para reflexos.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

export function createRenderer(canvas, { quality = 'alta' } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: quality === 'alta', powerPreference: 'high-performance', preserveDrawingBuffer: false });
  const maxPR = quality === 'alta' ? 1.6 : quality === 'media' ? 1.1 : 0.85;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxPR));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  renderer.shadowMap.enabled = quality === 'alta';
  renderer.shadowMap.type = THREE.PCFShadowMap;
  return renderer;
}

export function makeEnvironment(renderer) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  pmrem.dispose();
  return env;
}
