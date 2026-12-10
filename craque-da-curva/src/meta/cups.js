// Campeonatos: chave de 8 times (quartas, semi e final). Cada partida tem 5 chances suas; os gols do
// adversário são simulados pela força dos times. Empate vai para os pênaltis.
import { TEAMS, teamById } from './teams.js';

export const CUPS = [
  { id: 'regional', name: 'Copa do Brasil', level: 1, fee: 150, prize: 600, bonus: 0, color: '#16a34a', keeper: [0.4, 0.52], wall: [2, 3] },
  { id: 'brasileirao', name: 'Brasileirão', level: 3, fee: 250, prize: 900, bonus: 3, color: '#eab308', keeper: [0.48, 0.6], wall: [2, 4] },
  { id: 'nacional', name: 'Bundesliga', level: 5, fee: 400, prize: 1200, bonus: 6, color: '#dc2626', keeper: [0.55, 0.68], wall: [3, 4] },
  { id: 'libertadores', name: 'Libertadores', level: 8, fee: 600, prize: 1700, bonus: 9, color: '#b45309', keeper: [0.62, 0.74], wall: [3, 5] },
  { id: 'continental', name: 'Premier League', level: 10, fee: 800, prize: 2200, bonus: 12, color: '#7c3aed', keeper: [0.68, 0.8], wall: [4, 5] },
  { id: 'mundial', name: 'Champions League', level: 15, fee: 1500, prize: 4000, bonus: 18, color: '#1d4ed8', keeper: [0.8, 0.94], wall: [5, 6], reward: 'hat:louros' },
];
export const ROUNDS = ['Quartas de final', 'Semifinal', 'Final'];

const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

export function newCupRun(cupId, myTeamId) {
  const others = shuffle(TEAMS.filter((t) => t.id !== myTeamId).map((t) => t.id)).slice(0, 7);
  const teams = [myTeamId, ...others];
  // chave: jogos (0,1) (2,3) (4,5) (6,7); você no primeiro
  return { cupId, teams, round: 0, alive: true, results: [[], [], []], bracket: [teams.slice()], champion: null };
}
export function opponentOf(run) {
  const list = run.bracket[run.round];
  const i = list.indexOf(run.teams[0]);
  return list[i % 2 === 0 ? i + 1 : i - 1];
}
function simGame(a, b, bonus) {
  const ra = teamById(a).rating + bonus, rb = teamById(b).rating + bonus;
  let ga = 0, gb = 0;
  for (let i = 0; i < 5; i++) { if (Math.random() < 0.3 + (ra - rb) * 0.01) ga++; if (Math.random() < 0.3 + (rb - ra) * 0.01) gb++; }
  if (ga === gb) { if (Math.random() < 0.5 + (ra - rb) * 0.01) ga++; else gb++; }
  return [ga, gb];
}
// Registra o resultado do seu jogo e simula os outros da rodada.
export function advance(run, myGoals, oppGoals, wonPens) {
  const cup = CUPS.find((c) => c.id === run.cupId);
  const list = run.bracket[run.round];
  const next = [];
  const res = [];
  for (let i = 0; i < list.length; i += 2) {
    const a = list[i], b = list[i + 1];
    let ga, gb;
    if (a === run.teams[0] || b === run.teams[0]) {
      const meFirst = a === run.teams[0];
      const mine = myGoals, theirs = oppGoals;
      ga = meFirst ? mine : theirs; gb = meFirst ? theirs : mine;
      const iWin = mine > theirs || (mine === theirs && wonPens);
      next.push(iWin ? run.teams[0] : (meFirst ? b : a));
      res.push({ a, b, ga, gb, pens: mine === theirs ? (iWin === meFirst ? 'a' : 'b') : null });
      if (!iWin) run.alive = false;
    } else {
      [ga, gb] = simGame(a, b, cup.bonus);
      next.push(ga > gb ? a : b);
      res.push({ a, b, ga, gb });
    }
  }
  run.results[run.round] = res;
  if (next.length === 1) { run.champion = next[0]; run.done = true; }
  else { run.bracket.push(next); run.round++; }
  if (!run.alive) run.done = true;
  return run;
}
// Chance de gol do adversário por chance (para a simulação durante a sua partida)
export function oppChance(cup, myTeamId, oppId, round) {
  const d = teamById(oppId).rating - teamById(myTeamId).rating;
  return Math.max(0.12, Math.min(0.6, 0.27 + d * 0.012 + round * 0.04 + cup.bonus * 0.006));
}
