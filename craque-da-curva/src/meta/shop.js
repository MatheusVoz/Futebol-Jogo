// Catálogo da loja: chapéus, máscaras, chuteiras, bolas e rastros.
export const SHOP = {
  hat: {
    title: 'Chapéus',
    items: [
      { id: 'nenhum', name: 'Nenhum', price: 0 },
      { id: 'bone:#d62828:#ffffff', name: 'Boné Vermelho', price: 150 },
      { id: 'bone:#111111:#9be15d', name: 'Boné Preto e Limão', price: 200 },
      { id: 'bone:#1d4ed8:#facc15', name: 'Boné Azul', price: 200 },
      { id: 'faixa:#ffffff', name: 'Faixa Branca', price: 120 },
      { id: 'faixa:#e11d48', name: 'Faixa Vermelha', price: 120 },
      { id: 'gorro:#1d4ed8:#ffffff', name: 'Gorro Listrado', price: 300 },
      { id: 'gorro:#e11d48:#facc15', name: 'Gorro de Festa', price: 300 },
      { id: 'festa:#f43f5e:#facc15', name: 'Chapéu de Aniversário', price: 250 },
      { id: 'chifres', name: 'Chifres de Diabinho', price: 450, level: 3 },
      { id: 'cowboy:#8b5a2b', name: 'Chapéu de Caubói', price: 600, level: 4 },
      { id: 'cartola:#151515:#b91c1c', name: 'Cartola', price: 700, level: 5 },
      { id: 'viking', name: 'Capacete Viking', price: 1100, level: 7 },
      { id: 'coroa', name: 'Coroa Real', price: 2500, level: 10 },
      { id: 'aureola', name: 'Auréola', price: 3000, level: 12 },
      { id: 'louros', name: 'Coroa de Louros', price: 0, special: 'Vença o Mundial de Clubes' },
    ],
  },
  mask: {
    title: 'Máscaras',
    items: [
      { id: 'nenhuma', name: 'Nenhuma', price: 0 },
      { id: 'oculos:#111827:#111111', name: 'Óculos Escuros', price: 180 },
      { id: 'oculos:#f59e0b:#ffffff', name: 'Óculos Dourados', price: 350, level: 3 },
      { id: 'visor:#22d3ee', name: 'Viseira Esportiva', price: 400, level: 2 },
      { id: 'heroi:#111111', name: 'Máscara de Herói', price: 450 },
      { id: 'heroi:#dc2626', name: 'Máscara Vermelha', price: 450 },
      { id: 'pintura:#16a34a:#facc15', name: 'Pintura de Guerra', price: 250 },
      { id: 'ninja:#111111', name: 'Máscara Ninja', price: 600, level: 4 },
      { id: 'palhaco', name: 'Nariz de Palhaço', price: 150 },
      { id: 'luchador:#1d4ed8:#facc15', name: 'Luchador Azul', price: 900, level: 6 },
      { id: 'luchador:#dc2626:#ffffff', name: 'Luchador Vermelho', price: 900, level: 6 },
      { id: 'luchador:#111111:#d4af37', name: 'Luchador Ouro', price: 1800, level: 9 },
    ],
  },
  boots: {
    title: 'Chuteiras',
    items: [
      { id: 'preta', name: 'Preta', price: 0, color: '#111111' },
      { id: 'branca', name: 'Branca', price: 120, color: '#f5f5f5' },
      { id: 'laranja', name: 'Laranja', price: 150, color: '#f97316' },
      { id: 'ciano', name: 'Ciano', price: 150, color: '#22d3ee' },
      { id: 'rosa', name: 'Rosa Choque', price: 200, color: '#ec4899' },
      { id: 'limao', name: 'Verde-Limão', price: 200, color: '#a3e635' },
      { id: 'vermelha', name: 'Vermelha', price: 200, color: '#dc2626' },
      { id: 'roxa', name: 'Roxa', price: 250, color: '#7c3aed' },
      { id: 'dourada', name: 'Dourada', price: 1200, color: '#e8b923', level: 8 },
    ],
  },
  ball: {
    title: 'Bolas',
    items: [
      { id: 'classica', name: 'Clássica', price: 0 },
      { id: 'pro', name: 'Pro Branca', price: 300 },
      { id: 'tricolor', name: 'Tricolor', price: 350 },
      { id: 'retro', name: 'Retrô de Couro', price: 400, level: 2 },
      { id: 'noite', name: 'Noturna Neon', price: 700, level: 4 },
      { id: 'fogo', name: 'Bola de Fogo', price: 900, level: 6 },
      { id: 'galaxia', name: 'Galáxia', price: 1400, level: 9 },
      { id: 'ouro', name: 'Bola de Ouro', price: 3000, level: 14 },
    ],
  },
  trail: {
    title: 'Rastros',
    items: [
      { id: 'branco', name: 'Branco', price: 0, color: '#ffffff' },
      { id: 'ouro', name: 'Dourado', price: 300, color: '#facc15' },
      { id: 'fogo', name: 'Fogo', price: 400, color: '#f97316' },
      { id: 'neon', name: 'Neon Verde', price: 400, color: '#4ade80' },
      { id: 'gelo', name: 'Gelo', price: 400, color: '#67e8f9' },
      { id: 'roxo', name: 'Roxo Elétrico', price: 600, color: '#c084fc', level: 5 },
      { id: 'rubi', name: 'Rubi', price: 600, color: '#f43f5e', level: 5 },
    ],
  },
};
export const findItem = (cat, id) => SHOP[cat].items.find((i) => i.id === id);
export const bootColor = (id) => (findItem('boots', id) || SHOP.boots.items[0]).color;
export const trailColor = (id) => (findItem('trail', id) || SHOP.trail.items[0]).color;
