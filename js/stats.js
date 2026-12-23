// Fictional, just-for-fun app stats. The photo is never looked at:
// results come only from a random roll, made once per find and saved.

export const RARITIES = {
  common: { label: 'Common', short: 'Common', color: '#B7C2BA' },
  rare: { label: 'Rare', short: 'Rare', color: '#6CB8FF' },
  ultra: { label: 'Ultra Rare', short: 'Ultra', color: '#FFCB4D' },
};

export const CONDITIONS = ['Well-Loved', 'Good', 'Great', 'Super', 'Pristine'];

export const CATEGORIES = {
  card: { label: 'Pokémon Card', shelf: 'Cards', container: 'card protector', icon: 'card' },
  model: { label: 'Warhammer Model', shelf: 'Models', container: 'display box', icon: 'model' },
  rock: { label: 'Rock', shelf: 'Rocks', container: 'Petri dish', icon: 'rock' },
  book: { label: 'Book', shelf: 'Books', container: 'book stand', icon: 'book' },
  wildlife: { label: 'Wildlife', shelf: 'Wildlife', container: 'nature dome', icon: 'paw' },
  treasure: { label: 'Treasure', shelf: 'Treasure', container: 'treasure chest', icon: 'chest' },
};
export const CAT_ORDER = Object.keys(CATEGORIES);

function rnd() {
  const a = new Uint32Array(1);
  (self.crypto || {}).getRandomValues ? crypto.getRandomValues(a) : (a[0] = Math.floor(Math.random() * 2 ** 32));
  return a[0] / 2 ** 32;
}

function between(lo, hi, step) {
  const n = Math.floor((hi - lo) / step) + 1;
  return lo + Math.floor(rnd() * n) * step;
}

export function rollStats() {
  const r = rnd();
  const rarity = r < 0.08 ? 'ultra' : r < 0.35 ? 'rare' : 'common';
  const points = rarity === 'ultra' ? between(600, 990, 5) : rarity === 'rare' ? between(200, 480, 5) : between(40, 160, 5);
  const weights = [15, 25, 30, 20, 10];
  let c = rnd() * 100, condition = 0;
  for (let i = 0; i < weights.length; i++) { if ((c -= weights[i]) < 0) { condition = i; break; } }
  return { rarity, points, condition };
}

export function payoffTier(find) {
  if (find.rarity === 'ultra' || (find.rarity === 'rare' && find.condition === 4)) return 'epic';
  if (find.rarity === 'rare' || find.condition === 4) return 'big';
  return 'modest';
}

export function summarise(finds) {
  const s = { count: finds.length, points: 0, cats: Object.fromEntries(CAT_ORDER.map(c => [c, 0])), rar: { common: 0, rare: 0, ultra: 0 }, pristine: 0 };
  for (const f of finds) {
    s.points += f.points; s.cats[f.category] = (s.cats[f.category] || 0) + 1; s.rar[f.rarity]++; if (f.condition === 4) s.pristine++;
  }
  return s;
}
