// Beira do campo: bancos de reservas (com os reservas sentados) e gandulas atrás das placas de LED.
// Os bonecos são "assados" numa malha comum (sem esqueleto): custam quase nada por quadro.
import * as THREE from 'three';
import { Player } from '../chars/player.js';
import * as Poses from '../chars/poses.js';

const SKINS = ['#f1c7a5', '#e3b08a', '#c68a5a', '#a8754e', '#8a5a3a', '#6b4226'];
const HAIRS = ['curto', 'raspado', 'topete', 'blackpower', 'cacheado', 'careca'];
const HAIR_C = ['#1a120c', '#2b1b10', '#4a2c18', '#7a4a22', '#111111'];

function lookOf(i, kit) {
  return {
    skin: SKINS[(i * 5 + 1) % SKINS.length], hair: HAIRS[(i * 7 + 2) % HAIRS.length], hairColor: HAIR_C[(i * 3) % HAIR_C.length],
    beard: i % 4 === 1 ? 'barba' : 'nenhuma', iris: '#3b2414', kit, boots: '#111111', gloves: null, number: '', name: '', crest: null, sponsor: '', cosmetics: {},
  };
}
const BALLBOY_KIT = { shirt: '#c6f432', shirt2: '#c6f432', trim: '#1b2433', shorts: '#1b2433', shortsTrim: '#1b2433', socks: '#1b2433', socksTrim: '#c6f432', pattern: 'liso', text: '#1b2433' };
const jacketKit = (t) => ({ shirt: '#1b2433', shirt2: t.shirt, trim: t.shirt, shorts: t.shorts, shortsTrim: t.trim, socks: t.socks, socksTrim: t.socksTrim, pattern: 'ombros', text: '#ffffff' });

function sitPose() {
  const p = Poses.neutral();
  p.root.y = -0.43; p.root.z = -0.08;
  p.legL.swing = p.legR.swing = 1.45; p.legL.knee = p.legR.knee = 1.5; p.legL.spread = p.legR.spread = 0.1;
  p.spine[0] = -0.08; p.chest[0] = 0.12; p.head[0] = 0.05;
  p.armL.fwd = p.armR.fwd = 0.75; p.armL.elbow = p.armR.elbow = 0.7; p.armL.raise = p.armR.raise = 0.18;
  return p;
}
function holdPose() {
  const p = Poses.idlePose(0.7, Poses.neutral(), 1);
  p.armL.fwd = p.armR.fwd = 0.85; p.armL.elbow = p.armR.elbow = 1.05; p.armL.raise = p.armR.raise = 0.25;
  return p;
}
function crouchPose() {
  const p = Poses.neutral();
  p.root.y = -0.42; p.legL.swing = p.legR.swing = 1.2; p.legL.knee = p.legR.knee = 2.2; p.legL.foot = p.legR.foot = -0.9; p.legL.spread = p.legR.spread = 0.2;
  p.spine[0] = 0.35; p.armL.fwd = p.armR.fwd = 0.9; p.armL.elbow = p.armR.elbow = 0.6;
  return p;
}

export class Sideline {
  constructor(scene, quality = 'alta') {
    this.group = new THREE.Group();
    this.group.name = 'sideline';
    scene.add(this.group);
    this.figs = [];
    this.tmp = null;
    const lite = quality === 'baixa';
    // bancos: lado esquerdo, perto da grande área (aparecem nas jogadas e nas comemorações)
    this.benches = [{ z: 17, team: 'me' }, { z: 27, team: 'opp' }].slice(0, lite ? 1 : 2);
    for (const b of this.benches) this._dugout(-40.6, b.z);
    // gandulas: atrás do gol e nas laterais
    this.ballBoys = [[-17, -5.6, 0, 'hold'], [19, -5.6, 0, 'crouch'], [-39.0, 6, Math.PI / 2, 'hold'], [39.0, 9, -Math.PI / 2, 'crouch'], [39.0, 34, -Math.PI / 2, 'hold']].slice(0, lite ? 3 : 5);
  }
  _dugout(x, z) {
    const g = new THREE.Group();
    const dark = new THREE.MeshLambertMaterial({ color: 0x1c2330 });
    const glass = new THREE.MeshLambertMaterial({ color: 0xbfd7ea, transparent: true, opacity: 0.32, depthWrite: false });
    const L = 6.6, D = 1.9, H = 2.15;
    const floor = new THREE.Mesh(new THREE.BoxGeometry(D, 0.12, L), dark); floor.position.set(0, 0.06, 0);
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.12, H, L), dark); back.position.set(-D / 2, H / 2, 0);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(D + 0.3, 0.06, L + 0.1), glass); roof.position.set(0.1, H, 0); roof.rotation.z = -0.12;
    const s1 = new THREE.Mesh(new THREE.BoxGeometry(D, H, 0.05), glass); s1.position.set(0, H / 2, L / 2);
    const s2 = s1.clone(); s2.position.z = -L / 2;
    const frame = new THREE.MeshLambertMaterial({ color: 0xd9dde3 });
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, L + 0.1), frame); rail.position.set(D / 2 + 0.1, H - 0.1, 0);
    g.add(floor, back, roof, s1, s2, rail);
    // cadeiras (concha) em fila
    this.seatMat = this.seatMat || new THREE.MeshLambertMaterial({ color: 0x2563eb });
    const seatGeo = new THREE.BoxGeometry(0.46, 0.08, 0.46), backGeo = new THREE.BoxGeometry(0.08, 0.55, 0.46);
    for (let i = 0; i < 9; i++) {
      const zz = -L / 2 + 0.45 + i * 0.71;
      const st = new THREE.Mesh(seatGeo, this.seatMat); st.position.set(-0.45, 0.5, zz);
      const sb = new THREE.Mesh(backGeo, this.seatMat); sb.position.set(-0.7, 0.8, zz);
      g.add(st, sb);
    }
    g.position.set(x, 0, z);
    g.traverse((o) => { o.updateMatrix(); o.matrixAutoUpdate = false; });
    g.updateMatrixWorld(true);
    this.group.add(g);
  }
  // assa um boneco posado numa malha estática
  _bake(look, pose) {
    if (!this.tmp) this.tmp = new Player(look, { lod: 1, shadow: false });
    const P = this.tmp;
    P.setLook(look);
    P.root.position.set(0, 0, 0); P.root.rotation.set(0, 0, 0);
    P.setPose(pose);
    P.root.updateMatrixWorld(true);
    const m = P.mesh, src = m.geometry, pos = src.attributes.position;
    const out = new Float32Array(pos.count * 3), v = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) { v.fromBufferAttribute(pos, i); m.applyBoneTransform(i, v); out[i * 3] = v.x; out[i * 3 + 1] = v.y; out[i * 3 + 2] = v.z; }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(out, 3));
    geo.setAttribute('uv', src.attributes.uv.clone());
    geo.setAttribute('color', src.attributes.color.clone());
    geo.setIndex(src.index.clone());
    geo.computeVertexNormals();
    const c = document.createElement('canvas'); c.width = c.height = 256; c.getContext('2d').drawImage(P.canvas, 0, 0);
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
    const mesh = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ map: tex, vertexColors: true }));
    return mesh;
  }
  _clear() {
    for (const f of this.figs) { this.group.remove(f); f.geometry.dispose(); f.material.map.dispose(); f.material.dispose(); }
    this.figs = [];
  }
  _place(mesh, x, z, yaw) {
    mesh.position.set(x, 0, z); mesh.rotation.y = yaw;
    mesh.matrixAutoUpdate = false; mesh.updateMatrix();
    this.group.add(mesh); this.figs.push(mesh);
  }
  // troca as cores conforme os dois times da partida
  setTeams(me, opp) {
    const key = (me && me.id) + '|' + (opp && opp.id);
    if (this.key === key) return;
    this.key = key;
    this._clear();
    if (this.seatMat && me) this.seatMat.color.set(me.shirt === '#ffffff' ? me.trim : me.shirt);
    let n = 0;
    this.benches.forEach((b) => {
      const t = b.team === 'me' ? me : opp;
      if (!t) return;
      const kit = jacketKit(t);
      for (let i = 0; i < 3; i++) {
        const mesh = this._bake(lookOf(n++, kit), sitPose());
        this._place(mesh, -40.6 - 0.32, b.z - 2.1 + i * 1.42 + (i === 2 ? 0.7 : 0), Math.PI / 2);
      }
      // auxiliar em pé na frente do banco
      const st = this._bake(lookOf(n++, kit), Poses.idlePose(1.3, Poses.neutral(), 2));
      this._place(st, -38.9, b.z + 1.6, Math.PI / 2 + 0.3);
    });
    for (const [x, z, yaw, kind] of this.ballBoys) {
      const mesh = this._bake(lookOf(n++, BALLBOY_KIT), kind === 'hold' ? holdPose() : crouchPose());
      // bola na mão de quem está em pé
      if (kind === 'hold') {
        const ball = new THREE.Mesh(this.ballGeo || (this.ballGeo = new THREE.IcosahedronGeometry(0.11, 1)), this.ballMat || (this.ballMat = new THREE.MeshLambertMaterial({ color: 0xf5f5f5 })));
        ball.position.set(0, 1.0, 0.38); mesh.add(ball); ball.updateMatrix();
      }
      this._place(mesh, x, z, yaw);
    }
  }
}
