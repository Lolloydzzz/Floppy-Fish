/* data.js - static game data and pure helpers. No network, no DOM state. */
'use strict';

const RN = ['Common', 'Uncommon', 'Rare', 'Legendary', 'Mythical', 'Albino'];

const RODS = [
  { n: 'Twig Rod',       p: 0,    speed: 1,    zone: .30, luck: 0,  col: '#a9825a' },
  { n: 'Bamboo Rod',     p: 120,  speed: 1.2,  zone: .34, luck: .4, col: '#d8c07a' },
  { n: 'Fiberglass Rod', p: 600,  speed: 1.45, zone: .38, luck: .9, col: '#6fd0e0' },
  { n: 'Carbon Rod',     p: 2200, speed: 1.75, zone: .42, luck: 1.5, col: '#3a3f4a' },
  { n: 'Golden Rod',     p: 7500, speed: 2.1,  zone: .48, luck: 2.4, col: '#ffcf4d' }
];

const BOATS = [
  { n: 'Wooden Raft',    p: 0,     cap: 5,  col: '#9b7348' },
  { n: 'Rowboat',        p: 250,   cap: 10, col: '#c4573d' },
  { n: 'Skiff',          p: 1000,  cap: 18, col: '#3f86c9' },
  { n: 'Trawler',        p: 3500,  cap: 30, col: '#2f9a7a' },
  { n: 'Explorer Yacht', p: 11000, cap: 50, col: '#f1ede2' }
];

/* Bait is used up one piece per cast. speed multiplies bite speed, luck adds to rod luck,
   myth multiplies the chance of a mythical fish. */
const BAITS = [
  { id: 'worm',   n: 'Worm',          p: 6,   speed: 1.25, luck: 0,  myth: 1,  d: 'Bites come 25% faster' },
  { id: 'minnow', n: 'Shiny Minnow',  p: 30,  speed: 1,    luck: .6, myth: 1,  d: '+60% rare luck' },
  { id: 'grub',   n: 'Golden Grub',   p: 140, speed: 1.15, luck: 1.4, myth: 2, d: '+140% rare luck, faster bites' },
  { id: 'mythic', n: 'Mythic Lure',   p: 1500, speed: 1,   luck: 1,  myth: 6,  d: 'Mythical fish 6x more likely' }
];

/* fish: [name, rarity, colour, base value, min cm, max cm]  rarity 4 = Mythical */
const LOCS = [
  { id: 'pond', n: 'Lily Pond', boat: 0, sky: ['#9fd8ee', '#e6f6f0'], water: ['#4aa38e', '#1f6b66'], sun: '#fff3b0',
    fish: [['Pond Minnow', 0, '#8fc7a8', 4, 5, 12], ['Bluegill', 0, '#5f9fd0', 6, 10, 24], ['Golden Carp', 1, '#f0b43c', 16, 25, 60],
           ['Mud Catfish', 1, '#8a7660', 20, 30, 70], ['Pearl Koi', 2, '#f4d7e6', 55, 40, 80], ['Moon Koi', 3, '#c9d4ff', 160, 60, 110],
           ['Jade Dragon Carp', 4, '#34e0a1', 6000, 150, 300]] },
  { id: 'river', n: 'Mossy River', boat: 1, sky: ['#a9cfe8', '#e8efe0'], water: ['#4c93b0', '#255f7e'], sun: '#fff7d0',
    fish: [['Brook Trout', 0, '#7cae6a', 8, 15, 40], ['Silver Chub', 0, '#b9c7cf', 10, 20, 45], ['River Perch', 1, '#d9a441', 24, 25, 50],
           ['Whisker Barbel', 1, '#a58f72', 30, 40, 90], ['Rainbow Salmon', 2, '#e57f8e', 90, 60, 110], ['Ghost Sturgeon', 3, '#dfe9ee', 260, 120, 250],
           ['Hydra Eel', 4, '#b06bff', 9000, 200, 420]] },
  { id: 'lake', n: 'Amber Lake', boat: 2, sky: ['#f6b27a', '#fbe3b9'], water: ['#3c7fae', '#173f66'], sun: '#ffe7a3',
    fish: [['Lake Bass', 0, '#6e9a5a', 14, 25, 55], ['Walleye', 0, '#c2b36a', 18, 30, 70], ['Lake Pike', 1, '#5fa383', 40, 50, 110],
           ['Silver Carp', 1, '#aab8c2', 48, 50, 100], ['Amber Muskie', 2, '#e0912f', 150, 90, 150], ['Lake Lord', 3, '#6b5bd6', 420, 140, 220],
           ['Phoenix Pike', 4, '#ff6a3d', 14000, 180, 300]] },
  { id: 'reef', n: 'Coral Reef', boat: 3, sky: ['#7fd6e6', '#d9f6ef'], water: ['#22b3c4', '#0b6a85'], sun: '#fffbe0',
    fish: [['Clownfish', 0, '#ff8a3d', 30, 6, 12], ['Blue Tang', 0, '#3f8cff', 36, 15, 30], ['Lionfish', 1, '#d4573e', 85, 20, 40],
           ['Angelfish', 1, '#f2d04a', 95, 15, 30], ['Mandarin Dragonet', 2, '#33c7b0', 260, 5, 10], ['Coral King', 3, '#ff5fa2', 700, 100, 200],
           ['Siren Angelfish', 4, '#ff7ad9', 22000, 60, 120]] },
  { id: 'deep', n: 'Midnight Trench', boat: 4, sky: ['#1b2a4a', '#3a3f6b'], water: ['#0f3a63', '#030f24'], sun: '#dfe7ff',
    fish: [['Lanternfish', 0, '#4f86a8', 60, 6, 15], ['Viperfish', 0, '#46607d', 75, 20, 35], ['Anglerfish', 1, '#7a4f7a', 170, 30, 90],
           ['Gulper Eel', 1, '#3a3f66', 200, 60, 150], ['Oarfish', 2, '#c8d6e0', 520, 200, 500], ['Abyss Leviathan', 3, '#2fe0c2', 1500, 300, 800],
           ['Kraken Spawn', 4, '#5af0ff', 40000, 400, 900]] }
];

const FISH = {};
LOCS.forEach(L => {
  L.fish = L.fish.map((f, i) => {
    const o = { id: L.id + i, loc: L.id, name: f[0], r: f[1], col: f[2], base: f[3], min: f[4], max: f[5] };
    FISH[o.id] = o;
    return o;
  });
});
const TOTAL = Object.keys(FISH).length;
/* Albino twin of every regular species: pale body, pink eye, 8x value, and much rarer than a Mythical.
   Its id is "<species>_a"; it is a normal fish record everywhere else (bag, trade, auction, display case). */
const ALB_CHANCE = 0.001;   /* 0.1% of catches (1 in 1000) before luck */
const ALB_X = 8;
Object.keys(FISH).forEach(id => { const f = FISH[id]; FISH[id + '_a'] = Object.assign({}, f, { id: id + '_a', of: id, alb: true, r: 5, br: f.r, name: 'Albino ' + f.name, col: '#f7f2ec', base: f.base * ALB_X }); });
const ALBINOS = Object.keys(FISH).filter(id => FISH[id].alb).map(id => FISH[id]);

const SWATCH = ['#ff8a3d', '#ffd34d', '#5fd69a', '#4fb3ff', '#a78bfa', '#ff6fa8', '#ef4f4f', '#2dd4bf', '#94a3b8', '#f5f5f4'];
const ACCS = [['none', 'None'], ['cap', 'Cap'], ['crown', 'Crown'], ['shades', 'Shades'], ['bow', 'Bow'], ['halo', 'Halo'], ['wizard', 'Wizard hat'], ['pirate', 'Pirate hat'], ['ninja', 'Ninja band']];
const FRAMES = [['none', 'None'], ['bronze', 'Bronze'], ['silver', 'Silver'], ['gold', 'Gold'], ['emerald', 'Emerald'], ['rainbow', 'Rainbow'], ['aurora', 'Aurora']];

/* ---------- achievements ---------- */
function ctxOf(S) {
  let sp = 0, maxR = -1, locDone = false, big = 0;
  Object.keys(S.book).forEach(id => {
    const f = FISH[id]; if (!f) return;
    if (!f.ev && !f.alb) sp++; maxR = Math.max(maxR, Math.min(f.r, 4)); big = Math.max(big, S.book[id].best || 0);
  });
  LOCS.forEach(L => { if (L.fish.every(f => S.book[f.id])) locDone = true; });
  return { sp, maxR, locDone, big };
}
const ACHS = [
  { id: 'first',  n: 'First Catch',      d: 'Land your first fish',            t: 'Rookie', ck: S => S.st.caught >= 1 },
  { id: 'c10',    n: 'Getting Hooked',   d: 'Catch 10 fish',                   ck: S => S.st.caught >= 10 },
  { id: 'c100',   n: 'Seasoned Angler',  d: 'Catch 100 fish',                  t: 'Seasoned', ck: S => S.st.caught >= 100 },
  { id: 'c500',   n: 'Master Angler',    d: 'Catch 500 fish',                  t: 'Master Angler', ck: S => S.st.caught >= 500 },
  { id: 'sp10',   n: 'Collector',        d: 'Discover 10 species',             ck: (S, c) => c.sp >= 10 },
  { id: 'sp25',   n: 'Curator',          d: 'Discover 25 species',             t: 'Curator', ck: (S, c) => c.sp >= 25 },
  { id: 'loc',    n: 'Local Legend',     d: 'Discover every fish in one water', t: 'Local Legend', ck: (S, c) => c.locDone },
  { id: 'rare',   n: 'Rare Find',        d: 'Catch a rare fish',               ck: (S, c) => c.maxR >= 2 },
  { id: 'leg',    n: 'Legend Hunter',    d: 'Catch a legendary fish',          t: 'Legend Hunter', ck: (S, c) => c.maxR >= 3 },
  { id: 'alb1',   n: 'Pale Ghost',       d: 'Catch an albino fish',            t: 'Albino Hunter', ck: S => Object.keys(S.book).some(id => FISH[id] && FISH[id].alb) },
  { id: 'alb5',   n: 'Ghost Collector',  d: 'Find 5 different albino fish',    t: 'Ghost Collector', ck: S => Object.keys(S.book).filter(id => FISH[id] && FISH[id].alb).length >= 5 },
  { id: 'myth',   n: 'Touched by Myth',  d: 'Catch a mythical fish',           t: 'Myth Touched', ck: (S, c) => c.maxR >= 4 },
  { id: 'big',    n: 'The Big One',      d: 'Land a fish over 2 metres',       t: 'Big Catch', ck: (S, c) => c.big >= 200 },
  { id: 'rich',   n: 'Pocket Change',    d: 'Earn 1,000 coins in total',       ck: S => S.st.earned >= 1000 },
  { id: 'tycoon', n: 'Fish Tycoon',      d: 'Earn 25,000 coins in total',      t: 'Tycoon', ck: S => S.st.earned >= 25000 },
  { id: 'boat',   n: 'Captain',          d: 'Own a Trawler',                   t: 'Captain', ck: S => S.boat >= 3 },
  { id: 'rod',    n: 'Golden Touch',     d: 'Own the Golden Rod',              ck: S => S.rod >= 4 },
  { id: 'bait',   n: 'Bait and Switch',  d: 'Use 25 pieces of bait',           ck: S => S.st.baitUsed >= 25 },
  { id: 'sail',   n: 'Globetrotter',     d: 'Fish in all 5 waters',            t: 'Globetrotter', ck: S => Object.keys(S.st.sailed).length >= 5 },
  { id: 'sold',   n: 'Gavel Time',       d: 'Sell a fish at auction',          ck: S => S.st.sold >= 1 },
  { id: 'won',    n: 'Winning Bid',      d: 'Win an auction',                  ck: S => S.st.won >= 1 },
  { id: 'post',   n: 'Say Something',    d: 'Write a post',                    ck: S => S.st.posts >= 1 },
  { id: 'chat',   n: 'Chatterbox',       d: 'Send 10 chat messages',           ck: S => S.st.chats >= 10 },
  { id: 'ench',   n: 'Enchanter',        d: 'Max out one enchant',             ck: S => Object.keys(S.ench || {}).some(k => S.ench[k] >= 5) },
  { id: 'reborn', n: 'Reborn',           d: 'Rebirth for the first time',      t: 'Reborn', ck: S => (S.pres || 0) >= 1 },
  { id: 'c1000', n: 'Legendary Angler', d: 'Catch 1,000 fish', t: 'Legendary', ck: S => S.st.caught >= 1000 },
  { id: 'sp35',   n: 'Completionist',    d: 'Discover every regular species', t: 'Completionist', ck: (S, c) => c.sp >= TOTAL },
  { id: 'streak7', n: 'Dedicated',        d: 'Log in 7 days in a row',          t: 'Dedicated', ck: S => (S.streak && S.streak.best >= 7) },
  { id: 'quest10', n: 'Quest Runner',     d: 'Finish 10 daily quests',          t: 'Quest Runner', ck: S => S.st.quests >= 10 },
  { id: 'night',  n: 'Night Owl',        d: 'Catch a fish at night',           t: 'Night Owl', ck: S => S.st.night >= 1 },
  { id: 'rain',   n: 'Rainy Day',        d: 'Catch 5 fish while it rains',     t: 'Rainmaker', ck: S => S.st.rain >= 5 },
  { id: 'event',  n: 'Festival Fan',     d: 'Catch a festival fish',           t: 'Festival Star', ck: S => S.st.event >= 1 },
  { id: 'tour',   n: 'Contest Winner',   d: 'Place in the top 3 of a daily contest', t: 'Champion', ck: S => S.st.tour >= 1 },
  { id: 'crew',   n: 'Team Player',      d: 'Join a crew',                     t: 'Crewmate', ck: S => !!S.crew },
  { id: 'trade',  n: 'Dealmaker',        d: 'Complete a trade with a friend',  t: 'Dealmaker', ck: S => S.st.trades >= 1 },
  { id: 'gift',   n: 'Generous Soul',    d: 'Send a coin gift to a friend',    t: 'Generous', ck: S => S.st.gifts >= 1 },
  { id: 'share',  n: 'Show-off',         d: 'Share a catch on the Feed',       t: 'Show-off', ck: S => S.st.shared >= 1 },
  { id: 'aqua',   n: 'Aquarist',         d: 'Place 3 things in your aquarium', t: 'Aquarist', ck: S => !!(S.aq && S.aq.decor.length >= 3) }
];
const ACH = {}; ACHS.forEach(a => { ACH[a.id] = a; });

/* ---------- helpers ---------- */
function esc(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
function shade(hex, p) {
  const n = parseInt(hex.slice(1), 16); let r = n >> 16, g = (n >> 8) & 255, b = n & 255;
  const f = p < 0 ? 0 : 255, t = Math.abs(p);
  r = Math.round((f - r) * t + r); g = Math.round((f - g) * t + g); b = Math.round((f - b) * t + b);
  return '#' + ((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1);
}
function accSVG(acc) {
  if (acc === 'crown') return '<path d="M58 12 L60 1 L66 8 L72 1 L75 13 Z" fill="#ffd166" stroke="#b8860b" stroke-width="1"/>';
  if (acc === 'cap')   return '<path d="M56 13 Q68 -3 82 15 Z" fill="#ff5a4d"/><rect x="74" y="12" width="15" height="3.5" rx="1.7" fill="#c43d30"/>';
  if (acc === 'shades') return '<rect x="66" y="21" width="17" height="8.5" rx="3.5" fill="#10202b"/><rect x="68" y="23" width="5" height="2" rx="1" fill="#6fd0e0" opacity=".7"/>';
  if (acc === 'bow')   return '<path d="M46 42 L37 35 L37 49 Z M46 42 L55 35 L55 49 Z" fill="#ff6fa8"/><circle cx="46" cy="42" r="3" fill="#d94a85"/>';
  if (acc === 'halo')  return '<ellipse cx="68" cy="6" rx="12" ry="3.6" fill="none" stroke="#ffd966" stroke-width="2.4"/><ellipse cx="68" cy="6" rx="12" ry="3.6" fill="none" stroke="#fff6c4" stroke-width=".8"/>';
  if (acc === 'wizard') return '<path d="M55 15 L69 -8 L82 16Z" fill="#6b4bd6" stroke="#3d2a8c" stroke-width=".8"/><ellipse cx="68.5" cy="15" rx="16" ry="3.2" fill="#5538b0"/><circle cx="68" cy="4" r="1.6" fill="#ffd966"/><circle cx="73" cy="9" r="1.1" fill="#ffd966"/>';
  if (acc === 'pirate') return '<path d="M53 15 Q68 -6 85 15 Q69 10 53 15Z" fill="#1d1d26"/><circle cx="68" cy="6" r="2.4" fill="#f4f0e0"/><path d="M65 10 l6 0 M68 7 l0 6" stroke="#1d1d26" stroke-width=".9"/>';
  if (acc === 'ninja') return '<path d="M55 20 Q70 11 87 17 L87 23 Q71 18 55 26Z" fill="#e0364a"/><path d="M55 25 L46 32 M55 22 L47 24" stroke="#e0364a" stroke-width="3" stroke-linecap="round"/>';
  return '';
}
/* ---------- fish art ----------
   Each species is a body shape (archetype) plus colours, a pattern and sometimes extras.
   Everything is drawn facing right in a 100 x 60 box and shaded with a gradient. */
let _fid = 0;
const FA = {
  std: { tail: 'M20 30 L3 11 Q10 30 3 49 Z', body: 'M15 30 C24 11 52 7 73 14 C85 18 93 26 95 31 C93 36 85 44 73 47 C52 53 24 49 15 30 Z',
    dorsal: 'M34 15 L38 5 L45 9 L51 3 L58 9 L66 11 L68 14 Q50 8 34 15Z', anal: 'M30 44 L25 53 L42 47 Z', pelv: 'M52 47 L47 56 L61 49Z',
    pect: 'M64 33 Q57 43 65 46 Q71 40 64 33Z', eye: [80, 26, 5], gill: 'M71 19 Q66 30 71 42', mouth: 'M94 32 Q89 35 85 33', hl: 'M26 21 Q50 11 76 18' },
  slim: { tail: 'M16 30 L1 13 Q7 30 1 47 Z', body: 'M10 30 C20 21 46 16 72 18 C84 19 93 25 97 30 C93 36 84 41 72 42 C46 44 20 39 10 30 Z',
    dorsal: 'M40 19 Q46 7 58 18Z', anal: 'M32 40 L28 49 L44 42Z', pelv: 'M52 42 L48 51 L61 43Z',
    pect: 'M66 33 Q60 41 67 43 Q71 38 66 33Z', eye: [82, 27, 4.2], gill: 'M74 20 Q70 30 74 40', mouth: 'M96 31 Q91 33 88 32', hl: 'M20 25 Q46 19 78 22' },
  pike: { tail: 'M12 31 L0 15 Q5 31 0 47 Z', body: 'M7 31 C18 23 50 20 76 22 C88 23 96 27 99 31 C96 35 88 39 76 40 C50 42 18 39 7 31Z',
    dorsal: 'M13 24 L19 11 L36 22 Z', anal: 'M13 38 L21 50 L36 39Z', pelv: 'M46 40 L42 49 L57 41Z',
    pect: 'M68 34 Q62 42 69 43 Q73 38 68 34Z', eye: [85, 27, 3.8], gill: 'M77 24 Q73 31 77 38', mouth: 'M99 31 Q92 34 86 33', hl: 'M16 27 Q50 22 84 25' },
  carp: { tail: 'M17 30 L2 9 Q9 30 2 51 Z', body: 'M13 30 C22 9 52 3 74 12 C87 17 95 25 95 31 C95 38 87 46 74 49 C52 55 22 49 13 30Z',
    dorsal: 'M28 13 Q50 -1 73 11 L73 15 Q50 9 28 16 Z', anal: 'M30 46 L27 55 L45 49Z', pelv: 'M54 49 L50 57 L65 51Z',
    pect: 'M64 34 Q57 45 66 47 Q72 41 64 34Z', eye: [81, 26, 4.6], gill: 'M72 18 Q66 30 72 43', mouth: 'M95 33 Q91 36 87 35', hl: 'M24 18 Q50 8 78 16' },
  cat: { tail: 'M15 30 Q-1 12 2 30 Q-1 48 15 30Z', body: 'M11 30 C24 21 50 16 73 18 C87 19 97 24 98 31 C97 38 87 43 73 44 C50 45 24 40 11 30Z',
    dorsal: 'M44 18 L47 8 L58 18Z', anal: 'M22 38 Q34 48 48 41Z', pelv: 'M54 43 L50 52 L63 44Z',
    pect: 'M66 36 Q60 45 68 47 Q73 41 66 36Z', eye: [86, 25, 3.4], gill: 'M76 22 Q73 32 76 41', mouth: 'M98 32 Q93 36 88 35', hl: 'M22 26 Q50 19 82 23' },
  disc: { tail: 'M26 30 L9 16 Q14 30 9 44Z', body: 'M24 30 C28 8 56 4 76 14 C88 20 92 26 92 30 C92 34 88 40 76 46 C56 56 28 52 24 30Z',
    dorsal: 'M36 11 Q44 0 62 2 Q57 8 62 10Z', anal: 'M36 49 Q44 58 62 56 Q57 51 62 50Z', pelv: 'M58 51 Q56 57 63 58 Q64 54 62 50Z',
    pect: 'M66 33 Q60 41 68 43 Q72 38 66 33Z', eye: [79, 25, 4.8], gill: 'M71 14 Q66 30 71 46', mouth: 'M91 31 Q88 33 85 32', hl: 'M34 16 Q56 6 78 18' }
};

const _SPOTS = [[34, 22], [44, 30], [54, 20], [60, 34], [70, 26], [40, 38], [50, 41], [28, 30], [66, 40], [76, 32], [58, 27], [46, 24]];
const _BLOT = [[30, 24, 7, 4], [46, 20, 8, 4], [62, 24, 7, 4], [38, 38, 8, 4], [56, 40, 8, 4], [72, 34, 6, 4], [24, 34, 5, 3]];
const PAT = {
  none: () => '',
  lat: (c, c2) => '<path d="M12 31 L96 30" stroke="' + c2 + '" stroke-width="3.4" opacity=".7" stroke-linecap="round"/>',
  bars: (c, c2) => [30, 40, 50, 60, 70].map(x => '<path d="M' + x + ' 4 Q' + (x + 3) + ' 30 ' + x + ' 56" stroke="' + c2 + '" stroke-width="4.2" fill="none" opacity=".55"/>').join(''),
  lionbars: (c, c2) => [28, 38, 48, 58, 68].map(x => '<path d="M' + x + ' 4 Q' + (x + 3) + ' 30 ' + x + ' 56" stroke="#f9ead3" stroke-width="3.4" fill="none" opacity=".85"/>').join(''),
  spots: (c, c2) => _SPOTS.map(p => '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="2.1" fill="' + c2 + '" opacity=".75"/>').join(''),
  trout: (c, c2) => _SPOTS.map(p => '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="2.8" fill="#8fd0ff" opacity=".8"/><circle cx="' + p[0] + '" cy="' + p[1] + '" r="1.5" fill="#e03a3a"/>').join(''),
  bean: (c, c2) => _SPOTS.map(p => '<ellipse cx="' + p[0] + '" cy="' + p[1] + '" rx="3.2" ry="1.8" fill="' + c2 + '" opacity=".7"/>').join(''),
  mottle: (c, c2) => _BLOT.map(b => '<ellipse cx="' + b[0] + '" cy="' + b[1] + '" rx="' + b[2] + '" ry="' + b[3] + '" fill="' + c2 + '" opacity=".4"/>').join(''),
  blotch: (c, c2) => _BLOT.map(b => '<ellipse cx="' + b[0] + '" cy="' + (b[1] < 30 ? 28 : 33) + '" rx="4.6" ry="3.6" fill="' + c2 + '" opacity=".55"/>').join(''),
  rainbow: () => '<path d="M10 27 L96 26" stroke="#ff7aa8" stroke-width="3.6" opacity=".85"/><path d="M10 32 L96 31" stroke="#ffd166" stroke-width="2.2" opacity=".8"/><path d="M10 36 L96 35" stroke="#6fd0e0" stroke-width="2.2" opacity=".75"/>',
  scales: (c, c2, dd) => { let s = ''; for (let r = 0; r < 6; r++) for (let k = 0; k < 9; k++) { const x = 20 + k * 8 + (r % 2) * 4, y = 10 + r * 8; s += 'M' + x + ' ' + y + ' Q' + (x + 5) + ' ' + (y + 4) + ' ' + x + ' ' + (y + 8) + ' '; } return '<path d="' + s + '" stroke="' + dd + '" stroke-width="1" fill="none" opacity=".3"/>'; },
  clown: () => [[66, 6], [42, 8], [21, 4]].map(b => '<path d="M' + b[0] + ' 2 L' + (b[0] + b[1]) + ' 2 L' + (b[0] + b[1] + 2) + ' 58 L' + (b[0] + 2) + ' 58Z" fill="#fff" stroke="#14202b" stroke-width="1.6"/>').join(''),
  tang: () => '<path d="M32 24 C46 12 68 16 72 28 C62 26 52 30 48 42 C40 40 32 34 32 24Z" fill="#12234a" opacity=".92"/><path d="M34 26 C46 17 62 20 66 28" stroke="#ffd23f" stroke-width="1.2" fill="none" opacity=".8"/>',
  angel: (c, c2) => [40, 52, 64].map(x => '<path d="M' + x + ' 6 Q' + (x + 5) + ' 30 ' + x + ' 54" stroke="' + c2 + '" stroke-width="2.6" fill="none" opacity=".65"/>').join(''),
  swirl: (c, c2) => '<path d="M14 22 Q28 10 40 24 T66 20 T96 28" stroke="' + c2 + '" stroke-width="3.2" fill="none"/><path d="M14 32 Q28 20 40 34 T66 30 T96 38" stroke="#2a6fff" stroke-width="3" fill="none" opacity=".9"/><path d="M14 42 Q28 30 40 44 T66 40 T96 48" stroke="' + c2 + '" stroke-width="3.2" fill="none"/>',
  pearl: (c, c2) => '<ellipse cx="38" cy="26" rx="9" ry="6" fill="#ffa7c4" opacity=".55"/><ellipse cx="62" cy="36" rx="8" ry="5" fill="#ffc2d6" opacity=".6"/><ellipse cx="52" cy="22" rx="16" ry="4" fill="#fff" opacity=".35"/><ellipse cx="30" cy="38" rx="6" ry="4" fill="#ffa7c4" opacity=".45"/>',
  moon: () => '<path d="M46 16 A13 13 0 1 0 58 40 A10 10 0 1 1 46 16Z" fill="#f7d65a" stroke="#d9a21a" stroke-width=".8"/><circle cx="68" cy="20" r="1.5" fill="#f7d65a"/><circle cx="30" cy="22" r="1.3" fill="#f7d65a"/><circle cx="74" cy="38" r="1.3" fill="#f7d65a"/>',
  flame: () => '<path d="M12 40 Q24 22 34 38 Q44 20 54 36 Q64 18 76 34 Q84 22 94 30" stroke="#ffd166" stroke-width="4" fill="none" opacity=".85"/><path d="M12 44 Q24 30 34 42 Q44 28 54 40 Q64 26 76 38" stroke="#fff3a3" stroke-width="2" fill="none" opacity=".8"/>',
  coral: (c, c2) => _SPOTS.map(p => '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="1.7" fill="#fff" opacity=".85"/>').join('') + '<path d="M18 30 Q50 26 90 32" stroke="' + c2 + '" stroke-width="2.2" fill="none" opacity=".5"/>',
  siren: (c, c2) => '<path d="M20 20 Q40 4 64 12" stroke="#fff" stroke-width="1.6" fill="none" opacity=".6"/><path d="M26 38 Q46 50 70 40" stroke="#7a6bff" stroke-width="3" fill="none" opacity=".6"/>' + [44, 56, 68].map(x => '<path d="M' + x + ' 6 Q' + (x + 5) + ' 30 ' + x + ' 54" stroke="#b37aff" stroke-width="2.2" fill="none" opacity=".55"/>').join(''),
  photo: () => [26, 34, 42, 50, 58, 66, 74].map(x => '<circle cx="' + x + '" cy="' + (40 + (x > 50 ? 1 : 0)) + '" r="3" fill="#aef9ff" opacity=".3"/><circle cx="' + x + '" cy="' + (40 + (x > 50 ? 1 : 0)) + '" r="1.3" fill="#e9ffff"/>').join('')
};

const EXTRA = {
  ear: () => '<path d="M71 25 Q76 26 76 30 Q74 33 71 32 Z" fill="#1d3f66" opacity=".85"/>',
  barbels: (A, c, dd) => '<g stroke="' + dd + '" stroke-width="1.1" fill="none" stroke-linecap="round"><path d="M93 33 Q99 37 97 44"/><path d="M93 31 Q100 31 100 25"/></g>',
  catwhisk: (A, c, dd) => '<g stroke="' + dd + '" stroke-width="1.3" fill="none" stroke-linecap="round"><path d="M96 31 Q100 24 98 17"/><path d="M96 34 Q101 40 98 48"/><path d="M92 36 Q95 44 89 50"/><path d="M95 29 Q99 28 100 22"/></g>',
  crown: () => '<path d="M56 11 L58 3 L63 9 L67 1 L71 9 L76 3 L77 14Z" fill="#ffd166" stroke="#b8860b" stroke-width=".8"/>',
  dragon: () => '<g fill="none" stroke-linecap="round"><path d="M70 14 Q70 4 62 1" stroke="#ffd36a" stroke-width="2"/><path d="M77 16 Q82 6 75 0" stroke="#ffd36a" stroke-width="2"/><path d="M94 32 Q100 28 99 18" stroke="#7bf3c8" stroke-width="1.6"/><path d="M94 35 Q100 41 98 52" stroke="#7bf3c8" stroke-width="1.6"/></g>',
  lion: (A, c, dd) => {
    let s = '<g stroke="' + dd + '" stroke-width=".7" fill="#f2e0c6" fill-opacity=".9">';
    for (let i = 0; i < 6; i++) s += '<path d="M' + (32 + i * 6) + ' 14 L' + (26 + i * 8) + ' 1 L' + (36 + i * 6) + ' 13Z" fill="' + (i % 2 ? '#f2e0c6' : '#d4573e') + '"/>';
    for (let i = 0; i < 7; i++) s += '<path d="M64 36 L' + (12 + i * 9) + ' 55 L' + (18 + i * 9) + ' 57Z" fill="' + (i % 2 ? '#f2e0c6' : '#d4573e') + '" fill-opacity=".85"/>';
    return s + '</g>';
  },
  crest: () => '<g stroke="#ff9ec4" stroke-width="2" fill="none" stroke-linecap="round"><path d="M64 12 Q62 4 66 0"/><path d="M70 12 Q70 3 76 2"/><path d="M76 16 Q82 10 86 12"/><path d="M66 8 Q70 6 71 2"/></g>',
  ribbons: () => '<g fill="#d9c2ff" fill-opacity=".5" stroke="#b894ff" stroke-width=".7"><path d="M38 12 Q24 2 12 8 Q26 10 36 18Z"/><path d="M38 48 Q24 58 12 52 Q26 50 36 42Z"/></g><circle cx="20" cy="12" r="1.4" fill="#fff"/><circle cx="12" cy="50" r="1.2" fill="#fff"/><circle cx="90" cy="10" r="1.3" fill="#fff"/>'
};

/* one entry per species id: a = body shape, c = main colour (default: the species colour), c2 = pattern colour,
   bl = belly colour, fc = fin colour, p = pattern, x = extra, ec = eye colour */
const SP = {
  pond0: { a: 'slim', p: 'lat', c2: '#2d6b55', bl: '#f2fff6' },
  pond1: { a: 'std', p: 'bars', c2: '#2b5f96', bl: '#ff9f43', x: 'ear', fc: '#4a86bd' },
  pond2: { a: 'carp', p: 'scales', c2: '#a8680a', bl: '#ffe08a', x: 'barbels' },
  pond3: { a: 'cat', p: 'mottle', c2: '#4a3a2c', bl: '#d3c2a8', x: 'catwhisk' },
  pond4: { a: 'carp', p: 'pearl', bl: '#fff1f6', x: 'barbels', fc: '#ffd0e0' },
  pond5: { a: 'carp', p: 'moon', bl: '#f4f7ff', x: 'barbels', fc: '#dbe3ff' },
  pond6: { a: 'carp', p: 'scales', c2: '#0b7a55', bl: '#c9ffe9', x: 'dragon', fc: '#ffd36a' },
  river0: { a: 'slim', p: 'trout', bl: '#ffb36b', fc: '#d9833a' },
  river1: { a: 'slim', p: 'scales', c2: '#5e7480', bl: '#ffffff', fc: '#cfdbe2' },
  river2: { a: 'std', p: 'bars', c2: '#5a4310', bl: '#fff0a0', fc: '#e8742a' },
  river3: { a: 'slim', p: 'mottle', c2: '#6b573a', bl: '#e5d6bf', x: 'barbels' },
  river4: { a: 'slim', p: 'rainbow', bl: '#fff0f2', fc: '#f29bb0' },
  river5: { custom: 'sturgeon' },
  river6: { custom: 'hydra' },
  lake0: { a: 'std', p: 'blotch', c2: '#2f4a25', bl: '#eef5c8' },
  lake1: { a: 'slim', p: 'mottle', c2: '#6f6420', bl: '#fff5c4', ec: '#f0f7c0' },
  lake2: { a: 'pike', p: 'bean', c2: '#d9f2b8', bl: '#f2fff0' },
  lake3: { a: 'carp', p: 'scales', c2: '#6b7d89', bl: '#ffffff', fc: '#cfd8de' },
  lake4: { a: 'pike', p: 'bars', c2: '#6e3a0b', bl: '#ffe3a8', fc: '#c9721c' },
  lake5: { a: 'std', p: 'scales', c2: '#2d2488', bl: '#bfb5ff', x: 'crown', fc: '#4c3fb8' },
  lake6: { a: 'pike', p: 'flame', bl: '#ffe08a', fc: '#ffb02e', tail: 'M14 31 Q6 24 9 15 Q3 21 2 10 Q-3 26 3 33 Q-1 43 7 50 Q9 42 13 46 Q17 40 14 31Z' },
  reef0: { a: 'std', p: 'clown', bl: '#ff9d54', fc: '#ff7a1f' },
  reef1: { a: 'disc', p: 'tang', bl: '#5aa5ff', fc: '#ffd23f' },
  reef2: { a: 'std', p: 'lionbars', c2: '#fff', bl: '#a8392a', x: 'lion', fc: '#b24030' },
  reef3: { a: 'disc', p: 'angel', c2: '#2d5fb0', bl: '#fff3a8', fc: '#e8c030' },
  reef4: { a: 'std', p: 'swirl', c2: '#ff8a3d', bl: '#5be3cf', fc: '#2aa3d6', dorsal: 'M30 16 Q38 -2 50 4 Q56 -1 64 6 L68 14 Q50 8 30 16Z' },
  reef5: { a: 'disc', p: 'coral', c2: '#c43580', bl: '#ffc1dc', x: 'crest', fc: '#ff8fbf' },
  reef6: { a: 'disc', p: 'siren', bl: '#ffd9f4', x: 'ribbons', fc: '#d9a0ff' },
  deep0: { a: 'slim', p: 'photo', bl: '#9ec8e0', ec: '#cdf6ff' },
  deep1: { custom: 'viper' },
  deep2: { custom: 'angler' },
  deep3: { custom: 'gulper' },
  deep4: { custom: 'oar' },
  deep5: { custom: 'monster' },
  deep6: { custom: 'kraken' }
};

const CUSTOM = {
  sturgeon: (c, id) => '<defs><linearGradient id="' + id + 'g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9fb4c0"/><stop offset=".5" stop-color="' + c + '"/><stop offset="1" stop-color="#ffffff"/></linearGradient></defs>' +
    '<path d="M15 30 L2 6 Q10 24 8 33 L13 40Z" fill="#aebfca" stroke="#6f8796" stroke-width=".9"/><path d="M20 24 L26 12 L40 22Z M28 41 L24 51 L42 42Z" fill="#aebfca" stroke="#6f8796" stroke-width=".8"/>' +
    '<path d="M12 30 C24 21 54 17 78 21 C86 23 92 27 95 30 L100 32 L95 35 C91 39 85 41 78 41 C54 44 24 41 12 30Z" fill="url(#' + id + 'g)" stroke="#6f8796" stroke-width="1.1"/>' +
    [30, 38, 46, 54, 62, 70].map(x => '<path d="M' + x + ' 20 l3.5 -5 l3.5 5z" fill="#8aa0ae" stroke="#6f8796" stroke-width=".5"/>').join('') +
    '<g fill="#8aa0ae" opacity=".8">' + [32, 40, 48, 56, 64, 72].map(x => '<circle cx="' + x + '" cy="31" r="1.5"/>').join('') + '</g>' +
    '<path d="M76 22 Q72 30 76 40" stroke="#6f8796" fill="none" stroke-width="1.2"/><path d="M90 36 q1 5 -2 8 M94 36 q2 5 0 8" stroke="#6f8796" stroke-width="1" fill="none"/>' +
    '<circle cx="84" cy="27" r="3.4" fill="#fff"/><circle cx="85" cy="27.3" r="1.8" fill="#10202b"/>',
  hydra: (c, id) => {
    const d = shade(c, -.35), l = shade(c, .3);
    const neck = (p, hx, hy) => '<path d="' + p + '" stroke="' + shade(c, -.55) + '" stroke-width="9.5" fill="none" stroke-linecap="round"/><path d="' + p + '" stroke="' + c + '" stroke-width="7" fill="none" stroke-linecap="round"/><path d="' + p + '" stroke="' + l + '" stroke-width="2" fill="none" stroke-linecap="round" opacity=".55" transform="translate(0 1.6)"/>' +
      '<ellipse cx="' + hx + '" cy="' + hy + '" rx="8" ry="5.6" fill="' + c + '" stroke="' + shade(c, -.55) + '" stroke-width="1.2"/><circle cx="' + (hx + 2) + '" cy="' + (hy - 1.6) + '" r="2.4" fill="#fff"/><circle cx="' + (hx + 2.6) + '" cy="' + (hy - 1.4) + '" r="1.2" fill="#d4003a"/><path d="M' + (hx + 5) + ' ' + (hy + 2) + ' l2 3 l1 -3" fill="#fff"/>';
    return '<path d="M20 36 L2 28 Q8 38 2 50 Z" fill="' + d + '"/>' + '<ellipse cx="22" cy="38" rx="15" ry="11" fill="' + c + '" stroke="' + shade(c, -.55) + '" stroke-width="1.2"/><ellipse cx="22" cy="43" rx="10" ry="5" fill="' + l + '" opacity=".5"/>' +
      neck('M24 34 C40 32 50 12 66 14', 72, 14) + neck('M26 38 C46 42 62 32 80 33', 88, 33) + neck('M24 42 C40 52 54 54 68 49', 74, 49) +
      '<g fill="#7bffb4" opacity=".85"><circle cx="40" cy="27" r="1.3"/><circle cx="54" cy="33" r="1.3"/><circle cx="46" cy="50" r="1.3"/></g>';
  },
  viper: (c, id) => {
    const d = shade(c, -.4);
    return '<defs><linearGradient id="' + id + 'g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + shade(c, -.35) + '"/><stop offset=".55" stop-color="' + c + '"/><stop offset="1" stop-color="' + shade(c, .35) + '"/></linearGradient></defs>' +
      '<path d="M14 30 L1 14 Q6 30 1 46Z" fill="' + d + '"/><path d="M34 22 Q28 4 46 2 M40 21 L46 11 L52 21Z" stroke="' + d + '" stroke-width="1.3" fill="' + d + '"/><circle cx="47" cy="2.5" r="2.2" fill="#aef9ff"/>' +
      '<path d="M10 30 C22 22 44 20 66 21 C76 22 84 24 90 27 L99 25 L97 31 L99 38 L90 36 C84 40 74 42 66 41 C44 42 22 38 10 30Z" fill="url(#' + id + 'g)" stroke="' + shade(c, -.6) + '" stroke-width="1.1"/>' +
      '<path d="M90 29 L98 27 L97 33 L90 34Z" fill="#2a0f1e"/><path d="M92 28 L94 36 L90 29Z M96 27 L97 35 L93 30Z" fill="#fff"/><path d="M92 35 L95 29 L93 35Z" fill="#fff"/>' +
      [24, 32, 40, 48, 56, 64, 72].map(x => '<circle cx="' + x + '" cy="37" r="1.4" fill="#aef9ff"/>').join('') +
      '<path d="M76 22 Q72 31 76 40" stroke="' + shade(c, -.6) + '" fill="none" stroke-width="1.2"/><circle cx="82" cy="26" r="4.6" fill="#ffe27a"/><circle cx="83" cy="26.3" r="2.5" fill="#10202b"/><circle cx="84" cy="25.4" r=".9" fill="#fff"/>';
  },
  angler: (c, id) => {
    const d = shade(c, -.4);
    return '<defs><linearGradient id="' + id + 'g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + shade(c, -.35) + '"/><stop offset=".6" stop-color="' + c + '"/><stop offset="1" stop-color="' + shade(c, .2) + '"/></linearGradient><radialGradient id="' + id + 'r"><stop offset="0" stop-color="#fffbb0"/><stop offset="1" stop-color="#fffbb0" stop-opacity="0"/></radialGradient></defs>' +
      '<path d="M22 36 L4 24 Q9 38 4 52Z" fill="' + d + '"/>' +
      '<path d="M18 36 C14 18 40 11 62 15 C80 19 90 27 90 34 C90 46 76 55 56 55 C36 55 21 50 18 36Z" fill="url(#' + id + 'g)" stroke="' + shade(c, -.6) + '" stroke-width="1.2"/>' +
      '<g fill="' + shade(c, -.2) + '" opacity=".8"><circle cx="34" cy="28" r="2"/><circle cx="46" cy="22" r="2.4"/><circle cx="30" cy="42" r="2"/><circle cx="52" cy="46" r="2"/></g>' +
      '<path d="M90 33 C80 29 68 33 60 44 C70 56 86 54 91 38Z" fill="#2a0f1e" stroke="' + shade(c, -.6) + '" stroke-width="1"/>' +
      '<path d="M88 32 l-3 7 l5 -3z M82 31 l-2.5 7 l5 -3z M76 33 l-2 6 l4.5 -2.5z M88 48 l-1 -7 l-4 5z M80 51 l0 -7 l-4 5z M72 51 l1 -6 l-4 4z" fill="#f4f0e0"/>' +
      '<path d="M62 15 Q68 -3 88 3" stroke="' + d + '" stroke-width="2" fill="none" stroke-linecap="round"/><circle cx="89" cy="5" r="10" fill="url(#' + id + 'r)"/><circle cx="89" cy="5" r="3.6" fill="#fffbb0" stroke="#f0c030" stroke-width=".8"/>' +
      '<circle cx="72" cy="25" r="5" fill="#f0e040"/><circle cx="73" cy="25.3" r="2.6" fill="#10202b"/><circle cx="74" cy="24.4" r=".9" fill="#fff"/>' +
      '<path d="M46 44 Q38 52 48 53 Q52 49 46 44Z" fill="' + d + '"/>';
  },
  gulper: (c, id) => {
    const d = shade(c, -.45);
    return '<defs><linearGradient id="' + id + 'g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + shade(c, -.2) + '"/><stop offset="1" stop-color="' + shade(c, .25) + '"/></linearGradient><radialGradient id="' + id + 'r"><stop offset="0" stop-color="#b8fbff"/><stop offset="1" stop-color="#b8fbff" stop-opacity="0"/></radialGradient></defs>' +
      '<path d="M5 50 C20 54 38 46 52 32 L54 46 C38 56 20 58 5 50Z" fill="url(#' + id + 'g)" stroke="' + d + '" stroke-width="1"/>' +
      '<circle cx="5" cy="50" r="8" fill="url(#' + id + 'r)"/><circle cx="5" cy="50" r="2.6" fill="#e9ffff"/>' +
      '<path d="M54 34 C58 56 92 58 97 30 C84 36 68 36 54 34Z" fill="#3a1830" stroke="' + d + '" stroke-width="1.1"/>' +
      '<path d="M50 24 C56 8 86 8 95 22 L98 30 C86 27 66 27 54 34Z" fill="url(#' + id + 'g)" stroke="' + d + '" stroke-width="1.2"/>' +
      '<path d="M60 31 l2 -4 l2 4 M68 29 l2 -4 l2 4 M76 29 l2 -4 l2 4 M84 29 l2 -4 l2 4" fill="#e8e4d6" stroke="none"/>' +
      '<circle cx="80" cy="17" r="3.4" fill="#fff"/><circle cx="80.8" cy="17.3" r="1.8" fill="#10202b"/>';
  },
  oar: (c, id) => {
    const d = shade(c, -.4);
    return '<defs><linearGradient id="' + id + 'g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + shade(c, -.2) + '"/><stop offset=".5" stop-color="#f2f8fc"/><stop offset="1" stop-color="' + shade(c, -.1) + '"/></linearGradient></defs>' +
      '<g stroke="#e0364a" stroke-width="1.6" stroke-linecap="round" fill="none">' + [26, 32, 38, 44, 50, 56, 62, 68, 74, 80].map((x, i) => '<path d="M' + x + ' ' + (30 - (x > 50 ? (x - 50) * .16 : -(50 - x) * .22)) + ' q-2 -8 ' + (-3 - (i % 2)) + ' -14"/>').join('') + '</g>' +
      '<path d="M4 44 C16 40 28 30 44 28 C60 26 72 22 90 17 L98 22 L96 30 C82 33 68 36 52 38 C36 40 20 48 4 46Z" fill="url(#' + id + 'g)" stroke="' + d + '" stroke-width="1.1"/>' +
      '<g stroke="#b8cad6" stroke-width=".9" opacity=".7"><path d="M30 38 L34 30 M40 36 L44 29 M50 34 L54 28 M60 32 L64 26"/></g>' +
      '<path d="M82 30 Q86 40 84 52" stroke="#e0364a" stroke-width="1.6" fill="none"/><ellipse cx="84" cy="53" rx="3.4" ry="2.6" fill="#e0364a"/>' +
      '<path d="M88 24 q-3 3 0 8" stroke="' + d + '" stroke-width="1" fill="none"/><circle cx="91" cy="22.5" r="3.4" fill="#fff"/><circle cx="91.8" cy="22.8" r="1.8" fill="#10202b"/><path d="M97 25 q-2 1 -4 .5" stroke="' + d + '" fill="none"/>';
  },
  monster: (c, id) => {
    const body = shade(c, -.72), mid = shade(c, -.55);
    return '<defs><linearGradient id="' + id + 'g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + shade(c, -.8) + '"/><stop offset=".6" stop-color="' + mid + '"/><stop offset="1" stop-color="' + shade(c, -.35) + '"/></linearGradient><radialGradient id="' + id + 'r"><stop offset="0" stop-color="' + c + '"/><stop offset="1" stop-color="' + c + '" stop-opacity="0"/></radialGradient></defs>' +
      '<path d="M16 30 L1 10 Q8 30 1 50Z" fill="' + body + '" stroke="' + c + '" stroke-width=".8"/>' +
      '<path d="M26 12 L29 1 L34 10 L40 0 L45 9 L52 1 L56 11Z M30 50 L28 59 L40 52Z" fill="' + body + '" stroke="' + c + '" stroke-width=".8"/>' +
      '<path d="M11 30 C14 10 44 4 66 12 C80 17 92 22 96 27 L99 24 L98 31 L99 38 L95 36 C90 44 80 49 66 50 C44 56 14 50 11 30Z" fill="url(#' + id + 'g)" stroke="' + c + '" stroke-width="1"/>' +
      '<path d="M90 27 L98 25 L98 37 L90 36Z" fill="#14060f"/>' +
      '<path d="M91 27 l1.5 5 l1.5 -5 M95 26 l1.5 5 l1.5 -5 M91 37 l1.5 -5 l1.5 5 M95 37 l1.5 -5 l1.5 5" fill="#f4f0e0" stroke="none"/>' +
      '<g fill="' + c + '">' + [24, 34, 44, 54, 64].map((x, i) => '<circle cx="' + x + '" cy="' + (36 + (i % 2) * 4) + '" r="1.7"/>').join('') + '</g>' +
      '<path d="M26 28 Q48 18 70 24" stroke="' + c + '" stroke-width="1.4" fill="none" opacity=".7"/>' +
      '<path d="M74 24 Q70 32 74 44" stroke="' + c + '" stroke-width="1.2" fill="none" opacity=".7"/>' +
      '<circle cx="80" cy="22" r="9" fill="url(#' + id + 'r)" opacity=".6"/><circle cx="80" cy="22" r="4.4" fill="' + c + '"/><circle cx="80.8" cy="22.2" r="2" fill="#06161a"/>';
  },
  kraken: (c, id) => {
    const body = shade(c, -.5), d = shade(c, -.7);
    let t = '';
    [[40, 22, 24, 6, 16], [42, 28, 28, 18, 24], [44, 33, 30, 30, 32], [44, 38, 26, 42, 40], [42, 43, 22, 52, 48], [46, 46, 30, 58, 54]].forEach((p, i) => {
      const path = 'M' + p[0] + ' ' + p[1] + ' C' + (p[0] - 12) + ' ' + (p[1] - 8 + (i % 2) * 16) + ' ' + (p[2] - 4) + ' ' + (p[3] + 6) + ' ' + (4 + i * 2) + ' ' + p[3];
      t += '<path d="' + path + '" stroke="' + d + '" stroke-width="6.4" fill="none" stroke-linecap="round"/><path d="' + path + '" stroke="' + body + '" stroke-width="4.4" fill="none" stroke-linecap="round"/>';
    });
    return '<defs><linearGradient id="' + id + 'g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + shade(c, -.35) + '"/><stop offset="1" stop-color="' + shade(c, -.7) + '"/></linearGradient><radialGradient id="' + id + 'r"><stop offset="0" stop-color="' + c + '"/><stop offset="1" stop-color="' + c + '" stop-opacity="0"/></radialGradient></defs>' + t +
      '<path d="M44 30 C44 8 74 2 88 14 C98 24 98 40 88 48 C74 58 44 52 44 30Z" fill="url(#' + id + 'g)" stroke="' + c + '" stroke-width="1.2"/>' +
      '<g fill="' + c + '" opacity=".85">' + [[56, 18], [62, 12], [52, 28], [58, 46], [66, 50]].map(p => '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="1.6"/>').join('') + '</g>' +
      '<circle cx="74" cy="26" r="9" fill="url(#' + id + 'r)" opacity=".55"/><circle cx="74" cy="26" r="6.4" fill="#fff"/><circle cx="75.5" cy="26.4" r="3.4" fill="' + c + '"/><circle cx="76" cy="26.4" r="1.7" fill="#06161a"/>' +
      '<circle cx="86" cy="36" r="4.6" fill="#fff"/><circle cx="87" cy="36.4" r="2.5" fill="' + c + '"/><circle cx="87.4" cy="36.4" r="1.2" fill="#06161a"/>' +
      '<path d="M70 42 Q78 48 84 44" stroke="' + d + '" stroke-width="1.6" fill="none" stroke-linecap="round"/>';
  }
};

function _wrap(inner, glow, acc) {
  return '<svg class="fish" viewBox="0 0 100 60" aria-hidden="true">' +
    (glow ? '<ellipse cx="52" cy="30" rx="47" ry="29" fill="' + glow + '" opacity=".22"/><ellipse cx="52" cy="30" rx="41" ry="25" fill="none" stroke="' + glow + '" stroke-width="1.5" opacity=".55"/>' : '') +
    inner + accSVG(acc) + '</svg>';
}
function artSVG(cfg, glow, acc) {
  const id = 'fa' + (++_fid), col = cfg.c;
  if (cfg.custom) return _wrap(CUSTOM[cfg.custom](col, id), glow, acc);
  const A = FA[cfg.a] || FA.std, dd = shade(col, -.5), fc = cfg.fc || shade(col, -.15), bl = cfg.bl || shade(col, .42), c2 = cfg.c2 || shade(col, -.42);
  const eye = A.eye, tail = cfg.tail || A.tail, dorsal = cfg.dorsal || A.dorsal;
  let s = '<defs><linearGradient id="' + id + 'g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + shade(col, -.28) + '"/><stop offset=".5" stop-color="' + col + '"/><stop offset="1" stop-color="' + bl + '"/></linearGradient><clipPath id="' + id + 'c"><path d="' + A.body + '"/></clipPath></defs>';
  s += '<g fill="' + fc + '" stroke="' + dd + '" stroke-width=".9" stroke-linejoin="round"><path d="' + tail + '"/><path d="' + dorsal + '"/><path d="' + A.anal + '"/><path d="' + A.pelv + '"/></g>';
  s += '<path d="' + A.body + '" fill="url(#' + id + 'g)" stroke="' + dd + '" stroke-width="1.3" stroke-linejoin="round"/>';
  s += '<g clip-path="url(#' + id + 'c)">' + (PAT[cfg.p || 'none'] || PAT.none)(col, c2, dd) + '</g>';
  s += '<path d="' + A.hl + '" stroke="#fff" stroke-opacity=".3" stroke-width="2.4" fill="none" stroke-linecap="round"/>';
  s += '<path d="' + A.gill + '" stroke="' + dd + '" stroke-width="1.3" fill="none" stroke-linecap="round" opacity=".8"/>';
  s += '<path d="' + A.pect + '" fill="' + fc + '" stroke="' + dd + '" stroke-width=".9" stroke-linejoin="round"/>';
  if (cfg.x && EXTRA[cfg.x]) s += EXTRA[cfg.x](A, col, dd);
  s += '<circle cx="' + eye[0] + '" cy="' + eye[1] + '" r="' + (eye[2] + 1) + '" fill="' + (cfg.ec || '#fff') + '" stroke="' + dd + '" stroke-width=".8"/><circle cx="' + (eye[0] + eye[2] * .3) + '" cy="' + (eye[1] + eye[2] * .1) + '" r="' + (eye[2] * .55) + '" fill="' + (cfg.pc || '#10202b') + '"/><circle cx="' + (eye[0] + eye[2] * .55) + '" cy="' + (eye[1] - eye[2] * .25) + '" r="' + (eye[2] * .2) + '" fill="#fff"/>';
  s += '<path d="' + A.mouth + '" stroke="' + dd + '" stroke-width="1.5" fill="none" stroke-linecap="round"/>';
  return _wrap(s, glow, acc);
}
/* a plain angler picture in any colour (used for default avatars and the logo) */
function fishSVG(col, glow, acc) { return artSVG({ a: 'std', c: col, p: 'scales', c2: shade(col, -.4) }, glow, acc); }
/* a species picture with the right aura */
function speciesSVG(f, glow, acc) {
  const cfg = Object.assign({ a: 'std', c: f.col }, SP[f.of || f.id] || {});
  if (f.alb) { cfg.c = '#f7f2ec'; cfg.c2 = '#e9d9e2'; cfg.bl = '#ffffff'; cfg.fc = '#f3d3df'; cfg.ec = '#fff0f4'; cfg.pc = '#e0405a'; }
  return artSVG(cfg, glow, acc);
}
function fishPic(f) { return speciesSVG(f, f.alb ? '#ffd9ec' : f.r === 4 ? '#ff7ad9' : f.r === 3 ? '#ffc54d' : null); }

/* av = {k:'fish', col, acc}  or  {k:'catch', fid, acc} */
function avatarSVG(av) {
  av = av || {};
  const f = av.k === 'catch' ? FISH[av.fid] : null;
  return f ? speciesSVG(f, null, av.acc) : fishSVG(av.col || '#8fb8c9', null, av.acc);
}
function fmtSize(cm) { return cm >= 100 ? (cm / 100).toFixed(2) + ' m' : cm.toFixed(1) + ' cm'; }
function coinsHTML(n) { return '<span class="coin"></span>' + Math.round(n).toLocaleString(); }
function rnd(a, b) { return a + Math.random() * (b - a); }
function dateStr(ms) { return ms ? new Date(ms).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' }) : 'recently'; }
function timeAgo(ms) {
  const s = Math.max(0, Math.round((Date.now() - ms) / 1000));
  if (s < 45) return 'just now';
  if (s < 3600) return Math.round(s / 60) + ' min ago';
  if (s < 86400) return Math.round(s / 3600) + ' h ago';
  return Math.round(s / 86400) + ' d ago';
}
function timeLeft(ms) {
  let s = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60); s = s % 60;
  return h ? h + 'h ' + m + 'm' : m ? m + 'm ' + String(s).padStart(2, '0') + 's' : s + 's';
}

/* Angler level: grows with fish caught, species found and coins earned. */
function anglerLevel(st) {
  st = st || {};
  const xp = (st.caught || 0) * 10 + (st.species || 0) * 60 + Math.floor((st.earned || 0) / 50);
  const lvl = 1 + Math.floor(Math.sqrt(xp / 40));
  const lo = 40 * (lvl - 1) * (lvl - 1), hi = 40 * lvl * lvl;
  return { xp, lvl, lo, hi, pct: Math.max(0, Math.min(100, (xp - lo) / (hi - lo) * 100)) };
}


/* ---------- shop pictures: rods, boats and bait as small SVGs ---------- */
function rodSVG(i) {
  const r = RODS[i], c = r.col, dark = shade(c, -0.35), n = 2 + i;      // better rods get more line guides
  let guides = '';
  for (let k = 1; k <= n; k++) { const t = k / (n + 1); guides += '<circle cx="' + (14 + 56 * t).toFixed(1) + '" cy="' + (46 - 36 * t).toFixed(1) + '" r="1.8" fill="none" stroke="' + dark + '" stroke-width="1.2"/>'; }
  const gem = i === 4 ? '<circle cx="18" cy="42" r="3" fill="#ff5a7a" stroke="#fff" stroke-width=".8"/>' : i === 3 ? '<rect x="15" y="40" width="6" height="3" fill="#8be9fd"/>' : '';
  return '<svg viewBox="0 0 88 60" aria-hidden="true">' +
    '<path d="M70 10 Q80 22 76 40" fill="none" stroke="#e8f4ff" stroke-width="1" opacity=".8"/>' +
    '<path d="M76 40 q-3 4 0 6 q3 1 3-2" fill="none" stroke="#e8f4ff" stroke-width="1.4"/>' +
    '<line x1="12" y1="48" x2="72" y2="9" stroke="' + dark + '" stroke-width="5" stroke-linecap="round"/>' +
    '<line x1="12" y1="48" x2="72" y2="9" stroke="' + c + '" stroke-width="3" stroke-linecap="round"/>' +
    '<rect x="8" y="42" width="14" height="9" rx="4" transform="rotate(-33 15 46)" fill="#3a2a1f"/>' +
    guides + gem +
    '<circle cx="27" cy="45" r="5" fill="#cfd8dc" stroke="#607d8b" stroke-width="1.5"/><circle cx="27" cy="45" r="1.6" fill="#607d8b"/>' +
    '</svg>';
}
function boatSVG(i) {
  const b = BOATS[i], c = b.col, dk = shade(c, -0.3);
  const w = '<path d="M0 46 Q11 41 22 46 T44 46 T66 46 T88 46 V60 H0Z" fill="#2f8fb8" opacity=".85"/>';
  let top = '';
  if (i === 0) top = '<rect x="22" y="40" width="44" height="5" rx="2" fill="' + c + '"/><rect x="26" y="45" width="36" height="3" fill="' + dk + '"/><line x1="30" y1="40" x2="30" y2="26" stroke="' + dk + '" stroke-width="2"/><path d="M30 26 l14 5 l-14 5z" fill="#f4efe0"/>';
  if (i === 1) top = '<path d="M14 38 H74 L66 49 H22Z" fill="' + c + '"/><path d="M14 38 H74" stroke="#fff" stroke-width="2"/><line x1="36" y1="38" x2="50" y2="26" stroke="#7a5230" stroke-width="2.5" stroke-linecap="round"/><ellipse cx="51" cy="26" rx="4" ry="1.8" fill="#7a5230"/>';
  if (i === 2) top = '<path d="M10 36 H78 L68 49 H20Z" fill="' + c + '"/><rect x="38" y="24" width="18" height="12" rx="2" fill="#f4efe0"/><rect x="41" y="27" width="5" height="5" fill="#7ec8e3"/><rect x="48" y="27" width="5" height="5" fill="#7ec8e3"/><line x1="64" y1="36" x2="64" y2="20" stroke="' + dk + '" stroke-width="2"/>';
  if (i === 3) top = '<path d="M6 34 H82 L72 49 H16Z" fill="' + c + '"/><rect x="28" y="22" width="26" height="12" rx="2" fill="#f4efe0"/><rect x="31" y="25" width="6" height="5" fill="#7ec8e3"/><rect x="40" y="25" width="6" height="5" fill="#7ec8e3"/><rect x="58" y="14" width="3" height="20" fill="' + dk + '"/><line x1="59" y1="16" x2="76" y2="34" stroke="' + dk + '" stroke-width="1.5"/>';
  if (i === 4) top = '<path d="M4 36 H84 L72 49 H16Z" fill="' + c + '"/><path d="M4 36 H84" stroke="#c9a227" stroke-width="2"/><rect x="22" y="26" width="40" height="10" rx="3" fill="#fff"/><rect x="30" y="16" width="24" height="10" rx="3" fill="#fff"/><rect x="34" y="19" width="5" height="4" fill="#7ec8e3"/><rect x="43" y="19" width="5" height="4" fill="#7ec8e3"/><line x1="42" y1="16" x2="42" y2="8" stroke="#c9a227" stroke-width="2"/><path d="M42 8 l8 3 l-8 3z" fill="#ef4f4f"/>';
  return '<svg viewBox="0 0 88 60" aria-hidden="true">' + top + w + '</svg>';
}
function baitSVG(id) {
  let g = '';
  if (id === 'worm') g = '<path d="M14 40 Q24 20 34 38 T54 36 T74 30" fill="none" stroke="#d98a8a" stroke-width="7" stroke-linecap="round"/><path d="M14 40 Q24 20 34 38 T54 36 T74 30" fill="none" stroke="#b86a6a" stroke-width="1.2" stroke-dasharray="2 5" stroke-linecap="round"/><circle cx="74" cy="30" r="1.4" fill="#222"/>';
  if (id === 'minnow') g = '<path d="M16 30 Q38 10 62 30 Q38 50 16 30Z" fill="#b8dcea"/><path d="M62 30 L78 18 V42Z" fill="#8fc3d6"/><circle cx="28" cy="27" r="2.6" fill="#111"/><path d="M34 22 Q44 30 34 38" fill="none" stroke="#fff" stroke-width="1.5" opacity=".7"/>';
  if (id === 'grub') g = '<ellipse cx="44" cy="32" rx="26" ry="12" fill="#ffcf4d"/><path d="M26 32 v-1 M34 22 v20 M44 20 v24 M54 22 v20 M62 26 v12" stroke="#d9a21a" stroke-width="2"/><circle cx="24" cy="29" r="2" fill="#6b4a00"/><path d="M68 18 l3 6 l6 .5 l-5 4 l1.5 6 l-5.5 -3.5 l-5.5 3.5 l1.5 -6 l-5 -4 l6 -.5z" fill="#fff6c4" opacity=".9" transform="translate(-6 -6) scale(.8)"/>';
  if (id === 'mythic') g = '<defs><linearGradient id="ml" x1="0" x2="1"><stop offset="0" stop-color="#ff7ad9"/><stop offset="1" stop-color="#5af0ff"/></linearGradient></defs><path d="M20 34 Q44 6 70 30 Q44 54 20 34Z" fill="url(#ml)"/><path d="M70 30 L82 20 V40Z" fill="#c9a6ff"/><circle cx="30" cy="31" r="2.6" fill="#fff"/><path d="M44 12 l2 5 l5 .5 l-4 3.5 l1.3 5 l-4.3 -3 l-4.3 3 l1.3 -5 l-4 -3.5 l5 -.5z" fill="#fff" opacity=".9"/>';
  return '<svg viewBox="0 0 88 60" aria-hidden="true">' + g + '</svg>';
}


/* ---------- enchants (shop), prestige, aquarium and avatar unlocks ---------- */
const ENCH_MAX = 5;
const ENCH = [
  { id: 'lucky',  kind: 'rod',  n: 'Lucky Charm',  d: '+20% rare luck per level',        p: 500 },
  { id: 'swift',  kind: 'rod',  n: 'Swift Line',   d: 'Fish bite 6% faster per level',   p: 400 },
  { id: 'steady', kind: 'rod',  n: 'Steady Hand',  d: 'Wider catch zone per level',      p: 450 },
  { id: 'hold',   kind: 'boat', n: 'Deep Hold',    d: '+2 bag space per level',          p: 300 },
  { id: 'market', kind: 'boat', n: 'Market Sense', d: 'Fish sell for 4% more per level', p: 600 }
];
const enchCost = (e, lv) => Math.round(e.p * Math.pow(2.1, lv));
function enchSVG(id) {
  const g = {
    lucky: '<g fill="#4fd37f" stroke="#1f8a4c" stroke-width="1.2"><circle cx="37" cy="23" r="8"/><circle cx="51" cy="23" r="8"/><circle cx="37" cy="37" r="8"/><circle cx="51" cy="37" r="8"/></g><path d="M44 30 Q46 46 54 52" stroke="#1f8a4c" stroke-width="2.4" fill="none"/>',
    swift: '<path d="M50 6 L28 33 H42 L36 54 L62 24 H47Z" fill="#ffd54a" stroke="#c98a00" stroke-width="1.6" stroke-linejoin="round"/>',
    steady: '<circle cx="44" cy="30" r="20" fill="none" stroke="#9be3ff" stroke-width="3"/><circle cx="44" cy="30" r="11" fill="none" stroke="#9be3ff" stroke-width="3"/><circle cx="44" cy="30" r="3.4" fill="#ff6b6b"/><path d="M44 6 V16 M44 44 V54 M20 30 H30 M58 30 H68" stroke="#9be3ff" stroke-width="2.4"/>',
    hold: '<rect x="20" y="16" width="48" height="32" rx="3" fill="#b07a3e" stroke="#6b4420" stroke-width="1.6"/><path d="M20 26 H68 M20 38 H68" stroke="#6b4420" stroke-width="1.4"/><rect x="40" y="16" width="8" height="32" fill="#8d5f2b" stroke="#6b4420" stroke-width="1.2"/><circle cx="44" cy="32" r="2.2" fill="#ffd54a"/>',
    market: '<ellipse cx="44" cy="46" rx="20" ry="6" fill="#d9a21a"/><ellipse cx="44" cy="40" rx="20" ry="6" fill="#ffd54a" stroke="#c98a00" stroke-width="1"/><ellipse cx="44" cy="33" rx="20" ry="6" fill="#d9a21a"/><ellipse cx="44" cy="27" rx="20" ry="6" fill="#ffd54a" stroke="#c98a00" stroke-width="1"/><ellipse cx="44" cy="21" rx="14" ry="4.4" fill="#ffe27a" stroke="#c98a00" stroke-width="1"/>'
  };
  return '<svg viewBox="0 0 88 60" aria-hidden="true">' + (g[id] || '') + '</svg>';
}

const BGS = [
  { id: 'pond',   n: 'Pond',       p: 0,    a: '#9fe0cf', b: '#2f8a7d', s: '#d9c48f' },
  { id: 'reef',   n: 'Reef',       p: 0,    a: '#7fd9ec', b: '#1b7fa6', s: '#f0dcae' },
  { id: 'sunset', n: 'Sunset',     p: 600,  a: '#ffb88a', b: '#7a4a9a', s: '#c9a77a' },
  { id: 'night',  n: 'Moonlit',    p: 900,  a: '#2b4b8a', b: '#0d1b3d', s: '#8a8aa8' },
  { id: 'deep',   n: 'Abyss',      p: 1600, a: '#12304a', b: '#050d1c', s: '#3b4a5a' },
  { id: 'candy',  n: 'Bubblegum',  p: 1600, a: '#ffc1e3', b: '#a56bd6', s: '#f6dca9' }
];
const BG = {}; BGS.forEach(b => { BG[b.id] = b; });
const DECOR = [
  { id: 'weed',   n: 'Seaweed',        p: 60 },
  { id: 'shell',  n: 'Shell',          p: 90 },
  { id: 'coral',  n: 'Coral',          p: 120 },
  { id: 'rock',   n: 'Rock cave',      p: 150 },
  { id: 'anchor', n: 'Old anchor',     p: 300 },
  { id: 'chest',  n: 'Treasure chest', p: 400 },
  { id: 'lamp',   n: 'Glow lamp',      p: 600 },
  { id: 'castle', n: 'Castle',         p: 900 }
];
const DEC = {}; DECOR.forEach(d => { DEC[d.id] = d; });
function decorSVG(id) {
  const g = {
    weed: '<g fill="none" stroke-linecap="round" stroke-width="4"><path d="M12 50 C6 38 18 30 12 18" stroke="#2fa35a"/><path d="M20 50 C14 40 26 32 20 12" stroke="#3fcf72"/><path d="M29 50 C24 42 34 36 28 24" stroke="#2fa35a"/></g>',
    shell: '<path d="M6 46 Q6 20 20 16 Q34 20 34 46Z" fill="#ffb7c9" stroke="#d9728f" stroke-width="1.4"/><path d="M20 16 V46 M13 20 L11 46 M27 20 L29 46" stroke="#d9728f" stroke-width="1.1" fill="none"/><rect x="14" y="46" width="12" height="3" rx="1.5" fill="#d9728f"/>',
    coral: '<g fill="none" stroke="#ff6f91" stroke-width="4.4" stroke-linecap="round"><path d="M20 50 V28 M20 36 L10 24 L10 14 M20 32 L30 22 L31 12 M20 44 L12 38"/></g><circle cx="10" cy="13" r="2.8" fill="#ffd1dc"/><circle cx="31" cy="11" r="2.8" fill="#ffd1dc"/>',
    rock: '<path d="M2 50 Q4 18 22 14 Q38 18 40 50Z" fill="#8e9aa6" stroke="#5f6b78" stroke-width="1.4"/><path d="M13 50 Q13 34 21 34 Q29 34 29 50Z" fill="#26323d"/><path d="M8 30 Q12 24 18 24" stroke="#b7c2cc" stroke-width="1.6" fill="none"/>',
    anchor: '<g fill="none" stroke="#7a8794" stroke-width="3.6" stroke-linecap="round"><path d="M20 10 V46 M10 20 H30 M6 36 Q8 48 20 48 Q32 48 34 36"/><circle cx="20" cy="8" r="3"/></g>',
    chest: '<rect x="4" y="26" width="32" height="22" rx="2" fill="#a56a2c" stroke="#5e3a14" stroke-width="1.5"/><path d="M4 26 Q4 14 20 14 Q36 14 36 26Z" fill="#b87b36" stroke="#5e3a14" stroke-width="1.5"/><path d="M4 30 H36" stroke="#ffd54a" stroke-width="2.4"/><rect x="17" y="27" width="6" height="8" rx="1" fill="#ffd54a" stroke="#c98a00"/><circle cx="14" cy="22" r="1.6" fill="#ffd54a"/><circle cx="24" cy="21" r="1.6" fill="#ffd54a"/>',
    lamp: '<defs><radialGradient id="lg"><stop offset="0" stop-color="#fff7a8" stop-opacity=".9"/><stop offset="1" stop-color="#fff7a8" stop-opacity="0"/></radialGradient></defs><circle cx="20" cy="18" r="17" fill="url(#lg)"/><path d="M20 28 V50" stroke="#6b7a88" stroke-width="3.4"/><circle cx="20" cy="18" r="7" fill="#fff3a0" stroke="#e0b82a" stroke-width="1.6"/>',
    castle: '<g fill="#b9a8d6" stroke="#6f5fa0" stroke-width="1.3"><rect x="4" y="22" width="9" height="28"/><rect x="27" y="22" width="9" height="28"/><rect x="12" y="30" width="16" height="20"/><path d="M4 22 V16 H7 V19 H10 V16 H13 V22Z M27 22 V16 H30 V19 H33 V16 H36 V22Z M12 30 V25 H16 V28 H19 V25 H22 V28 H25 V25 H28 V30Z"/></g><path d="M16 50 V42 Q20 36 24 42 V50Z" fill="#3b2d66"/>'
  };
  return '<svg viewBox="0 0 40 52" aria-hidden="true">' + (g[id] || '') + '</svg>';
}

/* things that unlock: each entry says what to do; anything not listed here is free */
const UNLOCKS = {
  halo:    { t: 'Reach angler level 5',   ck: (S, c, l) => l >= 5 },
  wizard:  { t: 'Discover 20 species',    ck: (S, c) => c.sp >= 20 },
  pirate:  { t: 'Win an auction',         ck: S => S.st.won >= 1 },
  ninja:   { t: 'Catch 200 fish',         ck: S => S.st.caught >= 200 },
  bronze:  { t: 'Reach angler level 3',   ck: (S, c, l) => l >= 3 },
  silver:  { t: 'Reach angler level 6',   ck: (S, c, l) => l >= 6 },
  gold:    { t: 'Reach angler level 10',  ck: (S, c, l) => l >= 10 },
  emerald: { t: 'Discover 15 species',    ck: (S, c) => c.sp >= 15 },
  rainbow: { t: 'Rebirth once',           ck: S => (S.pres || 0) >= 1 },
  aurora:  { t: 'Catch a mythical fish',  ck: (S, c) => c.maxR >= 4 }
};


/* ---------- weather, day and night ---------- */
/* Weather follows the real clock: the same for everyone, and it changes every 3 hours. */
function skyNow(d) {
  d = d || new Date(); const h = d.getHours() + d.getMinutes() / 60;
  const ph = h >= 19.5 || h < 5 ? 'night' : h >= 17.5 ? 'dusk' : h < 7 ? 'dawn' : 'day';
  const blk = Math.floor(d.getTime() / 10800000); let x = (blk * 2654435761) >>> 0; x ^= x >>> 15; x = (x * 2246822519) >>> 0; const r = (x % 100) / 100;
  const wx = r < .22 ? 'rain' : r < .36 ? 'fog' : 'clear';
  const nm = { night: 'Night', dusk: 'Sunset', dawn: 'Dawn', day: 'Day' }[ph];
  return { ph, wx, label: (wx === 'rain' ? 'Rainy ' : wx === 'fog' ? 'Foggy ' : 'Clear ') + nm.toLowerCase() };
}
/* some fish only like certain conditions: they bite far more often then, and rarely otherwise */
const WHEN = { pond4: 'rain', pond5: 'night', river4: 'rain', river5: 'fog', lake4: 'dusk', lake5: 'night', reef4: 'dusk', reef3: 'day' };
const WHEN_TXT = { rain: 'when it rains', night: 'at night', fog: 'in fog', dusk: 'at sunset or dawn', day: 'in the daytime' };
function whenOk(f, sk) {
  const w = WHEN[f.id]; if (!w) return true;
  if (w === 'rain' || w === 'fog') return sk.wx === w;
  if (w === 'dusk') return sk.ph === 'dusk' || sk.ph === 'dawn';
  return sk.ph === w;
}

/* ---------- weekend festival: two extra fish that can bite in any water ---------- */
const EVENT_FISH = [
  { id: 'ev0', loc: 'event', ev: 1, name: 'Lantern Koi', r: 3, col: '#ffa63d', base: 900, min: 50, max: 110 },
  { id: 'ev1', loc: 'event', ev: 1, name: 'Festival Dragonet', r: 4, col: '#ff7ab8', base: 16000, min: 60, max: 150 }
];
EVENT_FISH.forEach(f => { FISH[f.id] = f; });
SP.ev0 = { a: 'carp', p: 'moon', c2: '#d9531e', bl: '#fff1c9', x: 'barbels', fc: '#ffd27a' };
SP.ev1 = { a: 'disc', p: 'siren', bl: '#fff2fa', x: 'ribbons', fc: '#ffb3dc' };
function eventNow(d) { d = d || new Date(); const w = d.getDay(); return w === 6 || w === 0; }

/* ---------- fish log text ---------- */
const FLAVOR = ['A common sight that every angler knows.', 'Not hard to find, but always a nice surprise.', 'A prize catch. Anglers tell stories about these.', 'A legend of these waters. Few people ever see one.', 'A myth. Some say it only exists in stories.'];
function descOf(f) {
  if (f.alb) { const o = FISH[f.of]; return 'A ghostly pale twin of the ' + o.name + '. Only about one catch in a thousand is an albino, and they sell for ' + ALB_X + 'x more. ' + descOf(o); }
  const L = LOCS.filter(l => l.id === f.loc)[0];
  let t = FLAVOR[f.r] + ' ' + (L ? 'Lives in ' + L.n + '.' : 'Only shows up during the weekend festival.') + ' Grows from ' + fmtSize(f.min) + ' to ' + fmtSize(f.max) + '.';
  if (WHEN[f.id]) t += ' Bites best ' + WHEN_TXT[WHEN[f.id]] + '.';
  return t;
}

/* ---------- daily quests ---------- */
const QUESTS = [
  { id: 'catch',  t: n => 'Catch ' + n + ' fish', ev: 'catch', n: [5, 8, 12], r: [60, 110, 180] },
  { id: 'rare',   t: n => 'Catch ' + n + ' rare or better fish', ev: 'rare', n: [1, 2], r: [120, 220] },
  { id: 'sell',   t: n => 'Sell ' + n + ' fish', ev: 'sell', n: [3, 5], r: [70, 120] },
  { id: 'earn',   t: n => 'Earn ' + n + ' coins', ev: 'earn', n: [300, 800, 2000], r: [80, 150, 260] },
  { id: 'big',    t: n => 'Catch a fish over ' + n + ' cm', ev: 'big', n: [40, 70], r: [90, 160] },
  { id: 'loc',    t: n => 'Catch fish in ' + n + ' different waters', ev: 'loc', n: [2, 3], r: [100, 170] },
  { id: 'bait',   t: n => 'Use ' + n + ' pieces of bait', ev: 'bait', n: [2, 4], r: [60, 110] }
];
const STREAK_COINS = [50, 80, 120, 170, 230, 300, 500];

/* ---------- cosmetics (bought in the Shop, Style section) ---------- */
const COS = {
  boat: [
    { id: 'b0', n: 'Classic', price: 0 },
    { id: 'b1', n: 'Sakura Pink', price: 600, hull: '#ff9ec0' },
    { id: 'b2', n: 'Mint Fresh', price: 900, hull: '#5fd0a8' },
    { id: 'b3', n: 'Midnight', price: 1500, hull: '#4a4fa8' },
    { id: 'b4', n: 'Sunset Gold', price: 3200, hull: '#f2a93b', gold: 1 }
  ],
  fx: [
    { id: 'f0', n: 'None', price: 0 },
    { id: 'f1', n: 'Sparkle Tip', price: 500, k: 'spark' },
    { id: 'f2', n: 'Flame Tip', price: 1200, k: 'flame' },
    { id: 'f3', n: 'Rainbow Rod', price: 2200, k: 'rainbow' },
    { id: 'f4', n: 'Aurora Glow', price: 4000, k: 'aurora' }
  ],
  trail: [
    { id: 't0', n: 'None', price: 0 },
    { id: 't1', n: 'Bubbles', price: 400, k: 'bubble' },
    { id: 't2', n: 'Stars', price: 900, k: 'star' },
    { id: 't3', n: 'Hearts', price: 1400, k: 'heart' },
    { id: 't4', n: 'Petals', price: 1800, k: 'petal' }
  ]
};
const COSN = {}; Object.keys(COS).forEach(k => COS[k].forEach(c => { COSN[c.id] = c; }));

/* Feature switch: stickers, gacha and diamond top-up are built but turned off. Set to true to bring them back. */
const FEATURES = { stickers: false };

/* ================= Stickers (gacha) ================= */
const STKR = ['Common', 'Uncommon', 'Rare', 'Epic', 'Mythic'];
/* [id, name, rarity, template, colour 1, colour 2, face, accessory] */
const STK = [
  ['s01', 'Happy Minnow', 0, 'fish', '#ffa63d', '#ffe0a8', 'happy', ''], ['s02', 'Sleepy Carp', 0, 'fish', '#9fb3c8', '#e3edf6', 'sleepy', ''],
  ['s03', 'Blue Bubble', 0, 'bubble', '#8fd3ff', '#e6f6ff', 'happy', ''], ['s04', 'Tiny Crab', 0, 'crab', '#ff6b5e', '#ffb3a8', 'happy', ''],
  ['s05', 'Pink Puffer', 0, 'puffer', '#ff9ec7', '#ffe0ef', 'happy', ''], ['s06', 'Sunny Star', 0, 'star', '#ffd24a', '#fff2b0', 'happy', ''],
  ['s07', 'Little Shell', 0, 'shell', '#ffb7c5', '#fff0f3', 'happy', ''], ['s08', 'Green Jelly', 0, 'jelly', '#7fe0a8', '#d4f8e4', 'happy', ''],
  ['s09', 'Old Boot', 0, 'boot', '#8a6a4a', '#b89470', '', ''], ['s10', 'Wiggly Worm', 0, 'worm', '#ff8fa3', '#ffc9d2', 'happy', ''],
  ['s11', 'Red Heart', 0, 'heart', '#ff5d73', '#ff9aa8', 'happy', ''], ['s12', 'Little Bucket', 0, 'bucket', '#5aa0e6', '#a9d0f5', 'happy', ''],
  ['s13', 'Winking Bass', 1, 'fish', '#5ec28a', '#c5f0d8', 'wink', ''], ['s14', 'Bowtie Minnow', 1, 'fish', '#6ea8ff', '#cfe1ff', 'happy', 'bow'],
  ['s15', 'Cool Puffer', 1, 'puffer', '#b48cff', '#e6d8ff', 'cool', ''], ['s16', 'Party Crab', 1, 'crab', '#ff8a3d', '#ffd0a8', 'happy', 'party'],
  ['s17', 'Dreamy Jelly', 1, 'jelly', '#c9a6ff', '#efe2ff', 'sleepy', ''], ['s18', 'Lucky Anchor', 1, 'anchor', '#4a6fb0', '#9fb9e0', 'happy', ''],
  ['s19', 'Life Ring', 1, 'ring', '#ff5d73', '#ffffff', 'happy', ''], ['s20', 'Chubby Whale', 1, 'whale', '#6a9ad8', '#d7e6fa', 'happy', ''],
  ['s21', 'Sunny Day', 1, 'sun', '#ffc933', '#fff0a8', 'cool', ''], ['s22', 'Octo Buddy', 1, 'octo', '#e87fd0', '#f9c9ee', 'happy', ''],
  ['s23', 'Captain Koi', 2, 'fish', '#ff6a3d', '#ffffff', 'happy', 'hat'], ['s24', 'Love Whale', 2, 'whale', '#ff9ec7', '#ffe3ef', 'love', ''],
  ['s25', 'Treasure Chest', 2, 'chest', '#c98a4b', '#ffd45a', 'happy', ''], ['s26', 'Lighthouse', 2, 'light', '#e8504a', '#ffffff', 'happy', ''],
  ['s27', 'Star Octopus', 2, 'octo', '#7a6cf0', '#c9c3ff', 'star', ''], ['s28', 'Angel Puffer', 2, 'puffer', '#ffe08a', '#fff7d6', 'happy', 'halo'],
  ['s29', 'Golden Rod', 2, 'rod', '#ffc933', '#fff0a8', '', ''], ['s30', 'Sparkle Shell', 2, 'shell', '#7fd6ff', '#e0f6ff', 'happy', ''],
  ['s31', 'King Carp', 3, 'fish', '#ffb23d', '#fff0c8', 'cool', 'crown'], ['s32', 'Rainbow Jelly', 3, 'jelly', '#ff7ad9', '#a6f0ff', 'star', 'halo'],
  ['s33', 'Pirate Crab', 3, 'crab', '#c93a3a', '#ff9a8a', 'wink', 'hat'], ['s34', 'Big Trophy', 3, 'trophy', '#ffc933', '#fff0a8', 'happy', ''],
  ['s35', 'Moon Whale', 3, 'whale', '#5a4ad8', '#c3baff', 'sleepy', 'halo'], ['s36', 'Flame Puffer', 3, 'puffer', '#ff5a2a', '#ffc08a', 'cool', 'horns'],
  ['s37', 'Dragon Koi', 4, 'fish', '#34d2c0', '#e0fff9', 'star', 'horns'], ['s38', 'Celestial Whale', 4, 'whale', '#7a5cff', '#e0d6ff', 'star', 'crown'],
  ['s39', 'Phoenix Jelly', 4, 'jelly', '#ff7a2a', '#ffe08a', 'love', 'crown'], ['s40', 'Abyss King', 4, 'fish', '#2a3a8a', '#8fb0ff', 'cool', 'crown']
];
const STKM = {}; STK.forEach(s => { STKM[s[0]] = s; });
const GACHA = {
  coin: { one: 500, ten: 4500, odds: [68, 24, 6.5, 1.3, 0.2], label: 'Coin pull' },
  dia:  { one: 30, ten: 270, odds: [50, 28, 14, 6.5, 1.5], label: 'Diamond pull', pity: 50 }
};
/* diamond packs: the price in PHP must match functions/lib.js */
const DPKG = [
  { id: 'd50', php: 49, dia: 50, tag: '' }, { id: 'd110', php: 99, dia: 110, tag: '' }, { id: 'd230', php: 199, dia: 230, tag: 'Popular' },
  { id: 'd600', php: 499, dia: 600, tag: 'Best value' }, { id: 'd1250', php: 999, dia: 1250, tag: '' }
];

function stkSVG(id, size) {
  const d = STKM[id]; if (!d) return '';
  const c1 = d[4], c2 = d[5], face = d[6], acc = d[7], r = d[2];
  const eye = (x, y, s) => {
    s = s || 4;
    if (face === 'sleepy') return '<path d="M' + (x - s) + ' ' + y + ' q' + s + ' ' + s + ' ' + 2 * s + ' 0" fill="none" stroke="#1b2430" stroke-width="2" stroke-linecap="round"/>';
    if (face === 'star') { let pts = []; for (let k = 0; k < 10; k++) { const rr = k % 2 ? s * .5 : s * 1.25, t = -Math.PI / 2 + k * Math.PI / 5; pts.push((x + Math.cos(t) * rr).toFixed(1) + ',' + (y + Math.sin(t) * rr).toFixed(1)); } return '<polygon points="' + pts.join(' ') + '" fill="#ffd24a" stroke="#1b2430" stroke-width="1"/>'; }
    if (face === 'love') { const f = n => n.toFixed(1); return '<path d="M' + f(x) + ' ' + f(y + s * .9) + ' C' + f(x - s * 1.9) + ' ' + f(y - s * .1) + ' ' + f(x - s * 1.1) + ' ' + f(y - s * 1.5) + ' ' + f(x) + ' ' + f(y - s * .4) + ' C' + f(x + s * 1.1) + ' ' + f(y - s * 1.5) + ' ' + f(x + s * 1.9) + ' ' + f(y - s * .1) + ' ' + f(x) + ' ' + f(y + s * .9) + 'z" fill="#ff3d63"/>'; }
    return '<circle cx="' + x + '" cy="' + y + '" r="' + s + '" fill="#1b2430"/><circle cx="' + (x + s * .35) + '" cy="' + (y - s * .35) + '" r="' + (s * .38) + '" fill="#fff"/>';
  };
  const eyes = (x1, x2, y, s) => face === 'cool' ? '<rect x="' + (x1 - 6) + '" y="' + (y - 4) + '" width="' + (x2 - x1 + 12) + '" height="9" rx="3" fill="#1b2430"/><path d="M' + (x1 + 1) + ' ' + (y - 1) + ' l4 0 M' + (x2 + 1) + ' ' + (y - 1) + ' l4 0" stroke="#7fb6ff" stroke-width="1.6"/>' :
    face === 'wink' ? eye(x1, y, s) + '<path d="M' + (x2 - 4) + ' ' + y + ' q4 -5 8 0" fill="none" stroke="#1b2430" stroke-width="2" stroke-linecap="round"/>' : eye(x1, y, s) + eye(x2, y, s);
  const mouth = (x, y) => face === 'sleepy' ? '<ellipse cx="' + x + '" cy="' + y + '" rx="2" ry="2.4" fill="#1b2430"/>' : '<path d="M' + (x - 5) + ' ' + y + ' q5 6 10 0" fill="none" stroke="#1b2430" stroke-width="2" stroke-linecap="round"/>';
  const blush = (x1, x2, y) => face === 'cool' ? '' : '<ellipse cx="' + x1 + '" cy="' + y + '" rx="3.4" ry="2.2" fill="#ff7a9a" opacity=".55"/><ellipse cx="' + x2 + '" cy="' + y + '" rx="3.4" ry="2.2" fill="#ff7a9a" opacity=".55"/>';
  const hat = (x, y) => acc === 'crown' ? '<path d="M' + (x - 11) + ' ' + y + ' l2 -14 7 7 2 -11 2 11 7 -7 2 14z" fill="#ffc933" stroke="#c98a00" stroke-width="1.4" stroke-linejoin="round"/><circle cx="' + x + '" cy="' + (y - 3) + '" r="1.8" fill="#ff5d73"/>' :
    acc === 'hat' ? '<path d="M' + (x - 12) + ' ' + y + ' q12 -22 24 0z" fill="#26324a"/><rect x="' + (x - 14) + '" y="' + (y - 1) + '" width="28" height="4" rx="2" fill="#26324a"/><circle cx="' + x + '" cy="' + (y - 8) + '" r="2" fill="#ffc933"/>' :
    acc === 'party' ? '<path d="M' + (x - 8) + ' ' + y + ' L' + x + ' ' + (y - 20) + ' L' + (x + 8) + ' ' + y + 'z" fill="#ff5d9e"/><circle cx="' + x + '" cy="' + (y - 21) + '" r="3" fill="#ffd24a"/><path d="M' + (x - 6) + ' ' + (y - 6) + ' h12" stroke="#fff" stroke-width="2"/>' :
    acc === 'halo' ? '<ellipse cx="' + x + '" cy="' + (y - 5) + '" rx="12" ry="4" fill="none" stroke="#ffd24a" stroke-width="3"/>' :
    acc === 'horns' ? '<path d="M' + (x - 10) + ' ' + y + ' q-2 -12 4 -16 q0 10 4 14z M' + (x + 10) + ' ' + y + ' q2 -12 -4 -16 q0 10 -4 14z" fill="#ffeab0" stroke="#c98a00" stroke-width="1.2"/>' :
    acc === 'bow' ? '<path d="M' + x + ' ' + y + ' l-10 -7 v14z M' + x + ' ' + y + ' l10 -7 v14z" fill="#ff5d9e"/><circle cx="' + x + '" cy="' + y + '" r="3" fill="#ff8fc0"/>' : '';
  let a = '';
  switch (d[3]) {
    case 'fish': a = '<path d="M70 52 L92 34 Q86 52 92 70z" fill="' + c1 + '"/><ellipse cx="46" cy="53" rx="30" ry="23" fill="' + c1 + '"/><path d="M18 58 Q46 82 74 58 Q46 68 18 58z" fill="' + c2 + '"/><path d="M36 33 Q48 18 62 33z" fill="' + c2 + '"/><path d="M52 54 q8 8 16 0" fill="none" stroke="' + c2 + '" stroke-width="2.5" stroke-linecap="round"/>' + eyes(30, 30, 46, 4.5).replace(/(.*)/s, d[6] === 'cool' ? eyes(26, 40, 46, 4) : eyes(32, 32, 46, 4.5)) + mouth(22, 58) + blush(26, 26, 54) + hat(40, 32); break;
    case 'puffer': { let sp = ''; for (let i = 0; i < 12; i++) { const t = i / 12 * 6.283, x = 50 + Math.cos(t) * 31, y = 54 + Math.sin(t) * 31; sp += '<path d="M' + (50 + Math.cos(t - .12) * 26).toFixed(1) + ' ' + (54 + Math.sin(t - .12) * 26).toFixed(1) + ' L' + x.toFixed(1) + ' ' + y.toFixed(1) + ' L' + (50 + Math.cos(t + .12) * 26).toFixed(1) + ' ' + (54 + Math.sin(t + .12) * 26).toFixed(1) + 'z" fill="' + c1 + '"/>'; }
      a = sp + '<circle cx="50" cy="54" r="27" fill="' + c1 + '"/><ellipse cx="50" cy="66" rx="17" ry="11" fill="' + c2 + '"/>' + eyes(40, 60, 48, 4.5) + mouth(50, 62) + blush(34, 66, 57) + hat(50, 28); break; }
    case 'bubble': a = '<circle cx="50" cy="54" r="32" fill="' + c1 + '" opacity=".9"/><circle cx="50" cy="54" r="32" fill="none" stroke="' + c2 + '" stroke-width="3"/><path d="M30 40 q4 -10 14 -12" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round"/>' + eyes(41, 59, 54, 4) + mouth(50, 64) + blush(34, 66, 60) + hat(50, 24); break;
    case 'crab': a = '<path d="M20 56 q-14 -6 -8 -22 q10 2 14 14z M80 56 q14 -6 8 -22 q-10 2 -14 14z" fill="' + c1 + '"/><path d="M26 66 l-10 8 M32 72 l-8 10 M74 66 l10 8 M68 72 l8 10" stroke="' + c1 + '" stroke-width="4" stroke-linecap="round"/><ellipse cx="50" cy="60" rx="30" ry="22" fill="' + c1 + '"/><ellipse cx="50" cy="68" rx="18" ry="9" fill="' + c2 + '"/><path d="M40 40 v-8 M60 40 v-8" stroke="' + c1 + '" stroke-width="4"/>' + eyes(40, 60, 54, 4.5) + mouth(50, 66) + blush(32, 68, 62) + hat(50, 36); break;
    case 'star': a = '<path d="M50 14 L60 40 L88 42 L66 60 L74 88 L50 72 L26 88 L34 60 L12 42 L40 40z" fill="' + c1 + '" stroke="' + c1 + '" stroke-width="6" stroke-linejoin="round"/><circle cx="50" cy="54" r="14" fill="' + c2 + '"/>' + eyes(43, 57, 52, 3.4) + mouth(50, 60) + hat(50, 22); break;
    case 'shell': a = '<path d="M50 20 C20 20 10 52 14 72 Q50 88 86 72 C90 52 80 20 50 20z" fill="' + c1 + '"/><path d="M50 22 L50 80 M34 26 L30 78 M66 26 L70 78 M22 38 L22 74 M78 38 L78 74" stroke="' + c2 + '" stroke-width="3" fill="none"/><path d="M40 84 h20 l-3 8 h-14z" fill="' + c2 + '"/>' + eyes(40, 60, 58, 3.6) + mouth(50, 67) + hat(50, 24); break;
    case 'jelly': a = '<path d="M20 52 C20 20 80 20 80 52z" fill="' + c1 + '"/><path d="M26 52 q4 24 0 34 M40 52 q-4 22 2 36 M54 52 q4 22 -2 36 M68 52 q-4 24 4 34" stroke="' + c1 + '" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M30 34 q6 -10 16 -10" stroke="' + c2 + '" stroke-width="4" fill="none" stroke-linecap="round"/>' + eyes(40, 60, 42, 4) + mouth(50, 50) + blush(33, 67, 48) + hat(50, 26); break;
    case 'whale': a = '<path d="M76 56 q12 -4 16 -18 q2 16 -4 28 q-8 4 -14 -2z" fill="' + c1 + '"/><path d="M12 58 C12 30 40 24 62 30 C84 36 86 66 66 76 C40 86 12 80 12 58z" fill="' + c1 + '"/><path d="M16 64 C36 82 64 80 76 66 C60 72 34 74 16 64z" fill="' + c2 + '"/><path d="M40 28 q-6 -10 2 -16 M48 28 q4 -10 -2 -16" stroke="' + c2 + '" stroke-width="3" fill="none" stroke-linecap="round"/>' + eyes(30, 30, 52, 4.2).replace(/.*/s, d[6] === 'cool' ? eyes(24, 38, 52, 4) : eyes(30, 30, 52, 4.2)) + mouth(24, 64) + blush(26, 26, 60) + hat(44, 28); break;
    case 'octo': a = '<path d="M18 74 q-4 12 6 14 q8 0 6 -10 M34 78 q0 12 8 12 q8 -2 4 -12 M54 78 q0 12 8 12 q8 -2 4 -12 M70 76 q-2 12 8 12 q8 -4 4 -14" stroke="' + c1 + '" stroke-width="7" fill="none" stroke-linecap="round"/><path d="M16 60 C14 20 86 20 84 60 C84 76 16 76 16 60z" fill="' + c1 + '"/><circle cx="34" cy="38" r="5" fill="' + c2 + '" opacity=".7"/>' + eyes(38, 62, 54, 4.5) + mouth(50, 66) + blush(30, 70, 62) + hat(50, 26); break;
    case 'heart': a = '<path d="M50 88 C10 62 8 28 30 24 C42 22 50 32 50 38 C50 32 58 22 70 24 C92 28 90 62 50 88z" fill="' + c1 + '"/><path d="M26 34 q4 -8 12 -6" stroke="' + c2 + '" stroke-width="4" fill="none" stroke-linecap="round"/>' + eyes(40, 60, 50, 4) + mouth(50, 60) + blush(33, 67, 57); break;
    case 'bucket': a = '<path d="M26 40 q24 -30 48 0" fill="none" stroke="#8a97a8" stroke-width="4"/><path d="M20 40 h60 l-8 46 h-44z" fill="' + c1 + '"/><rect x="18" y="36" width="64" height="9" rx="4" fill="' + c2 + '"/><ellipse cx="50" cy="38" rx="26" ry="5" fill="#2a4a7a"/><path d="M40 38 q4 -14 12 -8 q6 -4 10 8z" fill="#ffa63d"/>' + eyes(40, 60, 62, 3.6) + mouth(50, 72) + blush(34, 66, 69); break;
    case 'boot': a = '<path d="M30 16 h28 v34 q0 8 10 12 q16 6 16 18 v6 h-60z" fill="' + c1 + '"/><rect x="28" y="12" width="32" height="12" rx="4" fill="' + c2 + '"/><path d="M24 80 h64" stroke="#5a4028" stroke-width="5"/><circle cx="44" cy="40" r="3" fill="#1b2430"/><path d="M40 50 q4 4 8 0" fill="none" stroke="#1b2430" stroke-width="2"/>'; break;
    case 'worm': a = '<path d="M20 74 q10 -26 24 -8 q14 18 24 -14 q4 -14 14 -10" stroke="' + c1 + '" stroke-width="16" fill="none" stroke-linecap="round"/><path d="M20 74 q10 -26 24 -8 q14 18 24 -14 q4 -14 14 -10" stroke="' + c2 + '" stroke-width="3" fill="none" stroke-dasharray="3 7" stroke-linecap="round"/>' + eyes(76, 76, 36, 2.6).replace(/.*/s, eye(74, 38, 3) + eye(84, 38, 3)) + '<path d="M74 46 q5 4 10 0" fill="none" stroke="#1b2430" stroke-width="2"/>'; break;
    case 'anchor': a = '<circle cx="50" cy="24" r="9" fill="none" stroke="' + c1 + '" stroke-width="6"/><path d="M50 32 v50 M34 44 h32" stroke="' + c1 + '" stroke-width="7" stroke-linecap="round"/><path d="M18 62 q4 28 32 24 q28 4 32 -24" stroke="' + c1 + '" stroke-width="7" fill="none" stroke-linecap="round"/>' + eyes(43, 57, 58, 3) + mouth(50, 66); break;
    case 'ring': a = '<circle cx="50" cy="54" r="32" fill="' + c1 + '"/><circle cx="50" cy="54" r="14" fill="#ffffff" opacity=".001"/><path d="M50 22 a32 32 0 0 1 22 9 l-9 9 a19 19 0 0 0 -13 -5z M82 54 a32 32 0 0 1 -9 22 l-9 -9 a19 19 0 0 0 5 -13z M50 86 a32 32 0 0 1 -22 -9 l9 -9 a19 19 0 0 0 13 5z M18 54 a32 32 0 0 1 9 -22 l9 9 a19 19 0 0 0 -5 13z" fill="' + c2 + '"/>'; break;
    case 'sun': { let rays = ''; for (let i = 0; i < 10; i++) { const t = i / 10 * 6.283; rays += '<path d="M' + (50 + Math.cos(t - .14) * 28).toFixed(1) + ' ' + (54 + Math.sin(t - .14) * 28).toFixed(1) + ' L' + (50 + Math.cos(t) * 40).toFixed(1) + ' ' + (54 + Math.sin(t) * 40).toFixed(1) + ' L' + (50 + Math.cos(t + .14) * 28).toFixed(1) + ' ' + (54 + Math.sin(t + .14) * 28).toFixed(1) + 'z" fill="' + c1 + '"/>'; }
      a = rays + '<circle cx="50" cy="54" r="26" fill="' + c1 + '"/><circle cx="50" cy="54" r="20" fill="' + c2 + '" opacity=".6"/>' + eyes(41, 59, 50, 4) + mouth(50, 62) + blush(34, 66, 58); break; }
    case 'chest': a = '<rect x="14" y="44" width="72" height="40" rx="6" fill="' + c1 + '"/><path d="M14 48 C14 16 86 16 86 48z" fill="' + c1 + '"/><rect x="14" y="44" width="72" height="8" fill="' + c2 + '"/><rect x="43" y="46" width="14" height="16" rx="3" fill="' + c2 + '"/><circle cx="50" cy="54" r="2.4" fill="#8a5a1a"/><path d="M26 30 v54 M74 30 v54" stroke="' + c2 + '" stroke-width="4"/><path d="M62 30 l3 -8 3 8 8 3 -8 3 -3 8 -3 -8 -8 -3z" fill="#fff" opacity=".9"/>'; break;
    case 'light': a = '<path d="M36 86 L42 30 h16 l6 56z" fill="' + c1 + '"/><path d="M39 56 h22 l1 14 h-24z" fill="' + c2 + '"/><rect x="38" y="20" width="24" height="12" rx="3" fill="#26324a"/><rect x="42" y="23" width="16" height="6" fill="#ffe27a"/><path d="M36 20 L50 8 L64 20z" fill="#26324a"/><path d="M28 88 h44" stroke="#5a6a80" stroke-width="5" stroke-linecap="round"/>' + eyes(45, 55, 44, 2.6) + '<path d="M46 50 q4 3 8 0" fill="none" stroke="#1b2430" stroke-width="1.6"/>'; break;
    case 'trophy': a = '<path d="M30 20 h40 v22 q0 20 -20 24 q-20 -4 -20 -24z" fill="' + c1 + '"/><path d="M30 26 q-16 0 -14 14 q2 10 16 12 M70 26 q16 0 14 14 q-2 10 -16 12" stroke="' + c1 + '" stroke-width="5" fill="none"/><rect x="45" y="64" width="10" height="12" fill="' + c1 + '"/><rect x="32" y="76" width="36" height="10" rx="3" fill="#c98a00"/><path d="M38 26 q0 14 6 20" stroke="' + c2 + '" stroke-width="4" fill="none" stroke-linecap="round"/>' + eyes(42, 58, 40, 3.4) + mouth(50, 50); break;
    case 'rod': a = '<path d="M16 86 L72 18" stroke="' + c1 + '" stroke-width="8" stroke-linecap="round"/><path d="M72 18 Q94 22 88 54" stroke="' + c2 + '" stroke-width="3" fill="none"/><circle cx="88" cy="60" r="7" fill="#ff5d73" stroke="#fff" stroke-width="2"/><circle cx="30" cy="70" r="9" fill="' + c2 + '" stroke="' + c1 + '" stroke-width="3"/>'; break;
  }
  let fx = '';
  if (r >= 2) fx += '<g fill="#fff" stroke="#ffc933" stroke-width="1"><path d="M12 22 l2 6 6 2 -6 2 -2 6 -2 -6 -6 -2 6 -2z"/><path d="M86 70 l1.6 4.6 4.6 1.6 -4.6 1.6 -1.6 4.6 -1.6 -4.6 -4.6 -1.6 4.6 -1.6z"/></g>';
  if (r >= 3) fx += '<path d="M84 16 l2 6 6 2 -6 2 -2 6 -2 -6 -6 -2 6 -2z" fill="#fff" stroke="#b36bff" stroke-width="1"/>';
  const outline = a.replace(/fill="#[0-9a-fA-F]{3,6}"/g, 'fill="#fff"').replace(/stroke="#[0-9a-fA-F]{3,6}"/g, 'stroke="#fff"').replace(/stroke-width="(\d+(\.\d+)?)"/g, (m, w) => 'stroke-width="' + (+w + 9) + '"').replace(/fill="none"/g, 'fill="none"');
  const ring = r === 4 ? '<defs><linearGradient id="hg' + id + '" x1="0" x2="1" y1="0" y2="1"><stop offset="0" stop-color="#ff7ad9"/><stop offset=".35" stop-color="#ffd24a"/><stop offset=".7" stop-color="#5affc8"/><stop offset="1" stop-color="#7a8cff"/></linearGradient></defs>' : '';
  const bord = r === 4 ? 'url(#hg' + id + ')' : '#ffffff';
  return '<svg class="stksvg" viewBox="0 0 100 100"' + (size ? ' width="' + size + '" height="' + size + '"' : '') + ' role="img" aria-label="' + d[1] + ' sticker">' + ring +
    '<g opacity=".25" transform="translate(1.5 2.5)">' + outline.replace(/#fff/g, '#000') + '</g>' +
    '<g stroke-linejoin="round" stroke-linecap="round">' + outline.replace(/#fff/g, bord) + '</g>' + a + fx + '</svg>';
}

/* ================= Angler Rank + seasons ================= */
const RANKS = [
  { n: 'Bronze', min: 0, col: '#c98a4b', dk: '#7a4a1c', coins: 200 },
  { n: 'Silver', min: 300, col: '#cfd8e0', dk: '#6b7a88', coins: 500 },
  { n: 'Gold', min: 1000, col: '#ffd24a', dk: '#a86f00', coins: 1500 },
  { n: 'Platinum', min: 2500, col: '#6fe3d8', dk: '#1d7f78', coins: 3500 },
  { n: 'Diamond', min: 5000, col: '#6db6ff', dk: '#1f58b0', coins: 7000 },
  { n: 'Master', min: 9000, col: '#c77dff', dk: '#6a22a8', coins: 12000 },
  { n: 'Legend', min: 15000, col: '#ff6b8b', dk: '#a8123a', coins: 20000 }
];
const ROMAN = ['III', 'II', 'I'];
const SEASON_MS = 28 * 86400000, SEASON_EPOCH = Date.UTC(2026, 10, 29, 16, 0, 0);   // Mon 30 Nov 2026 00:00 +08:00 = Season 1
const CHAMP_COINS = [25000, 15000, 8000];
const RP_RULES = [['Every catch', '+1'], ['New species', '+20'], ['Rare / Legendary / Mythical', '+5 / +15 / +40'], ['Albino', '+300'], ['New personal best', '+10'], ['Finished quest', '+15'], ['Daily contest entry', '+10'], ['Achievement', '+25']];
const seasonNo = t => Math.max(1, Math.floor(((t || Date.now()) - SEASON_EPOCH) / SEASON_MS) + 1);
const seasonEnd = n => SEASON_EPOCH + n * SEASON_MS;
function rankOf(rp) {
  rp = Math.max(0, rp | 0); let ti = 0;
  RANKS.forEach((r, i) => { if (rp >= r.min) ti = i; });
  const r = RANKS[ti], nx = RANKS[ti + 1];
  if (!nx) return { ti, dv: 0, name: r.n, label: r.n, step: ti * 3, lo: r.min, hi: null, pct: 100, nextLabel: '', left: 0 };
  const third = (nx.min - r.min) / 3, di = Math.min(2, Math.floor((rp - r.min) / third)), lo = r.min + Math.round(di * third), hi = di === 2 ? nx.min : r.min + Math.round((di + 1) * third);
  return { ti, dv: di, name: r.n, label: r.n + ' ' + ROMAN[di], step: ti * 3 + di, lo, hi, pct: Math.round((rp - lo) / (hi - lo) * 100), nextLabel: di === 2 ? (nx.n + (ti + 1 === RANKS.length - 1 ? '' : ' III')) : r.n + ' ' + ROMAN[di + 1], left: hi - rp };
}
function rankSVG(ti, sz) {
  const r = RANKS[Math.max(0, Math.min(RANKS.length - 1, ti))], id = 'rk' + ti + (sz || 40);
  const star = (cx, cy, R, n) => { let p = []; for (let i = 0; i < n * 2; i++) { const a = -Math.PI / 2 + i * Math.PI / n, rr = i % 2 ? R * .45 : R; p.push((cx + Math.cos(a) * rr).toFixed(1) + ',' + (cy + Math.sin(a) * rr).toFixed(1)); } return p.join(' '); };
  const mid = ti >= 6 ? '<path d="M20 28l3-9 5 5 4-7 4 7 5-5 3 9z" fill="#fff"/>' : ti === 5 ? '<polygon points="' + star(32, 30, 11, 5) + '" fill="#fff"/>' : ti === 4 ? '<path d="M32 19l10 9-10 15-10-15z" fill="#fff"/>' : '<polygon points="' + star(32, 30, 10, ti + 3) + '" fill="#fff"/>';
  return '<svg class="rkb" width="' + (sz || 40) + '" height="' + (sz || 40) + '" viewBox="0 0 64 64" role="img" aria-label="' + r.n + '"><defs><linearGradient id="' + id + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + r.col + '"/><stop offset="1" stop-color="' + r.dk + '"/></linearGradient></defs>' +
    '<path d="M32 3l23 8v19c0 14-9 25-23 31C18 55 9 44 9 30V11z" fill="url(#' + id + ')" stroke="' + r.dk + '" stroke-width="2.5" stroke-linejoin="round"/><path d="M32 9l17 6v15c0 10-6 19-17 24C21 49 15 40 15 30V15z" fill="#000" opacity=".16"/>' + mid + '</svg>';
}
