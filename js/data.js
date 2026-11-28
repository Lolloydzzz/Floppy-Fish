/* data.js - static game data and pure helpers. No network, no DOM state. */
'use strict';

const RN = ['Common', 'Uncommon', 'Rare', 'Legendary', 'Mythical'];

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

const SWATCH = ['#ff8a3d', '#ffd34d', '#5fd69a', '#4fb3ff', '#a78bfa', '#ff6fa8', '#ef4f4f', '#2dd4bf', '#94a3b8', '#f5f5f4'];
const ACCS = [['none', 'None'], ['cap', 'Cap'], ['crown', 'Crown'], ['shades', 'Shades'], ['bow', 'Bow']];

/* ---------- achievements ---------- */
function ctxOf(S) {
  let sp = 0, maxR = -1, locDone = false, big = 0;
  Object.keys(S.book).forEach(id => {
    const f = FISH[id]; if (!f) return;
    sp++; maxR = Math.max(maxR, f.r); big = Math.max(big, S.book[id].best || 0);
  });
  LOCS.forEach(L => { if (L.fish.every(f => S.book[f.id])) locDone = true; });
  return { sp, maxR, locDone, big };
}
const ACHS = [
  { id: 'first',  n: 'First Catch',      d: 'Land your first fish',            ck: S => S.st.caught >= 1 },
  { id: 'c10',    n: 'Getting Hooked',   d: 'Catch 10 fish',                   ck: S => S.st.caught >= 10 },
  { id: 'c100',   n: 'Seasoned Angler',  d: 'Catch 100 fish',                  ck: S => S.st.caught >= 100 },
  { id: 'c500',   n: 'Master Angler',    d: 'Catch 500 fish',                  ck: S => S.st.caught >= 500 },
  { id: 'sp10',   n: 'Collector',        d: 'Discover 10 species',             ck: (S, c) => c.sp >= 10 },
  { id: 'sp25',   n: 'Curator',          d: 'Discover 25 species',             ck: (S, c) => c.sp >= 25 },
  { id: 'loc',    n: 'Local Legend',     d: 'Discover every fish in one water', ck: (S, c) => c.locDone },
  { id: 'rare',   n: 'Rare Find',        d: 'Catch a rare fish',               ck: (S, c) => c.maxR >= 2 },
  { id: 'leg',    n: 'Legend Hunter',    d: 'Catch a legendary fish',          ck: (S, c) => c.maxR >= 3 },
  { id: 'myth',   n: 'Touched by Myth',  d: 'Catch a mythical fish',           ck: (S, c) => c.maxR >= 4 },
  { id: 'big',    n: 'The Big One',      d: 'Land a fish over 2 metres',       ck: (S, c) => c.big >= 200 },
  { id: 'rich',   n: 'Pocket Change',    d: 'Earn 1,000 coins in total',       ck: S => S.st.earned >= 1000 },
  { id: 'tycoon', n: 'Fish Tycoon',      d: 'Earn 25,000 coins in total',      ck: S => S.st.earned >= 25000 },
  { id: 'boat',   n: 'Captain',          d: 'Own a Trawler',                   ck: S => S.boat >= 3 },
  { id: 'rod',    n: 'Golden Touch',     d: 'Own the Golden Rod',              ck: S => S.rod >= 4 },
  { id: 'bait',   n: 'Bait and Switch',  d: 'Use 25 pieces of bait',           ck: S => S.st.baitUsed >= 25 },
  { id: 'sail',   n: 'Globetrotter',     d: 'Fish in all 5 waters',            ck: S => Object.keys(S.st.sailed).length >= 5 },
  { id: 'sold',   n: 'Gavel Time',       d: 'Sell a fish at auction',          ck: S => S.st.sold >= 1 },
  { id: 'won',    n: 'Winning Bid',      d: 'Win an auction',                  ck: S => S.st.won >= 1 },
  { id: 'post',   n: 'Say Something',    d: 'Write a post',                    ck: S => S.st.posts >= 1 },
  { id: 'chat',   n: 'Chatterbox',       d: 'Send 10 chat messages',           ck: S => S.st.chats >= 10 }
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
  return '';
}
/* colour is a hex string; glow is an optional aura colour; acc an accessory id */
function fishSVG(col, glow, acc) {
  const d = shade(col, -.28), l = shade(col, .35);
  return '<svg class="fish" viewBox="0 0 100 60" aria-hidden="true">' +
    (glow ? '<ellipse cx="52" cy="30" rx="46" ry="29" fill="' + glow + '" opacity=".22"/><ellipse cx="52" cy="30" rx="40" ry="25" fill="none" stroke="' + glow + '" stroke-width="1.5" opacity=".55"/>' : '') +
    '<path d="M26 30 L4 10 Q10 30 4 50 Z" fill="' + d + '"/><path d="M42 13 Q54 -1 68 13 Z" fill="' + d + '"/>' +
    '<ellipse cx="54" cy="30" rx="32" ry="19" fill="' + col + '"/><ellipse cx="56" cy="39" rx="24" ry="8" fill="' + l + '" opacity=".55"/>' +
    '<path d="M50 32 Q58 44 66 36 Q58 34 50 32Z" fill="' + d + '"/>' +
    '<circle cx="74" cy="26" r="5.2" fill="#fff"/><circle cx="75.6" cy="26.4" r="2.6" fill="#10202b"/>' +
    '<path d="M80 36 Q85 37 87 34" stroke="' + d + '" stroke-width="2" fill="none" stroke-linecap="round"/>' + accSVG(acc) + '</svg>';
}
function fishPic(f) {            // a species picture with the right aura
  return fishSVG(f.col, f.r === 4 ? '#ff7ad9' : f.r === 3 ? '#ffc54d' : null);
}
/* av = {k:'fish', col, acc}  or  {k:'catch', fid, acc} */
function avatarSVG(av) {
  av = av || {};
  const f = av.k === 'catch' ? FISH[av.fid] : null;
  return fishSVG(f ? f.col : (av.col || '#8fb8c9'), null, av.acc);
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
