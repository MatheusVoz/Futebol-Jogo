// Miniaturas 3D reais dos itens (renderizadas com o próprio motor do jogo) para a loja e o perfil.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { Player } from '../chars/player.js';
import { Ball } from '../world/ball.js';

const cache = new Map();
let R = null;

function setup() {
  if (R) return R;
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = 192;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1); renderer.setSize(192, 192, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.1;
  const scene = new THREE.Scene();
  const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; pm.dispose();
  scene.environmentIntensity = 0.6;
  const key = new THREE.DirectionalLight(0xffffff, 2.4); key.position.set(1.5, 3, 2.5);
  const rim = new THREE.DirectionalLight(0x9be15d, 1.2); rim.position.set(-2, 1.5, -2);
  scene.add(key, rim, new THREE.HemisphereLight(0xffffff, 0x335533, 0.7));
  const camera = new THREE.PerspectiveCamera(30, 1, 0.01, 20);
  R = { renderer, scene, camera, canvas, player: null, ball: null };
  return R;
}

function shoot(look, framing) {
  const r = setup();
  if (!r.player) { r.player = new Player(look, { lod: 0, shadow: false }); r.scene.add(r.player.root); } else r.player.setLook(look);
  r.player.root.visible = true; if (r.ball) r.ball.mesh.visible = false;
  r.player.setPose(r.player.pose);
  const f = framing === 'feet' ? { pos: [0.55, 0.32, 0.75], look: [0.02, 0.08, 0.06], fov: 30 } : framing === 'face' ? { pos: [0.22, 1.73, 0.62], look: [0, 1.7, 0], fov: 28 } : { pos: [0.26, 1.8, 0.7], look: [0, 1.74, 0], fov: 32 };
  r.camera.fov = f.fov; r.camera.updateProjectionMatrix();
  r.camera.position.set(...f.pos); r.camera.lookAt(...f.look);
  r.renderer.render(r.scene, r.camera);
  return r.canvas.toDataURL('image/png');
}
function shootBall(skin) {
  const r = setup();
  if (!r.ball) { r.ball = new Ball(skin); r.scene.add(r.ball.mesh); } else r.ball.setSkin(skin);
  r.ball.mesh.visible = true; if (r.player) r.player.root.visible = false;
  r.ball.mesh.position.set(0, 0, 0); r.ball.mesh.rotation.set(0.4, 0.6, 0);
  r.camera.fov = 30; r.camera.updateProjectionMatrix(); r.camera.position.set(0.18, 0.12, 0.42); r.camera.lookAt(0, 0, 0);
  r.renderer.render(r.scene, r.camera);
  return r.canvas.toDataURL('image/png');
}
function trailThumb(color) {
  const c = document.createElement('canvas'); c.width = c.height = 192;
  const g = c.getContext('2d');
  g.lineCap = 'round';
  for (const [w, a] of [[26, 0.18], [14, 0.5], [6, 1]]) { g.strokeStyle = color; g.globalAlpha = a; g.lineWidth = w; g.beginPath(); g.moveTo(30, 165); g.bezierCurveTo(10, 60, 150, 110, 150, 40); g.stroke(); }
  g.globalAlpha = 1;
  g.fillStyle = '#fff'; g.beginPath(); g.arc(150, 40, 16, 0, 7); g.fill(); g.strokeStyle = '#111'; g.lineWidth = 2; g.stroke();
  g.fillStyle = '#111'; g.beginPath(); for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + i * 1.2566; g.lineTo(150 + Math.cos(a) * 6, 40 + Math.sin(a) * 6); } g.fill();
  return c.toDataURL();
}

// kind: 'hat' | 'mask' | 'boots' | 'ball' | 'trail' | 'hair' | 'beard'
export function thumb(kind, id, baseLook, extra = {}) {
  const k = `${kind}|${id}|${extra.key || ''}`;
  if (cache.has(k)) return cache.get(k);
  let url;
  const look = { ...baseLook, cosmetics: { ...(baseLook.cosmetics || {}) } };
  if (kind === 'hat') { look.cosmetics = { hat: id, mask: 'nenhuma' }; url = shoot(look, 'head'); }
  else if (kind === 'mask') { look.cosmetics = { hat: 'nenhum', mask: id }; url = shoot(look, 'face'); }
  else if (kind === 'boots') { look.boots = extra.color; url = shoot(look, 'feet'); }
  else if (kind === 'ball') url = shootBall(id);
  else if (kind === 'trail') url = trailThumb(extra.color);
  else if (kind === 'hair') { look.hair = id; look.cosmetics = {}; url = shoot(look, 'head'); }
  else if (kind === 'beard') { look.beard = id; look.cosmetics = {}; url = shoot(look, 'face'); }
  cache.set(k, url);
  return url;
}
export function clearThumbs(prefix) { for (const k of [...cache.keys()]) if (!prefix || k.startsWith(prefix)) cache.delete(k); }
// gera em lotes (sem travar a interface)
export function thumbAsync(kind, id, look, extra, img) {
  const k = `${kind}|${id}|${extra.key || ''}`;
  if (cache.has(k)) { img.src = cache.get(k); return; }
  queue.push(() => { img.src = thumb(kind, id, look, extra); });
  if (!running) pump();
}
const queue = []; let running = false;
function pump() {
  running = true;
  const job = queue.shift();
  if (!job) { running = false; return; }
  job();
  setTimeout(pump, 0);
}
