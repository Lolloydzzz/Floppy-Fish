S => S.st.trades >= 1 },
{ id: 'gift',   n: 'Generous Soul',    d: 'Send a coin gift to a friend',    t: 'Generous', ck: S => S.st.gifts >= 1 },
{ id: 'share',  n: 'Show-off',         d: 'Share a catch on the Feed',       t: 'Show-off', ck: S => S.st.shared >= 1 },
{ id: 'aqua',   n: 'Aquarist',         d: 'Place 3 things in your aquarium', t: 'Aquarist', ck: S => !!(S.aq && S.aq.decor.length >= 3) }
];
const ACH = {}; ACHS.forEach(a => { ACH[a.id] = a; });

/* ---------- helpers ---------- /
function esc(s) {
return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&', '<': '<', '>': '>', '"': '"', "'": ''' }[c]));
}
function shade(hex, p) {
const n = parseInt(hex.slice(1), 16); let r = n >> 16, g = (n >> 8) & 255, b = n & 255;
const f = p < 0 ? 0 : 255, t = Math.abs(p);
r = Math.round((f - r) * t + r); g = Math.round((f - g) * t + g); b = Math.round((f - b) * t + b);
return '#' + ((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1);
}
function accSVG(acc) {
if (acc === 'crown') return '';
if (acc === 'cap')   return '';
if (acc === 'shades') return '';
if (acc === 'bow')   return '';
if (acc === 'halo')  return '';
if (acc === 'wizard') return '';
if (acc === 'pirate') return '';
if (acc === 'ninja') return '';
return '';
}
/ ---------- fish art ----------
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
lat: (c, c2) => '',
bars: (c, c2) => [30, 40, 50, 60, 70].map(x => '').join(''),
lionbars: (c, c2) => [28, 38, 48, 58, 68].map(x => '').join(''),
spots: (c, c2) => _SPOTS.map(p => '').join(''),
trout: (c, c2) => _SPOTS.map(p => '').join(''),
bean: (c, c2) => _SPOTS.map(p => '').join(''),
mottle: (c, c2) => _BLOT.map(b => '').join(''),
blotch: (c, c2) => _BLOT.map(b => '').join(''),
rainbow: () => '',
scales: (c, c2, dd) => { let s = ''; for (let r = 0; r < 6; r++) for (let k = 0; k < 9; k++) { const x = 20 + k * 8 + (r % 2) * 4, y = 10 + r * 8; s += 'M' + x + ' ' + y + ' Q' + (x + 5) + ' ' + (y + 4) + ' ' + x + ' ' + (y + 8) + ' '; } return ''; },
clown: () => [[66, 6], [42, 8], [21, 4]].map(b => '').join(''),
tang: () => '',
angel: (c, c2) => [40, 52, 64].map(x => '').join(''),
swirl: (c, c2) => '',
pearl: (c, c2) => '',
moon: () => '',
flame: () => '',
coral: (c, c2) => _SPOTS.map(p => '').join('') + '',
siren: (c, c2) => '' + [44, 56, 68].map(x => '').join(''),
photo: () => [26, 34, 42, 50, 58, 66, 74].map(x => '').join('')
};

const EXTRA = {
ear: () => '',
barbels: (A, c, dd) => '',
catwhisk: (A, c, dd) => '',
crown: () => '',
dragon: () => '',
lion: (A, c, dd) => {
let s = '';
for (let i = 0; i < 6; i++) s += '';
for (let i = 0; i < 7; i++) s += '';
return s + '';
},
crest: () => '',
ribbons: () => ''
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
sturgeon: (c, id) => '' +
'' +
'' +
[30, 38, 46, 54, 62, 70].map(x => '').join('') +
'' + [32, 40, 48, 56, 64, 72].map(x => '').join('') + '' +
'' +
'',
hydra: (c, id) => {
const d = shade(c, -.35), l = shade(c, .3);
const neck = (p, hx, hy) => '' +
'';
return '' + '' +
neck('M24 34 C40 32 50 12 66 14', 72, 14) + neck('M26 38 C46 42 62 32 80 33', 88, 33) + neck('M24 42 C40 52 54 54 68 49', 74, 49) +
'';
},
viper: (c, id) => {
const d = shade(c, -.4);
return '' +
'' +
'' +
'' +
[24, 32, 40, 48, 56, 64, 72].map(x => '').join('') +
'';
},
angler: (c, id) => {
const d = shade(c, -.4);
return '' +
'' +
'' +
'' +
'' +
'' +
'' +
'' +
'';
},
gulper: (c, id) => {
const d = shade(c, -.45);
return '' +
'' +
'' +
'' +
'' +
'' +
'';
},
oar: (c, id) => {
const d = shade(c, -.4);
return '' +
'' + [26, 32, 38, 44, 50, 56, 62, 68, 74, 80].map((x, i) => '').join('') + '' +
'' +
'' +
'' +
'';
},
monster: (c, id) => {
const body = shade(c, -.72), mid = shade(c, -.55);
return '' +
'' +
'' +
'' +
'' +
'' +
'' + [24, 34, 44, 54, 64].map((x, i) => '').join('') + '' +
'' +
'' +
'';
},
kraken: (c, id) => {
const body = shade(c, -.5), d = shade(c, -.7);
let t = '';
[[40, 22, 24, 6, 16], [42, 28, 28, 18, 24], [44, 33, 30, 30, 32], [44, 38, 26, 42, 40], [42, 43, 22, 52, 48], [46, 46, 30, 58, 54]].forEach((p, i) => {
const path = 'M' + p[0] + ' ' + p[1] + ' C' + (p[0] - 12) + ' ' + (p[1] - 8 + (i % 2) * 16) + ' ' + (p[2] - 4) + ' ' + (p[3] + 6) + ' ' + (4 + i * 2) + ' ' + p[3];
t += '';
});
return '' + t +
'' +
'' + [[56, 18], [62, 12], [52, 28], [58, 46], [66, 50]].map(p => '').join('') + '' +
'' +
'' +
'';
}
};

function _wrap(inner, glow, acc) {
return '' +
(glow ? '' : '') +
inner + accSVG(acc) + '';
}
function artSVG(cfg, glow, acc) {
const id = 'fa' + (++_fid), col = cfg.c;
if (cfg.custom) return _wrap(CUSTOM[cfg.custom](col, id), glow, acc);
const A = FA[cfg.a] || FA.std, dd = shade(col, -.5), fc = cfg.fc || shade(col, -.15), bl = cfg.bl || shade(col, .42), c2 = cfg.c2 || shade(col, -.42);
const eye = A.eye, tail = cfg.tail || A.tail, dorsal = cfg.dorsal || A.dorsal;
let s = '';
s += '';
s += '';
s += '' + (PAT[cfg.p || 'none'] || PAT.none)(col, c2, dd) + '';
s += '';
s += '';
s += '';
if (cfg.x && EXTRA[cfg.x]) s += EXTRA[cfg.x](A, col, dd);
s += '';
s += '';
return _wrap(s, glow, acc);
}
/* a plain angler picture in any colour (used for default avatars and the logo) /
function fishSVG(col, glow, acc) { return artSVG({ a: 'std', c: col, p: 'scales', c2: shade(col, -.4) }, glow, acc); }
/ a species picture with the right aura */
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
function coinsHTML(n) { return '' + Math.round(n).toLocaleString(); }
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
for (let k = 1; k <= n; k++) { const t = k / (n + 1); guides += ''; }
const gem = i === 4 ? '' : i === 3 ? '' : '';
return '' +
'' +
'' +
'' +
'' +
'' +
guides + gem +
'' +
'';
}
function boatSVG(i) {
const b = BOATS[i], c = b.col, dk = shade(c, -0.3);
const w = '';
let top = '';
if (i === 0) top = '';
if (i === 1) top = '';
if (i === 2) top = '';
if (i === 3) top = '';
if (i === 4) top = '';
return '' + top + w + '';
}
function baitSVG(id) {
let g = '';
if (id === 'worm') g = '';
if (id === 'minnow') g = '';
if (id === 'grub') g = '';
if (id === 'mythic') { const ml = 'ml' + (++_fid); g = ''; }
return '' + g + '';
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
lucky: '',
swift: '',
steady: '',
hold: '',
market: ''
};
return '' + (g[id] || '') + '';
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
const lg = 'lg' + (++_fid);
const g = {
weed: '',
shell: '',
coral: '',
rock: '',
anchor: '',
chest: '',
lamp: '',
castle: ''
};
return '' + (g[id] || '') + '';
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

/* ---------- weather, day and night ---------- /
/ Weather follows the real clock: the same for everyone, and it changes every 3 hours. /
function skyNow(d) {
d = d || new Date(); const h = d.getHours() + d.getMinutes() / 60;
const ph = h >= 19.5 || h < 5 ? 'night' : h >= 17.5 ? 'dusk' : h < 7 ? 'dawn' : 'day';
const blk = Math.floor(d.getTime() / 10800000); let x = (blk * 2654435761) >>> 0; x ^= x >>> 15; x = (x * 2246822519) >>> 0; const r = (x % 100) / 100;
const wx = r < .22 ? 'rain' : r < .36 ? 'fog' : 'clear';
const nm = { night: 'Night', dusk: 'Sunset', dawn: 'Dawn', day: 'Day' }[ph];
return { ph, wx, label: (wx === 'rain' ? 'Rainy ' : wx === 'fog' ? 'Foggy ' : 'Clear ') + nm.toLowerCase() };
}
/ some fish only like certain conditions: they bite far more often then, and rarely otherwise */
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

/* ================= Stickers (gacha) ================= /
const STKR = ['Common', 'Uncommon', 'Rare', 'Epic', 'Mythic'];
/ [id, name, rarity, template, colour 1, colour 2, face, accessory] /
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
/ diamond packs: the price in PHP must match functions/lib.js */
const DPKG = [
{ id: 'd50', php: 49, dia: 50, tag: '' }, { id: 'd110', php: 99, dia: 110, tag: '' }, { id: 'd230', php: 199, dia: 230, tag: 'Popular' },
{ id: 'd600', php: 499, dia: 600, tag: 'Best value' }, { id: 'd1250', php: 999, dia: 1250, tag: '' }
];

function stkSVG(id, size) {
const d = STKM[id]; if (!d) return '';
const c1 = d[4], c2 = d[5], face = d[6], acc = d[7], r = d[2];
const eye = (x, y, s) => {
s = s || 4;
if (face === 'sleepy') return '';
if (face === 'star') { let pts = []; for (let k = 0; k < 10; k++) { const rr = k % 2 ? s * .5 : s * 1.25, t = -Math.PI / 2 + k * Math.PI / 5; pts.push((x + Math.cos(t) * rr).toFixed(1) + ',' + (y + Math.sin(t) * rr).toFixed(1)); } return ''; }
if (face === 'love') { const f = n => n.toFixed(1); return ''; }
return '';
};
const eyes = (x1, x2, y, s) => face === 'cool' ? '' :
face === 'wink' ? eye(x1, y, s) + '' : eye(x1, y, s) + eye(x2, y, s);
const mouth = (x, y) => face === 'sleepy' ? '' : '';
const blush = (x1, x2, y) => face === 'cool' ? '' : '';
const hat = (x, y) => acc === 'crown' ? '' :
acc === 'hat' ? '' :
acc === 'party' ? '' :
acc === 'halo' ? '' :
acc === 'horns' ? '' :
acc === 'bow' ? '' : '';
let a = '';
switch (d[3]) {
case 'fish': a = '' + eyes(30, 30, 46, 4.5).replace(/(.)/s, d[6] === 'cool' ? eyes(26, 40, 46, 4) : eyes(32, 32, 46, 4.5)) + mouth(22, 58) + blush(26, 26, 54) + hat(40, 32); break;
case 'puffer': { let sp = ''; for (let i = 0; i < 12; i++) { const t = i / 12 * 6.283, x = 50 + Math.cos(t) * 31, y = 54 + Math.sin(t) * 31; sp += ''; }
a = sp + '' + eyes(40, 60, 48, 4.5) + mouth(50, 62) + blush(34, 66, 57) + hat(50, 28); break; }
case 'bubble': a = '' + eyes(41, 59, 54, 4) + mouth(50, 64) + blush(34, 66, 60) + hat(50, 24); break;
case 'crab': a = '' + eyes(40, 60, 54, 4.5) + mouth(50, 66) + blush(32, 68, 62) + hat(50, 36); break;
case 'star': a = '' + eyes(43, 57, 52, 3.4) + mouth(50, 60) + hat(50, 22); break;
case 'shell': a = '' + eyes(40, 60, 58, 3.6) + mouth(50, 67) + hat(50, 24); break;
case 'jelly': a = '' + eyes(40, 60, 42, 4) + mouth(50, 50) + blush(33, 67, 48) + hat(50, 26); break;
case 'whale': a = '' + eyes(30, 30, 52, 4.2).replace(/./s, d[6] === 'cool' ? eyes(24, 38, 52, 4) : eyes(30, 30, 52, 4.2)) + mouth(24, 64) + blush(26, 26, 60) + hat(44, 28); break;
case 'octo': a = '' + eyes(38, 62, 54, 4.5) + mouth(50, 66) + blush(30, 70, 62) + hat(50, 26); break;
case 'heart': a = '' + eyes(40, 60, 50, 4) + mouth(50, 60) + blush(33, 67, 57); break;
case 'bucket': a = '' + eyes(40, 60, 62, 3.6) + mouth(50, 72) + blush(34, 66, 69); break;
case 'boot': a = ''; break;
case 'worm': a = '' + eyes(76, 76, 36, 2.6).replace(/.*/s, eye(74, 38, 3) + eye(84, 38, 3)) + ''; break;
case 'anchor': a = '' + eyes(43, 57, 58, 3) + mouth(50, 66); break;
case 'ring': a = ''; break;
case 'sun': { let rays = ''; for (let i = 0; i < 10; i++) { const t = i / 10 * 6.283; rays += ''; }
a = rays + '' + eyes(41, 59, 50, 4) + mouth(50, 62) + blush(34, 66, 58); break; }
case 'chest': a = ''; break;
case 'light': a = '' + eyes(45, 55, 44, 2.6) + ''; break;
case 'trophy': a = '' + eyes(42, 58, 40, 3.4) + mouth(50, 50); break;
case 'rod': a = ''; break;
}
let fx = '';
if (r >= 2) fx += '';
if (r >= 3) fx += '';
const outline = a.replace(/fill="#[0-9a-fA-F]{3,6}"/g, 'fill="#fff"').replace(/stroke="#[0-9a-fA-F]{3,6}"/g, 'stroke="#fff"').replace(/stroke-width="(\d+(.\d+)?)"/g, (m, w) => 'stroke-width="' + (+w + 9) + '"').replace(/fill="none"/g, 'fill="none"');
const hg = 'hg' + (++_fid);
const ring = r === 4 ? '' : '';
const bord = r === 4 ? 'url(#' + hg + ')' : '#ffffff';
return '<svg class="stksvg" viewBox="0 0 100 100"' + (size ? ' width="' + size + '" height="' + size + '"' : '') + ' role="img" aria-label="' + d[1] + ' sticker">' + ring +
'' + outline.replace(/#fff/g, '#000') + '' +
'' + outline.replace(/#fff/g, bord) + '' + a + fx + '';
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
const r = RANKS[Math.max(0, Math.min(RANKS.length - 1, ti))], id = 'rk' + (++_fid);
const star = (cx, cy, R, n) => { let p = []; for (let i = 0; i < n * 2; i++) { const a = -Math.PI / 2 + i * Math.PI / n, rr = i % 2 ? R * .45 : R; p.push((cx + Math.cos(a) * rr).toFixed(1) + ',' + (cy + Math.sin(a) * rr).toFixed(1)); } return p.join(' '); };
const mid = ti >= 6 ? '' : ti === 5 ? '' : ti === 4 ? '' : '';
return '' +
'' + mid + '';
}
