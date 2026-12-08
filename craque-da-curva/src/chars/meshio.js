// Lê os binários gerados por tools/gen_models.mjs e cria BufferGeometry.
import * as THREE from 'three';

export function parseMesh(u8, offset = 0) {
  const dv = new DataView(u8.buffer, u8.byteOffset + offset);
  const n = dv.getUint32(4, true), ni = dv.getUint32(8, true), flags = dv.getUint32(12, true);
  const skinned = !!(flags & 1), big = !!(flags & 2), hasRegion = !!(flags & 4);
  const bmin = [0, 1, 2].map((a) => dv.getFloat32(16 + a * 4, true));
  const bmax = [0, 1, 2].map((a) => dv.getFloat32(28 + a * 4, true));
  let o = 48;
  const pos = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) for (let a = 0; a < 3; a++) pos[i * 3 + a] = bmin[a] + (dv.getUint16(o + (i * 3 + a) * 2, true) / 65535) * (bmax[a] - bmin[a]);
  o += n * 6; o += (4 - (o % 4)) % 4;
  const nor = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) for (let a = 0; a < 3; a++) nor[i * 3 + a] = dv.getInt8(o + i * 4 + a) / 127;
  o += n * 4;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  const base = u8.byteOffset + offset;
  if (skinned) {
    g.setAttribute('skinIndex', new THREE.Uint8BufferAttribute(new Uint8Array(u8.buffer, base + o, n * 4).slice(), 4));
    o += n * 4;
    g.setAttribute('skinWeight', new THREE.Uint8BufferAttribute(new Uint8Array(u8.buffer, base + o, n * 4).slice(), 4, true));
    o += n * 4;
  }
  if (hasRegion) {
    g.setAttribute('region', new THREE.Uint8BufferAttribute(new Uint8Array(u8.buffer, base + o, n).slice(), 1));
    o += Math.ceil(n / 4) * 4;
  }
  const idx = big ? new Uint32Array(u8.buffer.slice(base + o, base + o + ni * 4)) : new Uint16Array(u8.buffer.slice(base + o, base + o + ni * 2));
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  g.computeBoundingSphere();
  return g;
}

export function parsePack(u8) {
  const dv = new DataView(u8.buffer, u8.byteOffset);
  const count = dv.getUint32(0, true);
  const out = [];
  let o = 4;
  for (let i = 0; i < count; i++) {
    const len = dv.getUint32(o, true); o += 4;
    out.push(parseMesh(u8, o));
    o += len; o += (4 - (len % 4)) % 4;
  }
  return out;
}
