// Progressão: experiência, níveis, pontos de habilidade, moedas e recompensas.
export const MAX_SKILL = 10;
export const xpToNext = (level) => 150 + 75 * (level - 1);
export function levelReward(level) { return 100 + 25 * level; }

// Aplica XP e moedas. Retorna lista de níveis ganhos [{level, coins}].
export function grant(save, { xp = 0, coins = 0 }) {
  save.coins += coins;
  save.xp += xp;
  const ups = [];
  while (save.xp >= xpToNext(save.level)) {
    save.xp -= xpToNext(save.level);
    save.level++;
    const c = levelReward(save.level);
    save.coins += c;
    const totalSkill = save.skills.power + save.skills.curve + save.skills.precision;
    if (totalSkill + save.skillPts < MAX_SKILL * 3) save.skillPts++;
    ups.push({ level: save.level, coins: c });
  }
  return ups;
}
export function rewardsFor(points, mult = 1) {
  return { coins: Math.round((points / 8) * mult), xp: Math.round((points / 3) * mult) };
}
export const SKILL_INFO = {
  power: { name: 'Força', desc: 'Chutes mais rápidos: o goleiro tem menos tempo para reagir.' },
  curve: { name: 'Curva', desc: 'Permite curvas maiores: chutes impossíveis em volta da barreira.' },
  precision: { name: 'Precisão', desc: 'A bola segue o seu traço com menos desvio.' },
};
export function todayStr() { const d = new Date(); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; }
export function checkDaily(save) {
  const t = todayStr();
  if (save.daily.last === t) return null;
  const y = new Date(); y.setDate(y.getDate() - 1);
  const ys = `${y.getFullYear()}-${y.getMonth() + 1}-${y.getDate()}`;
  save.daily.streak = save.daily.last === ys ? Math.min(7, save.daily.streak + 1) : 1;
  save.daily.last = t;
  const coins = 80 * save.daily.streak;
  save.coins += coins;
  return { streak: save.daily.streak, coins };
}
