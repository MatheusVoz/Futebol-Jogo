// Visualizador de personagens (apenas para testes/screenshots): dist/viewer.html?pose=idle&cam=front
import * as THREE from 'three';
import { createRenderer, makeEnvironment } from './engine/renderer.js';
import { Player } from './chars/player.js';
import * as Poses from './chars/poses.js';

const q = new URLSearchParams(location.search);
const canvas = document.getElementById('gl');
const renderer = createRenderer(canvas);
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x3a4a5a);
scene.environment = makeEnvironment(renderer);
scene.environmentIntensity = 0.5;
const sun = new THREE.DirectionalLight(0xfff4e0, 2.6);
sun.position.set(3, 6, 4); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -3, right: 3, top: 3, bottom: -1, near: 0.5, far: 20 });
scene.add(sun, new THREE.HemisphereLight(0xbfd8ff, 0x3a5a2a, 0.8));
const ground = new THREE.Mesh(new THREE.PlaneGeometry(20, 20), new THREE.MeshStandardMaterial({ color: 0x3f8f3a, roughness: 0.9 }));
ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);

const kits = [
  { shirt: '#f2c14e', shirt2: '#f2c14e', trim: '#1b5e20', shorts: '#1b5e20', socks: '#f2c14e', socksTrim: '#1b5e20', pattern: 'liso', text: '#1b5e20' },
  { shirt: '#111111', shirt2: '#9be15d', trim: '#9be15d', shorts: '#111111', socks: '#111111', socksTrim: '#9be15d', pattern: 'listras', text: '#ffffff' },
  { shirt: '#c1121f', shirt2: '#111111', trim: '#ffffff', shorts: '#ffffff', socks: '#c1121f', socksTrim: '#ffffff', pattern: 'faixa', text: '#ffffff' },
  { shirt: '#ffffff', shirt2: '#1d4ed8', trim: '#1d4ed8', shorts: '#1d4ed8', socks: '#ffffff', socksTrim: '#1d4ed8', pattern: 'aros', text: '#1d4ed8' },
];
const looks = [
  { skin: '#c68a5a', hair: 'curto', hairColor: '#1c120c', beard: 'nenhuma', iris: '#3b2414', kit: kits[1], boots: '#22d3ee', number: 8, name: 'Kovac', sponsor: 'VOLTA' },
  { skin: '#7a4a2a', hair: 'blackpower', hairColor: '#0e0a08', beard: 'cavanhaque', iris: '#2a1a0e', kit: kits[0], boots: '#f97316', number: 10, name: 'Silva', sponsor: 'NOVA' },
  { skin: '#f1c7a5', hair: 'topete', hairColor: '#c99a4a', beard: 'barba', iris: '#3a6ea5', kit: kits[2], boots: '#111111', number: 7, name: 'Lind', sponsor: 'RAIO', cosmetics: { mask: 'oculos' } },
  { skin: '#a8754e', hair: 'moicano', hairColor: '#2b1b10', beard: 'nenhuma', iris: '#4a2e1a', kit: kits[3], boots: '#e11d48', number: 9, name: 'Moreno', sponsor: 'ARCO', cosmetics: { hat: 'bone' } },
];
const players = looks.map((l, i) => {
  const p = new Player(l, { lod: q.get('lod') ? +q.get('lod') : 0 });
  p.root.position.x = (i - 1.5) * 0.9;
  scene.add(p.root);
  return p;
});
const pose = q.get('pose') || 'idle';
const t = +(q.get('t') || 0.3);
for (const [i, p] of players.entries()) {
  let ps;
  if (pose === 'idle') ps = Poses.idlePose(t + i);
  else if (pose === 'run') ps = Poses.runPose(t * 6 + i, 1);
  else if (pose === 'kick') ps = Poses.kickPose(t);
  else if (pose === 'keeper') ps = Poses.keeperReady(t);
  else if (pose === 'dive') ps = Poses.keeperDive(t, 1, 0.8);
  else if (pose === 'wall') ps = Poses.wallPose(0, t);
  else if (pose === 'jump') ps = Poses.wallPose(0.5, t);
  else if (pose === 'celebrate') ps = Poses.celebratePose(i, t);
  else if (pose === 'sad') ps = Poses.sadPose(t);
  else if (pose === 'tackle') ps = Poses.tacklePose(t);
  else ps = Poses.neutral();
  p.setPose(ps);
}
const camMode = q.get('cam') || 'front';
const camera = new THREE.PerspectiveCamera(30, 1, 0.05, 100);
if (camMode === 'front') { camera.position.set(0, 1.2, 5.2); camera.lookAt(0, 0.95, 0); }
else if (camMode === 'back') { camera.position.set(0, 1.3, -5.2); camera.lookAt(0, 0.95, 0); }
else if (camMode === 'side') { camera.position.set(5.5, 1.2, 0.5); camera.lookAt(0, 0.95, 0); }
else if (camMode === 'face') { camera.fov = 20; camera.position.set(players[0].root.position.x + 0.15, 1.7, 1.2); camera.lookAt(players[0].root.position.x, 1.66, 0); }
else if (camMode === 'face2') { camera.fov = 20; camera.position.set(-0.45 + 0.35, 1.68, 1.4); camera.lookAt(-0.45, 1.66, 0); }
function resize() {
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
}
resize();
renderer.render(scene, camera);
window.__ready = true;
