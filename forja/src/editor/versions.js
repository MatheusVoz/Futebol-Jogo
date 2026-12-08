// =============================================================================
// editor/versions.js — Histórico de versões do projeto.
// Cada versão é uma cópia completa guardada ao lado do projeto (id "<projeto>--v<data>").
// Uma versão automática é criada ao abrir o projeto (no máximo a cada 30 min).
// =============================================================================
import { storage } from './native.js';

const MAX_AUTO = 6;
const MAX_MANUAL = 10;
const AUTO_GAP = 30 * 60 * 1000;

export async function listVersions(pid) {
  const all = await storage.listAll();
  return all.filter((m) => m.of === pid).sort((a, b) => b.updatedAt - a.updatedAt);
}

export async function saveVersion(project, label = '', auto = false) {
  const now = Date.now();
  const id = `${project.id}--v${now.toString(36)}`;
  const meta = {
    id, of: project.id, name: project.name, label: label || (auto ? 'Automática' : 'Versão'), auto: !!auto,
    updatedAt: now, savedAt: project.updatedAt || now, scenes: project.scenes.length, objects: project.objectOrder.length,
    size: 0, orientation: project.settings.orientation,
  };
  // vídeos não são copiados: a versão aponta para o vídeo guardado do projeto
  const images = {};
  for (const [iid, im] of Object.entries(project.images)) images[iid] = im.video && im.video.startsWith('data:') ? { ...im, video: '@part:' + project.id + '__' + iid } : im;
  const json = JSON.stringify({ ...project, images });
  meta.size = json.length;
  await storage.saveRaw(id, json, meta);
  await prune(project.id);
  return meta;
}

/** Versão automática ao abrir, se a última for antiga e o projeto mudou desde então. */
export async function autoVersion(project) {
  try {
    const list = await listVersions(project.id);
    const last = list.find((v) => v.auto);
    if (last && Date.now() - last.updatedAt < AUTO_GAP) return;
    if (list.length && list[0].savedAt === project.updatedAt) return;
    await saveVersion(project, 'Ao abrir', true);
  } catch (e) { /* sem espaço: segue sem versão */ }
}

export async function loadVersion(vid) {
  const p = await storage.load(vid);
  if (p) for (const im of Object.values(p.images || {})) {
    if (typeof im.video === 'string' && im.video.startsWith('@part:')) im.video = (await storage.partVideo(im.video.slice(6))) || null;
    if (!im.video) delete im.video;
  }
  return p;
}

export async function deleteVersion(vid) { await storage.remove(vid); }

export async function deleteAllVersions(pid) {
  for (const v of await listVersions(pid)) await storage.remove(v.id);
}

async function prune(pid) {
  const list = await listVersions(pid);
  const autos = list.filter((v) => v.auto), manual = list.filter((v) => !v.auto);
  for (const v of autos.slice(MAX_AUTO)) await storage.remove(v.id);
  for (const v of manual.slice(MAX_MANUAL)) await storage.remove(v.id);
}
