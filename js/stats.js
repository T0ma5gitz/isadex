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
};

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

export const MILESTONES = [
  { id: 'first', title: 'First Find', desc: 'Save your first find', icon: 'star', test: s => s.count >= 1 },
  { id: 'set', title: 'Full Set', desc: 'One card, one model and one rock', icon: 'trio', test: s => s.cats.card && s.cats.model && s.cats.rock },
  { id: 'five', title: 'High Five', desc: 'Collect 5 finds', icon: 'hand', test: s => s.count >= 5 },
  { id: 'ten', title: 'Top Ten', desc: 'Collect 10 finds', icon: 'trophy', test: s => s.count >= 10 },
  { id: 'rare', title: 'Rare Spotter', desc: 'Find something Rare', icon: 'gem', test: s => s.rar.rare + s.rar.ultra >= 1 },
  { id: 'ultra', title: 'Ultra Hunter', desc: 'Find something Ultra Rare', icon: 'crown', test: s => s.rar.ultra >= 1 },
  { id: 'pristine', title: 'Sharp Eye', desc: 'A Pristine find', icon: 'sparkle', test: s => s.pristine >= 1 },
  { id: 'k1', title: '1,000 Club', desc: 'Reach 1,000 Discovery Points', icon: 'bolt', test: s => s.points >= 1000 },
  { id: 'k10', title: '10,000 Club', desc: 'Reach 10,000 Discovery Points', icon: 'rocket', test: s => s.points >= 10000 },
  { id: 'k100', title: '100,000 Club', desc: 'Reach 100,000 Discovery Points', icon: 'planet', test: s => s.points >= 100000 },
];

export function summarise(finds) {
  const s = { count: finds.length, points: 0, cats: { card: 0, model: 0, rock: 0 }, rar: { common: 0, rare: 0, ultra: 0 }, pristine: 0 };
  for (const f of finds) {
    s.points += f.points; s.cats[f.category]++; s.rar[f.rarity]++; if (f.condition === 4) s.pristine++;
  }
  return s;
}
