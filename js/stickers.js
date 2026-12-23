// Stickers and Explorer Ranks. Everything is worked out on the phone from Isaac's own finds.
// Earned stickers are kept for good (deleting a find never takes one away), and Discovery Points
// are lifetime points, so a rank can only ever go up.
import { CATEGORIES, CAT_ORDER, summarise } from './stats.js';

export const TIERS = [
  { name: 'Bronze', color: '#D9905A' },
  { name: 'Silver', color: '#CFD8E0' },
  { name: 'Gold', color: '#FFCB4D' },
  { name: 'Diamond', color: '#7FE3FF' },
  { name: 'Rainbow', color: '#FF8AD1' },
];

const plural = (n, one, many = one + 's') => `${n.toLocaleString('en-GB')} more ${n === 1 ? one : many}`;
const CAT_WORD = { card: ['card'], model: ['model'], rock: ['rock'], book: ['book'], wildlife: ['animal'], treasure: ['treasure'] };

// Stickers that level up: Bronze → Silver → Gold → Diamond → Rainbow.
export const TIERED = [
  // Collections: one for each shelf
  { id: 'card', group: 'collections', title: 'Card Keeper', icon: 'card', goal: [1, 5, 10, 25, 50], say: n => n === 1 ? 'A Pokémon Card in your IsaDex' : `${n} Pokémon Cards in your IsaDex` },
  { id: 'model', group: 'collections', title: 'Model General', icon: 'model', goal: [1, 5, 10, 25, 50], say: n => n === 1 ? 'A Warhammer Model in your IsaDex' : `${n} Warhammer Models in your IsaDex` },
  { id: 'rock', group: 'collections', title: 'Rock Hound', icon: 'rock', goal: [1, 5, 10, 25, 50], say: n => n === 1 ? 'A rock in your IsaDex' : `${n} rocks in your IsaDex` },
  { id: 'book', group: 'collections', title: 'Bookworm', icon: 'book', goal: [1, 5, 10, 25, 50], say: n => n === 1 ? 'A book in your IsaDex' : `${n} books in your IsaDex` },
  { id: 'wildlife', group: 'collections', title: 'Animal Spotter', icon: 'paw', goal: [1, 5, 10, 25, 50], say: n => n === 1 ? 'Spot an animal' : `Spot ${n} animals` },
  { id: 'treasure', group: 'collections', title: 'Treasure Hunter', icon: 'chest', goal: [1, 5, 10, 25, 50], say: n => n === 1 ? 'A treasure in your IsaDex' : `${n} treasures in your IsaDex` },
  // Explorer: the big goals
  { id: 'finds', group: 'explorer', title: 'Collector', icon: 'trophy', goal: [1, 5, 10, 25, 50], names: ['First Find', 'High Five', 'Top Ten', 'Super 25', 'Fab 50'], say: n => n === 1 ? 'Save your first find' : `${n} finds in your IsaDex`, need: n => plural(n, 'find') },
  { id: 'points', group: 'explorer', title: 'Points Club', icon: 'bolt', icons: ['bolt', 'bolt', 'rocket', 'rocket', 'planet'], goal: [1000, 5000, 10000, 50000, 100000], names: ['1,000 Club', '5,000 Club', '10,000 Club', '50,000 Club', '100,000 Club'], say: n => `Earn ${n.toLocaleString('en-GB')} Discovery Points`, need: n => plural(n, 'point') },
  { id: 'rare', group: 'explorer', title: 'Rare Radar', icon: 'gem', goal: [1, 5, 10, 25, 50], say: n => n === 1 ? 'A Rare or Ultra Rare find' : `${n} Rare or Ultra Rare finds`, need: n => plural(n, 'Rare find') },
  { id: 'ultra', group: 'explorer', title: 'Ultra Hunter', icon: 'crown', goal: [1, 3, 5, 10, 20], say: n => n === 1 ? 'An Ultra Rare find' : `${n} Ultra Rare finds`, need: n => plural(n, 'Ultra Rare find') },
  { id: 'pristine', group: 'explorer', title: 'Sharp Eye', icon: 'sparkle', goal: [1, 3, 5, 10, 20], say: n => n === 1 ? 'A Pristine find' : `${n} Pristine finds`, need: n => plural(n, 'Pristine find') },
  { id: 'fullset', group: 'explorer', title: 'Full Set', icon: 'grid6', goal: [1, 2, 3, 5, 10], say: n => n === 1 ? 'One of every kind of find' : `${n} of every kind of find`, need: (n, s, t) => missing(s, t) },
  { id: 'days', group: 'explorer', title: 'Adventure Days', icon: 'calendar', goal: [2, 5, 10, 25, 50], say: n => `Go exploring on ${n} different days`, need: n => plural(n, 'adventure day') },
];
for (const t of TIERED) if (!t.need) t.need = n => plural(n, CAT_WORD[t.id][0]);
function missing(s, t) {
  const short = CAT_ORDER.filter(c => s.cats[c] < t);
  return short.length === 1 ? `1 more ${CAT_WORD[short[0]][0]}` : `${short.length} more shelves to fill`;
}

// One-off stickers. Secret ones show only a hint until they are found.
export const SPECIALS = [
  { id: 'set', title: 'Starter Trio', icon: 'trio', desc: 'A card, a model and a rock', test: s => s.cats.card && s.cats.model && s.cats.rock },
  { id: 'perfect', secret: true, title: 'Perfect Specimen', icon: 'crown', hint: 'The very best, all at once', desc: 'An Ultra Rare find in Pristine condition', test: s => s.perfect },
  { id: 'jackpot', secret: true, title: 'Jackpot!', icon: 'coins', hint: 'A really, really big score', desc: 'A single find worth 950 points or more', test: s => s.jackpot },
  { id: 'double', secret: true, title: 'Double Trouble', icon: 'gem2', hint: 'Get lucky twice in a row', desc: 'Two Rare or better finds in a row', test: s => s.double },
  { id: 'hattrick', secret: true, title: 'Hat Trick', icon: 'hat', hint: 'Three finds, one day', desc: '3 finds on the same day', test: s => s.hattrick },
  { id: 'mixday', secret: true, title: 'Mix It Up', icon: 'shuffle', hint: 'Lots of different kinds in one day', desc: '3 different kinds of find on the same day', test: s => s.mixday },
  { id: 'early', secret: true, title: 'Early Bird', icon: 'sun', hint: 'Go exploring before breakfast', desc: 'A find before 8 in the morning', test: s => s.early },
  { id: 'owl', secret: true, title: 'Night Owl', icon: 'moon', hint: 'Explore when it is getting dark', desc: 'A find after 7 in the evening', test: s => s.owl },
  { id: 'weekend', secret: true, title: 'Weekend Explorer', icon: 'tent', hint: 'Explore all weekend long', desc: 'Finds on a Saturday and the Sunday after it', test: s => s.weekend },
  { id: 'oldgold', secret: true, title: 'Old but Gold', icon: 'heart', hint: 'Battered but brilliant', desc: 'A Well-Loved find that is Rare or better', test: s => s.oldgold },
  { id: 'commons', secret: true, title: 'Every Find Counts', icon: 'star', hint: 'Commons count too!', desc: '10 Common finds', test: s => s.rar.common >= 10 },
  { id: 'comeback', secret: true, title: 'Welcome Back', icon: 'retake', hint: 'Come back after a long adventure', desc: 'A find after a week or more away', test: s => s.comeback },
  { id: 'showoff', secret: true, title: 'Show-Off', icon: 'share', hint: 'Show someone a favourite find', desc: 'Share a find', test: s => s.shares >= 1 },
  { id: 'festive', secret: true, title: 'Festive Find', icon: 'tree', hint: 'A find at a very special time of year', desc: 'A find between 24 and 26 December', test: s => s.festive },
];

export const TOTAL_STICKERS = TIERED.length * TIERS.length + SPECIALS.length;

// Explorer Ranks, by lifetime Discovery Points. Early ranks come fast; after Grand Master,
// every 10,000 more points adds a star, so there is always another one to reach.
export const RANKS = [
  { name: 'Rookie Explorer', at: 0 },
  { name: 'Pocket Finder', at: 150 },
  { name: 'Trail Scout', at: 400 },
  { name: 'Keen Eye', at: 800 },
  { name: 'Pathfinder', at: 1500 },
  { name: 'Treasure Tracker', at: 2500 },
  { name: 'Field Expert', at: 4000 },
  { name: 'Master Collector', at: 6500 },
  { name: 'Legend Hunter', at: 10000 },
  { name: 'Dex Champion', at: 16000 },
  { name: 'Mythic Explorer', at: 25000 },
  { name: 'Grand Master', at: 40000 },
];
const STAR_STEP = 10000;

// Rank as one number that keeps climbing: 0–11 are the named ranks, 12+ are Grand Master stars.
export function rankFor(xp) {
  let i = 0;
  while (i + 1 < RANKS.length && xp >= RANKS[i + 1].at) i++;
  const top = RANKS.length - 1;
  const stars = i === top ? Math.floor((xp - RANKS[top].at) / STAR_STEP) : 0;
  const from = i < top ? RANKS[i].at : RANKS[top].at + stars * STAR_STEP;
  const to = i < top ? RANKS[i + 1].at : from + STAR_STEP;
  const nextName = i < top ? RANKS[i + 1].name : `Grand Master ★${stars + 1}`;
  return { index: i, level: i + stars, stars, name: RANKS[i].name + (stars ? ` ★${stars}` : ''), from, to, nextName, frac: Math.min(1, (xp - from) / (to - from)), toGo: to - xp };
}
export const rankGroup = i => (i >= 11 ? 4 : i >= 9 ? 3 : i >= 6 ? 2 : i >= 3 ? 1 : 0);

const dayKey = d => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;

// All the numbers the stickers look at.
export function stickerStats(finds, { xp = 0, shares = 0 } = {}) {
  const s = summarise(finds);
  s.xp = xp; s.shares = shares;
  const sorted = [...finds].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const days = new Map();
  let prev = null;
  for (const f of sorted) {
    const d = new Date(f.createdAt), k = dayKey(d), h = d.getHours();
    if (!days.has(k)) days.set(k, { n: 0, cats: new Set(), date: d });
    const day = days.get(k); day.n++; day.cats.add(f.category);
    const good = f.rarity !== 'common';
    if (f.rarity === 'ultra' && f.condition === 4) s.perfect = true;
    if (f.points >= 950) s.jackpot = true;
    if (good && prev && prev.rarity !== 'common') s.double = true;
    if (h < 8) s.early = true;
    if (h >= 19) s.owl = true;
    if (f.condition === 0 && good) s.oldgold = true;
    if (d.getMonth() === 11 && d.getDate() >= 24 && d.getDate() <= 26) s.festive = true;
    if (prev && d - new Date(prev.createdAt) >= 7 * 864e5) s.comeback = true;
    prev = f;
  }
  s.days = days.size;
  for (const day of days.values()) {
    if (day.n >= 3) s.hattrick = true;
    if (day.cats.size >= 3) s.mixday = true;
    if (day.date.getDay() === 6) { const sun = new Date(day.date); sun.setDate(sun.getDate() + 1); if (days.has(dayKey(sun))) s.weekend = true; }
  }
  s.fullset = Math.min(...CAT_ORDER.map(c => s.cats[c]));
  return s;
}

export function valueOf(t, s) {
  if (t.id === 'points') return s.xp;
  if (t.id === 'finds') return s.count;
  if (t.id === 'rare') return s.rar.rare + s.rar.ultra;
  if (t.id === 'ultra') return s.rar.ultra;
  if (CATEGORIES[t.id]) return s.cats[t.id];
  return s[t.id] || 0;
}

// Every sticker key these stats have earned: "card:2" is the Silver Card Keeper, "owl" is Night Owl.
export function earnedKeys(s) {
  const keys = [];
  for (const t of TIERED) { const v = valueOf(t, s); t.goal.forEach((g, i) => { if (v >= g) keys.push(`${t.id}:${i + 1}`); }); }
  for (const x of SPECIALS) if (x.test(s)) keys.push(x.id);
  return keys;
}

// The highest tier earned so far (0 = not started), from the saved earned map.
export const tierOf = (t, earned) => { let n = 0; for (let i = 1; i <= TIERS.length; i++) if (earned[`${t.id}:${i}`]) n = i; return n; };

// Friendly description of one earned key, for the reward screen and the sticker book.
export function describe(key) {
  const [id, tierStr] = key.split(':');
  const x = SPECIALS.find(m => m.id === id);
  if (x) return { key, id, title: x.title, icon: x.icon, tier: 0, special: true, secret: !!x.secret, desc: x.desc };
  const t = TIERED.find(m => m.id === id), tier = +tierStr;
  return { key, id, tier, title: t.names?.[tier - 1] || t.title, base: t.title, icon: t.icons?.[tier - 1] || t.icon, tierName: TIERS[tier - 1].name, desc: t.say(t.goal[tier - 1]) };
}

// What to aim for next: the tiered stickers closest to their next level.
export function nextGoals(s, earned, n = 3, prefer = null) {
  const list = [];
  TIERED.forEach((t, order) => {
    const tier = tierOf(t, earned);
    if (tier >= TIERS.length) return;
    const goal = t.goal[tier], v = Math.min(valueOf(t, s), goal);
    if (v >= goal) return;
    list.push({ t, tier: tier + 1, goal, v, frac: v / goal, left: goal - v, order, text: t.need(goal - v, s, goal),
      title: t.names ? t.names[tier] : `${tier ? TIERS[tier].name + ' ' : ''}${t.title}`, tierName: TIERS[tier].name, icon: t.icons?.[tier] || t.icon });
  });
  const first = t => (t.id === 'finds' ? 0 : 1);   // with nothing yet, First Find is the goal to show first
  list.sort((a, b) => (prefer && (b.t.id === prefer) - (a.t.id === prefer)) || b.frac - a.frac || a.left - b.left || first(a.t) - first(b.t) || a.order - b.order);
  return list.slice(0, n);
}

// Saves from the first version used different sticker names: carry them over with their dates.
const OLD = { first: 'finds:1', five: 'finds:2', ten: 'finds:3', rare: 'rare:1', ultra: 'ultra:1', pristine: 'pristine:1', k1: 'points:1', k10: 'points:3', k100: 'points:5' };
export function migrateEarned(earned) {
  let changed = false;
  for (const [old, now] of Object.entries(OLD)) {
    if (earned[old]) { if (!earned[now]) earned[now] = earned[old]; delete earned[old]; changed = true; }
  }
  return changed;
}
