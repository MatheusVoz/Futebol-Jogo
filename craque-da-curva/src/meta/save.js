// Salvamento local (localStorage do WebView).
const KEY = 'craque-da-curva-save-v1';
export function defaultSave() {
  return {
    v: 1, team: null, name: 'Craque', number: 10,
    look: { skin: '#c68a5a', hair: 'curto', hairColor: '#1c120c', beard: 'nenhuma', iris: '#3b2414' },
    level: 1, xp: 0, coins: 300, skillPts: 1, skills: { power: 0, curve: 0, precision: 0 },
    owned: ['hat:nenhum', 'mask:nenhuma', 'boots:preta', 'ball:classica', 'trail:branco'],
    equipped: { hat: 'nenhum', mask: 'nenhuma', boots: 'preta', ball: 'classica', trail: 'branco' },
    career: { stars: {}, best: {} },
    cups: { trophies: {}, run: null },
    stats: { goals: 0, shots: 0, bestStreak: 0, matches: 0, cupWins: 0 },
    settings: { quality: 'media', sound: 1, vibrate: true },
    daily: { last: '', streak: 0 },
    tutorial: false,
  };
}
export function loadSave() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return defaultSave();
    const d = JSON.parse(raw);
    const def = defaultSave();
    // mescla com os padrões (versões futuras)
    for (const k of Object.keys(def)) if (d[k] === undefined) d[k] = def[k];
    for (const k of ['skills', 'equipped', 'career', 'cups', 'stats', 'settings', 'daily', 'look']) d[k] = { ...def[k], ...d[k] };
    return d;
  } catch (e) { return defaultSave(); }
}
export function writeSave(d) { try { localStorage.setItem(KEY, JSON.stringify(d)); } catch (e) { /* sem espaço */ } }
export function resetSave() { try { localStorage.removeItem(KEY); } catch (e) { /* */ } }
