// Escudos dos times desenhados em canvas (formas, faixas e símbolos próprios).
import { TEAMS } from './teams.js';

const SPONSORS = ['VOLTA', 'NOVA', 'ARCO', 'RAIO', 'PULSO', 'TERRA', 'ONDA', 'FAROL'];

function shieldPath(g, shape, s) {
  g.beginPath();
  if (shape === 'redondo') { g.arc(s / 2, s / 2, s * 0.46, 0, Math.PI * 2); return; }
  if (shape === 'pontudo') {
    g.moveTo(s * 0.1, s * 0.08); g.lineTo(s * 0.9, s * 0.08); g.lineTo(s * 0.9, s * 0.5); g.quadraticCurveTo(s * 0.85, s * 0.78, s * 0.5, s * 0.96);
    g.quadraticCurveTo(s * 0.15, s * 0.78, s * 0.1, s * 0.5); g.closePath(); return;
  }
  g.moveTo(s * 0.12, s * 0.1); g.quadraticCurveTo(s * 0.5, s * 0.02, s * 0.88, s * 0.1); g.lineTo(s * 0.88, s * 0.52);
  g.bezierCurveTo(s * 0.88, s * 0.78, s * 0.62, s * 0.88, s * 0.5, s * 0.97); g.bezierCurveTo(s * 0.38, s * 0.88, s * 0.12, s * 0.78, s * 0.12, s * 0.52); g.closePath();
}

function icon(g, kind, cx, cy, r, color) {
  g.save(); g.translate(cx, cy); g.fillStyle = color; g.strokeStyle = color; g.lineWidth = r * 0.14; g.lineCap = 'round'; g.lineJoin = 'round';
  const star = (R, rr, n = 5) => { g.beginPath(); for (let i = 0; i < n * 2; i++) { const a = -Math.PI / 2 + (i * Math.PI) / n; const q = i % 2 ? rr : R; g.lineTo(Math.cos(a) * q, Math.sin(a) * q); } g.closePath(); g.fill(); };
  switch (kind) {
    case 'asa': for (let i = 0; i < 4; i++) { g.beginPath(); g.ellipse(-r * 0.1 + i * r * 0.18, -r * 0.1 + i * r * 0.12, r * (0.75 - i * 0.12), r * 0.16, -0.5, 0, Math.PI * 2); g.fill(); } break;
    case 'onda': for (let k = 0; k < 2; k++) { g.beginPath(); for (let x = -r; x <= r; x += 2) g.lineTo(x, Math.sin(x / r * Math.PI * 1.5) * r * 0.22 + (k - 0.5) * r * 0.55); g.stroke(); } break;
    case 'coroa': g.beginPath(); g.moveTo(-r * 0.75, r * 0.4); g.lineTo(-r * 0.75, -r * 0.3); g.lineTo(-r * 0.38, r * 0.05); g.lineTo(0, -r * 0.55); g.lineTo(r * 0.38, r * 0.05); g.lineTo(r * 0.75, -r * 0.3); g.lineTo(r * 0.75, r * 0.4); g.closePath(); g.fill(); break;
    case 'chama': g.beginPath(); g.moveTo(0, r * 0.75); g.bezierCurveTo(-r * 0.8, r * 0.5, -r * 0.5, -r * 0.2, 0, -r * 0.8); g.bezierCurveTo(r * 0.1, -r * 0.3, r * 0.7, -r * 0.1, r * 0.55, r * 0.35); g.bezierCurveTo(r * 0.5, r * 0.6, r * 0.2, r * 0.75, 0, r * 0.75); g.fill(); break;
    case 'ancora': g.beginPath(); g.moveTo(0, -r * 0.7); g.lineTo(0, r * 0.7); g.moveTo(-r * 0.4, -r * 0.35); g.lineTo(r * 0.4, -r * 0.35); g.stroke(); g.beginPath(); g.arc(0, r * 0.1, r * 0.6, 0.2, Math.PI - 0.2); g.stroke(); g.beginPath(); g.arc(0, -r * 0.78, r * 0.13, 0, Math.PI * 2); g.stroke(); break;
    case 'estrela': star(r * 0.8, r * 0.34); break;
    case 'raio': g.beginPath(); g.moveTo(r * 0.15, -r * 0.85); g.lineTo(-r * 0.5, r * 0.1); g.lineTo(-r * 0.02, r * 0.1); g.lineTo(-r * 0.2, r * 0.85); g.lineTo(r * 0.5, -r * 0.15); g.lineTo(r * 0.05, -r * 0.15); g.closePath(); g.fill(); break;
    case 'montanha': g.beginPath(); g.moveTo(-r * 0.85, r * 0.55); g.lineTo(-r * 0.25, -r * 0.45); g.lineTo(0, -r * 0.05); g.lineTo(r * 0.3, -r * 0.65); g.lineTo(r * 0.85, r * 0.55); g.closePath(); g.fill(); break;
    case 'sol': g.beginPath(); g.arc(0, 0, r * 0.38, 0, Math.PI * 2); g.fill(); for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; g.beginPath(); g.moveTo(Math.cos(a) * r * 0.52, Math.sin(a) * r * 0.52); g.lineTo(Math.cos(a) * r * 0.8, Math.sin(a) * r * 0.8); g.stroke(); } break;
    case 'garra': for (let i = -1; i <= 1; i++) { g.beginPath(); g.moveTo(i * r * 0.35 - r * 0.15, -r * 0.7); g.quadraticCurveTo(i * r * 0.35 + r * 0.2, 0, i * r * 0.35 - r * 0.05, r * 0.7); g.lineWidth = r * 0.2; g.stroke(); } break;
    case 'lua': g.beginPath(); g.arc(0, 0, r * 0.7, 0, Math.PI * 2); g.fill(); g.globalCompositeOperation = 'destination-out'; g.beginPath(); g.arc(r * 0.3, -r * 0.15, r * 0.6, 0, Math.PI * 2); g.fill(); g.globalCompositeOperation = 'source-over'; break;
    case 'folha': g.beginPath(); g.moveTo(0, r * 0.8); g.quadraticCurveTo(-r * 0.9, 0, 0, -r * 0.8); g.quadraticCurveTo(r * 0.9, 0, 0, r * 0.8); g.fill(); break;
    default: star(r * 0.8, r * 0.34);
  }
  g.restore();
}

export function drawCrest(team, size = 128) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  const g = c.getContext('2d');
  const { shape, c1, c2, icon: ic } = team.crest;
  const s = size;
  // borda dourada
  g.save(); shieldPath(g, shape, s); g.fillStyle = '#e8c766'; g.fill(); g.restore();
  g.save(); g.translate(s * 0.05, s * 0.05); g.scale(0.9, 0.9); shieldPath(g, shape, s); g.clip();
  g.fillStyle = c1; g.fillRect(0, 0, s, s);
  // faixas
  g.fillStyle = c2;
  if (team.pattern === 'listras' || team.pattern === 'risca') for (let i = 0; i < 5; i += 2) g.fillRect(s * (0.18 + i * 0.13), 0, s * 0.13, s);
  else if (team.pattern === 'aros') for (let i = 0; i < 6; i += 2) g.fillRect(0, s * (0.35 + i * 0.1), s, s * 0.1);
  else if (team.pattern === 'faixa') { g.save(); g.translate(s / 2, s / 2); g.rotate(-0.8); g.fillRect(-s, -s * 0.09, s * 2, s * 0.18); g.restore(); }
  else if (team.pattern === 'metades') g.fillRect(s / 2, 0, s / 2, s);
  else g.fillRect(0, s * 0.62, s, s * 0.06);
  // faixa superior com sigla
  g.fillStyle = c1; g.fillRect(0, 0, s, s * 0.3);
  g.fillStyle = c2; g.font = `900 ${Math.round(s * 0.17)}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(team.short, s / 2, s * 0.19);
  g.restore();
  // símbolo central com contorno
  const cy = shape === 'redondo' ? s * 0.6 : s * 0.58;
  g.save(); g.shadowColor = 'rgba(0,0,0,0.45)'; g.shadowBlur = s * 0.04;
  g.beginPath(); g.arc(s / 2, cy, s * 0.2, 0, Math.PI * 2); g.fillStyle = c1; g.fill(); g.restore();
  g.beginPath(); g.arc(s / 2, cy, s * 0.2, 0, Math.PI * 2); g.lineWidth = s * 0.025; g.strokeStyle = c2; g.stroke();
  icon(g, ic, s / 2, cy, s * 0.15, c2);
  return c;
}

// Prepara escudos (canvas para camisa e imagem para a interface) e patrocinador de cada time.
export function prepareTeams() {
  TEAMS.forEach((t, i) => {
    t.crestImg = drawCrest(t, 64);
    t.crestURL = drawCrest(t, 160).toDataURL();
    t.sponsor = SPONSORS[i % SPONSORS.length];
  });
}
