// =============================================================================
// core/project.js — Modelo de dados do projeto (formato .forja).
//
// project = {
//   format:'forja', version, id, name, author, createdAt, updatedAt,
//   settings: { width, height, orientation, pixelArt, startScene, packageId, versionName, versionCode, icon, iconBg, touch },
//   images:  { [id]: { id, name, w, h, anims:[{ name, fps, loop, frames:[dataURL] }] } },
//   sounds:  { [id]: { id, name, kind:'sfx'|'music', synth?, song?, data? } },
//   objects: { [id]: { id, name, kind, image, w, h, props, behaviors:[], vars:[], collision } },
//   objectOrder: [id], globals: [{ name, value, persist }],
//   scenes: [{ id, name, width, height, bgColor, background, layers, instances, events, grid }]
// }
// Coordenadas das instâncias: x,y = CENTRO; w,h = tamanho exibido; angle em graus.
// =============================================================================
import { uid, uniqueName, clone } from './util.js';

export const FORMAT_VERSION = 1;

export const RESOLUTIONS = {
  landscape: [
    { id: 'pixel', label: 'Pixel (480×270)', w: 480, h: 270 },
    { id: 'media', label: 'Média (640×360)', w: 640, h: 360 },
    { id: 'hd', label: 'HD (960×540)', w: 960, h: 540 },
  ],
  portrait: [
    { id: 'pixel', label: 'Pixel (270×480)', w: 270, h: 480 },
    { id: 'media', label: 'Média (360×640)', w: 360, h: 640 },
    { id: 'hd', label: 'HD (540×960)', w: 540, h: 960 },
  ],
};

export const OBJECT_KINDS = {
  sprite: { label: 'Sprite', desc: 'Imagem com animações' },
  text: { label: 'Texto', desc: 'Texto na tela (pontos, mensagens)' },
  shape: { label: 'Forma', desc: 'Retângulo ou círculo colorido' },
  tiled: { label: 'Fundo repetido', desc: 'Imagem que se repete (chão, parede, céu)' },
  joystick: { label: 'Analógico', desc: 'Controle analógico na tela' },
  button: { label: 'Botão', desc: 'Botão de toque na tela' },
  bar: { label: 'Barra', desc: 'Barra de vida / progresso' },
};

export function slugPackage(name) {
  const s = String(name || 'meujogo').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');
  const base = /^[a-z]/.test(s) ? s : 'jogo' + s;
  return 'com.forja.' + base.slice(0, 24) + Math.floor(Math.random() * 900 + 100);
}

export function defaultLayers() {
  return [
    { id: 'fundo', name: 'Fundo', parallax: 1, hud: false, visible: true, locked: false },
    { id: 'principal', name: 'Principal', parallax: 1, hud: false, visible: true, locked: false },
    { id: 'hud', name: 'Interface', parallax: 0, hud: true, visible: true, locked: false },
  ];
}

export function newScene(project, name = 'Cena') {
  const s = project.settings;
  return {
    id: uid('sc'),
    name: uniqueName(name, project.scenes.map((x) => x.name)),
    width: s.width * 2,
    height: s.height,
    bgColor: '#5fb8ff',
    background: { image: null, mode: 'cover', parallax: 0.2 },
    layers: defaultLayers(),
    instances: [],
    events: [],
    grid: 16,
  };
}

export function newProject({ name = 'Meu Jogo', orientation = 'landscape', resolution = 'media' } = {}) {
  const res = RESOLUTIONS[orientation].find((r) => r.id === resolution) || RESOLUTIONS[orientation][1];
  const now = Date.now();
  const p = {
    format: 'forja',
    version: FORMAT_VERSION,
    id: uid('pj'),
    name,
    author: '',
    createdAt: now,
    updatedAt: now,
    settings: {
      width: res.w,
      height: res.h,
      orientation,
      pixelArt: true,
      artStyle: 'pixel',
      startScene: null,
      packageId: slugPackage(name),
      versionName: '1.0',
      versionCode: 1,
      icon: null,
      iconBg: '#ff8a3d',
      touch: 'auto',
      letterbox: '#000000',
    },
    images: {},
    sounds: {},
    objects: {},
    objectOrder: [],
    globals: [],
    scenes: [],
  };
  const sc = newScene(p, 'Fase 1');
  p.scenes.push(sc);
  p.settings.startScene = sc.id;
  return p;
}

/** Garante campos que versões antigas não tinham. */
export function normalizeProject(p) {
  p.settings = Object.assign(newProject().settings, p.settings || {});
  p.images = p.images || {};
  p.sounds = p.sounds || {};
  p.objects = p.objects || {};
  p.globals = p.globals || [];
  p.globalEvents = p.globalEvents || [];
  p.scenes = p.scenes || [];
  p.objectOrder = (p.objectOrder || Object.keys(p.objects)).filter((id) => p.objects[id]);
  for (const id of Object.keys(p.objects)) if (!p.objectOrder.includes(id)) p.objectOrder.push(id);
  for (const o of Object.values(p.objects)) {
    o.props = o.props || {};
    o.behaviors = o.behaviors || [];
    o.vars = o.vars || [];
    o.collision = o.collision || { x: 0, y: 0, w: 1, h: 1 };
    for (const b of o.behaviors) { b.id = b.id || uid('bh'); b.params = b.params || {}; if (b.enabled === undefined) b.enabled = true; }
  }
  for (const s of p.scenes) {
    s.layers = s.layers && s.layers.length ? s.layers : defaultLayers();
    s.instances = s.instances || [];
    s.events = s.events || [];
    s.background = s.background || { image: null, mode: 'cover', parallax: 0.2 };
    s.grid = s.grid || 16;
  }
  if (!p.scenes.length) p.scenes.push(newScene(p, 'Fase 1'));
  if (!p.scenes.find((s) => s.id === p.settings.startScene)) p.settings.startScene = p.scenes[0].id;
  return p;
}

// ---------------------------------------------------------------- consultas
export const objList = (p) => p.objectOrder.map((id) => p.objects[id]).filter(Boolean);
export const findObjByName = (p, name) => {
  const l = String(name).toLowerCase();
  return Object.values(p.objects).find((o) => o.name.toLowerCase() === l);
};
export const sceneById = (p, id) => p.scenes.find((s) => s.id === id);
export const hasBehavior = (obj, type) => !!obj && obj.behaviors.some((b) => b.type === type);
export const isHudKind = (kind) => kind === 'joystick' || kind === 'button';

export function addImage(p, img) {
  const id = img.id || uid('im');
  p.images[id] = { id, name: img.name || 'Imagem', w: img.w, h: img.h, anims: img.anims };
  if (img.video) { p.images[id].video = img.video; p.images[id].end = img.end || 'loop'; p.images[id].sound = !!img.sound; if (img.key) p.images[id].key = img.key; }
  return id;
}

/** Cria um tipo de objeto e adiciona ao projeto. */
export function addObject(p, def) {
  const id = uid('ob');
  const o = {
    id,
    name: uniqueName(cleanObjName(def.name || 'Objeto'), Object.values(p.objects).map((x) => x.name)),
    kind: def.kind || 'sprite',
    image: def.image || null,
    w: def.w || 32,
    h: def.h || 32,
    props: clone(def.props || {}),
    behaviors: (def.behaviors || []).map((b) => ({ id: uid('bh'), type: b.type, enabled: b.enabled !== false, params: clone(b.params || {}) })),
    vars: clone(def.vars || []),
    collision: clone(def.collision || { x: 0, y: 0, w: 1, h: 1 }),
    library: def.library || null,
    ...(def.motion ? { motion: clone(def.motion) } : {}),
    ...(def.points ? { points: clone(def.points) } : {}),
  };
  p.objects[id] = o;
  p.objectOrder.push(id);
  return o;
}

/** Nomes de objeto viram identificadores nas fórmulas: letras (com acento), números, _ */
export function cleanObjName(n) {
  let s = String(n).trim().replace(/\s+/g, '_').replace(/[^\p{L}\p{N}_]/gu, '');
  if (!s) s = 'Objeto';
  if (/^[0-9]/.test(s)) s = 'O' + s;
  return s.slice(0, 28);
}

export function newInstance(obj, x, y, layer = 'principal') {
  return { id: uid('in'), obj: obj.id, x: Math.round(x), y: Math.round(y), w: obj.w, h: obj.h, angle: 0, layer, flip: false, opacity: 1, vars: {} };
}

/** Remove um objeto e todas as suas instâncias/eventos que o usam. */
export function deleteObject(p, objId) {
  delete p.objects[objId];
  p.objectOrder = p.objectOrder.filter((id) => id !== objId);
  for (const s of p.scenes) {
    s.instances = s.instances.filter((i) => i.obj !== objId);
    const clean = (list) => list.filter((ev) => {
      if (ev.kind === 'event') {
        ev.conds = ev.conds.filter((c) => c.obj !== objId && !Object.values(c.params || {}).includes(objId));
        ev.acts = ev.acts.filter((a) => a.obj !== objId && !Object.values(a.params || {}).includes(objId));
      }
      if (ev.subs) ev.subs = clean(ev.subs);
      return true;
    });
    s.events = clean(s.events);
  }
  if (p.globalEvents) p.globalEvents = cleanList(p.globalEvents, objId);
  if (p.settings.icon === objId) p.settings.icon = null;
}

function cleanList(list, objId) {
  return list.filter((ev) => {
    if (ev.kind === 'event') {
      ev.conds = ev.conds.filter((c) => c.obj !== objId && !Object.values(c.params || {}).includes(objId));
      ev.acts = ev.acts.filter((a) => a.obj !== objId && !Object.values(a.params || {}).includes(objId));
    }
    if (ev.subs) ev.subs = cleanList(ev.subs, objId);
    return true;
  });
}

/** Duplica um tipo de objeto (com imagem própria copiada). */
export function duplicateObject(p, objId) {
  const src = p.objects[objId];
  const o = addObject(p, { ...clone(src), name: src.name });
  if (src.image && p.images[src.image]) {
    const im = clone(p.images[src.image]);
    im.id = undefined;
    o.image = addImage(p, im);
  }
  return o;
}

// ---------------------------------------------------------------- eventos
export function newEvent(conds = [], acts = []) {
  return { id: uid('ev'), kind: 'event', mode: 'and', conds, acts, subs: [], disabled: false, else: false };
}
export const newCond = (type, obj = null, params = {}, not = false) => ({ id: uid('c'), type, obj, params, not });
export const newAct = (type, obj = null, params = {}) => ({ id: uid('a'), type, obj, params });
export const newComment = (text) => ({ id: uid('ev'), kind: 'comment', text });
export const newGroup = (name, subs = []) => ({ id: uid('ev'), kind: 'group', name, subs, disabled: false, open: true });

/** Percorre todos os eventos (recursivo). */
export function walkEvents(list, fn, parent = null) {
  for (const ev of list) {
    fn(ev, parent, list);
    if (ev.subs) walkEvents(ev.subs, fn, ev);
  }
}

/** Vídeos de animações (a.vid) das imagens usadas também contam como usados. */
export function addAnimVideos(images, used) {
  for (const id of [...used]) { const im = images[id]; if (im && im.anims) for (const a of im.anims) if (a.vid) used.add(a.vid); }
}

/** Remove imagens não usadas por nenhum objeto/cena/ícone. */
export function pruneImages(p) {
  const used = new Set();
  for (const o of Object.values(p.objects)) if (o.image) used.add(o.image);
  for (const s of p.scenes) if (s.background?.image) used.add(s.background.image);
  addAnimVideos(p.images, used);
  for (const id of Object.keys(p.images)) if (!used.has(id)) delete p.images[id];
}

/** Primeiro quadro (dataURL) da imagem de um objeto, para miniaturas. */
export function objThumb(p, obj) {
  if (!obj || !obj.image) return null;
  const im = p.images[obj.image];
  return im?.anims?.[0]?.frames?.[0] || null;
}
