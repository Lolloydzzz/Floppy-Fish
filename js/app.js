/* app.js - screens, fishing game loop, and all button handling. Reads and writes data only through DB (db.js). */
'use strict';

const $ = s => document.querySelector(s);
const withTimeout = (p, ms, fallback) => Promise.race([p, new Promise(r => setTimeout(() => r(fallback), ms))]);
function bootError(msg) { const m = $('#bootmsg'); if (m && !$('#boot').hidden) m.textContent = msg; }
window.addEventListener('error', e => bootError('Error: ' + e.message));
window.addEventListener('unhandledrejection', e => bootError('Error: ' + ((e.reason && e.reason.message) || e.reason)));
/* Some files are newer than others (for example index.html was not replaced). Say which ones, instead of failing silently. */
const STALE = [];
if (window.__INDEX_V !== 4) STALE.push('index.html');
if (typeof FX === 'undefined') { STALE.push('js/fx.js'); window.FX = new Proxy({}, { get: (t, k) => (k === 'cfg' ? t.cfg : () => {}), set: (t, k, v) => { t[k] = v; return true; } }); }
if (typeof ENCH === 'undefined' || typeof speciesSVG === 'undefined' || typeof COS === 'undefined') STALE.push('js/data.js');
setTimeout(() => { const m = $('#bootmsg'); if (m && !$('#boot').hidden && /Connecting/.test(m.textContent)) m.textContent = 'Still connecting... If this does not change, replace ALL the game files on GitHub with the newest versions, wait a minute, then refresh with Ctrl+Shift+R.'; }, 15000);
let S = null;               // this player's save (private)
let ONLINE = false;         // true when the shared database is usable
let tab = 'fish', socialTab = 'feed', psort = 'species';
const NET = { players: {}, posts: [], comments: [], reacts: [], chat: [], auctions: [], visits: [], chatInit: false, seenChat: 0, friends: {}, sent: {}, reqs: [], presence: {}, dmLast: {}, dm: [], trades: [], admins: {}, bans: [], announcements: [], myBan: null, dia: 0 };
const isAdmin = () => !!(DB.uid && NET.admins[DB.uid]);
const muted = () => { if (NET.myBan) { toast('An admin has muted your account, so you cannot do that.'); return true; } return false; };

const setOf = () => Object.assign({ sound: true, vol: 70, haptic: true, toast: true }, S && S.set);
FX.cfg = setOf;
/* enchants and prestige stars change how the rod, boat and sales behave */
const EN = id => (S.ench && S.ench[id]) || 0;
const stars = () => (S && S.pres) || 0;
const luckBonus = () => EN('lucky') * .2 + stars() * .12;
const speedMul = () => (1 + EN('swift') * .06) * (1 + stars() * .04);
const zoneBonus = () => EN('steady') * .012;
const bagCap = () => curBoat().cap + EN('hold') * 2;
const valueMul = () => (1 + EN('market') * .04) * (1 + stars() * .10);
const myLevel = () => anglerLevel(myPublic().stats).lvl;
const curLoc = () => LOCS.filter(l => l.id === S.loc)[0];
const curRod = () => RODS[S.rod];
const curBoat = () => BOATS[S.boat];
const nameOf = uid => (NET.players[uid] && NET.players[uid].name) || 'Angler';
const avOf = uid => (NET.players[uid] && NET.players[uid].av) || { k: 'fish', col: '#8fb8c9', acc: 'none' };
const frCls = av => av && av.fr && av.fr !== 'none' ? ' fr-' + av.fr : '';
const ava = (av, cls) => '<div class="avc ' + (cls || '') + frCls(av) + '">' + avatarSVG(av) + '</div>';
const whoBtn = uid => '<button type="button" class="link" data-act="profile" data-id="' + esc(uid) + '">' + esc(nameOf(uid)) + (uid === DB.uid ? ' (you)' : '') + '</button>' + (NET.admins[uid] ? '<span class="pill adm">Admin</span>' : '');

/* ---------- save shape ---------- */
function newSave(name, av) {
  return {
    v: 2, coins: 0, rod: 0, boat: 0, loc: 'pond', bait: {}, baitEq: 'none', bag: [], book: {},
    st: { caught: 0, earned: 0, baitUsed: 0, won: 0, sold: 0, posts: 0, chats: 0, sailed: { pond: 1 }, night: 0, rain: 0, event: 0, tour: 0, trades: 0, gifts: 0, shared: 0, quests: 0, stkPulls: 0 },
    q: null, streak: { last: '', n: 0, best: 0, claimed: '' }, cos: { own: { b0: 1, f0: 1, t0: 1 }, boat: 'b0', fx: 'f0', trail: 't0' }, tut: 0, crew: '', tourClaim: {}, crewClaim: '',
    ach: {}, rk: { s: seasonNo(), rp: 0, peak: 0, hist: [], chk: 0, end: null }, stk: {}, stkPity: 0, seenMail: [], seenEv: [], dmSeen: {}, vc: {}, notifs: [], ench: {}, pres: 0, aq: { bg: 'pond', decor: [], ownBg: ['pond', 'reef'], ownDecor: [] }, set: { sound: true, vol: 70, haptic: true, toast: true },
    pub: { name, bio: '', av, show: [], dispAch: [], joined: Date.now() }
  };
}
function migrate(s) {
  const d = newSave((s.pub && s.pub.name) || 'Angler', { k: 'fish', col: SWATCH[0], acc: 'none' });
  const hadRk = s.rk != null;
  Object.keys(d).forEach(k => { if (s[k] == null) s[k] = d[k]; });
  Object.keys(d.st).forEach(k => { if (s.st[k] == null) s.st[k] = d.st[k]; });
  Object.keys(d.pub).forEach(k => { if (s.pub[k] == null) s.pub[k] = d.pub[k]; });
  if (!hadRk && s.st.caught) { s.rk.rp = Math.min(280, s.st.caught + Object.keys(s.book || {}).length * 5); s.rk.peak = rankOf(s.rk.rp).ti; }
  return s;
}
function myPublic() {
  const c = ctxOf(S);
  return { name: S.pub.name, bio: S.pub.bio, av: S.pub.av, show: S.pub.show, dispAch: S.pub.dispAch, ach: Object.keys(S.ach), joined: S.pub.joined, title: titleText(S.pub.title),
    stats: { caught: S.st.caught, species: c.sp, earned: S.st.earned, boat: S.boat, rod: S.rod, stars: S.pres || 0, rp: S.rk.rp, rs: S.rk.s, stk: Object.keys(S.stk || {}).length },
    aq: { bg: S.aq.bg, decor: S.aq.decor.slice() } };
}
let pubTimer = 0;
function persist() { DB.save(S); clearTimeout(pubTimer); pubTimer = setTimeout(syncPub, 2500); }
function syncPub() { if (ONLINE && S) DB.publishProfile(myPublic()); }

function checkAch() {
  const c = ctxOf(S), got = [];
  ACHS.forEach(a => { if (!S.ach[a.id] && a.ck(S, c)) { S.ach[a.id] = Date.now(); got.push(a.n); } });
  if (got.length) { addRP(25 * got.length); notify('ach', 'Achievement: ' + got.join(', '), { sound: 'ach' }); persist(); }
}

/* notifications: kept in the save (newest first), shown as a pop-up and listed under the bell */
const NKIND = { friend: 'Friends', trade: 'Trade', auction: 'Auction', outbid: 'Auction', won: 'Auction', gift: 'Gift', comment: 'Post', heart: 'Post', ach: 'Achievement', info: 'Info' };
function notify(k, text, o) {
  o = o || {};
  S.notifs.unshift(Object.assign({ id: Math.random().toString(36).slice(2, 9), t: Date.now(), k, text: String(text).slice(0, 200), read: false }, o.data || {}));
  if (S.notifs.length > 60) S.notifs.length = 60;
  if (setOf().toast !== false && !o.quiet) toast(text);
  FX.play(o.sound || 'note');
  if ($('#bellN')) renderBell();
}
const unreadN = () => S ? S.notifs.filter(n => !n.read).length : 0;
function renderBell() { const n = unreadN(), b = $('#bellN'); b.hidden = !n; b.textContent = n > 9 ? '9+' : n; }
let toastT;
function toast(m) { const t = $('#toast'); t.textContent = m; t.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => { t.hidden = true; }, 2600); }

/* ---------- boot, create profile ---------- */
let AV = null;   // avatar being edited: { av, root }
async function boot() {
  $('#bootfish').innerHTML = fishSVG('#ff8a3d');
  try {
    if (typeof DB === 'undefined') throw new Error('The database file did not load. Check the script lines at the bottom of index.html.');
    if (!DB.subTrades || !DB.subCrews || !DB.subMarket || !DB.reactDM || !DB.subWallet || !DB.submitSeason) STALE.push('js/db.' + (DB.acct && DB.acct.mode === 'claude' ? 'claude' : 'firebase') + '.js');
    if (STALE.length) { bootError('These files are older than the rest: ' + STALE.join(', ') + '. Upload the newest copy of each to GitHub (replace the old one), wait a minute, then refresh with Ctrl+Shift+R.'); return; }
    const ready = await withTimeout(DB.init().then(() => true), 12000, false);
    if (!ready) { DB.online = false; DB.why = 'The game server did not answer in time, so you are playing offline on this device.'; }
    if (DB.needsAuth) { showAuth(); return; }
    let saved = await withTimeout(DB.loadSave(), 8000, undefined);
    if (saved === undefined) {            // never create a new profile over a save we could not read
      DB.online = false; DB.why = 'Could not load your online save in time. Playing offline so nothing is overwritten.';
      saved = await withTimeout(DB.loadSave(), 5000, null);
    }
    ONLINE = DB.online;
    if (saved) { S = migrate(saved); startGame(); } else showCreate();
  } catch (e) { console.error(e); bootError('Could not start: ' + e.message); }
}
/* ---------- log in, sign up, guest, log out ---------- */
let authMode = 'login';
function showAuth() {
  $('#boot').hidden = true; $('#auth').hidden = false; $('#authfish').innerHTML = fishSVG('#ff8a3d'); setAuthMode('login');
}
function setAuthMode(m) {
  authMode = m; const login = m === 'login';
  document.querySelectorAll('#authTabs button').forEach(b => b.classList.toggle('on', b.dataset.id === m));
  $('#asubmit').textContent = login ? 'Log in' : 'Create account';
  $('#apass').autocomplete = login ? 'current-password' : 'new-password';
  $('#aforgot').hidden = !login; $('#autherr').textContent = '';
}
async function runAuth(fn, errEl) {
  const btns = document.querySelectorAll('#auth button, #modal button'); btns.forEach(b => { b.disabled = true; });
  try { return await fn(); }
  catch (e) { errEl.textContent = DB.authError(e); return null; }
  finally { btns.forEach(b => { b.disabled = false; }); }
}
$('#authForm').addEventListener('submit', async e => {
  e.preventDefault();
  const email = $('#aemail').value.trim(), pw = $('#apass').value;
  const r = await runAuth(() => (authMode === 'login' ? DB.logIn(email, pw) : DB.signUp(email, pw)), $('#autherr'));
  if (r !== null) location.reload();
});
function accountHTML() {
  const mode = !ONLINE ? 'offline' : DB.acct.mode;
  if (mode === 'offline') return '<div class="acct"><p>Playing offline on this device.</p><p class="muted">' + esc(DB.why || '') + '</p></div>';
  if (mode === 'claude') return '<div class="acct"><p class="muted">You are signed in through Claude. Your account is managed there.</p></div>';
  if (mode === 'guest') return '<div class="acct"><p><b>Guest account</b></p><p class="muted">Create an account to keep your profile if you clear your browser or play on another device.</p><div class="acts2"><button class="btn primary" type="button" data-act="acct-save">Save my account</button><button class="btn" type="button" data-act="acct-logout">Log out</button></div></div>';
  return '<div class="acct"><p>Signed in as <b>' + esc(DB.acct.email) + '</b></p><div class="acts2"><button class="btn" type="button" data-act="acct-logout">Log out</button></div></div>';
}
function accountExtras() {
  if (!ONLINE || !DB.uid) return '';
  return '<div class="acct" style="margin-top:10px"><p class="muted" style="margin-bottom:0">Your user ID</p><code class="uid">' + esc(DB.uid) + '</code><div class="acts2"><button class="btn sm" type="button" data-act="copy-uid">Copy ID</button>' +
    (isAdmin() ? '<button class="btn primary sm" type="button" data-act="admin-open">Open admin tools</button>' : '') + '</div></div>';
}
function openSaveAccount() {
  openModal('Save your account',
    '<p class="muted">Add an email and password. You keep your profile, fish and coins.</p>' +
    '<div><label for="semail">Email</label><input type="email" id="semail" autocomplete="email"></div>' +
    '<div><label for="spass">Password</label><input type="password" id="spass" autocomplete="new-password" minlength="6"></div>' +
    '<div class="err" id="serr" role="alert"></div><button class="btn primary big" type="button" data-act="acct-save-go">Create account</button>' +
    '<button class="btn" type="button" data-act="acct-google">Or link a Google account</button>');
}
async function finishLink(r) { if (r === null) return; closeModal(); toast('Account saved. You can log in on any device.'); renderAll(); }
function openLogout() {
  if (DB.acct.mode === 'guest') {
    openModal('Log out as a guest?', '<p>A guest profile is lost when you log out, including your fish and coins. Save your account first to keep it.</p>' +
      '<button class="btn primary big" type="button" data-act="acct-save">Save my account</button><button class="btn danger" type="button" data-act="acct-logout-go">Log out anyway</button>');
  } else {
    openModal('Log out?', '<p>Your progress is saved to your account. Log in again any time.</p><button class="btn primary big" type="button" data-act="acct-logout-go">Log out</button>');
  }
}
async function doLogout() {
  try { await withTimeout(DB.saveNow(S), 5000); await DB.logOut(); } catch (e) { toast('Could not log out. Try again.'); return; }
  location.reload();
}

function showCreate() {
  $('#boot').hidden = true; $('#create').hidden = false;
  $('#createfish').innerHTML = fishSVG('#ff8a3d');
  $('#createNote').textContent = DB.online ? 'Your profile is saved to the shared game database.' : (DB.why || '');
  AV = { av: { k: 'fish', col: SWATCH[0], acc: 'none' }, root: $('#create') };
  renderPicker();
}
$('#createForm').addEventListener('submit', e => {
  e.preventDefault();
  const name = $('#cname').value.trim();
  if (!name) { $('#cerr').textContent = 'Enter a name to continue.'; return; }
  S = newSave(name, Object.assign({}, AV.av));
  startGame();
});

/* what is locked: returns the requirement text, or '' when it is free or already earned */
function lockedWhy(id) {
  const u = UNLOCKS[id]; if (!u) return '';
  if (!S) return u.t;
  return u.ck(S, ctxOf(S), myLevel()) ? '' : u.t;
}
function renderPicker() {
  const root = AV.root, av = AV.av;
  const prev = root.querySelector('[data-avprev]'); prev.innerHTML = avatarSVG(av); prev.className = 'avprev' + frCls(av);
  const species = S ? Object.keys(S.book).filter(id => FISH[id]) : [];
  const lockBtn = (act, id, name, on) => { const w = lockedWhy(id); return '<button type="button" class="opt' + (on ? ' on' : '') + (w ? ' locked' : '') + '"' + (w ? ' disabled title="' + esc(w) + '"' : '') + ' data-act="' + act + '" data-v="' + id + '">' + name + (w ? '<small>' + esc(w) + '</small>' : '') + '</button>'; };
  let h = '<div class="pick"><div><small>Colour</small><div class="row2">' +
    SWATCH.map(c => '<button type="button" class="sw' + (av.k === 'fish' && av.col === c ? ' on' : '') + '" style="background:' + c + '" data-act="av-col" data-v="' + c + '" aria-label="Colour ' + c + '"></button>').join('') + '</div></div>' +
    '<div><small>Accessory</small><div class="row2">' + ACCS.map(a => lockBtn('av-acc', a[0], a[1], av.acc === a[0])).join('') + '</div></div>';
  if (S) h += '<div><small>Frame</small><div class="row2">' + FRAMES.map(f => lockBtn('av-fr', f[0], f[1], (av.fr || 'none') === f[0])).join('') + '</div></div>';
  if (species.length) {
    h += '<div><small>Or use a fish you caught</small><div class="row2">' +
      species.map(id => '<button type="button" class="opt' + (av.k === 'catch' && av.fid === id ? ' on' : '') + '" data-act="av-catch" data-v="' + id + '">' + esc(FISH[id].name) + '</button>').join('') + '</div></div>';
  }
  root.querySelector('[data-avpick]').innerHTML = h + '</div>';
}

function startGame() {
  $('#boot').hidden = true; $('#create').hidden = true; $('#game').hidden = false;
  if (!ONLINE && DB.why) { $('#notice').hidden = false; $('#notice').textContent = DB.why; }
  ensureDaily(); checkSeason(); checkAch(); persist(); DB.saveNow(S);
  renderAll(); resize();
  if (!S.tut && !S.st.caught) setTimeout(() => { if (!S.tut && $('#modal').hidden) openTutorial(); }, 700);
  if (ONLINE) { subscribe(); syncPub(); rkSubmit(); champCheck(); }
  setInterval(tick1s, 1000);
}

/* ---------- live data ---------- */
const DIRTY = new Set(); let raf = 0;
function dirty(k) { DIRTY.add(k); if (!raf) raf = requestAnimationFrame(flush); }
function flush() {
  raf = 0; const d = new Set(DIRTY); DIRTY.clear();
  if (d.has('players')) ['feed', 'chat', 'market', 'mkt', 'people', 'me', 'pv', 'comments', 'admin', 'friends'].forEach(k => d.add(k));
  if (d.has('feed') && tab === 'social' && socialTab === 'feed') renderFeed();
  if (d.has('people') && tab === 'social' && socialTab === 'people') renderPeople();
  if (d.has('friends')) { if (tab === 'market' && townView === 'trade') renderTown(); if (tab === 'social' && socialTab === 'friends') renderFriends(); if (tab === 'social' && socialTab === 'chats') renderChats(); if (PV) renderPV(); if (tab === 'me') renderMe(); }
  if (d.has('dia') && tab === 'market' && townView === 'stickers') renderStickers();
  if ((d.has('market') || d.has('mkt')) && tab === 'market' && (townView === 'auction' || townView === 'trade' || townView === 'sell')) renderTown();
  if (d.has('crew') && tab === 'social' && socialTab === 'crew') renderCrew();
  if (d.has('me') && tab === 'me') renderMe();
  if (d.has('pv') && PV) renderPV();
  if (d.has('comments') && CM) renderComments();
  if (d.has('admin') && ADM) renderAdmin();
}
function subscribe() {
  DB.subPlayers(l => { NET.players = {}; l.forEach(p => { NET.players[p.id] = p; }); dirty('players'); });
  DB.subPosts(l => { NET.posts = l; dirty('feed'); });
  DB.subComments(l => { NET.comments = l; dirty('feed'); dirty('comments'); });
  DB.subReacts(l => { NET.reacts = l; dirty('feed'); });
  DB.subAuctions(l => { NET.auctions = l; sweep(); dirty('market'); });
  DB.subMail(processMail);
  DB.subVisits(l => { NET.visits = l; dirty('me'); });
  DB.subAdmins(l => {
    NET.admins = {}; l.forEach(a => { NET.admins[a.id] = 1; });
    if (isAdmin() && !bansSub) bansSub = DB.subBans(b => { NET.bans = b; dirty('admin'); });
    dirty('players');
  });
  DB.subMyBan(b => { NET.myBan = b; renderBan(); dirty('me'); });
  DB.subAnnouncements(l => { NET.announcements = l; renderAnnounce(); dirty('admin'); });
  DB.subFriends(l => { NET.friends = {}; l.forEach(f => { NET.friends[f.id] = f.t || 1; }); syncDMSubs(); renderSocDot(); dirty('friends'); });
  if (FEATURES.stickers && DB.subWallet) DB.subWallet(n => { NET.dia = n; dirty('dia'); });
  DB.subSent(l => { NET.sent = {}; l.forEach(f => { NET.sent[f.id] = 1; }); dirty('friends'); });
  DB.subReqs(l => {
    NET.reqs = l;
    l.forEach(r => seenEv('rq:' + r.id, () => notify('friend', nameOf(r.id) + ' sent you a friend request.', { sound: 'ach' })));
    renderSocDot(); dirty('friends');
  });
  DB.subPresence(l => { NET.presence = {}; l.forEach(p => { NET.presence[p.id] = p.t; }); dirty('friends'); dirty('people'); });
  DB.subTrades(l => {
    NET.trades = l.sort((a, b) => b.t - a.t);
    incoming().forEach(t => seenEv('tr:' + t.id, () => notify('trade', nameOf(t.from) + ' offered you a ' + ((FISH[t.fish.fid] || {}).name || 'fish') + '.', { sound: 'ach' })));
    renderSocDot(); dirty('friends');
  });
  DB.subWants(l => { NET.wants = l; dirty('market'); });
  DB.subMarket(l => { NET.market = l; dirty('mkt'); });
  DB.subCrews(l => { NET.crews = l; NET.crewsInit = true; dirty('crew'); });
  syncCrewSubs();
  DB.beat(); if (!window._beat) window._beat = setInterval(() => DB.beat(), 60000);
}
let bansSub = null;
/* banner for the newest announcement, and the notice shown to a muted player */
function renderAnnounce() {
  const el = $('#announce'), a = NET.announcements[0];
  let seen = ''; try { seen = localStorage.getItem('ff2.ann') || ''; } catch (e) { /* storage blocked */ }
  if (!a || a.id === seen) { el.hidden = true; return; }
  el.hidden = false;
  el.innerHTML = '<div><b>Announcement</b> ' + esc(a.text) + '</div><button type="button" data-act="ann-dismiss" data-id="' + esc(a.id) + '">Dismiss</button>';
}
function renderBan() {
  const n = $('#notice');
  if (NET.myBan) { n.hidden = false; n.textContent = 'An admin has muted your account' + (NET.myBan.reason ? ': ' + NET.myBan.reason : '') + '. You can still fish, but you cannot post, chat, comment or list auctions.'; }
  else if (!ONLINE && DB.why) { n.hidden = false; n.textContent = DB.why; }
  else n.hidden = true;
}

/* mail: coins and fish other players sent to me (auction sales, refunds, won fish) */
let mailQ = null, mailBusy = false;
function processMail(list) { mailQ = list; if (!mailBusy) drainMail(); }
async function drainMail() {
  mailBusy = true;
  try {
    while (mailQ) {
      const list = mailQ; mailQ = null;
      for (const m of list) {
        if (!S.seenMail.includes(m.id)) {
          applyMail(m);
          S.seenMail.push(m.id); if (S.seenMail.length > 150) S.seenMail.shift();
          await DB.saveNow(S);                       // save first, then delete the mail
        }
        try { await DB.delMail(m.id); } catch (e) { /* retried on next snapshot */ }
      }
    }
  } finally { mailBusy = false; }
  renderAll();
}
function applyMail(m) {
  if (m.type === 'coins') {
    S.coins += m.amt;
    if (m.why === 'sale') { S.st.sold++; S.st.earned += m.amt; notify('auction', 'Your fish sold at auction for ' + m.amt.toLocaleString() + ' coins.', { sound: 'coin' }); }
    else if (m.why === 'msale') { S.st.sold++; S.st.earned += m.amt; notify('auction', 'Your fish sold in the Marketplace for ' + m.amt.toLocaleString() + ' coins.', { sound: 'coin' }); }
    else if (m.why === 'trade') { S.st.earned += m.amt; S.st.trades++; notify('trade', 'Trade complete: you received ' + m.amt.toLocaleString() + ' coins.', { sound: 'coin' }); }
    else if (m.why === 'gift') notify('gift', (m.from && !NET.admins[m.from] ? nameOf(m.from) : 'An admin') + ' sent you ' + m.amt.toLocaleString() + ' coins.', { sound: 'coin' });
    else notify('outbid', 'You were outbid. ' + m.amt.toLocaleString() + ' coins refunded.');
  } else if (m.type === 'fish' && m.fish && FISH[m.fish.fid]) {
    S.bag.push({ fid: m.fish.fid, size: m.fish.size, value: m.fish.value });
    if (m.why === 'won') { S.st.won++; notify('won', 'You won the auction! ' + FISH[m.fish.fid].name + ' is in your bag.', { sound: 'ach' }); }
    else if (m.why === 'bought') notify('won', 'You bought a ' + FISH[m.fish.fid].name + '. It is in your bag.', { sound: 'ach' });
    else if (m.why === 'trade') { S.st.trades++; notify('trade', 'Trade complete: ' + FISH[m.fish.fid].name + ' is in your bag.', { sound: 'ach' }); }
    else notify('auction', 'Your ' + FISH[m.fish.fid].name + ' is back in your bag.');
  } else if (m.type === 'sticker' && STKM[m.id]) {
    S.stk[m.id] = (S.stk[m.id] || 0) + 1; notify('gift', (m.from && !NET.admins[m.from] ? nameOf(m.from) : 'An admin') + ' sent you a sticker: ' + STKM[m.id][1] + '.', { sound: 'ach' });
  } else if (m.type === 'note' && typeof m.text === 'string') {
    notify(NKIND[m.kind] ? m.kind : 'info', m.text.slice(0, 140), { data: { from: m.from || '', post: m.post || '' } });
  }
  checkAch();
}

/* auctions that have ended get settled by the people involved (anyone else steps in after a minute) */
const settling = new Set();
function sweep() {
  if (!ONLINE) return;
  const now = Date.now();
  NET.auctions.forEach(a => {
    if (a.status !== 'open' || a.endsAt > now || settling.has(a.id)) return;
    const involved = a.seller === DB.uid || a.bidder === DB.uid;
    if (!involved && now < a.endsAt + 60000) return;
    settling.add(a.id);
    DB.settle(a.id).catch(() => {}).then(() => setTimeout(() => settling.delete(a.id), 20000));
  });
}
let tickN = 0;
function tick1s() {
  tickN++;
  if (tickN % 10 === 0) sweep();
  if (tickN % 20 === 0) ensureDaily();
  if (tickN % 3 === 0) checkSeason();
  if (tab === 'market') {
    let ended = false;
    document.querySelectorAll('.cd').forEach(el => {
      const ms = +el.dataset.end - Date.now();
      if (ms <= 0) { el.textContent = 'Ended'; ended = true; } else el.textContent = timeLeft(ms);
    });
    if (ended) { sweep(); dirty('market'); }
  }
}

/* ---------- tabs ---------- */
const busy = () => phase === 'bite' || phase === 'reeling' || phase === 'result';
function showTab(t, force) {
  if (!force && busy()) { toast('Finish this catch first.'); return; }
  if (phase === 'waiting') { abortCast(''); }
  tab = t;
  ['fish', 'bag', 'market', 'social', 'me'].forEach(k => $('#t-' + k).classList.toggle('on', k === t));
  document.querySelectorAll('#nav button').forEach(b => b.classList.toggle('on', b.dataset.id === t));
  $('#main').scrollTop = 0;
  renderAll();
}
function renderAll() {
  if (!S) return;
  renderHead();
  ({ fish: renderFish, bag: () => renderBag(), market: renderTown, social: renderSocial, me: renderMe })[tab]();
}
/* light / dark mode: the saved choice wins, otherwise the device setting (set early by a script in index.html) */
const SUN = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><circle cx="12" cy="12" r="4.5" fill="currentColor"/><g stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1"/></g></svg>';
const MOON = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M20 14.5A8.5 8.5 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.5z" fill="currentColor"/></svg>';
function paintTheme() {
  /* the theme buttons live in Settings; nothing to paint here */
}
const themePref = () => { try { return localStorage.getItem('ff2.theme') || 'auto'; } catch (e) { return 'auto'; } };
function setTheme(t) {
  try { if (t === 'auto') localStorage.removeItem('ff2.theme'); else localStorage.setItem('ff2.theme', t); } catch (e) { /* storage blocked */ }
  document.documentElement.dataset.theme = t === 'auto' ? (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light') : t;
  paintTheme();
}
function renderHead() {
  $('#topav').innerHTML = avatarSVG(S.pub.av); $('#topav').className = 'avc' + frCls(S.pub.av);
  $('#pn').textContent = S.pub.name;
  let lv = 1; try { lv = anglerLevel(S.pub.stats || { caught: S.st.caught, species: 0, earned: S.st.earned }).lvl; } catch (e) { /* keep level 1 */ }
  $('#locline').textContent = 'Level ' + lv + ' · ' + curLoc().n + ' · ' + curBoat().n;
  $('#coins').innerHTML = coinsHTML(S.coins);
  $('#bagdot').hidden = !S.bag.length; $('#bagdot').textContent = S.bag.length;
  renderBell();
}
const offlineCard = what => '<div class="card"><h3>' + what + ' needs an online profile</h3><p class="muted" style="margin-top:6px">' + esc(DB.why || '') + '</p></div>';

/* ---------- search and filters (Bag and Auction) ---------- */
const FLT = { mkt: { q: '', r: 'all', s: 'new' }, bag: { q: '', r: 'all', s: 'new' }, auc: { q: '', r: 'all', f: 'all', s: 'end' } };
function keepFocus(fn) {
  const a = document.activeElement, id = a && a.id, ss = a && a.selectionStart, se = a && a.selectionEnd;
  fn();
  if (id) { const n = document.getElementById(id); if (n && n !== document.activeElement) { n.focus(); try { n.setSelectionRange(ss, se); } catch (e) { /* not a text box */ } } }
}
const setHTML = (el, html) => keepFocus(() => { el.innerHTML = html; });
const optsHTML = (list, v) => list.map(o => '<option value="' + o[0] + '"' + (o[0] === v ? ' selected' : '') + '>' + o[1] + '</option>').join('');
const RAREOPTS = [['all', 'All rarities'], ['0', 'Common'], ['1', 'Uncommon'], ['2', 'Rare'], ['3', 'Legendary'], ['4', 'Mythical']];
const PAGE = { bag: 10, auc: 6, mkt: 8 };

function bagItems() {
  const F = FLT.bag, q = F.q.trim().toLowerCase();
  let list = S.bag.map((f, i) => ({ f, i, d: FISH[f.fid] })).filter(x => x.d);
  if (q) list = list.filter(x => x.d.name.toLowerCase().includes(q) || RN[x.d.r].toLowerCase().includes(q) || LOCS.some(L => L.id === x.d.loc && L.n.toLowerCase().includes(q)));
  if (F.r !== 'all') list = list.filter(x => x.d.r === +F.r);
  const by = { new: (a, b) => b.i - a.i, old: (a, b) => a.i - b.i, value: (a, b) => b.f.value - a.f.value, size: (a, b) => b.f.size - a.f.size, rarity: (a, b) => b.d.r - a.d.r || b.f.value - a.f.value, name: (a, b) => a.d.name.localeCompare(b.d.name) };
  return list.sort(by[F.s] || by.new);
}
function renderBag(target, pre) {
  const sellMode = target === '#shopView', cap = bagCap(), n = S.bag.length, total = S.bag.reduce((s, f) => s + f.value, 0), F = FLT.bag;
  let h = (pre || '') + '<div class="h"><h2>' + (sellMode ? 'Sell fish to the shop' : 'Bag') + '</h2><span class="muted">' + n + ' / ' + cap + ' fish</span></div><div class="cap"><i style="width:' + Math.min(100, n / cap * 100) + '%"></i></div>' + (sellMode ? '<p class="hint">The shop buys every fish for its listed value. Other players may pay more in the Marketplace.</p>' : '');
  if (!n) h += '<div class="card muted pipcard">' + mascot(64) + '<div>' + (sellMode ? 'You have no fish to sell. Keep a fish after a catch and it shows up here.' : 'Your bag is empty. Keep a fish after a catch and it shows up here. A bigger boat holds more.') + '</div></div>';
  else {
    const items = bagItems(), open = !!MORE.bag, shown = open ? items : items.slice(0, PAGE.bag), filtered = items.length !== n;
    h += '<button class="btn primary" type="button" data-act="sellall">Sell all for ' + coinsHTML(total) + '</button>';
    h += '<div class="fbar"><input type="search" id="' + (sellMode ? 'sellq' : 'bagq') + '" data-flt="bag.q" placeholder="Search your fish" aria-label="Search your fish" value="' + esc(F.q) + '">' +
      '<select data-flt="bag.r" aria-label="Filter by rarity">' + optsHTML(RAREOPTS, F.r) + '</select>' +
      '<select data-flt="bag.s" aria-label="Sort fish">' + optsHTML([['new', 'Newest'], ['old', 'Oldest'], ['value', 'Most valuable'], ['size', 'Biggest'], ['rarity', 'Rarest'], ['name', 'A to Z']], F.s) + '</select></div>';
    if (filtered && items.length) h += '<button class="btn sm" type="button" data-act="sellshown">Sell these ' + items.length + ' for ' + coinsHTML(items.reduce((s, x) => s + x.f.value, 0)) + '</button>';
    h += '<div class="list">';
    if (!items.length) h += '<div class="card muted">No fish match that search.</div>';
    shown.forEach(x => {
      const f = x.f, d = x.d;
      h += '<div class="row"><div class="pic">' + fishPic(d) + '</div><div class="info"><b>' + esc(d.name) + '</b><span><span class="pill r' + d.r + '">' + RN[d.r] + '</span> ' + fmtSize(f.size) + '</span></div>' +
        '<div class="stack" style="gap:6px"><button class="btn" type="button" data-act="sell" data-id="' + x.i + '">' + coinsHTML(f.value) + '</button>' +
        (ONLINE && !sellMode ? '<button class="btn sm" type="button" data-act="auc-new" data-id="' + x.i + '">Auction</button><button class="btn sm" type="button" data-act="share" data-id="' + x.i + '">Share</button>' : '') + '</div></div>';
    });
    h += '</div>';
    if (items.length > PAGE.bag) h += moreBtn('bag', items.length - PAGE.bag, open);
  }
  setHTML($(target || '#bagView'), h);
}

/* ---------- shop ---------- */
function upgradeRow(kind, list, i, cur) {
  const u = list[i], owned = i <= cur, next = i === cur + 1;
  const stats = kind === 'rod'
    ? '<span>Bite speed x' + u.speed.toFixed(2) + '</span><span>Catch zone ' + Math.round(u.zone * 100) + '%</span><span>Rare luck +' + Math.round(u.luck * 100) + '%</span>'
    : '<span>Bag ' + u.cap + ' fish</span><span>Unlocks ' + esc(LOCS[i].n) + '</span>';
  let btn;
  if (i === cur) btn = '<button class="btn" disabled type="button">Equipped</button>';
  else if (owned) btn = '<button class="btn" disabled type="button">Owned</button>';
  else if (next) btn = '<button class="btn primary" data-act="buy" data-kind="' + kind + '" type="button"' + (S.coins < u.p ? ' disabled' : '') + '>' + coinsHTML(u.p) + '</button>';
  else btn = '<button class="btn" disabled type="button">Locked</button>';
  return '<div class="row' + (i === cur ? ' cur' : '') + (!owned && !next ? ' locked' : '') + '"><div class="pic">' + (kind === 'rod' ? rodSVG(i) : boatSVG(i)) + '</div><div class="info"><b>' + esc(u.n) + '</b><div class="stat">' + stats + '</div></div>' + btn + '</div>';
}
function renderShop() {
  let h = '<div class="h"><h2>Rods</h2><span class="muted">Catch more, catch better</span></div><div class="list">';
  RODS.forEach((_, i) => { h += upgradeRow('rod', RODS, i, S.rod); });
  h += '</div><div class="h"><h2>Boats</h2><span class="muted">Bag space and new waters</span></div><div class="list">';
  BOATS.forEach((_, i) => { h += upgradeRow('boat', BOATS, i, S.boat); });
  h += '</div>' + enchantHTML() + '<div class="h"><h2>Bait</h2><span class="muted">Used up one per cast</span></div><div class="list">';
  BAITS.forEach(b => {
    h += '<div class="row"><div class="pic">' + baitSVG(b.id) + '</div>' +
      '<div class="info"><b>' + esc(b.n) + '</b><span>' + esc(b.d) + '</span><div class="stat"><span>You have ' + (S.bait[b.id] || 0) + '</span></div></div>' +
      '<div class="stack" style="gap:6px"><button class="btn primary sm" type="button" data-act="buybait" data-id="' + b.id + '" data-n="5"' + (S.coins < b.p * 5 ? ' disabled' : '') + '>5 for ' + coinsHTML(b.p * 5) + '</button>' +
      '<button class="btn sm" type="button" data-act="buybait" data-id="' + b.id + '" data-n="1"' + (S.coins < b.p ? ' disabled' : '') + '>1 for ' + coinsHTML(b.p) + '</button></div></div>';
  });
  $('#shopView').innerHTML = h + '</div><div class="hint">Rods and boats unlock in order. Sell fish to afford the next one.</div>' + styleHTML() + prestigeHTML();
}

/* ---------- enchants, boat refits and prestige ---------- */
function enchantRow(e) {
  const lv = EN(e.id), cap = Math.min(ENCH_MAX, (e.kind === 'rod' ? S.rod : S.boat) + 1), cost = enchCost(e, lv);
  let btn;
  if (lv >= ENCH_MAX) btn = '<button class="btn" disabled type="button">Maxed</button>';
  else if (lv >= cap) btn = '<button class="btn" disabled type="button">Needs a better ' + (e.kind === 'rod' ? 'rod' : 'boat') + '</button>';
  else btn = '<button class="btn primary" type="button" data-act="ench-buy" data-id="' + e.id + '"' + (S.coins < cost ? ' disabled' : '') + '>' + coinsHTML(cost) + '</button>';
  const pips = '<div class="pips2" aria-label="Level ' + lv + ' of ' + ENCH_MAX + '">' + Array.from({ length: ENCH_MAX }, (_, i) => '<i class="' + (i < lv ? 'on' : i < cap ? 'open' : '') + '"></i>').join('') + '</div>';
  return '<div class="row"><div class="pic">' + enchSVG(e.id) + '</div><div class="info"><b>' + esc(e.n) + '</b><span>' + esc(e.d) + '</span>' + pips + '</div>' + btn + '</div>';
}
function enchantHTML() {
  return '<div class="h"><h2>Enchants</h2><span class="muted">Better rod, more levels</span></div><div class="list">' + ENCH.filter(e => e.kind === 'rod').map(enchantRow).join('') + '</div>' +
    '<div class="h"><h2>Boat refits</h2><span class="muted">Better boat, more levels</span></div><div class="list">' + ENCH.filter(e => e.kind === 'boat').map(enchantRow).join('') + '</div>';
}
const needSp = () => 12 + 3 * stars();
function prestigeReqs() {
  return [['Own the ' + RODS[RODS.length - 1].n, S.rod >= RODS.length - 1], ['Own the ' + BOATS[BOATS.length - 1].n, S.boat >= BOATS.length - 1],
    ['Discover ' + needSp() + ' species', ctxOf(S).sp >= needSp()], ['Empty bag (sell or auction your fish first)', !S.bag.length]];
}
function prestigeHTML() {
  const st = stars(), reqs = prestigeReqs(), ready = reqs.every(r => r[1]);
  return '<section class="panel" style="margin-top:14px"><div class="ph2"><h3>Prestige ' + (st ? '★ ' + st : '') + '</h3></div>' +
    '<p class="muted">Start over with permanent bonuses. You keep your Collection, achievements, display case, aquarium and records. Each star gives <b>+10% sale value</b>, <b>+12% rare luck</b> and <b>+4% bite speed</b>.</p>' +
    '<ul class="reqs">' + reqs.map(r => '<li class="' + (r[1] ? 'ok' : '') + '">' + (r[1] ? 'Done: ' : 'Not yet: ') + esc(r[0]) + '</li>').join('') + '</ul>' +
    '<p class="muted" style="font-size:13px">You lose: coins, rod, boat, enchants, bait, and you start at Lily Pond with ' + (200 * (st + 1)) + ' coins.</p>' +
    '<button class="btn primary" type="button" data-act="prestige-open"' + (ready ? '' : ' disabled') + '>Rebirth for star ' + (st + 1) + '</button></section>';
}
function openPrestige() {
  openModal('Rebirth', '<p>Rebirth for <b>star ' + (stars() + 1) + '</b>? You will lose your coins, rod, boat, enchants and bait, and start again at Lily Pond with ' + (200 * (stars() + 1)) + ' coins. The bonuses are permanent.</p>' +
    '<button class="btn primary big" type="button" data-act="prestige-go">Yes, rebirth</button>');
}
function doPrestige() {
  if (!prestigeReqs().every(r => r[1])) { closeModal(); return; }
  if (phase === 'waiting') abortCast('');
  S.pres = stars() + 1; S.coins = 200 * S.pres; S.rod = 0; S.boat = 0; S.loc = 'pond'; S.bait = {}; S.baitEq = 'none'; S.ench = {}; status = '';
  checkAch(); persist(); syncPub(); closeModal(); FX.play('rare'); toast('Reborn! You now have ' + S.pres + (S.pres === 1 ? ' star.' : ' stars.')); showTab('fish', true);
}

/* ---------- aquarium ---------- */
function tankHTML(aq, show) {
  aq = aq || { bg: 'pond', decor: [] };
  const bg = BG[aq.bg] || BG.pond, fish = (show || []).filter(f => FISH[f.fid]).slice(0, 6), slots = [8, 23, 38, 54, 70, 86];
  const ys = [14, 34, 52, 24, 44, 62], night = aq.bg === 'night' || aq.bg === 'deep';
  let h = '<div class="aqwrap"><div class="tlid"><i></i><i></i><i></i></div><div class="tank' + (night ? ' dark' : '') + '" style="--ta:' + bg.a + ';--tb:' + bg.b + ';--ts:' + bg.s + '" role="img" aria-label="Aquarium with ' + fish.length + ' fish">';
  h += '<div class="trays"><i></i><i></i><i></i><i></i></div>';
  h += '<svg class="tbk" viewBox="0 0 300 120" preserveAspectRatio="none" aria-hidden="true"><g fill="rgba(10,60,50,.28)"><path class="sw" d="M20 120 C10 90 34 80 22 40 C40 80 36 96 40 120Z"/><path class="sw s2" d="M44 120 C40 100 58 90 52 62 C66 92 58 104 64 120Z"/><path class="sw s3" d="M250 120 C240 86 266 76 254 36 C272 78 266 98 272 120Z"/><path class="sw" d="M276 120 C272 100 288 92 282 70 C296 96 288 106 294 120Z"/></g><g fill="rgba(0,30,50,.22)"><ellipse cx="150" cy="122" rx="60" ry="22"/><ellipse cx="210" cy="124" rx="40" ry="16"/></g></svg>';
  h += '<i class="tplank" style="left:12%;top:30%"></i><i class="tplank" style="left:44%;top:62%;animation-delay:-3s"></i><i class="tplank" style="left:71%;top:22%;animation-delay:-6s"></i><i class="tplank" style="left:88%;top:55%;animation-delay:-9s"></i>';
  h += '<i class="tbub b1"></i><i class="tbub b2"></i><i class="tbub b3"></i><i class="tbub b4"></i><i class="tbub b5"></i>';
  fish.forEach((f, i) => { h += '<div class="tf" style="--y:' + ys[i] + '%;--d:' + (17 + i * 3) + 's;--dl:-' + (i * 4.3).toFixed(1) + 's"><div class="tfi" style="animation-delay:-' + (i * 1.3).toFixed(1) + 's">' + fishPic(FISH[f.fid]) + '</div></div>'; });
  (aq.decor || []).filter(id => DEC[id]).slice(0, 6).forEach((id, i) => { h += '<div class="td" style="left:' + slots[i] + '%;animation-delay:-' + i * .7 + 's">' + decorSVG(id) + '</div>'; });
  h += '<div class="tsand"></div><div class="tsurf"></div><div class="tglass"></div></div><div class="tbase"></div></div>';
  if (!fish.length) h += '<p class="muted" style="margin-top:8px">No fish yet. Add fish to the Display Case and they swim here.</p>';
  return h;
}
let AQM = false;
function openAquarium() { AQM = true; openModal('Aquarium', '<div id="aqBody"></div>'); renderAquarium(); }
function renderAquarium() {
  const el = $('#aqBody'); if (!el) return;
  const aq = S.aq;
  let h = tankHTML(aq, S.pub.show);
  h += '<section class="panel" style="margin-top:12px"><div class="ph2"><h3>Background</h3></div><div class="row2">' + BGS.map(b => {
    const own = aq.ownBg.includes(b.id);
    return '<button type="button" class="opt' + (aq.bg === b.id ? ' on' : '') + '" data-act="aq-bg" data-id="' + b.id + '"' + (!own && S.coins < b.p ? ' disabled' : '') + '>' + esc(b.n) + (own ? '' : '<small>' + b.p.toLocaleString() + ' coins</small>') + '</button>';
  }).join('') + '</div></section>';
  h += '<section class="panel"><div class="ph2"><h3>Decorations</h3><span class="muted">' + aq.decor.length + ' / 6 placed</span></div><div class="list">' + DECOR.map(d => {
    const own = aq.ownDecor.includes(d.id), placed = aq.decor.includes(d.id);
    let btn;
    if (!own) btn = '<button class="btn primary sm" type="button" data-act="aq-decor" data-id="' + d.id + '"' + (S.coins < d.p ? ' disabled' : '') + '>' + coinsHTML(d.p) + '</button>';
    else btn = '<button class="btn sm' + (placed ? '' : ' primary') + '" type="button" data-act="aq-decor" data-id="' + d.id + '">' + (placed ? 'Remove' : 'Place') + '</button>';
    return '<div class="row"><div class="pic decpic">' + decorSVG(d.id) + '</div><div class="info"><b>' + esc(d.n) + '</b><span>' + (own ? (placed ? 'In your tank' : 'Owned') : 'Not owned') + '</span></div>' + btn + '</div>';
  }).join('') + '</div></section>';
  el.innerHTML = h;
}
function aqChanged() { checkAch(); persist(); syncPub(); renderHead(); renderAquarium(); }

/* ---------- auction house ---------- */
function renderMarket() {
  const el = $('#marketView');
  if (!ONLINE) { el.innerHTML = offlineCard('The auction house'); return; }
  const now = Date.now(), F = FLT.auc, q = F.q.trim().toLowerCase();
  let open = NET.auctions.filter(a => a.status === 'open' && a.endsAt > now && a.fish && FISH[a.fish.fid]);
  const total = open.length;
  if (q) open = open.filter(a => FISH[a.fish.fid].name.toLowerCase().includes(q) || nameOf(a.seller).toLowerCase().includes(q));
  if (F.r !== 'all') open = open.filter(a => FISH[a.fish.fid].r === +F.r);
  if (F.f === 'mine') open = open.filter(a => a.seller === DB.uid);
  else if (F.f === 'bids') open = open.filter(a => a.bidder === DB.uid);
  else if (F.f === 'soon') open = open.filter(a => a.endsAt - now < 3600000);
  const price = a => a.bids ? a.bid : a.start;
  const by = { end: (a, b) => a.endsAt - b.endsAt, low: (a, b) => price(a) - price(b), high: (a, b) => price(b) - price(a), rarity: (a, b) => FISH[b.fish.fid].r - FISH[a.fish.fid].r };
  open.sort(by[F.s] || by.end);
  const hist = NET.auctions.filter(a => (a.status !== 'open' || a.endsAt <= now) && a.fish && FISH[a.fish.fid] && (a.seller === DB.uid || a.bidder === DB.uid)).slice(0, 10);
  const more = !!MORE.auc, shown = more ? open : open.slice(0, PAGE.auc);
  let h = '<div class="h"><h2>Auction House</h2><span class="muted">5% seller fee</span></div>';
  if (total) h += '<div class="fbar"><input type="search" id="aucq" data-flt="auc.q" placeholder="Search fish or sellers" aria-label="Search auctions" value="' + esc(F.q) + '">' +
    '<select data-flt="auc.r" aria-label="Filter by rarity">' + optsHTML(RAREOPTS, F.r) + '</select>' +
    '<select data-flt="auc.f" aria-label="Show">' + optsHTML([['all', 'All auctions'], ['soon', 'Ending within 1 hour'], ['bids', 'Where I lead'], ['mine', 'My listings']], F.f) + '</select>' +
    '<select data-flt="auc.s" aria-label="Sort auctions">' + optsHTML([['end', 'Ending soonest'], ['low', 'Lowest price'], ['high', 'Highest price'], ['rarity', 'Rarest']], F.s) + '</select></div>';
  if (!total) h += '<div class="card muted">No fish for sale right now. List one from your Bag.</div>';
  else if (!open.length) h += '<div class="card muted">No auctions match those filters.</div>';
  else h += shown.map(aucCard).join('');
  if (open.length > PAGE.auc) h += moreBtn('auc', open.length - PAGE.auc, more);
  if (hist.length) h += '<div class="h"><h3>Your recent auctions</h3></div>' + hist.map(histRow).join('');
  h += wantsHTML();
  setHTML(el, h);
}
function aucCard(a) {
  const f = FISH[a.fish.fid], min = DB.minBid(a), mine = a.seller === DB.uid, lead = a.bidder === DB.uid;
  const cur = a.bids ? a.bid : a.start, up = Math.max(min, Math.ceil(cur * 1.25));
  let acts;
  if (mine) acts = a.bids ? '<span class="muted">Waiting for the auction to end</span>' : '<button class="btn danger sm" type="button" data-act="auc-cancel" data-id="' + a.id + '">Cancel listing</button>';
  else if (lead) acts = '<button class="btn" disabled type="button">You are the top bidder</button>';
  else {
    acts = '<button class="btn primary" type="button" data-act="bid" data-id="' + a.id + '" data-amt="' + min + '"' + (S.coins < min ? ' disabled' : '') + '>Bid ' + coinsHTML(min) + '</button>';
    if (up > min) acts += '<button class="btn" type="button" data-act="bid" data-id="' + a.id + '" data-amt="' + up + '"' + (S.coins < up ? ' disabled' : '') + '>Bid ' + coinsHTML(up) + '</button>';
  }
  return '<div class="auc' + (mine ? ' mine' : '') + '"><div class="top2"><div class="pic" style="width:72px;flex:none">' + fishPic(f) + '</div><div class="grow">' +
    '<b style="font-family:var(--f-display);font-size:18px">' + esc(f.name) + '</b><div><span class="pill r' + f.r + '">' + RN[f.r] + '</span> ' + fmtSize(a.fish.size) + '</div>' +
    '<div class="muted" style="font-size:13px">Seller ' + whoBtn(a.seller) + '</div></div></div>' +
    '<div class="bidline">' + (a.bids ? 'Top bid <b>' + coinsHTML(a.bid) + '</b> by ' + whoBtn(a.bidder) + ' · ' + a.bids + (a.bids === 1 ? ' bid' : ' bids') : 'Starting at <b>' + coinsHTML(a.start) + '</b> · no bids yet') +
    ' · <span class="cd" data-end="' + a.endsAt + '">' + timeLeft(a.endsAt - Date.now()) + '</span></div><div class="acts2">' + acts + '</div></div>';
}
function histRow(a) {
  const f = FISH[a.fish.fid]; let line;
  if (a.status === 'sold') line = a.seller === DB.uid ? 'Sold to ' + esc(nameOf(a.bidder)) + ' for ' + a.bid.toLocaleString() + ' coins' : 'You won it for ' + a.bid.toLocaleString() + ' coins';
  else if (a.status === 'cancelled') line = 'You cancelled this listing';
  else if (a.status === 'expired') line = 'No bids. The fish went back to your bag';
  else line = 'Ending now...';
  return '<div class="row"><div class="pic">' + fishPic(f) + '</div><div class="info"><b>' + esc(f.name) + '</b><span>' + fmtSize(a.fish.size) + ' · ' + line + '</span></div></div>';
}
let busyBid = false;
async function doBid(aid, amount) {
  if (busyBid) return;
  if (S.coins < amount) { toast('Not enough coins.'); return; }
  busyBid = true; S.coins -= amount; renderHead();
  try {
    await DB.saveNow(S);                                    // the coins are in escrow from here
    const r = await DB.bid(aid, amount);
    if (!r.ok) { S.coins += amount; toast(r.err); } else toast('Bid placed for ' + amount.toLocaleString() + ' coins.');
  } catch (e) { S.coins += amount; toast('The bid did not go through. Try again.'); }
  busyBid = false; persist(); DB.saveNow(S); renderAll();
}
let AUC = null;
function openAuctionModal(fish) {
  AUC = { fish }; const d = FISH[fish.fid];
  openModal('List for auction',
    '<div class="row"><div class="pic">' + fishPic(d) + '</div><div class="info"><b>' + esc(d.name) + '</b><span>' + fmtSize(fish.size) + ' · market value ' + fish.value.toLocaleString() + ' coins</span></div></div>' +
    '<div><label for="aprice">Starting price (coins)</label><input type="number" id="aprice" min="1" max="10000000" inputmode="numeric" value="' + Math.round(fish.value * 1.2) + '"></div>' +
    '<div><label for="adur">Duration</label><select id="adur"><option value="5">5 minutes</option><option value="60" selected>1 hour</option><option value="360">6 hours</option><option value="1440">24 hours</option></select></div>' +
    '<p class="hint">You pay a 5% fee if it sells. You can cancel before the first bid.</p><div class="err" id="aerr"></div>' +
    '<button class="btn primary big" type="button" data-act="auc-go">List fish</button>');
}
async function listAuction() {
  const price = Math.floor(+$('#aprice').value), mins = +$('#adur').value, i = S.bag.indexOf(AUC.fish);
  if (i < 0) { closeModal(); return; }
  if (!(price >= 1 && price <= 10000000)) { $('#aerr').textContent = 'Enter a starting price between 1 and 10,000,000.'; return; }
  const fish = S.bag.splice(i, 1)[0]; persist(); renderHead();
  try { await DB.createAuction({ fid: fish.fid, size: fish.size, value: fish.value }, price, mins); closeModal(); toast('Listed for auction.'); DB.saveNow(S); townView = 'auction'; showTab('market', true); }
  catch (e) { S.bag.splice(i, 0, fish); persist(); $('#aerr').textContent = 'Could not list the fish. Try again.'; renderAll(); }
}

/* ---------- social ---------- */
function renderSocial() {
  $('#seg').hidden = !ONLINE;
  let off = $('#socOff'); if (!off) { off = document.createElement('div'); off.id = 'socOff'; $('#seg').after(off); }
  off.hidden = ONLINE; if (!ONLINE) off.innerHTML = offlineCard('Social features');
  ['feed', 'chats', 'people', 'friends', 'crew'].forEach(k => { $('#s-' + k).hidden = !ONLINE || socialTab !== k; });
  document.querySelectorAll('#seg button').forEach(b => b.classList.toggle('on', b.dataset.id === socialTab));
  if (!ONLINE) return;
  if (socialTab === 'feed') renderFeed(); else if (socialTab === 'chats') renderChats(); else if (socialTab === 'friends') renderFriends(); else if (socialTab === 'crew') renderCrew(); else renderPeople();
  renderSocDot();
}
function renderFeed() {
  const rx = {}; NET.reacts.forEach(r => { const o = rx[r.post] || (rx[r.post] = { h: 0, d: 0, mine: 0 }); if (r.v === 1) o.h++; else if (r.v === -1) o.d++; if (r.uid === DB.uid) o.mine = r.v; });
  const cc = {}; NET.comments.forEach(c => { cc[c.post] = (cc[c.post] || 0) + 1; });
  const el = $('#feedList'), cav = $('#cmAv'); if (cav) cav.innerHTML = ava(S.pub.av, '');
  el.innerHTML = NET.posts.length ? NET.posts.map(p => {
    const m = rx[p.id] || { h: 0, d: 0, mine: 0 }, id = esc(p.id), f = p.fish && FISH[p.fish.fid] ? FISH[p.fish.fid] : null;
    return '<article class="post"><div class="ph"><div class="avw">' + ava(avOf(p.uid), '') + ondot(p.uid) + '</div><div class="grow"><b>' + whoBtn(p.uid) + (NET.admins[p.uid] ? ' <span class="pill adm">Admin</span>' : '') + '</b><time>' + timeAgo(p.t) + '</time></div>' +
      (p.uid !== DB.uid ? '<button class="link xdel" type="button" data-act="report" data-kind="post" data-id="' + id + '" data-uid="' + esc(p.uid) + '">Report</button>' : '') + (p.uid === DB.uid || isAdmin() ? '<button class="link xdel dng" type="button" data-act="post-del" data-id="' + id + '">Delete</button>' : '') + '</div>' +
      '<div class="txt">' + esc(p.text) + '</div>' + (f ? '<div class="shared r' + f.r + '"><div class="pic">' + fishPic(f) + '</div><div><b>' + esc(f.name) + '</b><div><span class="pill r' + f.r + '">' + RN[f.r] + '</span> ' + fmtSize(+p.fish.size || 0) + '</div></div></div>' : '') +
      '<div class="react">' +
      '<button class="' + (m.mine === 1 ? 'on' : '') + '" type="button" data-act="react" data-id="' + id + '" data-v="1" aria-pressed="' + (m.mine === 1) + '"><span class="ic">&#9829;</span> ' + m.h + '</button>' +
      '<button class="' + (m.mine === -1 ? 'on dn' : '') + '" type="button" data-act="react" data-id="' + id + '" data-v="-1" aria-pressed="' + (m.mine === -1) + '"><span class="ic">&#9662;</span> ' + m.d + '</button>' +
      '<button type="button" data-act="comments" data-id="' + id + '"><span class="ic">&#128172;</span> ' + (cc[p.id] || 0) + '</button></div></article>';
  }).join('') : '<div class="card muted">No posts yet. Be the first to share a catch.</div>';
}
let chFilter = 'all';
function renderChats() {
  const box = $('#chatsList'); if (!box || !ONLINE) return;
  const q = ($('#chq').value || '').trim().toLowerCase();
  document.querySelectorAll('#chf button').forEach(b => b.classList.toggle('on', b.dataset.id === chFilter));
  const rows = Object.keys(NET.friends).filter(id => (!q || nameOf(id).toLowerCase().includes(q)) && (chFilter === 'all' || unreadDM(id)))
    .sort((x, y) => ((NET.dmLast[y] && NET.dmLast[y].t) || 0) - ((NET.dmLast[x] && NET.dmLast[x].t) || 0) || nameOf(x).localeCompare(nameOf(y)));
  let h = '';
  if (S.crew && myCrew() && chFilter === 'all' && (!q || 'crew chat'.includes(q))) h += '<button type="button" class="crow" data-act="stab" data-id="crew"><div class="avw">' + ava(avOf(DB.uid), '') + '</div><div><b>' + esc(myCrew().name) + ' (crew)</b><span class="pv">Open your crew chat</span></div><span></span></button>';
  h += rows.map(id => {
    const m = NET.dmLast[id], un = unreadDM(id);
    return '<button type="button" class="crow' + (un ? ' un' : '') + '" data-act="dm-open" data-id="' + esc(id) + '"><div class="avw">' + ava(avOf(id), '') + ondot(id) + '</div><div><b>' + esc(nameOf(id)) + '</b><span class="pv">' +
      (m ? esc((m.uid === DB.uid ? 'You: ' : '') + (m.stk ? 'sent a sticker' : m.text)) + ' · ' + timeAgo(m.t) : 'Say hi to your friend') + '</span></div>' + (un ? '<i class="ub"></i>' : '<span></span>') + '</button>';
  }).join('');
  box.innerHTML = h || '<div class="card muted">' + (Object.keys(NET.friends).length ? (chFilter === 'unread' ? 'No unread chats.' : 'No chats match.') : 'No chats yet. Open People, add a friend, then message them here.') + '</div>';
  renderSocDot();
}
function renderPeople() {
  const q = ($('#psearch').value || '').trim().toLowerCase();
  const L = Object.keys(NET.players).map(id => NET.players[id]).filter(p => !q || (p.name || '').toLowerCase().includes(q));
  const sv = p => psort === 'rp' ? rpOf(p.stats) : ((p.stats && p.stats[psort]) || 0);
  L.sort((a, b) => sv(b) - sv(a));
  document.querySelectorAll('#psort button').forEach(b => b.classList.toggle('on', b.dataset.id === psort));
  const medal = ['\uD83E\uDD47', '\uD83E\uDD48', '\uD83E\uDD49'], key = { species: 'species', earned: 'coins earned', caught: 'caught', rp: 'RP' }[psort] || '';
  $('#peopleList').innerHTML = L.length ? L.map((p, i) => {
    const st = p.stats || {}, big = psort === 'species' ? (st.species || 0) + '/' + TOTAL : psort === 'rp' ? rpOf(st).toLocaleString() : (st[psort] || 0).toLocaleString();
    return '<div class="prow2 pr' + (i < 3 && !q ? ' top' + (i + 1) : '') + (p.id === DB.uid ? ' meh' : '') + '"><div class="rank">' + (i < 3 && !q ? medal[i] : i + 1) + '</div><button type="button" class="avbtn" data-act="profile" data-id="' + esc(p.id) + '" aria-label="View ' + esc(p.name) + '"><div class="avw">' + ava(p.av, '') + ondot(p.id) + '</div></button>' +
      '<div class="info"><b>' + rkMini(st) + esc(p.name) + (p.id === DB.uid ? ' (you)' : '') + (NET.admins[p.id] ? ' <span class="pill adm">Admin</span>' : '') + '</b><span><em class="big">' + big + '</em> ' + key + ' · Lv ' + anglerLevel(st).lvl + '</span></div>' +
      (p.id === DB.uid ? '' : '<div class="acts2 col">' + friendBtn(p.id) + '</div>') + '</div>';
  }).join('') : '<div class="card muted">No players found.</div>';
}
/* ---------- friends, private messages, online dots, trading ---------- */
const isOn = uid => uid === DB.uid || !!(NET.presence[uid] && Date.now() - NET.presence[uid] < 150000);
const ondot = uid => '<i class="ondot' + (isOn(uid) ? ' on' : '') + '" title="' + (isOn(uid) ? 'Online' : 'Offline') + '"></i>';
const avDot = uid => '<div class="avw">' + ava(avOf(uid), '') + ondot(uid) + '</div>';
const unreadDM = fid => { const m = NET.dmLast[fid]; return !!(m && m.uid !== DB.uid && m.t > ((S.dmSeen || {})[fid] || 0)); };
const incoming = () => NET.trades.filter(t => t.status === 'open' && t.to === DB.uid);
function refreshFriendUI() { if (tab === 'social') renderSocial(); if (PV && typeof renderPV === 'function') { try { renderPV(); } catch (e) {} } }
function friendState(uid) { return NET.friends[uid] ? 'friend' : NET.sent[uid] ? 'sent' : NET.reqs.some(r => r.id === uid) ? 'incoming' : 'none'; }
function friendBtn(uid) {
  if (!ONLINE || !uid || uid === DB.uid) return '';
  const st = friendState(uid), id = ' data-id="' + esc(uid) + '"';
  if (st === 'friend') return '<button class="btn sm" type="button" data-act="dm-open"' + id + '>Message' + (unreadDM(uid) ? '<span class="dot2">!</span>' : '') + '</button>';
  if (st === 'sent') return '<button class="btn sm sent" type="button" data-act="fr-cancel"' + id + ' title="Tap to cancel">\u2713 Request Sent</button>';
  if (st === 'incoming') return '<button class="btn primary sm" type="button" data-act="fr-accept"' + id + '>Accept request</button>';
  return '<button class="btn primary sm" type="button" data-act="fr-add"' + id + '>Add friend</button>';
}
function renderSocDot() {
  const el = $('#socdot'); if (!el) return;
  const unread = Object.keys(NET.friends).filter(unreadDM).length, pend = NET.reqs.length + incoming().length + unread;
  el.hidden = !pend; el.textContent = pend > 9 ? '9+' : pend;
  const cd = $('#chdot'); if (cd) { cd.hidden = !unread; cd.textContent = unread > 9 ? '9+' : unread; }
}
const askText = t => t.swap ? 'wants one of your fish in return' : t.askCoins > 0 ? 'for ' + t.askCoins.toLocaleString() + ' coins' : 'as a gift';
function tradeRow(t) {
  const d = FISH[t.fish.fid]; if (!d) return '';
  const mine = t.from === DB.uid, other = mine ? t.to : t.from, id = ' data-id="' + esc(t.id) + '"';
  const btns = mine ? '<button class="btn sm" type="button" data-act="tr-cancel"' + id + '>Cancel</button>'
    : '<button class="btn primary sm" type="button" data-act="tr-accept"' + id + '>Accept</button><button class="btn sm" type="button" data-act="tr-decline"' + id + '>Decline</button>';
  return '<div class="row"><div class="pic">' + fishPic(d) + '</div><div class="info"><b>' + esc(d.name) + ' · ' + fmtSize(t.fish.size) + '</b><span>' +
    (mine ? 'You offered it to ' : '') + whoBtn(other) + (mine ? ' ' : ' offers it ') + esc(askText(t)) + '</span></div><div class="acts2 col">' + btns + '</div></div>';
}
function friendMenu(f) {
  const id = ' data-id="' + esc(f) + '"';
  openModal(nameOf(f), '<div class="stack"><button class="btn" type="button" data-act="trade-open"' + id + '>Trade / Gift a fish</button><button class="btn" type="button" data-act="gift-open"' + id + '>Gift coins</button><button class="btn" type="button" data-act="stk-giftto"' + id + '>Gift a sticker</button><button class="btn" type="button" data-act="profile"' + id + '>View profile</button><button class="btn danger" type="button" data-act="fr-remove"' + id + '>Remove from friends</button></div>');
}
function friendRow(id) {
  const seen = NET.presence[id], on = isOn(id), m = NET.dmLast[id];
  return '<div class="prow2 fr' + (on ? ' on' : '') + '"><button type="button" class="avbtn" data-act="profile" data-id="' + esc(id) + '" aria-label="View profile">' + avDot(id) + '</button><div class="info"><b>' + esc(nameOf(id)) + '</b><span class="' + (on ? 'okt' : '') + '">' + (on ? 'Online now' : seen ? 'Last seen ' + timeAgo(seen) : 'Offline') + '</span></div>' +
    '<div class="acts2 frb"><button class="btn primary sm" type="button" data-act="dm-open" data-id="' + esc(id) + '">Message' + (unreadDM(id) ? '<span class="dot2">!</span>' : '') + '</button><button class="btn sm" type="button" data-act="fr-more" data-id="' + esc(id) + '" aria-label="More options">⋯</button></div></div>';
}
function renderFriends() {
  const el = $('#s-friends'); if (!el || !ONLINE) return;
  const fr = Object.keys(NET.friends).sort((a, b) => (isOn(b) - isOn(a)) || nameOf(a).localeCompare(nameOf(b)));
  const out = NET.trades.filter(t => t.status === 'open' && t.from === DB.uid), inc = incoming();
  let h = '';
  if (NET.reqs.length) h += panel('Friend requests', '<div class="stack">' + NET.reqs.map(r => '<div class="prow2">' + avDot(r.id) + '<div class="info"><b>' + whoBtn(r.id) + '</b><span>wants to be friends</span></div><div class="acts2 col"><button class="btn primary sm" type="button" data-act="fr-accept" data-id="' + esc(r.id) + '">Accept</button><button class="btn sm" type="button" data-act="fr-decline" data-id="' + esc(r.id) + '">Decline</button></div></div>').join('') + '</div>');
  if (inc.length || out.length) h += panel('Trade offers', '<div class="list">' + inc.map(tradeRow).join('') + out.map(tradeRow).join('') + '</div>');
  h += panel('Friends (' + fr.length + ')', fr.length ? '<div class="stack">' + fr.map(friendRow).join('') + '</div>' : '<p class="muted">No friends yet. Open the People tab and tap Add friend.</p>');
  setHTML(el, '<div class="stack">' + h + '</div>');
}
const seenEv = (k, fn) => { if (S.seenEv.includes(k)) return; S.seenEv.push(k); if (S.seenEv.length > 200) S.seenEv.shift(); fn(); persist(); };
const DMSUB = {};
function syncDMSubs() {
  Object.keys(NET.friends).forEach(fid => {
    if (DMSUB[fid]) return;
    DMSUB[fid] = DB.subDMLast(fid, l => { NET.dmLast[fid] = l[0] || null; renderSocDot(); dirty('friends'); });
  });
}
/* private messages: a full-screen chat with reply and 5-emoji reactions on long press */
let DMF = null, DMU = null, REPLY = null, RXID = null;
const EMOJIS = ['❤️', '😂', '😮', '😢', '👍'];
const clock = t => { const d = new Date(t), today = new Date(); return (d.toDateString() === today.toDateString() ? '' : d.toLocaleDateString([], { month: 'short', day: 'numeric' }) + ', ') + d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }); };
function openDM(fid) {
  if (DMU) DMU(); DMF = fid; REPLY = null; NET.dm = [];
  $('#thread').hidden = false; renderThreadHead(); renderReplyBar();
  $('#thList').innerHTML = '<div class="muted tsep">Loading...</div>';
  DMU = DB.subDM(fid, l => { NET.dm = l; renderDM(true); });
}
function renderThreadHead() {
  const sb = $('#dmForm .stkbtn'); if (sb) sb.hidden = !FEATURES.stickers;
  if (!DMF) return;
  $('#thWho').innerHTML = '<div class="avw">' + ava(avOf(DMF), '') + ondot(DMF) + '</div><div style="min-width:0"><b>' + esc(nameOf(DMF)) + '</b><span>' + (isOn(DMF) ? 'Active now' : NET.presence[DMF] ? 'Active ' + timeAgo(NET.presence[DMF]) : 'Offline') + '</span></div>';
}
function closeThread() { if (DMU) { DMU(); DMU = null; } DMF = null; REPLY = null; $('#thread').hidden = true; $('#rxPop').hidden = true; renderChats(); renderSocDot(); }
function renderReplyBar() {
  const r = $('#thReply'); r.hidden = !REPLY;
  if (REPLY) r.innerHTML = '<span>Replying to <b>' + esc(REPLY.uid === DB.uid ? 'yourself' : nameOf(REPLY.uid)) + '</b>: ' + esc(REPLY.text) + '</span><button type="button" data-act="th-cancel-reply" aria-label="Cancel reply">&times;</button>';
}
function renderDM(stick) {
  const box = $('#thList'); if (!box || !DMF) return;
  const l = (NET.dm || []).slice().reverse(), near = stick || box.scrollHeight - box.scrollTop - box.clientHeight < 90;
  let h = '', prev = null;
  l.forEach((m, i) => {
    const me = m.uid === DB.uid, nxt = l[i + 1];
    if (!prev || m.t - prev.t > 900000) h += '<div class="tsep">' + clock(m.t) + '</div>';
    const rx = m.rx || {}, rl = Object.keys(rx).filter(k => rx[k]), cnt = {}; rl.forEach(k => { cnt[rx[k]] = (cnt[rx[k]] || 0) + 1; });
    const chips = rl.length ? '<span class="rxs">' + Object.keys(cnt).map(e => e + (cnt[e] > 1 ? ' ' + cnt[e] : '')).join(' ') + '</span>' : '';
    const last = !nxt || nxt.uid !== m.uid;
    h += '<div class="mrow' + (me ? ' me' : '') + '">' + (me ? '' : last ? ava(avOf(m.uid), 'sm') : '<span class="sp"></span>') + '<div class="bwrap' + (rl.length ? ' hasrx' : '') + '">' +
      (m.rto ? '<div class="rq"><b>' + esc(m.rto.uid === DB.uid ? 'You' : nameOf(m.rto.uid)) + '</b> ' + esc(m.rto.text) + '</div>' : '') +
      (m.stk && STKM[m.stk] ? '<div class="bub stk" data-mid="' + esc(m.id) + '">' + stkSVG(m.stk, 120) + '</div>' : '<div class="bub" data-mid="' + esc(m.id) + '">' + esc(m.text) + '</div>') + chips + '</div></div>';
    prev = m;
  });
  box.innerHTML = h || '<div class="muted tsep">No messages yet. Say hello.</div>';
  if (near) box.scrollTop = box.scrollHeight;
  renderThreadHead();
  const m0 = NET.dm[0]; if (m0 && m0.uid !== DB.uid && (S.dmSeen[DMF] || 0) < m0.t) { S.dmSeen[DMF] = m0.t; persist(); renderSocDot(); }
}
document.addEventListener('submit', async e => {
  if (e.target.id !== 'dmForm') return;
  e.preventDefault();
  const t = $('#dmText').value.trim(); if (!t || !DMF || muted() || slow('dm')) return;
  const rto = REPLY ? { uid: REPLY.uid, text: REPLY.text.slice(0, 80) } : null;
  $('#dmText').value = ''; REPLY = null; renderReplyBar();
  try { await DB.sendDM(DMF, t, rto); S.st.chats++; checkAch(); persist(); } catch (er) { toast('Message not sent.'); $('#dmText').value = t; }
});
/* long press (or right click) on a bubble opens the reaction bar */
let lpT = null, lpXY = null, lpDone = false;
function showRx(mid, el) {
  const m = (NET.dm || []).find(x => x.id === mid); if (!m) return; RXID = mid; lpDone = true;
  try { navigator.vibrate && navigator.vibrate(12); } catch (e) {}
  const mine = (m.rx || {})[DB.uid], r = el.getBoundingClientRect(), pop = $('#rxBox');
  pop.innerHTML = '<div class="emo">' + EMOJIS.map(e => '<button type="button" data-act="th-rx" data-e="' + e + '"' + (mine === e ? ' class="on"' : '') + '>' + e + '</button>').join('') + '</div>' +
    '<div class="acts3"><button type="button" data-act="th-reply">Reply</button><button type="button" data-act="th-copy">Copy</button></div>';
  $('#rxPop').hidden = false;
  const pw = pop.offsetWidth, ph = pop.offsetHeight, vw = window.innerWidth, vh = window.innerHeight;
  let top = r.top - ph - 8; if (top < 8) top = Math.min(r.bottom + 8, vh - ph - 8);
  pop.style.top = top + 'px'; pop.style.left = Math.max(8, Math.min(vw - pw - 8, r.left + r.width / 2 - pw / 2)) + 'px';
}
(() => {
  const L = $('#thList'), clear = () => { if (lpT) { clearTimeout(lpT); lpT = null; } };
  L.addEventListener('pointerdown', e => { const b = e.target.closest('.bub'); if (!b) return; lpDone = false; lpXY = [e.clientX, e.clientY]; clear(); lpT = setTimeout(() => showRx(b.dataset.mid, b), 420); });
  L.addEventListener('pointermove', e => { if (lpT && lpXY && Math.hypot(e.clientX - lpXY[0], e.clientY - lpXY[1]) > 10) clear(); });
  ['pointerup', 'pointercancel', 'pointerleave', 'scroll'].forEach(ev => L.addEventListener(ev, clear, true));
  L.addEventListener('contextmenu', e => { const b = e.target.closest('.bub'); if (b) { e.preventDefault(); clear(); showRx(b.dataset.mid, b); } });
})();
async function reactDM(emoji) {
  const m = (NET.dm || []).find(x => x.id === RXID); if (!m || !DMF) return;
  const cur = (m.rx || {})[DB.uid], next = cur === emoji ? '' : emoji;
  m.rx = Object.assign({}, m.rx, { [DB.uid]: next }); renderDM(false);
  try { await DB.reactDM(DMF, m.id, next); } catch (e) { toast('Could not react.'); }
}
/* trading: your fish waits inside the offer until it is answered */
let TR = null;
const fishOpts = () => S.bag.map((f, i) => FISH[f.fid] ? '<option value="' + i + '">' + esc(FISH[f.fid].name) + ' · ' + fmtSize(f.size) + ' · worth ' + f.value.toLocaleString() + '</option>' : '').join('');
function openTrade(fid) {
  if (!fishOpts()) { toast('Your bag is empty. Catch a fish first.'); return; }
  openModal('Trade with ' + nameOf(fid),
    '<div><label for="tfish">Your fish</label><select id="tfish">' + fishOpts() + '</select></div>' +
    '<div><label for="tmode">In return</label><select id="tmode"><option value="coins">Coins</option><option value="swap">One of their fish</option><option value="gift">Nothing (a gift)</option></select></div>' +
    '<div id="tcoinsw"><label for="tcoins">Price (coins)</label><input type="number" id="tcoins" min="1" max="10000000" inputmode="numeric" value="100"></div>' +
    '<p class="hint">Your fish is held in the offer until ' + esc(nameOf(fid)) + ' answers. You can cancel before then and it comes back to your bag.</p><div class="err" id="terr"></div>' +
    '<button class="btn primary big" type="button" data-act="trade-go">Send offer</button>');
  TR = { to: fid };
}
document.addEventListener('change', e => { if (e.target.id === 'tmode') $('#tcoinsw').hidden = e.target.value !== 'coins'; });
async function sendTrade() {
  const i = +$('#tfish').value, mode = $('#tmode').value, fish = S.bag[i];
  if (!TR || !fish) return;
  const coins = mode === 'coins' ? Math.floor(+$('#tcoins').value) : 0;
  if (mode === 'coins' && !(coins >= 1 && coins <= 10000000)) { $('#terr').textContent = 'Enter a price between 1 and 10,000,000.'; return; }
  if (muted()) return;
  S.bag.splice(i, 1); persist(); renderHead();
  try { await DB.offerTrade(TR.to, { fid: fish.fid, size: fish.size, value: fish.value }, coins, mode === 'swap'); closeModal(); toast('Offer sent.'); DB.saveNow(S); renderAll(); }
  catch (e) { S.bag.splice(i, 0, fish); persist(); $('#terr').textContent = 'Could not send the offer. Try again.'; renderAll(); }
}
function openSwapPicker(t) {
  const d = FISH[t.fish.fid];
  if (!fishOpts()) { toast('Your bag is empty, so you have no fish to swap.'); return; }
  openModal('Choose your fish',
    '<div class="row"><div class="pic">' + fishPic(d) + '</div><div class="info"><b>' + esc(d.name) + ' · ' + fmtSize(t.fish.size) + '</b><span>from ' + esc(nameOf(t.from)) + ', worth ' + t.fish.value.toLocaleString() + '</span></div></div>' +
    '<div><label for="swapfish">Your fish to give</label><select id="swapfish">' + fishOpts() + '</select></div><button class="btn primary big" type="button" data-act="tr-swap-go" data-id="' + esc(t.id) + '">Swap</button>');
}
async function answerTrade(id, action, myIdx) {
  const t = NET.trades.find(x => x.id === id); if (!t || t.status !== 'open') { toast('That offer is no longer open.'); return; }
  let paid = 0, give = null;
  if (action === 'accept') {
    if (t.swap && myIdx == null) { openSwapPicker(t); return; }
    if (!t.swap && t.askCoins > 0) { if (S.coins < t.askCoins) { toast('You need ' + t.askCoins.toLocaleString() + ' coins for this trade.'); return; } S.coins -= t.askCoins; paid = t.askCoins; }
    if (t.swap) give = S.bag.splice(myIdx, 1)[0];
    persist(); renderHead();
  }
  const r = await DB.answerTrade(id, action, give ? { fid: give.fid, size: give.size, value: give.value } : null);
  if (!r.ok) { S.coins += paid; if (give) S.bag.splice(myIdx, 0, give); persist(); toast(r.err); renderAll(); return; }
  if (action === 'accept') { closeModal(); DB.saveNow(S); toast('Trade accepted. Your fish arrives in a moment.'); }
  else toast(action === 'decline' ? 'Offer declined.' : 'Offer cancelled. The fish returns to your bag.');
  renderAll();
}
const lastSend = {};
const slow = kind => { const n = Date.now(); if (n - (lastSend[kind] || 0) < 1500) { toast('Slow down a little.'); return true; } lastSend[kind] = n; return false; };
$('#chq').addEventListener('input', renderChats);
$('#postText').addEventListener('input', () => { $('#cmCount').textContent = $('#postText').value.length + '/500'; });
$('#psearch').addEventListener('input', renderPeople);

let CM = null;
function openComments(pid) {
  const p = NET.posts.filter(x => x.id === pid)[0]; if (!p) return;
  CM = pid;
  openModal('Comments',
    '<div class="card"><div class="muted" style="font-size:13px">' + esc(nameOf(p.uid)) + '</div><div class="txt" style="white-space:pre-wrap;overflow-wrap:anywhere">' + esc(p.text) + '</div></div>' +
    '<div class="cmlist" id="cmlist"></div>' +
    '<div class="chatform"><label for="cmText" class="sr">Comment</label><input type="text" id="cmText" maxlength="300" placeholder="Write a comment"><button class="btn primary" type="button" data-act="cm-send">Send</button></div>');
  renderComments(); $('#modal .in').classList.add('tall');
}
function renderComments() {
  const el = $('#cmlist'); if (!el || !CM) return;
  const l = NET.comments.filter(c => c.post === CM).sort((a, b) => a.t - b.t);
  el.innerHTML = l.length ? l.map(c => '<div class="cm">' + ava(avOf(c.uid), 'sm') + '<div><div class="n">' + whoBtn(c.uid) + ' · ' + timeAgo(c.t) + '</div><div class="t">' + esc(c.text) + '</div></div>' +
    (c.uid === DB.uid || isAdmin() ? '<button class="btn sm" type="button" data-act="cm-del" data-id="' + esc(c.id) + '">Delete</button>' : '<button class="link xdel" type="button" data-act="report" data-kind="comment" data-id="' + esc(c.id) + '" data-uid="' + esc(c.uid) + '">Report</button>') + '</div>').join('') : '<div class="muted">No comments yet.</div>';
}

/* ---------- profiles ---------- */
let PV = null;
function achRow(id, earned) { const a = ACH[id]; return '<div class="ach' + (earned ? '' : ' locked') + '"><i>' + (earned ? '&#9733;' : '&middot;') + '</i><div><b>' + esc(a.n) + '</b><span>' + esc(a.d) + '</span></div></div>'; }
const panel = (title, body, action) => '<section class="panel"><div class="ph2"><h3>' + title + '</h3>' + (action || '') + '</div>' + body + '</section>';
function recordsHTML(p) {
  const st = p.stats || {};
  const rows = [['Joined', dateStr(p.joined)], ['Fish caught', (st.caught || 0).toLocaleString()], ['Species found', (st.species || 0) + ' / ' + TOTAL],
    ['Coins earned', coinsHTML(st.earned || 0)], ['Rod', esc(RODS[st.rod || 0].n)], ['Boat', esc(BOATS[st.boat || 0].n)]];
  if (st.stars) rows.push(['Prestige', '★ ' + st.stars]);
  if (FEATURES.stickers) rows.push(['Stickers', (st.stk || 0) + ' / ' + STK.length]);
  return '<dl class="rec">' + rows.map(r => '<div><dt>' + r[0] + '</dt><dd>' + r[1] + '</dd></div>').join('') + '</dl>';
}
function caseHTML(p, isMe) {
  const show = (p.show || []).filter(s => FISH[s.fid]);
  if (!show.length) return '<p class="muted">' + (isMe ? 'Keep fish in your bag, then pick the ones to show off.' : 'Nothing on display yet.') + '</p>';
  return '<div class="tscroll"><table class="ptable"><thead><tr><th>Fish</th><th>Name</th><th>Best size</th><th>Rarity</th></tr></thead><tbody>' +
    show.map(s => { const f = FISH[s.fid]; return '<tr><td class="pic2">' + fishPic(f) + '</td><td>' + esc(f.name) + '</td><td>' + fmtSize(s.size) + '</td><td><span class="pill r' + f.r + '">' + RN[f.r] + '</span></td></tr>'; }).join('') +
    '</tbody></table></div>';
}
function postsHTML(uid) {
  const l = NET.posts.filter(x => x.uid === uid).slice(0, 3);
  if (!l.length) return '<p class="muted">No posts yet.</p>';
  return '<div class="miniposts">' + l.map(x => {
    const hearts = NET.reacts.filter(r => r.post === x.id && r.v === 1).length, cm = NET.comments.filter(c => c.post === x.id).length;
    return '<div class="mp"><div class="txt">' + esc(x.text) + '</div><div class="meta">' + timeAgo(x.t) + ' &middot; &#9829; ' + hearts + ' &middot; ' + cm + (cm === 1 ? ' comment' : ' comments') + '</div></div>';
  }).join('') + '</div>';
}
function visitorsHTML() {
  if (!NET.visits.length) return '<p class="muted">Nobody has looked at your profile yet.</p>';
  return '<div class="tscroll"><table class="ptable"><thead><tr><th>Visitor</th><th>Last visit</th></tr></thead><tbody>' + NET.visits.slice(0, 10).map(v =>
    '<tr><td><div class="vis">' + ava(avOf(v.id), 'sm') + '<button type="button" class="link" data-act="profile" data-id="' + esc(v.id) + '">' + esc(nameOf(v.id)) + '</button></div></td><td>' +
    new Date(v.t).toLocaleString(undefined, { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) + (v.n > 1 ? ' <span class="muted">(' + v.n + ' views)</span>' : '') + '</td></tr>').join('') + '</tbody></table></div>';
}
function profileHTML(p, isMe, uid) {
  const L = anglerLevel(p.stats);
  const da = (p.dispAch || []).filter(id => ACH[id]);
  const bgc = BG[(p.aq && p.aq.bg) || 'pond'] || BG.pond, stt = p.stats || {};
  const cmp = n => n >= 1e6 ? (n / 1e6).toFixed(1).replace(/\.0$/, '') + 'M' : n >= 1e4 ? Math.round(n / 1e3) + 'k' : n.toLocaleString();
  const tiles = [[(stt.species || 0) + '/' + TOTAL, 'Species'], [cmp(stt.caught || 0), 'Caught'], [(p.ach || []).length + '/' + ACHS.length, 'Trophies'], [stt.stars ? '★ ' + stt.stars : cmp(stt.earned || 0), stt.stars ? 'Prestige' : 'Coins earned']];
  let h = '<div class="phero2"><div class="pcover" style="--ca:' + bgc.a + ';--cb:' + bgc.b + '"><i class="cb1"></i><i class="cb2"></i><i class="cb3"></i></div>' +
    '<div class="pbody"><div class="pavrow"><div class="pavwrap"><div class="avc xxl' + frCls(p.av) + '">' + avatarSVG(p.av) + '</div>' + (uid ? ondot(uid) : '') + '</div><span class="lvlchip">Lv ' + L.lvl + '</span></div>' +
    '<h2 class="pname">' + esc(p.name) + '</h2><div class="ptags">' + (stt.rs === seasonNo() ? '<span class="pill rkp">' + rankSVG(rankOf(stt.rp).ti, 16) + esc(rankOf(stt.rp).label) + '</span>' : '') + (p.title ? '<span class="pill ttl">' + esc(p.title) + '</span>' : '') + (stt.stars ? '<span class="pill star">★ ' + stt.stars + '</span>' : '') + (uid && NET.admins[uid] ? '<span class="pill adm">Admin</span>' : '') + '</div>' +
    (p.bio ? '<p class="bio">' + esc(p.bio) + '</p>' : (isMe ? '<p class="muted">Add a bio with Edit profile.</p>' : '')) +
    '<div class="lvlrow"><div class="cap lvlbar" role="img" aria-label="Level progress"><i style="width:' + L.pct + '%"></i></div><span class="xp">' + L.xp.toLocaleString() + ' / ' + L.hi.toLocaleString() + ' pts</span></div>' +
    '<div class="ptiles">' + tiles.map(t => '<div><b>' + t[0] + '</b><span>' + t[1] + '</span></div>').join('') + '</div>' +
    (isMe ? '<div class="pact"><button class="btn primary" type="button" data-act="edit-profile">Edit profile</button></div>' : (ONLINE && uid ? '<div class="pact">' + friendBtn(uid) + (NET.friends[uid] ? '<button class="btn" type="button" data-act="trade-open" data-id="' + esc(uid) + '">Trade</button>' : '') + '</div>' : '')) + '</div></div>';
  const left = [panel('Game Records', recordsHTML(p))];
  if (isMe && ONLINE) left.push(panel('Last Visitors', visitorsHTML()));
  if (ONLINE) left.push(panel('Posts', postsHTML(uid)));
  if (isMe) left.push(panel('Account', accountHTML() + accountExtras()));
  const right = [
    panel('Aquarium', tankHTML(p.aq, p.show), isMe ? '<button class="btn sm" type="button" data-act="aq-open">Decorate</button>' : ''),
    panel('Display Case', caseHTML(p, isMe), isMe ? '<button class="btn sm" type="button" data-act="show-edit">Edit</button>' : ''),
    panel('Achievements', da.length ? '<div class="achs">' + da.map(id => achRow(id, true)).join('') + '</div>' : '<p class="muted">' + (isMe ? 'Choose up to 5 earned achievements to display.' : 'No achievements on display.') + '</p>',
      isMe ? '<button class="btn sm" type="button" data-act="ach-edit">Choose</button>' : '<span class="muted">' + (p.ach || []).length + ' / ' + ACHS.length + '</span>')
  ];
  if (isMe) {
    const ao = !!MORE.ach, shown = ao ? ACHS : ACHS.slice(0, 4);
    right.push(panel('All achievements', '<div class="achs">' + shown.map(a => achRow(a.id, !!S.ach[a.id])).join('') + '</div>' + moreBtn('ach', ACHS.length - 4, ao), '<span class="muted">' + Object.keys(S.ach).length + ' / ' + ACHS.length + '</span>'));
    right.push(panel('Collection', collectionHTML(true), '<button class="btn sm" type="button" data-act="log">Fish log</button>'));
  }
  return h + '<div class="pgrid"><div class="pcol">' + left.join('') + '</div><div class="pcol">' + right.join('') + '</div></div>';
}
/* long lists start short; "See more" opens them. The open/closed choice is kept until the page reloads. */
const MORE = {};
const moreBtn = (id, n, open) => '<button type="button" class="btn sm more" data-act="more" data-id="' + id + '" aria-expanded="' + open + '">' + (open ? 'See less' : 'See more (' + n + ')') + '</button>';
function collectionHTML() {
  const open = !!MORE.col, PEEK = 6;
  const seen = Object.keys(S.book).filter(id => FISH[id] && !FISH[id].ev).length;
  let h = '<div class="muted" style="margin-bottom:6px">' + seen + ' / ' + TOTAL + ' species discovered</div><div class="cap" style="margin-bottom:8px"><i style="width:' + (seen / TOTAL * 100) + '%"></i></div>';
  const hidden = open ? 0 : TOTAL - PEEK;
  LOCS.forEach((L, li) => {
    if (!open && li > 0) return;
    h += '<div class="h"><h3 style="font-size:16px">' + esc(L.n) + '</h3></div><div class="grid">';
    L.fish.slice(0, open ? L.fish.length : PEEK).forEach(f => {
      const b = S.book[f.id];
      h += '<div class="spec r' + f.r + (b ? ' got' : ' un') + '">' + fishPic(f) + '<div class="nm">' + (b ? esc(f.name) : '???') + '</div><div class="bs">' + (b ? 'Best ' + fmtSize(b.best) + ' · x' + b.n : RN[f.r]) + '</div></div>';
    });
    h += '</div>';
  });
  const aseen = ALBINOS.filter(f => !f.ev && S.book[f.id]).length, aall = ALBINOS.filter(f => !f.ev);
  h += '<div class="h"><h3 style="font-size:16px">Albino collection <span class="muted">' + aseen + ' / ' + aall.length + '</span></h3></div><div class="grid">';
  aall.slice(0, open ? aall.length : PEEK).forEach(f => { const b = S.book[f.id]; h += '<div class="spec r5' + (b ? ' got' : ' un') + '">' + fishPic(f) + '<div class="nm">' + (b ? esc(f.name) : '???') + '</div><div class="bs">' + (b ? 'Best ' + fmtSize(b.best) + ' · x' + b.n : 'Very rare') + '</div></div>'; });
  h += '</div>';
  return h + moreBtn('col', hidden || TOTAL - PEEK, open);
}
function renderMe() { $('#meView').innerHTML = profileHTML(myPublic(), true, DB.uid); }
function openProfile(uid) {
  if (uid === DB.uid) { closePV(); closeModal(); showTab('me'); return; }
  if (!NET.players[uid]) { toast('That profile is not available.'); return; }
  closeModal();
  PV = uid; $('#pv').hidden = false; $('#pv').scrollTop = 0; renderPV();
  S.vc[uid] = (S.vc[uid] || 0) + 1; DB.visit(uid, S.vc[uid]); persist();
}
function renderPV() { const p = NET.players[PV]; if (!p) { closePV(); return; } $('#pvBody').innerHTML = profileHTML(p, false, PV); }
function closePV() { PV = null; $('#pv').hidden = true; }

/* edit profile, display case and achievement pickers */
function editProfile() {
  openModal('Edit profile',
    '<div class="avline"><div data-avprev class="avprev"></div><div class="grow"><label for="ename">Player name</label><input type="text" id="ename" maxlength="16" value="' + esc(S.pub.name) + '"></div></div>' +
    '<div><label for="ebio">Bio</label><textarea id="ebio" maxlength="160" rows="3" placeholder="Tell people about your fishing style">' + esc(S.pub.bio) + '</textarea></div>' +
    '<div><label for="etitle">Title</label><select id="etitle"><option value="">No title</option>' + ownedTitles().map(a => '<option value="' + a.id + '"' + (S.pub.title === a.id ? ' selected' : '') + '>' + esc(a.t) + '</option>').join('') + '</select></div>' +
    '<div><label>Profile picture</label><div data-avpick></div></div><div class="err" id="eerr"></div>' +
    '<button class="btn primary big" type="button" data-act="save-profile">Save profile</button>');
  AV = { av: Object.assign({}, S.pub.av), root: $('#modal') }; renderPicker();
}
function saveProfile() {
  const name = $('#ename').value.trim(); if (!name) { $('#eerr').textContent = 'Name cannot be empty.'; return; }
  S.pub.name = name; S.pub.title = $('#etitle').value; S.pub.bio = $('#ebio').value.trim().slice(0, 160); S.pub.av = Object.assign({}, AV.av);
  persist(); syncPub(); closeModal(); renderAll(); toast('Profile saved.');
}
let SH = null;
function showEdit() {
  if (!S.bag.length) { openModal('Display case', '<p class="hint">Your display case shows fish from your bag. Keep a fish in your bag first, then come back to put it on display.</p><button class="btn primary big" type="button" data-act="modal-close">OK</button>'); return; }
  /* only fish that are in the bag right now can be put on display. A fish already on display is ticked if you still hold it. */
  const used = new Set();
  SH = { sel: [] };
  S.pub.show.forEach(sh => { const i = S.bag.findIndex((f, k) => f.fid === sh.fid && Math.abs(f.size - sh.size) < .05 && !used.has(k)); if (i >= 0) { used.add(i); SH.sel.push(i); } });
  const order = S.bag.map((f, i) => i).filter(i => FISH[S.bag[i].fid]).sort((a, b) => FISH[S.bag[b].fid].r - FISH[S.bag[a].fid].r || S.bag[b].size - S.bag[a].size);
  openModal('Display case', '<p class="hint">Only fish in your bag can go on display. Pick up to 6. Saving replaces what is in the case now. The fish stay in your bag.</p><div class="grid">' + order.map(i => {
    const f = FISH[S.bag[i].fid];
    return '<button type="button" class="spec pickable r' + f.r + (SH.sel.includes(i) ? ' sel' : '') + '" data-act="show-toggle" data-id="' + i + '">' + fishPic(f) + '<div class="nm">' + esc(f.name) + '</div><div class="bs">' + fmtSize(S.bag[i].size) + '</div></button>';
  }).join('') + '</div><button class="btn primary big" type="button" data-act="save-show">Save display case</button>');
}
let AC = null;
function achEdit() {
  const got = ACHS.filter(a => S.ach[a.id]); if (!got.length) { toast('Earn an achievement first.'); return; }
  AC = { sel: S.pub.dispAch.filter(id => S.ach[id]) };
  openModal('Show achievements', '<p class="hint">Pick up to 5 to display on your profile.</p><div class="achs">' + got.map(a =>
    '<button type="button" class="ach' + (AC.sel.includes(a.id) ? ' sel' : '') + '" data-act="ach-toggle" data-id="' + a.id + '"><i>&#9733;</i><div><b>' + esc(a.n) + '</b><span>' + esc(a.d) + '</span></div></button>').join('') +
    '</div><button class="btn primary big" type="button" data-act="save-ach">Save</button>');
}

/* ---------- admin tools (only shown to admins; the database rules enforce it) ---------- */
let ADM = false;
function openAdmin() {
  if (!isAdmin()) return;
  ADM = true;
  const players = Object.keys(NET.players).map(id => NET.players[id]).filter(p => p.id !== DB.uid).sort((a, b) => (a.name || '').localeCompare(b.name || ''));
  const opts = players.map(p => '<option value="' + esc(p.id) + '">' + esc(p.name) + '</option>').join('') || '<option value="">No other players yet</option>';
  openModal('Admin tools',
    '<section class="panel"><div class="ph2"><h3>Announcement</h3></div><label for="antext" class="sr">Announcement</label><textarea id="antext" maxlength="300" rows="2" placeholder="Tell every player something"></textarea>' +
    '<button class="btn primary" type="button" data-act="ann-post" style="margin-top:8px">Post announcement</button><div id="annList" class="stack" style="margin-top:10px"></div></section>' +
    '<section class="panel"><div class="ph2"><h3>Gift coins</h3></div><label for="gplayer">Player</label><select id="gplayer">' + opts + '</select>' +
    '<label for="gamt" style="margin-top:8px">Coins</label><input type="number" id="gamt" min="1" max="1000000" value="100"><button class="btn primary" type="button" data-act="adm-gift" style="margin-top:8px">Send coins</button></section>' +
    '<section class="panel"><div class="ph2"><h3>Mute a player</h3></div><p class="muted" style="font-size:13px">A muted player can still fish, but cannot post, chat, comment, react or list auctions.</p>' +
    '<label for="bplayer">Player</label><select id="bplayer">' + opts + '</select><label for="breason" style="margin-top:8px">Reason (optional)</label><input type="text" id="breason" maxlength="100">' +
    '<button class="btn danger" type="button" data-act="adm-ban" style="margin-top:8px">Mute player</button><div id="banList" class="stack" style="margin-top:10px"></div></section>' +
    '<section class="panel"><div class="ph2"><h3>Reports</h3></div><div id="repList" class="stack"><p class="muted">Loading...</p></div></section>' +
    '<section class="panel"><div class="ph2"><h3>Overview</h3></div><div id="admStats" class="rec"></div></section>');
  renderAdmin();
  DB.getReports().then(l => { REPS = l; renderAdmin(); }).catch(() => { REPS = []; renderAdmin(); });
}
function renderAdmin() {
  if (!$('#annList')) return;
  $('#annList').innerHTML = NET.announcements.length ? NET.announcements.map(a => '<div class="admrow"><div class="t">' + esc(a.text) + '<div class="muted" style="font-size:12px">' + timeAgo(a.t) + '</div></div><button class="btn sm" type="button" data-act="ann-del" data-id="' + esc(a.id) + '">Delete</button></div>').join('') : '<p class="muted">No announcements.</p>';
  $('#banList').innerHTML = NET.bans.length ? '<div class="muted" style="font-size:13px">Muted players</div>' + NET.bans.map(b => '<div class="admrow"><div class="t"><b>' + esc(nameOf(b.id) === 'Angler' && b.name ? b.name : nameOf(b.id)) + '</b>' + (b.reason ? '<div class="muted" style="font-size:12px">' + esc(b.reason) + '</div>' : '') + '</div><button class="btn sm" type="button" data-act="adm-unban" data-id="' + esc(b.id) + '">Unmute</button></div>').join('') : '<p class="muted">Nobody is muted.</p>';
  if ($('#repList')) $('#repList').innerHTML = repHTML();
  const open = NET.auctions.filter(a => a.status === 'open' && a.endsAt > Date.now()).length;
  $('#admStats').innerHTML = [['Players', Object.keys(NET.players).length], ['Admins', Object.keys(NET.admins).length], ['Muted', NET.bans.length], ['Recent posts', NET.posts.length], ['Open auctions', open]].map(r => '<div><dt>' + r[0] + '</dt><dd>' + r[1] + '</dd></div>').join('');
}
const tryAdmin = async (fn, ok) => { try { await fn(); if (ok) toast(ok); } catch (e) { toast('Not allowed or the request failed.'); } };

/* ---------- notifications list ---------- */
function openNotifs() {
  const list = S.notifs;
  let h = list.length ? '<div class="stack">' + list.map(n => {
    let act = '';
    if ((n.k === 'comment' || n.k === 'heart') && n.post && NET.posts.some(p => p.id === n.post)) act = '<button class="btn sm" type="button" data-act="notif-post" data-id="' + esc(n.post) + '">View post</button>';
    else if (n.k === 'auction' || n.k === 'outbid' || n.k === 'won') act = '<button class="btn sm" type="button" data-act="notif-auction">Auction house</button>';
    return '<div class="nrow' + (n.read ? '' : ' unread') + '"><span class="pill nk-' + esc(n.k) + '">' + esc(NKIND[n.k] || 'Info') + '</span><div class="nt"><div>' + esc(n.text) + '</div><time>' + timeAgo(n.t) + '</time></div>' + act + '</div>';
  }).join('') + '</div><button class="btn" type="button" data-act="notif-clear" style="margin-top:12px">Clear all</button>' : '<p class="muted">Nothing yet. Auction results, gifts, comments and achievements show up here.</p>';
  openModal('Notifications', h);
  if (list.some(n => !n.read)) { list.forEach(n => { n.read = true; }); persist(); renderBell(); }
}

/* ---------- settings ---------- */
let INSTALL = null;
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); INSTALL = e; });
window.addEventListener('appinstalled', () => { INSTALL = null; });
const isStandalone = () => (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true;
const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) && !window.MSStream;
const tog = (id, on, label, note) => '<div class="setrow"><div><b>' + label + '</b>' + (note ? '<div class="muted" style="font-size:13px">' + note + '</div>' : '') + '</div><button type="button" class="tog' + (on ? ' on' : '') + '" role="switch" aria-checked="' + on + '" aria-label="' + label + '" data-act="set-toggle" data-id="' + id + '"><i></i></button></div>';
function openSettings() {
  const c = setOf(), tp = themePref();
  let inst = '';
  if (isStandalone()) inst = '<p class="muted">Floppy Fish is installed on this device.</p>';
  else if (INSTALL) inst = '<button class="btn primary" type="button" data-act="set-install">Install Floppy Fish</button>';
  else if (isIOS()) inst = '<p class="muted">On iPhone or iPad: tap the Share button in Safari, then "Add to Home Screen".</p>';
  else inst = '<p class="muted">Open the browser menu and choose "Install app" or "Add to Home screen". It shows up here as a button when your browser allows it.</p>';
  openModal('Settings',
    '<section class="panel"><div class="ph2"><h3>Sound and touch</h3></div>' + tog('sound', c.sound, 'Sound effects') +
    '<div class="setrow"><div><b>Volume</b></div><input type="range" id="setvol" min="0" max="100" value="' + c.vol + '" aria-label="Volume"></div>' +
    tog('haptic', c.haptic, 'Vibration', 'Bites and catches buzz on phones') +
    '<button class="btn sm" type="button" data-act="set-test" style="margin-top:8px">Test sound</button></section>' +
    '<section class="panel"><div class="ph2"><h3>Alerts</h3></div>' + tog('toast', c.toast !== false, 'Pop-up alerts', 'Still saved under the bell when off') + '</section>' +
    '<section class="panel"><div class="ph2"><h3>Theme</h3></div><div class="seg" role="group" aria-label="Theme">' +
    [['auto', 'Auto'], ['light', 'Light'], ['dark', 'Dark']].map(o => '<button type="button" data-act="set-theme" data-id="' + o[0] + '"' + (tp === o[0] ? ' class="on"' : '') + '>' + o[1] + '</button>').join('') + '</div></section>' +
    '<section class="panel"><div class="ph2"><h3>Help</h3></div><button class="btn" type="button" data-act="tutorial">How to play (with Pip)</button></section>' +
    '<section class="panel"><div class="ph2"><h3>Backup</h3></div><p class="muted" style="margin-bottom:8px">Keep a copy of your game, for example before switching phones.</p><div class="acts2" style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn sm" type="button" data-act="bk-export">Download backup</button><button class="btn sm" type="button" data-act="bk-copy">Copy backup</button><button class="btn sm" type="button" data-act="bk-open">Restore</button></div></section>' +
    '<section class="panel"><div class="ph2"><h3>Install on your phone</h3></div>' + inst + '</section>' +
    '<section class="panel"><div class="ph2"><h3>Account</h3></div>' + accountHTML() +
    (ONLINE ? '<button class="btn danger" type="button" data-act="acct-delete" style="margin-top:12px">Delete my account</button>' : '') + '</section>');
}
function openDelete() {
  openModal('Delete account',
    '<p>This permanently deletes your save, your profile, your posts, comments and chat messages. Fish you listed in auctions stay listed. This cannot be undone.</p>' +
    '<div><label for="deltext">Type DELETE to confirm</label><input type="text" id="deltext" autocomplete="off" autocapitalize="characters"></div><div class="err" id="delerr" role="alert"></div>' +
    '<button class="btn danger big" type="button" data-act="acct-delete-go">Delete everything</button>');
}
let deleting = false;
async function doDelete() {
  if (deleting) return;
  if ($('#deltext').value.trim() !== 'DELETE') { $('#delerr').textContent = 'Type DELETE in capital letters to confirm.'; return; }
  deleting = true; $('#delerr').textContent = 'Deleting...';
  try {
    await DB.deleteAccount();
    try { localStorage.removeItem(DB.lkey()); } catch (e) { /* storage blocked */ }
    location.reload();
  } catch (e) {
    deleting = false;
    $('#delerr').textContent = e && e.code === 'auth/requires-recent-login' ? 'For safety, log out, log back in, then try again right away.' : 'Could not delete the account. Try again.';
  }
}

/* ---------- modal ---------- */
/* "Are you sure?" box that sits on top of everything, so it also works inside other windows */
function askConfirm(title, text, yes, cb, kind) {
  const old = $('#cfm'); if (old) old.remove();
  const d = document.createElement('div'); d.id = 'cfm';
  d.innerHTML = '<div class="in" role="alertdialog" aria-modal="true" aria-labelledby="cfmT"><h2 id="cfmT"></h2><p class="muted"></p><div class="acts"><button type="button" class="btn" data-cfm="no">Keep it</button><button type="button" class="btn ' + (kind === 'ok' ? 'primary' : 'danger') + '" data-cfm="yes"></button></div></div>';
  d.querySelector('h2').textContent = title; d.querySelector('p').textContent = text; d.querySelector('[data-cfm=yes]').textContent = yes || 'Delete';
  d.addEventListener('click', e => { const b = e.target.closest('[data-cfm]'); if (!b && e.target !== d) return; d.remove(); if (b && b.dataset.cfm === 'yes') cb(); });
  document.body.appendChild(d); d.querySelector('[data-cfm=no]').focus();
}
function openModal(title, html) { $('#modalTitle').textContent = title; $('#modalBody').innerHTML = html; $('#modal').hidden = false; $('#modal .in').scrollTop = 0; }
function closeModal() { $('#modal .in').classList.remove('tall'); SEAS = false; if (SEU) { SEU(); SEU = null; } ADM = false; AQM = false; DLY = false; LGOPEN = false; if (CTU) { CTU(); CTU = null; } CT = null; RP = null; TR = null; $('#modal').hidden = true; $('#modalBody').innerHTML = ''; CM = null; AUC = null; SH = null; AC = null; if (AV && AV.root === $('#modal')) AV = null; }
$('#modal').addEventListener('click', e => { if (e.target.id === 'modal') closeModal(); });

/* ---------- sailing transition ---------- */
let sailing = false;
function sailTo(name, done) {
  const el = $('#sail'); if (!el) { done(); return; }
  sailing = true; $('#sailSub').textContent = 'Sailing to ' + name; let n = 0; $('#sailTxt').textContent = 'Loading';
  const dots = setInterval(() => { n = (n + 1) % 4; $('#sailTxt').textContent = 'Loading' + '.'.repeat(n); }, 280);
  el.hidden = false; void el.offsetWidth; el.classList.add('on'); try { FX.play('splash'); } catch (e) {}
  setTimeout(() => {
    try { done(); } catch (e) { console.error(e); }
    setTimeout(() => { el.classList.remove('on'); setTimeout(() => { el.hidden = true; clearInterval(dots); sailing = false; }, 480); }, 1500);
  }, 500);
}

/* ---------- button handling ---------- */
const ACT = {
  tab: a => { if (a.dataset.id === 'market') townView = ''; showTab(a.dataset.id); },
  stab: a => { socialTab = a.dataset.id; renderSocial(); },
  psort: a => { psort = a.dataset.id; renderPeople(); },
  loc: a => {
    if (busy()) { toast('Finish this catch first.'); return; }
    if (phase === 'waiting') abortCast('');
    const id = a.dataset.id; if (id === S.loc || sailing) return;
    sailTo(LOCS.find(l => l.id === id).n, () => { S.loc = id; S.st.sailed[id] = 1; status = ''; checkAch(); persist(); renderAll(); toast('Sailed to ' + curLoc().n + '.'); });
  },
  bait: a => { if (phase !== 'idle') { toast('Change bait before you cast.'); return; } S.baitEq = a.dataset.id; persist(); renderBaitRow(); },
  sell: a => { const f = S.bag.splice(+a.dataset.id, 1)[0]; if (!f) return; FX.play('coin'); S.coins += f.value; S.st.earned += f.value; qEv('sell', 1); qEv('earn', f.value); checkAch(); persist(); toast('Sold ' + FISH[f.fid].name + ' for ' + f.value + ' coins.'); renderAll(); },
  sellall: () => { const t = S.bag.reduce((s, f) => s + f.value, 0); FX.play('coin'); S.coins += t; S.st.earned += t; qEv('sell', S.bag.length); qEv('earn', t); S.bag = []; checkAch(); persist(); toast('Sold everything for ' + t.toLocaleString() + ' coins.'); renderAll(); },
  buy: a => {
    const k = a.dataset.kind, list = k === 'rod' ? RODS : BOATS, u = list[S[k] + 1];
    if (!u || S.coins < u.p) { toast('Not enough coins yet.'); return; }
    FX.play('coin'); S.coins -= u.p; S[k]++; checkAch(); persist(); toast('Bought the ' + u.n + '.'); renderAll();
  },
  buybait: a => {
    const b = BAITS.filter(x => x.id === a.dataset.id)[0], n = +a.dataset.n;
    if (S.coins < b.p * n) { toast('Not enough coins yet.'); return; }
    FX.play('coin'); S.coins -= b.p * n; S.bait[b.id] = (S.bait[b.id] || 0) + n; if (S.baitEq === 'none') S.baitEq = b.id; persist(); toast('Bought ' + n + ' ' + b.n + '.'); renderAll();
  },
  'auc-new': a => { const f = S.bag[+a.dataset.id]; if (f) openAuctionModal(f); },
  'auc-go': () => listAuction(),
  bid: a => doBid(a.dataset.id, +a.dataset.amt),
  'auc-cancel': async a => { try { const ok = await DB.cancelAuction(a.dataset.id); toast(ok ? 'Listing cancelled.' : 'Too late to cancel.'); } catch (e) { toast('Could not cancel.'); } },
  post: async () => {
    const t = $('#postText').value.trim(); if (!t || muted() || slow('post')) return;
    try { await DB.addPost(t); $('#postText').value = ''; $('#cmCount').textContent = '0/500'; S.st.posts++; checkAch(); persist(); toast('Posted.'); } catch (e) { toast('Post failed. Try again.'); }
  },
  'post-del': a => askConfirm('Delete this post?', 'This also removes it from the Feed for everyone. You cannot undo it.', 'Delete post', async () => { try { await DB.delPost(a.dataset.id); toast('Post deleted.'); } catch (e) { toast('Could not delete.'); } }),
  react: async a => {
    if (muted()) return;
    const id = a.dataset.id, v = +a.dataset.v, mine = NET.reacts.filter(r => r.post === id && r.uid === DB.uid)[0];
    try {
      await DB.react(id, v, mine ? mine.v : 0);
      const po = NET.posts.filter(p => p.id === id)[0];
      if (v === 1 && !mine && po && po.uid !== DB.uid) DB.sendMail(po.uid, { type: 'note', kind: 'heart', post: id, text: nameOf(DB.uid) + ' liked your post.' }).catch(() => {});
    } catch (e) { toast('Reaction failed.'); }
  },
  comments: a => openComments(a.dataset.id),
  'cm-send': async () => {
    const t = $('#cmText').value.trim(); if (!t || !CM || muted() || slow('comment')) return;
    try {
      await DB.addComment(CM, t); $('#cmText').value = '';
      const po = NET.posts.filter(p => p.id === CM)[0];
      if (po && po.uid !== DB.uid) DB.sendMail(po.uid, { type: 'note', kind: 'comment', post: CM, text: nameOf(DB.uid) + ' commented: "' + t.slice(0, 70) + '"' }).catch(() => {});
    } catch (e) { toast('Comment failed.'); }
  },
  'cm-del': a => askConfirm('Delete this comment?', 'You cannot undo it.', 'Delete comment', async () => { try { await DB.delComment(a.dataset.id); } catch (e) { toast('Could not delete.'); } }),
  profile: a => openProfile(a.dataset.id),
  'pv-close': () => closePV(),
  'edit-profile': () => editProfile(),
  'save-profile': () => saveProfile(),
  'show-edit': () => showEdit(),
  'show-toggle': a => {
    const id = +a.dataset.id, i = SH.sel.indexOf(id);
    if (i >= 0) SH.sel.splice(i, 1); else if (SH.sel.length >= 6) { toast('You can show up to 6 fish.'); return; } else SH.sel.push(id);
    a.classList.toggle('sel', i < 0);
  },
  'save-show': () => { S.pub.show = SH.sel.filter(i => S.bag[i]).map(i => ({ fid: S.bag[i].fid, size: S.bag[i].size })); persist(); syncPub(); closeModal(); renderAll(); toast('Display case saved.'); },
  'ach-edit': () => achEdit(),
  'ach-toggle': a => {
    const id = a.dataset.id, i = AC.sel.indexOf(id);
    if (i >= 0) AC.sel.splice(i, 1); else if (AC.sel.length >= 5) { toast('You can show up to 5 achievements.'); return; } else AC.sel.push(id);
    a.classList.toggle('sel', i < 0);
  },
  'save-ach': () => { S.pub.dispAch = AC.sel.slice(); persist(); syncPub(); closeModal(); renderAll(); toast('Achievements saved.'); },
  'av-col': a => { AV.av = Object.assign({}, AV.av, { k: 'fish', col: a.dataset.v }); renderPicker(); },
  'av-fr': a => { AV.av.fr = a.dataset.v; renderPicker(); },
  'av-acc': a => { AV.av.acc = a.dataset.v; renderPicker(); },
  'av-catch': a => { AV.av = Object.assign({}, AV.av, { k: 'catch', fid: a.dataset.v }); renderPicker(); },
  'modal-close': () => closeModal(),
  'auth-mode': a => setAuthMode(a.dataset.id),
  'auth-google': async () => { const r = await runAuth(() => DB.google(), $('#autherr')); if (r !== null) location.reload(); },
  'auth-guest': async () => { const r = await runAuth(() => DB.guest(), $('#autherr')); if (r !== null) location.reload(); },
  'auth-forgot': async () => {
    const email = $('#aemail').value.trim(); if (!email) { $('#autherr').textContent = 'Type your email above first.'; return; }
    const r = await runAuth(() => DB.resetPassword(email), $('#autherr')); if (r !== null) $('#autherr').textContent = 'If that email has an account, a reset link is on its way.';
  },
  'acct-save': () => openSaveAccount(),
  'acct-save-go': async () => { const r = await runAuth(() => DB.signUp($('#semail').value.trim(), $('#spass').value), $('#serr')); finishLink(r); },
  'acct-google': async () => { const r = await runAuth(() => DB.google(), $('#serr')); finishLink(r); },
  'acct-logout': () => openLogout(),
  'acct-logout-go': () => doLogout(),
  'copy-uid': () => { try { navigator.clipboard.writeText(DB.uid).then(() => toast('User ID copied.'), () => toast('Select the ID and copy it.')); } catch (e) { toast('Select the ID and copy it.'); } },
  'admin-open': () => openAdmin(),
  'ann-dismiss': a => { try { localStorage.setItem('ff2.ann', a.dataset.id); } catch (e) { /* storage blocked */ } renderAnnounce(); },
  'ann-post': () => { const t = $('#antext').value.trim(); if (!t) return; tryAdmin(() => DB.postAnnouncement(t), 'Announcement posted.'); $('#antext').value = ''; },
  'ann-del': a => tryAdmin(() => DB.delAnnouncement(a.dataset.id), 'Announcement deleted.'),
  'adm-gift': () => { const uid = $('#gplayer').value, n = Math.floor(+$('#gamt').value); if (!uid || !(n >= 1 && n <= 1000000)) { toast('Pick a player and 1 to 1,000,000 coins.'); return; } tryAdmin(() => DB.gift(uid, n), 'Sent ' + n.toLocaleString() + ' coins to ' + nameOf(uid) + '.'); },
  'adm-ban': () => { const uid = $('#bplayer').value; if (!uid) return; if (NET.admins[uid]) { toast('You cannot mute another admin.'); return; } tryAdmin(() => DB.ban(uid, nameOf(uid), $('#breason').value.trim()), nameOf(uid) + ' is muted.'); },
  'adm-unban': a => tryAdmin(() => DB.unban(a.dataset.id), 'Player unmuted.'),
  'th-back': () => closeThread(),
  'th-close': a => { if (a === document.getElementById('rxPop') || true) $('#rxPop').hidden = true; },
  'th-menu': () => { if (DMF) friendMenu(DMF); },
  'fr-more': a => friendMenu(a.dataset.id),
  'th-rx': a => { $('#rxPop').hidden = true; reactDM(a.dataset.e); },
  'th-reply': () => { const m = (NET.dm || []).find(x => x.id === RXID); $('#rxPop').hidden = true; if (!m) return; REPLY = { id: m.id, uid: m.uid, text: m.text.slice(0, 80) }; renderReplyBar(); $('#dmText').focus(); },
  'th-copy': () => { const m = (NET.dm || []).find(x => x.id === RXID); $('#rxPop').hidden = true; if (m && navigator.clipboard) navigator.clipboard.writeText(m.text).then(() => toast('Copied.'), () => {}); },
  'th-cancel-reply': () => { REPLY = null; renderReplyBar(); },
  chf: a => { chFilter = a.dataset.id; renderChats(); },
  'chat-del': a => askConfirm('Delete this chat message?', 'It will disappear for everyone.', 'Delete message', () => tryAdmin(() => DB.delChat(a.dataset.id))),
  'fr-add': async a => {
    if (muted()) return; const id = a.dataset.id; if (NET.sent[id]) return;
    NET.sent[id] = 1; refreshFriendUI(); /* show "Request Sent" at once */
    try { await DB.sendReq(id); toast('Friend request sent.'); } catch (e) { delete NET.sent[id]; refreshFriendUI(); toast('Could not send the request.'); }
  },
  'fr-cancel': async a => { const id = a.dataset.id; delete NET.sent[id]; refreshFriendUI(); try { await DB.cancelReq(id); toast('Request cancelled.'); } catch (e) { NET.sent[id] = 1; refreshFriendUI(); toast('Could not cancel.'); } },
  'fr-accept': async a => { try { await DB.acceptReq(a.dataset.id); toast('You are now friends with ' + nameOf(a.dataset.id) + '.'); FX.play('ach'); } catch (e) { toast('Could not accept the request.'); } },
  'fr-decline': async a => { try { await DB.declineReq(a.dataset.id); toast('Request declined.'); } catch (e) { toast('Could not decline.'); } },
  'fr-remove': a => openModal('Remove friend', '<p>Remove <b>' + esc(nameOf(a.dataset.id)) + '</b> from your friends?</p><button class="btn danger big" type="button" data-act="fr-remove-go" data-id="' + esc(a.dataset.id) + '">Remove</button>'),
  'fr-remove-go': async a => { try { await DB.unfriend(a.dataset.id); if (DMF === a.dataset.id) closeThread(); closeModal(); toast('Removed from friends.'); } catch (e) { toast('Could not remove.'); } },
  'dm-open': a => { if (PV) closePV(); openDM(a.dataset.id); },
  'trade-open': a => { if (PV) closePV(); openTrade(a.dataset.id); },
  'trade-go': () => sendTrade(),
  'tr-accept': a => answerTrade(a.dataset.id, 'accept'),
  'tr-decline': a => answerTrade(a.dataset.id, 'decline'),
  'tr-cancel': a => answerTrade(a.dataset.id, 'cancel'),
  'tr-swap-go': a => answerTrade(a.dataset.id, 'accept', +$('#swapfish').value),
  'more': a => { MORE[a.dataset.id] = !MORE[a.dataset.id]; renderAll(); },
  'sellshown': () => {
    const items = bagItems(), ids = new Set(items.map(x => x.i)), t = items.reduce((s, x) => s + x.f.value, 0);
    if (!items.length) return;
    S.bag = S.bag.filter((f, i) => !ids.has(i)); S.coins += t; S.st.earned += t; qEv('sell', items.length); qEv('earn', t); FX.play('coin'); checkAch(); persist(); toast('Sold ' + items.length + ' fish for ' + t.toLocaleString() + ' coins.'); renderAll();
  },
  bell: () => openNotifs(),
  'notif-clear': () => { S.notifs = []; persist(); renderBell(); openNotifs(); },
  'notif-post': a => { closeModal(); openComments(a.dataset.id); },
  'notif-auction': () => { closeModal(); townView = 'auction'; showTab('market'); },
  settings: () => openSettings(),
  'set-toggle': a => { const k = a.dataset.id; S.set = Object.assign({}, setOf()); S.set[k] = !S.set[k]; persist(); a.classList.toggle('on', S.set[k]); a.setAttribute('aria-checked', S.set[k]); if (k === 'sound' && S.set.sound) FX.play('note'); if (k === 'haptic' && S.set.haptic) FX.buzz(40); },
  'set-test': () => { FX.play('catch'); FX.buzz(40); },
  'set-theme': a => { setTheme(a.dataset.id); document.querySelectorAll('[data-act="set-theme"]').forEach(b => b.classList.toggle('on', b.dataset.id === a.dataset.id)); },
  'set-install': async () => {
    if (!INSTALL) return; INSTALL.prompt(); try { await INSTALL.userChoice; } catch (e) { /* dismissed */ } INSTALL = null; openSettings();
  },
  'acct-delete': () => openDelete(),
  'acct-delete-go': () => doDelete(),
  'ench-buy': a => {
    const e = ENCH.filter(x => x.id === a.dataset.id)[0], lv = EN(e.id), cap = Math.min(ENCH_MAX, (e.kind === 'rod' ? S.rod : S.boat) + 1), cost = enchCost(e, lv);
    if (lv >= cap) { toast('You need a better ' + e.kind + ' first.'); return; }
    if (S.coins < cost) { toast('Not enough coins yet.'); return; }
    S.coins -= cost; S.ench = Object.assign({}, S.ench); S.ench[e.id] = lv + 1; FX.play('coin'); checkAch(); persist(); toast(e.n + ' is now level ' + (lv + 1) + '.'); renderAll();
  },
  'prestige-open': () => openPrestige(),
  'prestige-go': () => doPrestige(),
  'aq-open': () => openAquarium(),
  'aq-bg': a => {
    const b = BG[a.dataset.id], aq = S.aq;
    if (!aq.ownBg.includes(b.id)) { if (S.coins < b.p) { toast('Not enough coins yet.'); return; } S.coins -= b.p; aq.ownBg.push(b.id); FX.play('coin'); }
    aq.bg = b.id; aqChanged();
  },
  'aq-decor': a => {
    const d = DEC[a.dataset.id], aq = S.aq;
    if (!aq.ownDecor.includes(d.id)) { if (S.coins < d.p) { toast('Not enough coins yet.'); return; } S.coins -= d.p; aq.ownDecor.push(d.id); FX.play('coin'); if (aq.decor.length < 6) aq.decor.push(d.id); }
    else if (aq.decor.includes(d.id)) aq.decor = aq.decor.filter(x => x !== d.id);
    else if (aq.decor.length >= 6) { toast('The tank holds 6 decorations. Remove one first.'); return; }
    else aq.decor.push(d.id);
    aqChanged();
  }
};
document.addEventListener('click', e => {
  const a = e.target.closest('[data-act]');
  if (!a || a.disabled) return;
  const fn = ACT[a.dataset.act]; if (fn) fn(a, e);
});
document.addEventListener('input', e => {
  const t = e.target;
  if (t.id === 'setvol') { S.set = Object.assign({}, setOf(), { vol: +t.value }); persist(); return; }
  const f = t.dataset && t.dataset.flt; if (!f) return;
  const [k, p] = f.split('.'); FLT[k][p] = t.value; MORE[k] = false;
  if (k === 'bag') { if (tab === 'market') renderBag('#shopView', storeSeg()); else renderBag(); } else if (k === 'mkt') renderMarketplace(); else renderMarket();
});
document.addEventListener('change', e => { if (e.target.id === 'setvol') FX.play('catch'); });
document.addEventListener('visibilitychange', () => { if (document.hidden && S) DB.saveNow(S); });

/* ---------- fishing ---------- */
let phase = 'idle', castAt = 0, biteAt = 0, hookBy = 0, cur = null, reel = null, last = 0, status = '', castBait = null;
function setStatus(h) { $('#status').innerHTML = h ? '<span>' + h + '</span>' : ''; }
function renderFish() { renderChips(); renderBaitRow(); updateFishUI(); renderToday(); }
function renderChips() {
  $('#locChips').innerHTML = LOCS.map(L => {
    const ok = S.boat >= L.boat;
    return '<button type="button" class="chip' + (S.loc === L.id ? ' on' : '') + '" data-act="loc" data-id="' + L.id + '"' + (ok ? '' : ' disabled') + '>' + esc(L.n) + (ok ? '' : ' (needs ' + esc(BOATS[L.boat].n) + ')') + '</button>';
  }).join('');
}
function renderBaitRow() {
  const owned = BAITS.filter(b => (S.bait[b.id] || 0) > 0);
  $('#baitRow').innerHTML = '<button type="button" class="chip' + (S.baitEq === 'none' ? ' on' : '') + '" data-act="bait" data-id="none">No bait</button>' +
    owned.map(b => '<button type="button" class="chip' + (S.baitEq === b.id ? ' on' : '') + '" data-act="bait" data-id="' + b.id + '">' + esc(b.n) + ' x' + S.bait[b.id] + '</button>').join('') +
    (owned.length ? '' : '<span class="hint" style="align-self:center;white-space:nowrap">Buy bait at the Fishing Store (Town)</span>');
}
function updateFishUI() {
  const b = $('#mainbtn'); b.className = 'btn primary'; $('#reelbox').hidden = phase !== 'reeling';
  if (phase === 'idle') { b.textContent = 'Cast line'; if (!status) setStatus('Cast into <b>' + esc(curLoc().n) + '</b> and wait for a bite.'); else setStatus(status); $('#hint').textContent = curRod().n + ' · Bag ' + S.bag.length + '/' + curBoat().cap + ' · ' + (curLoc().id === 'deep' ? 'Always night' : skyNow().label); }
  else if (phase === 'waiting') { b.textContent = 'Reel in'; setStatus('Waiting for a bite...'); $('#hint').textContent = 'Tap Reel in to pull the line back early.'; }
  else if (phase === 'bite') { b.textContent = 'HOOK IT!'; b.className = 'btn primary bite'; setStatus('<b>Bite!</b> Tap now.'); }
  else if (phase === 'reeling') { b.textContent = 'Reel!'; setStatus('Tap Reel when the white bar is over the green zone.'); $('#hint').textContent = 'Fill the catch meter before you slip ' + reel.maxSlips + ' times.'; }
  else if (phase === 'result') { b.textContent = '...'; }
}
function setPhase(p) { phase = p; if (tab === 'fish') updateFishUI(); }
function say(h) { status = h; setStatus(h); }
function abortCast(msg) {
  if (castBait) { S.bait[castBait.id] = (S.bait[castBait.id] || 0) + 1; S.st.baitUsed--; castBait = null; persist(); }
  status = msg || ''; phase = 'idle';
}
function mainAction() {
  if (!S || $('#game').hidden) return;
  if (phase === 'idle') {
    castBait = null; const eq = S.baitEq;
    if (eq !== 'none' && (S.bait[eq] || 0) > 0) {
      S.bait[eq]--; S.st.baitUsed++; qEv('bait', 1); castBait = BAITS.filter(b => b.id === eq)[0];
      if (S.bait[eq] <= 0) S.baitEq = 'none';
      persist(); renderBaitRow();
    }
    status = ''; castAt = performance.now();
    biteAt = castAt + (1600 + Math.random() * 3600) / (curRod().speed * speedMul() * (castBait ? castBait.speed : 1));
    FX.play('cast'); FX.buzz(15);
    setPhase('waiting');
  } else if (phase === 'waiting') { abortCast('You reeled in early. Nothing on the line.'); setPhase('idle'); renderBaitRow(); }
  else if (phase === 'bite') startReel();
  else if (phase === 'reeling') tapReel();
}
$('#mainbtn').addEventListener('pointerdown', e => { e.preventDefault(); mainAction(); });
$('#mainbtn').addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); mainAction(); } });
document.addEventListener('keydown', e => {
  if (e.code === 'Space' && S && !$('#game').hidden && tab === 'fish' && $('#sheet').hidden && $('#modal').hidden && $('#pv').hidden && document.activeElement === document.body) { e.preventDefault(); mainAction(); }
});

function pickFish() {
  const f = pickBase();
  if (f && !f.ev && !f.alb && FISH[f.id + '_a']) {
    const luck = curRod().luck + luckBonus() + (castBait ? castBait.luck : 0);
    if (Math.random() < Math.min(.01, ALB_CHANCE * (1 + luck * .5))) return FISH[f.id + '_a'];
  }
  return f;
}
function pickBase() {
  const L = curLoc(), luck = curRod().luck + luckBonus() + (castBait ? castBait.luck : 0), base = [60, 28, 10, 2, .12], cnt = [0, 0, 0, 0, 0];
  if (eventNow() && Math.random() < .07) return Math.random() < .08 ? FISH.ev1 : FISH.ev0;
  const sk = L.id === 'deep' ? { ph: 'night', wx: 'clear' } : skyNow();
  L.fish.forEach(f => { cnt[f.r]++; });
  const w = L.fish.map(f => base[f.r] * (1 + luck * f.r) * (f.r === 4 && castBait ? castBait.myth : 1) / cnt[f.r] * (WHEN[f.id] ? (whenOk(f, sk) ? 2.5 : .12) : 1));
  let x = Math.random() * w.reduce((a, b) => a + b, 0);
  for (let i = 0; i < w.length; i++) { x -= w[i]; if (x <= 0) return L.fish[i]; }
  return L.fish[0];
}
function startReel() {
  const r = cur.r, zw = (curRod().zone + zoneBonus()) * (1 - .1 * r);
  reel = { need: 3 + r, hits: 0, slips: 0, maxSlips: r === 4 ? 4 : 3, pos: 0, dir: 1, speed: .9 + .3 * r, zw, zc: 0 };
  newZone(); $('#hits').textContent = '0/' + reel.need; $('#slips').textContent = '0/' + reel.maxSlips;
  setPhase('reeling');
}
function newZone() { const m = reel.zw / 2 + .04; reel.zc = rnd(m, 1 - m); }
function flash(c) { const b = $('#bar'); b.classList.remove('hit', 'miss'); void b.offsetWidth; b.classList.add(c); setTimeout(() => b.classList.remove(c), 180); }
function tapReel() {
  if (Math.abs(reel.pos - reel.zc) <= reel.zw / 2) {
    reel.hits++; flash('hit'); FX.play('hit'); reel.speed *= 1.05; $('#hits').textContent = reel.hits + '/' + reel.need;
    if (reel.hits >= reel.need) { landed(); return; }
    newZone();
  } else {
    reel.slips++; flash('miss'); $('#slips').textContent = reel.slips + '/' + reel.maxSlips;
    FX.play('miss'); FX.buzz(40);
    if (reel.slips >= reel.maxSlips) { FX.play('escape'); const n = cur.name; cur = null; castBait = null; status = ''; say('The ' + esc(n) + ' got away.'); setPhase('idle'); }
  }
}
function landed() {
  const d = cur, ratio = (Math.random() + Math.random()) / 2, size = Math.round((d.min + (d.max - d.min) * ratio) * 10) / 10, value = Math.round(d.base * (.6 + .8 * ratio) * valueMul());
  const b = S.book[d.id], badges = [];
  if (!b) { S.book[d.id] = { n: 1, best: size, first: Date.now() }; badges.push('New species'); }
  else { b.n++; if (size > b.best) { b.best = size; badges.push('New record'); } }
  if (d.r >= 3) badges.push(RN[d.r] + '!');
  if (d.alb) { try { FX.play('ach'); FX.buzz([60, 40, 60]); } catch (e) {} }
  S.st.caught++; castBait = null;
  { const sk = curLoc().id === 'deep' ? { ph: 'night', wx: 'clear' } : skyNow(); if (sk.ph === 'night') S.st.night++; if (sk.wx === 'rain') S.st.rain++; if (d.ev) { S.st.event++; badges.push('Festival!'); } }
  if (S.q) { if (!S.q.locs.includes(S.loc)) S.q.locs.push(S.loc); qEv('catch', 1); if (d.r >= 2) qEv('rare', 1); qEv('big', size); qEv('loc', 0); }
  addRP(1 + (badges.includes('New species') ? 20 : 0) + (badges.includes('New record') ? 10 : 0) + ({ 2: 5, 3: 15, 4: 40, 5: 300 }[d.r] || 0));
  contestEntry(d, size); crewBump();
  { const bp = bobberPos(); splash(bp[0], bp[1] + 14, 14); }
  FX.play('splash'); FX.play(d.r >= 3 ? 'rare' : 'catch'); FX.buzz(d.r >= 3 ? [40, 40, 90] : 30);
  cur = { d, size, value }; checkAch(); persist();
  $('#shfish').innerHTML = fishPic(d);
  $('#shbadges').innerHTML = badges.map(t => '<span class="badge">' + esc(t) + '</span>').join('');
  $('#shn').textContent = d.name;
  $('#shinfo').innerHTML = '<span class="pill r' + d.r + '">' + RN[d.r] + '</span> &nbsp;' + fmtSize(size);
  $('#sell').innerHTML = 'Sell ' + coinsHTML(value);
  const full = S.bag.length >= bagCap();
  $('#keep').textContent = full ? 'Bag full ' + S.bag.length + '/' + bagCap() : 'Keep in bag'; $('#keep').disabled = full;
  { const sb = $('#shareBtn'); sb.hidden = !ONLINE; sb.disabled = false; sb.textContent = 'Share on the Feed'; }
  $('#sheet').hidden = false; setPhase('result'); renderHead(); $('#sell').focus();
}
function closeSheet(msg) { $('#sheet').hidden = true; status = ''; say(msg); cur = null; setPhase('idle'); renderAll(); }
$('#sell').onclick = () => askConfirm('Sell the ' + cur.d.name + '?', fmtSize(cur.size) + ' for ' + cur.value.toLocaleString() + ' coins.', 'Sell it', () => { if (!cur) return; FX.play('coin'); S.coins += cur.value; S.st.earned += cur.value; qEv('sell', 1); qEv('earn', cur.value); const n = cur.d.name, v = cur.value; checkAch(); persist(); closeSheet('Sold the ' + esc(n) + ' for <b>' + v.toLocaleString() + '</b> coins.'); }, 'ok');
$('#keep').onclick = () => {
  if (S.bag.length >= bagCap()) return;
  S.bag.push({ fid: cur.d.id, size: cur.size, value: cur.value }); const n = cur.d.name; persist(); closeSheet('Kept the ' + esc(n) + '. Sell it or auction it from your Bag.');
};

/* ---------- scene ---------- */
const cv = $('#scene'), ctx = cv.getContext('2d'); let dpr = 1;
function resize() { if (!cv.clientWidth) return; dpr = Math.min(2, window.devicePixelRatio || 1); cv.width = Math.round(cv.clientWidth * dpr); cv.height = Math.round(cv.clientHeight * dpr); }
window.addEventListener('resize', resize);
const lerp = (a, b, k) => a + (b - a) * k;
const mixc = (a, b, k) => { const p = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)); const x = p(a), y = p(b); return 'rgb(' + x.map((v, i) => Math.round(v + (y[i] - v) * k)).join(',') + ')'; };
const INK = '#26304f';
function star4(c, x, y, r) { c.beginPath(); c.moveTo(x, y - r); c.quadraticCurveTo(x, y, x + r, y); c.quadraticCurveTo(x, y, x, y + r); c.quadraticCurveTo(x, y, x - r, y); c.quadraticCurveTo(x, y, x, y - r); c.fill(); }
function cloud(c, x, y, s, shade, fill) {
  c.fillStyle = shade; c.beginPath(); c.ellipse(x, y + 5 * s, 34 * s, 9 * s, 0, 0, 7); c.fill();
  c.fillStyle = fill || '#fff'; c.beginPath(); c.ellipse(x, y + 2 * s, 34 * s, 9 * s, 0, 0, 7); c.arc(x - 12 * s, y - 4 * s, 13 * s, 0, 7); c.arc(x + 8 * s, y - 8 * s, 16 * s, 0, 7); c.arc(x + 22 * s, y - 1 * s, 10 * s, 0, 7); c.fill();
}
function hills(c, w, base, amp, seed, col, t, drift) {
  c.fillStyle = col; c.beginPath(); c.moveTo(0, base);
  for (let x = 0; x <= w + 6; x += 6) c.lineTo(x, base - amp * (.55 + .45 * Math.sin(x / 47 + seed) * Math.cos(x / 83 + seed * 2)) - amp * .25 * Math.sin(x / 19 + seed));
  c.lineTo(w, base + 2); c.lineTo(0, base + 2); c.fill();
}
/* ---------- anime-style scenery helpers ---------- */
function peaks(c, w, base, amp, seed, body, light, snow) {
  const pts = []; for (let x = -10; x <= w + 40; x += 58) pts.push([x + Math.sin(x * .03 + seed) * 14, base - amp * (.6 + .4 * Math.sin(x / 71 + seed * 2)) - ((x / 58 | 0) % 2) * amp * .3]);
  c.fillStyle = body; c.beginPath(); c.moveTo(-10, base + 2);
  pts.forEach(q => { c.lineTo(q[0] - 38, base - (base - q[1]) * .35); c.lineTo(q[0], q[1]); c.lineTo(q[0] + 38, base - (base - q[1]) * .35); }); c.lineTo(w + 40, base + 2); c.closePath(); c.fill();
  c.fillStyle = light; pts.forEach(q => { c.beginPath(); c.moveTo(q[0], q[1]); c.lineTo(q[0] + 38, base - (base - q[1]) * .35); c.lineTo(q[0] + 8, base - (base - q[1]) * .12); c.closePath(); c.fill(); });
  if (snow) { c.fillStyle = snow; pts.forEach(q => { if (base - q[1] > amp * .75) { const d = (base - q[1]) * .22; c.beginPath(); c.moveTo(q[0], q[1]); c.lineTo(q[0] + d * 1.1, q[1] + d); c.lineTo(q[0] + d * .3, q[1] + d * .7); c.lineTo(q[0] - d * .3, q[1] + d * 1.1); c.lineTo(q[0] - d * 1.1, q[1] + d); c.closePath(); c.fill(); } }); }
}
/* ---------- a different backdrop for every map ---------- */
function backdrop(c, w, H, L, t, night, dusk) {
  const sh = col => night ? mixc(col, '#0b1033', .6) : dusk ? mixc(col, '#6a3a7a', .3) : col, K = Math.max(.8, Math.min(1.4, H / 100));
  const ridge = (base, amp, seed, col, step) => { c.fillStyle = col; c.beginPath(); c.moveTo(-2, H + 2); for (let x = -2; x <= w + step; x += step) c.lineTo(x, base - amp * (.5 + .5 * Math.sin(x / 60 + seed) * Math.cos(x / 110 + seed * 1.7))); c.lineTo(w + 2, H + 2); c.closePath(); c.fill(); };
  const pine = (x, y, s, col) => { c.fillStyle = col; for (let i = 0; i < 3; i++) { const yy = y - i * 8 * s, ww = (13 - i * 3) * s; c.beginPath(); c.moveTo(x, yy - 14 * s); c.lineTo(x + ww, yy); c.lineTo(x - ww, yy); c.fill(); } c.fillRect(x - 1.5 * s, y, 3 * s, 5 * s); };
  const bush = (x, y, s, col, hi) => { c.fillStyle = sh('#5a4028'); c.fillRect(x - 1.6 * s, y - 9 * s, 3.2 * s, 10 * s); c.fillStyle = col; c.beginPath(); c.arc(x, y - 15 * s, 10 * s, 0, 7); c.arc(x - 7 * s, y - 10 * s, 7 * s, 0, 7); c.arc(x + 7 * s, y - 10 * s, 7 * s, 0, 7); c.fill(); c.fillStyle = hi; c.beginPath(); c.arc(x - 3 * s, y - 18 * s, 5 * s, 0, 7); c.fill(); };
  const palm = (x, y, s, lean) => {
    const tx = x + lean * 11 * s, ty = y - 36 * s; c.strokeStyle = sh('#7a5a3a'); c.lineWidth = 3.4 * s; c.lineCap = 'round'; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + lean * 2 * s, y - 20 * s, tx, ty); c.stroke();
    c.strokeStyle = sh('#2f9a58'); c.lineWidth = 2.6 * s; for (let i = 0; i < 6; i++) { const a = -Math.PI / 2 + (i - 2.5) * .62, sw = Math.sin(t / 700 + i + x) * 3; c.beginPath(); c.moveTo(tx, ty); c.quadraticCurveTo(tx + Math.cos(a) * 14 * s, ty + Math.sin(a) * 14 * s - 5 * s, tx + Math.cos(a) * 24 * s + sw, ty + Math.sin(a) * 18 * s + 10 * s); c.stroke(); }
    c.fillStyle = sh('#6b4a2a'); c.beginPath(); c.arc(tx - 2 * s, ty + 3 * s, 2.3 * s, 0, 7); c.arc(tx + 2.5 * s, ty + 4 * s, 2.3 * s, 0, 7); c.fill();
  };
  const mist = col => { const g = c.createLinearGradient(0, H - 26, 0, H + 2); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(1, col); c.fillStyle = g; c.fillRect(0, H - 26, w, 28); };
  if (L.id === 'pond') {
    ridge(H - 22 * K, 20 * K, 1.2, sh('#a6d6bd'), 8); ridge(H - 10 * K, 15 * K, 3.4, sh('#78bf98'), 8);
    const px = w * .56, py = H - 24 * K; c.fillStyle = sh('#b9432f'); c.fillRect(px - 6 * K, py - 14 * K, 12 * K, 14 * K); c.fillStyle = sh('#6e3a52');
    [[0, 17, 15], [1, 12, 11], [2, 8, 7]].forEach(r => { const yy = py - 8 * K - r[0] * 11 * K; c.beginPath(); c.moveTo(px - r[1] * K, yy); c.quadraticCurveTo(px, yy - 4 * K, px + r[1] * K, yy); c.lineTo(px + (r[1] - 3) * K, yy - 3 * K); c.lineTo(px - (r[1] - 3) * K, yy - 3 * K); c.fill(); });
    [.07, .46, .62, .93].forEach((f, i) => bush(w * f, H - 1, .75 * K * (i % 2 ? .9 : 1.1), sh(i % 2 ? '#4aa86a' : '#3b9a5e'), sh('#7ad394')));
    const wx0 = w * .17; c.strokeStyle = sh('#5a4028'); c.lineWidth = 3 * K; c.beginPath(); c.moveTo(wx0, H); c.quadraticCurveTo(wx0 + 2, H - 22 * K, wx0 + 6 * K, H - 36 * K); c.stroke();
    c.strokeStyle = sh('#6cc07f'); c.lineWidth = 1.6; for (let i = 0; i < 11; i++) { const sx2 = wx0 + 6 * K + (i - 5) * 3.2 * K, sw = Math.sin(t / 900 + i) * 2.2; c.beginPath(); c.moveTo(wx0 + 6 * K, H - 36 * K); c.quadraticCurveTo(sx2 + sw, H - 32 * K, sx2 + sw * 1.5, H - (10 + (i % 3) * 5) * K); c.stroke(); }
    mist('rgba(235,255,245,.45)');
  } else if (L.id === 'river') {
    peaks(c, w, H - 4, 54 * K, 5.1, sh('#7d9cb4'), 'rgba(255,255,255,.2)', night ? null : 'rgba(255,255,255,.85)');
    ridge(H - 12 * K, 24 * K, 2, sh('#3f7a5c'), 6);
    const cx = w * .56; c.fillStyle = sh('#5b6f7c'); c.beginPath(); c.moveTo(cx - 34 * K, H + 2); c.lineTo(cx - 26 * K, H - 50 * K); c.lineTo(cx + 22 * K, H - 56 * K); c.lineTo(cx + 36 * K, H + 2); c.fill();
    c.fillStyle = 'rgba(0,0,0,.14)'; c.beginPath(); c.moveTo(cx + 8 * K, H - 55 * K); c.lineTo(cx + 22 * K, H - 56 * K); c.lineTo(cx + 36 * K, H + 2); c.lineTo(cx + 10 * K, H + 2); c.fill();
    const fx = cx - 4 * K; c.fillStyle = 'rgba(235,248,255,.9)'; c.fillRect(fx - 4 * K, H - 50 * K, 8 * K, 50 * K);
    c.strokeStyle = 'rgba(255,255,255,.8)'; c.lineWidth = 1.4; c.setLineDash([6, 5]); c.lineDashOffset = -t / 40; [-2, 0, 2].forEach(o => { c.beginPath(); c.moveTo(fx + o * K, H - 50 * K); c.lineTo(fx + o * K, H); c.stroke(); }); c.setLineDash([]); c.lineDashOffset = 0;
    c.fillStyle = 'rgba(255,255,255,.5)'; c.beginPath(); c.ellipse(fx, H - 1, 16 * K + Math.sin(t / 400) * 2, 5 * K, 0, 0, 7); c.fill();
    for (let x = 6; x < w; x += 15 + (x * 7 % 9)) { if (Math.abs(x - cx) < 38 * K) continue; pine(x, H - 1 - (x * 13 % 7), (.7 + (x * 5 % 5) / 12) * K, sh(x % 2 ? '#2e6a4c' : '#2a5f45')); }
    mist('rgba(225,240,250,.5)');
  } else if (L.id === 'lake') {
    ridge(H - 20 * K, 18 * K, .6, sh('#e0a28a'), 8);
    const vx = w * .52; c.fillStyle = sh('#7a4f6e'); c.beginPath(); c.moveTo(vx - 62 * K, H + 2); c.lineTo(vx - 12 * K, H - 66 * K); c.lineTo(vx + 12 * K, H - 66 * K); c.lineTo(vx + 62 * K, H + 2); c.fill();
    c.fillStyle = 'rgba(255,255,255,.14)'; c.beginPath(); c.moveTo(vx + 12 * K, H - 66 * K); c.lineTo(vx + 62 * K, H + 2); c.lineTo(vx + 26 * K, H + 2); c.fill();
    const gl = c.createRadialGradient(vx, H - 66 * K, 1, vx, H - 66 * K, 20 * K); gl.addColorStop(0, 'rgba(255,170,70,.9)'); gl.addColorStop(1, 'rgba(255,120,40,0)'); c.fillStyle = gl; c.fillRect(vx - 24 * K, H - 90 * K, 48 * K, 48 * K);
    c.fillStyle = 'rgba(120,100,120,.45)'; for (let i = 0; i < 4; i++) { const k = ((t / 2600 + i / 4) % 1); c.globalAlpha = (1 - k) * .6; c.beginPath(); c.arc(vx + k * 30 * K + Math.sin(k * 6 + i) * 4, H - 70 * K - k * 38 * K, (5 + k * 10) * K, 0, 7); c.fill(); } c.globalAlpha = 1;
    ridge(H - 8 * K, 14 * K, 4.4, sh('#a05a52'), 8);
    const lx = w * .83, ly = H - 16 * K; c.fillStyle = sh('#59405a'); c.beginPath(); c.moveTo(lx - 26 * K, H + 2); c.quadraticCurveTo(lx - 10 * K, ly - 4 * K, lx, ly); c.quadraticCurveTo(lx + 14 * K, ly - 2 * K, lx + 28 * K, H + 2); c.fill();
    c.fillStyle = sh('#f4efe6'); c.beginPath(); c.moveTo(lx - 6 * K, ly); c.lineTo(lx + 6 * K, ly); c.lineTo(lx + 4 * K, ly - 34 * K); c.lineTo(lx - 4 * K, ly - 34 * K); c.fill();
    c.fillStyle = sh('#d6453b'); [[10, 20], [24, 34]].forEach(b => { c.beginPath(); c.moveTo(lx - (6 - b[0] / 12) * K, ly - b[0] * K); c.lineTo(lx + (6 - b[0] / 12) * K, ly - b[0] * K); c.lineTo(lx + (6 - b[1] / 12) * K, ly - (b[1] - 4) * K); c.lineTo(lx - (6 - b[1] / 12) * K, ly - (b[1] - 4) * K); c.fill(); });
    c.fillStyle = sh('#3a3350'); c.fillRect(lx - 5 * K, ly - 41 * K, 10 * K, 7 * K); c.beginPath(); c.moveTo(lx - 6 * K, ly - 41 * K); c.lineTo(lx, ly - 48 * K); c.lineTo(lx + 6 * K, ly - 41 * K); c.fill();
    c.fillStyle = night ? 'rgba(255,240,170,1)' : 'rgba(255,230,140,.9)'; c.fillRect(lx - 3 * K, ly - 40 * K, 6 * K, 5 * K);
    if (night) { const a = t / 1400; c.fillStyle = 'rgba(255,240,170,.22)'; c.beginPath(); c.moveTo(lx, ly - 38 * K); c.lineTo(lx + Math.cos(a) * 90, ly - 38 * K - 10 + Math.sin(a) * 10 - 10); c.lineTo(lx + Math.cos(a) * 90, ly - 38 * K + 10 + Math.sin(a) * 10); c.fill(); }
    [[.05, '#e0602f'], [.14, '#c9402a'], [.86, '#f08a2f'], [.95, '#d64d2c']].forEach((o, i) => bush(w * o[0], H - 1, .8 * K, sh(o[1]), sh('#ffc46a')));
    mist('rgba(255,225,200,.4)');
  } else if (L.id === 'reef') {
    ridge(H - 6 * K, 7 * K, 2.2, sh('#cfeee6'), 10);
    const ax = w * .5; c.fillStyle = sh('#6c7f8a'); c.beginPath(); c.moveTo(ax - 38 * K, H + 2); c.quadraticCurveTo(ax - 40 * K, H - 46 * K, ax, H - 50 * K); c.quadraticCurveTo(ax + 40 * K, H - 46 * K, ax + 38 * K, H + 2); c.lineTo(ax + 20 * K, H + 2); c.quadraticCurveTo(ax + 20 * K, H - 24 * K, ax, H - 26 * K); c.quadraticCurveTo(ax - 20 * K, H - 24 * K, ax - 20 * K, H + 2); c.closePath(); c.fill();
    c.fillStyle = 'rgba(255,255,255,.18)'; c.beginPath(); c.moveTo(ax - 30 * K, H - 28 * K); c.quadraticCurveTo(ax - 28 * K, H - 44 * K, ax, H - 47 * K); c.lineTo(ax, H - 40 * K); c.quadraticCurveTo(ax - 22 * K, H - 36 * K, ax - 26 * K, H - 20 * K); c.fill();
    const ix = w * .82; c.fillStyle = sh('#f2dfa8'); c.beginPath(); c.ellipse(ix, H, 74 * K, 13 * K, 0, Math.PI, 0); c.fill(); c.fillStyle = sh('#e3c98a'); c.beginPath(); c.ellipse(ix + 14 * K, H, 50 * K, 7 * K, 0, Math.PI, 0); c.fill();
    palm(ix - 20 * K, H - 8 * K, .95 * K, -1); palm(ix + 12 * K, H - 9 * K, 1.2 * K, 1); palm(ix + 40 * K, H - 4 * K, .7 * K, .6);
    mist('rgba(220,255,250,.5)');
  } else {
    const A = ['rgba(90,255,190,', 'rgba(150,120,255,', 'rgba(90,220,255,'];
    A.forEach((col, i) => { const g = c.createLinearGradient(0, 10, 0, H - 10); g.addColorStop(0, col + '0)'); g.addColorStop(.5, col + (.28 - i * .05) + ')'); g.addColorStop(1, col + '0)'); c.fillStyle = g; c.beginPath(); c.moveTo(0, 20 + i * 12);
      for (let x = 0; x <= w; x += 10) c.lineTo(x, 22 + i * 12 + Math.sin(x / 70 + t / 1500 + i * 2) * 14); for (let x = w; x >= 0; x -= 10) c.lineTo(x, 58 + i * 12 + Math.sin(x / 55 + t / 1300 + i) * 18); c.closePath(); c.fill(); });
    c.fillStyle = sh('#1c2646'); c.beginPath(); c.moveTo(-2, H + 2); for (let x = 0; x <= w + 30; x += 30) { const hh = (18 + ((x * 31) % 37)) * K; c.lineTo(x - 8, H - hh * .35); c.lineTo(x, H - hh * 1.5); c.lineTo(x + 9, H - hh * .4); } c.lineTo(w + 2, H + 2); c.closePath(); c.fill();
    c.fillStyle = '#10182f'; [[.12, 30], [.16, 22], [.52, 36], [.56, 26], [.86, 28]].forEach(p => { c.fillRect(w * p[0], H - p[1] * K, 5 * K, p[1] * K); c.fillRect(w * p[0] - 2 * K, H - p[1] * K - 3 * K, 9 * K, 3 * K); });
    c.fillStyle = 'rgba(130,255,230,.55)'; for (let i = 0; i < 6; i++) { const a = .5 + .5 * Math.sin(t / 500 + i * 1.3); c.globalAlpha = a; c.beginPath(); c.arc((i * 71 + 30) % w, H - 6 - (i * 13) % 20, 1.6, 0, 7); c.fill(); } c.globalAlpha = 1;
  }
}
function birds(c, w, H, t) {
  c.strokeStyle = 'rgba(38,48,79,.7)'; c.lineWidth = 1.6; c.lineCap = 'round';
  for (let i = 0; i < 4; i++) { const x = ((t / 1000 * (22 + i * 4) + i * 70) % (w + 80)) - 40, y = 28 + i * 11 + Math.sin(t / 700 + i) * 4, f = Math.sin(t / 120 + i * 2) * 3.5;
    c.beginPath(); c.moveTo(x - 7, y + f); c.quadraticCurveTo(x - 3, y - 3, x, y); c.quadraticCurveTo(x + 3, y - 3, x + 7, y + f); c.stroke(); }
}
function foreground(c, w, h, L, t) {
  const sway = k => Math.sin(t / 900 + k) * 3;
  if (L.id === 'pond' || L.id === 'river') {
    c.lineCap = 'round';
    [[14, 26], [26, 38], [40, 22], [w - 16, 30], [w - 30, 42], [w - 46, 24]].forEach((r, i) => {
      const x = r[0], hh = r[1] + 14; c.strokeStyle = i % 2 ? '#2f7a55' : '#3f9a6a'; c.lineWidth = 3.2;
      c.beginPath(); c.moveTo(x, h + 2); c.quadraticCurveTo(x + sway(i) * 1.4, h - hh * .5, x + sway(i) * 2.4, h - hh); c.stroke();
      if (i % 3 === 1) { c.fillStyle = '#7a4a2e'; c.beginPath(); c.ellipse(x + sway(i) * 2.4, h - hh - 5, 3.2, 8, 0, 0, 7); c.fill(); }
    });
    [[w * .56, h - 14, 15], [w * .66, h - 8, 11], [w * .9, h - 20, 12]].forEach((l, i) => {
      c.fillStyle = 'rgba(70,170,110,.95)'; c.beginPath(); c.ellipse(l[0], l[1] + Math.sin(t / 700 + i) * 1, l[2], l[2] * .32, 0, 0, 7); c.fill();
      c.strokeStyle = 'rgba(255,255,255,.35)'; c.lineWidth = 1.2; c.stroke();
      if (i === 0) { c.fillStyle = '#ffd0e4'; c.beginPath(); c.arc(l[0] + 2, l[1] - 4, 4, 0, 7); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.arc(l[0] + 2, l[1] - 4, 1.6, 0, 7); c.fill(); }
    });
  } else if (L.id === 'reef') {
    [[10, '#ff7aa8'], [34, '#ffb25a'], [w - 14, '#c77dff'], [w - 40, '#ff7aa8']].forEach((o, i) => {
      c.fillStyle = o[1]; for (let k = 0; k < 4; k++) { const x = o[0] + (k - 1.5) * 7, y = h - 8 - (k % 2) * 9; c.beginPath(); c.ellipse(x + sway(i + k) * .5, y - 6, 4, 12 + (k % 2) * 4, 0, 0, 7); c.fill(); }
      c.fillStyle = 'rgba(255,255,255,.5)'; c.beginPath(); c.arc(o[0], h - 22, 2, 0, 7); c.fill();
    });
  } else if (L.id === 'lake') {
    c.fillStyle = '#2c3d5a'; c.beginPath(); c.moveTo(w, h); c.lineTo(w, h - 34); c.quadraticCurveTo(w - 30, h - 30, w - 60, h); c.fill();
    c.fillStyle = '#25324d'; c.beginPath(); c.moveTo(0, h); c.lineTo(0, h - 22); c.quadraticCurveTo(24, h - 22, 44, h); c.fill();
    c.fillStyle = 'rgba(255,200,120,.9)'; for (let i = 0; i < 6; i++) { const a = .5 + .5 * Math.sin(t / 420 + i * 1.7); c.globalAlpha = a; c.beginPath(); c.arc((i * 61 + t * .01) % w, h - 30 - (i * 17) % 50, 1.6 + a, 0, 7); c.fill(); } c.globalAlpha = 1;
  } else {
    for (let i = 0; i < 3; i++) { const x = (i * 97 + 60 + t * .008 * (1 + i * .4)) % (w + 40) - 20, y = h * .55 + Math.sin(t / 900 + i * 2) * 14 + i * 12, g = c.createRadialGradient(x, y, 1, x, y, 26 + i * 4);
      g.addColorStop(0, 'rgba(120,255,235,.6)'); g.addColorStop(1, 'rgba(120,255,235,0)'); c.fillStyle = g; c.fillRect(x - 40, y - 40, 80, 80);
      c.fillStyle = 'rgba(190,255,245,.7)'; c.beginPath(); c.ellipse(x, y, 7, 5, 0, Math.PI, 0); c.fill();
      c.strokeStyle = 'rgba(190,255,245,.5)'; c.lineWidth = 1.2; for (let k = -2; k <= 2; k++) { c.beginPath(); c.moveTo(x + k * 2.6, y); c.quadraticCurveTo(x + k * 3 + Math.sin(t / 300 + k) * 2, y + 8, x + k * 2.2, y + 16); c.stroke(); } }
  }
}
function petals(c, w, h, L, t) {
  const col = L.id === 'pond' ? '#ffc2d9' : L.id === 'river' ? '#f6d86a' : L.id === 'lake' ? '#ffb877' : L.id === 'reef' ? '#fff' : '#9ff';
  for (let i = 0; i < 9; i++) {
    const sp = .02 + (i % 3) * .008, x = ((i * 113 - t * sp * 2.2) % (w + 40) + w + 40) % (w + 40) - 20, y = (i * 53 + t * sp * 1.6) % (h * .85) + Math.sin(t / 500 + i) * 8, r = t / 260 + i;
    c.save(); c.translate(x, y); c.rotate(r); c.scale(1, .55 + .45 * Math.sin(r * 1.3)); c.globalAlpha = .85; c.fillStyle = col;
    c.beginPath(); c.moveTo(0, -4); c.quadraticCurveTo(4.5, -1, 0, 4.5); c.quadraticCurveTo(-4.5, -1, 0, -4); c.fill(); c.restore();
  } c.globalAlpha = 1;
}
/* ---------- splashes, rain, jumping fish ---------- */
let SPL = [], RINGS = [], TRL = [], JMP = null, nextJmp = 2500, lastDraw = 0;
const bobberPos = () => { const w = cv.clientWidth, h = cv.clientHeight, H = Math.round(h * .46); return [w * .74, H + (h - H) * .38]; };
function splash(x, y, n) {
  for (let i = 0; i < n; i++) SPL.push({ x: x + (Math.random() - .5) * 8, y, vx: (Math.random() - .5) * 70, vy: -50 - Math.random() * 90, life: .7 + Math.random() * .4, r: 1.4 + Math.random() * 1.8 });
  RINGS.push({ x, y, t0: lastDraw });
}
function drawSplash(c, dt, t, surf) {
  SPL = SPL.filter(p => p.life > 0);
  SPL.forEach(p => { p.vy += 280 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; c.globalAlpha = Math.max(0, Math.min(1, p.life * 1.6)); c.fillStyle = '#fff'; c.beginPath(); c.arc(p.x, p.y, p.r, 0, 7); c.fill(); });
  c.globalAlpha = 1; c.strokeStyle = '#fff'; c.lineWidth = 1.6;
  RINGS = RINGS.filter(r => t - r.t0 < 900);
  RINGS.forEach(r => { const k = (t - r.t0) / 900; c.globalAlpha = (1 - k) * .8; c.beginPath(); c.ellipse(r.x, r.y + 3, 6 + k * 26, 2 + k * 7, 0, 0, 7); c.stroke(); });
  c.globalAlpha = 1;
}
function drawJump(c, w, h, H, t, L) {
  if (!JMP && t > nextJmp && phase !== 'reeling') {
    const f = L.fish[Math.floor(Math.random() * 4)], dir = Math.random() < .5 ? 1 : -1, x = rnd(w * .42, w * .9);
    JMP = { t0: t, dur: 1150, x: x - dir * 45, span: 90, dir, hgt: 34 + Math.random() * 26, col: f.col, y0: H + (h - H) * .3 };
    splash(JMP.x, JMP.y0, 7);
  }
  if (!JMP) return;
  const k = (t - JMP.t0) / JMP.dur;
  if (k >= 1) { splash(JMP.x + JMP.dir * JMP.span, JMP.y0, 8); JMP = null; nextJmp = t + 7000 + Math.random() * 9000; return; }
  const x = JMP.x + JMP.dir * JMP.span * k, y = JMP.y0 - 4 * JMP.hgt * k * (1 - k), ang = Math.atan2(-4 * JMP.hgt * (1 - 2 * k), JMP.span * JMP.dir);
  c.save(); c.translate(x, y); c.rotate(JMP.dir > 0 ? ang : ang + Math.PI); c.scale(1, JMP.dir > 0 ? 1 : -1);
  c.fillStyle = JMP.col; c.strokeStyle = INK; c.lineWidth = 1.6; c.beginPath(); c.ellipse(0, 0, 14, 6.5, 0, 0, 7); c.fill(); c.stroke();
  c.beginPath(); c.moveTo(-12, 0); c.lineTo(-22, -7); c.lineTo(-22, 7); c.closePath(); c.fill(); c.stroke();
  c.fillStyle = 'rgba(255,255,255,.4)'; c.beginPath(); c.ellipse(1, -2.5, 9, 2, 0, 0, 7); c.fill();
  c.fillStyle = '#fff'; c.beginPath(); c.arc(8, -1.5, 2.2, 0, 7); c.fill(); c.fillStyle = INK; c.beginPath(); c.arc(8.6, -1.5, 1.1, 0, 7); c.fill();
  c.restore();
}
function drawRain(c, w, h, H, t) {
  c.strokeStyle = 'rgba(225,238,255,.6)'; c.lineWidth = 1.3; c.beginPath();
  for (let i = 0; i < 52; i++) { const x0 = (i * 37.3 + t * .03) % (w + 30), y0 = ((i * 71 + t * (.55 + (i % 3) * .12)) % (h + 40)) - 20; c.moveTo(x0, y0); c.lineTo(x0 - 4, y0 + 13); }
  c.stroke();
  c.lineWidth = 1.2;
  for (let i = 0; i < 9; i++) { const ph = (t / 650 + i * .37) % 1, x = (i * 97 + 30) % w, y = H + 12 + (i * 53) % Math.max(10, h - H - 18); c.globalAlpha = (1 - ph) * .7; c.beginPath(); c.ellipse(x, y, 2 + ph * 9, 1 + ph * 3, 0, 0, 7); c.stroke(); }
  c.globalAlpha = 1;
}
function skyLabel(c, txt) {
  c.font = '800 11px Nunito,sans-serif'; const wd = c.measureText(txt).width + 16;
  c.fillStyle = 'rgba(20,30,70,.45)'; c.beginPath(); if (c.roundRect) c.roundRect(8, 8, wd, 20, 10); else c.rect(8, 8, wd, 20); c.fill();
  c.fillStyle = '#fff'; c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillText(txt, 16, 18.5);
}
function drawTrail(c, dt, px, py, kind, t) {
  if (kind && px != null && Math.random() < .55) TRL.push({ x: px + (Math.random() - .5) * 6, y: py + (Math.random() - .5) * 6, vx: (Math.random() - .5) * 18, vy: -14 - Math.random() * 16, life: 1, k: kind, r: Math.random() * 6 });
  TRL = TRL.filter(p => p.life > 0);
  TRL.forEach(p => {
    p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt * .9; c.globalAlpha = Math.max(0, p.life); c.save(); c.translate(p.x, p.y); c.rotate(p.r + t / 500);
    if (p.k === 'bubble') { c.strokeStyle = '#fff'; c.lineWidth = 1.2; c.beginPath(); c.arc(0, 0, 2.5 + p.life * 2, 0, 7); c.stroke(); }
    else if (p.k === 'star') { c.fillStyle = '#ffe27a'; star4(c, 0, 0, 3 + p.life * 3); }
    else if (p.k === 'heart') { c.fillStyle = '#ff5d8f'; c.beginPath(); c.moveTo(0, 3); c.bezierCurveTo(-6, -2, -3, -6, 0, -2); c.bezierCurveTo(3, -6, 6, -2, 0, 3); c.fill(); }
    else { c.fillStyle = '#ffc2d9'; c.beginPath(); c.ellipse(0, 0, 3.4, 1.8, 0, 0, 7); c.fill(); }
    c.restore();
  });
  c.globalAlpha = 1;
}
function rodFX(c, tx, ty, fx, t, rx, ry) {
  if (!fx) return;
  if (fx === 'rainbow') { c.lineWidth = 3; c.lineCap = 'round'; for (let i = 0; i < 6; i++) { c.strokeStyle = 'hsl(' + ((t / 8 + i * 40) % 360) + ',90%,62%)'; c.beginPath(); c.moveTo(rx + (tx - rx) * i / 6, ry + (ty - ry) * i / 6); c.lineTo(rx + (tx - rx) * (i + 1) / 6, ry + (ty - ry) * (i + 1) / 6); c.stroke(); } return; }
  if (fx === 'spark') { c.fillStyle = '#fff'; const a = .6 + .4 * Math.sin(t / 150); c.globalAlpha = a; star4(c, tx, ty, 5 + a * 3); c.globalAlpha = 1; return; }
  if (fx === 'flame') { for (let i = 0; i < 3; i++) { c.fillStyle = ['#ffd23f', '#ff8a2a', '#ff4d2a'][i]; c.beginPath(); c.ellipse(tx + Math.sin(t / 90 + i) * 1.5, ty - 3 - i * 2 - Math.abs(Math.sin(t / 70 + i)) * 3, 3.6 - i, 6 - i, 0, 0, 7); c.fill(); } return; }
  if (fx === 'aurora') { const g = c.createRadialGradient(tx, ty, 1, tx, ty, 26), hh = (t / 20) % 360; g.addColorStop(0, 'hsla(' + hh + ',95%,70%,.85)'); g.addColorStop(1, 'hsla(' + ((hh + 90) % 360) + ',95%,70%,0)'); c.fillStyle = g; c.fillRect(tx - 28, ty - 28, 56, 56); }
}
function draw(t) {
  const c = ctx, w = cv.clientWidth, h = cv.clientHeight; if (!w) return;
  if (cv.width !== Math.round(w * dpr)) resize();
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  const L = curLoc(), H = Math.round(h * .46), SK = skyNow(), deep = L.id === 'deep', wx = deep ? 'clear' : SK.wx, night = deep || SK.ph === 'night', dusk = !deep && (SK.ph === 'dusk' || SK.ph === 'dawn'), dt = Math.min(.05, Math.max(0, (t - (lastDraw || t)) / 1000)); lastDraw = t;
  /* sky: saturated gradient with a warm glow at the horizon */
  let g = c.createLinearGradient(0, 0, 0, H);
  if (dusk) { g.addColorStop(0, '#4b3fa0'); g.addColorStop(.45, '#b66fb4'); g.addColorStop(.8, '#ff9d73'); g.addColorStop(1, '#ffd08a'); } else { g.addColorStop(0, night ? '#14123f' : mixc(L.sky[0], '#4f86ff', .55)); g.addColorStop(.35, night ? '#2a2766' : mixc(L.sky[0], '#8fb8ff', .3)); g.addColorStop(.72, night ? '#4a3f86' : L.sky[0]); g.addColorStop(1, night ? '#7a5aa8' : mixc(L.sky[1], '#ffc6dc', .62)); }
  c.fillStyle = g; c.fillRect(0, 0, w, H + 2);
  if (wx !== 'clear') { c.fillStyle = wx === 'rain' ? 'rgba(95,110,140,.5)' : 'rgba(225,232,242,.45)'; c.fillRect(0, 0, w, H + 2); }
  /* sun (or moon) with soft rays */
  c.globalAlpha = wx === 'rain' ? .25 : wx === 'fog' ? .5 : 1;
  const sx = w * .8, sy = H * .36;
  const gl = c.createRadialGradient(sx, sy, 4, sx, sy, 70); gl.addColorStop(0, night ? 'rgba(200,210,255,.55)' : 'rgba(255,244,190,.8)'); gl.addColorStop(1, 'rgba(255,244,190,0)');
  c.fillStyle = gl; c.fillRect(sx - 80, sy - 80, 160, 160);
  c.save(); c.translate(sx, sy); c.rotate(t / 9000); c.fillStyle = night ? 'rgba(210,220,255,.16)' : 'rgba(255,255,255,.2)';
  for (let i = 0; i < 8; i++) { c.rotate(Math.PI / 4); c.beginPath(); c.moveTo(0, 0); c.lineTo(80, -9); c.lineTo(80, 9); c.fill(); } c.restore();
  c.strokeStyle = night ? 'rgba(220,230,255,.35)' : 'rgba(255,255,255,.55)'; c.lineWidth = 2; [24, 33].forEach((r, i) => { c.setLineDash(i ? [4, 7] : []); c.beginPath(); c.arc(sx, sy, r + Math.sin(t / 700 + i) * 1.5, 0, 7); c.stroke(); }); c.setLineDash([]);
  c.fillStyle = night ? '#e9eeff' : L.sun; c.strokeStyle = INK; c.lineWidth = 2; c.beginPath(); c.arc(sx, sy, 15, 0, 7); c.fill(); c.stroke();
  if (night) { c.fillStyle = '#2a2766'; c.beginPath(); c.arc(sx + 7, sy - 3, 12.5, 0, 7); c.fill(); }
  c.globalAlpha = 1;
  if (night && wx === 'clear') { c.fillStyle = '#fff'; for (let s = 0; s < 18; s++) { const a = .5 + .5 * Math.sin(t / 400 + s * 1.9); c.globalAlpha = .35 + a * .65; star4(c, (s * 97 + 20) % w, (s * 53 + 8) % (H - 24), 1.5 + (s % 3)); } c.globalAlpha = 1; }
  /* drifting clouds */
  if (!night || wx === 'rain') for (let i = 0, n = wx === 'rain' ? 5 : 3; i < n; i++) { const sp = 6 + i * 3, x = ((t / 1000 * sp + i * w * (wx === 'rain' ? .25 : .4)) % (w + 120)) - 60; cloud(c, x, 24 + i * (wx === 'rain' ? 14 : 22) + (i % 2) * 6, .8 + i * .22, wx === 'rain' ? 'rgba(90,105,135,.6)' : 'rgba(150,190,235,.55)', wx === 'rain' ? '#9aa6ba' : dusk ? '#ffd9d0' : null); }
  if (!night && wx === 'clear') birds(c, w, H, t);
  backdrop(c, w, H, L, t, night, dusk);
  /* water */
  g = c.createLinearGradient(0, H, 0, h); g.addColorStop(0, mixc(L.water[0], '#7fe3ff', .22)); g.addColorStop(.5, L.water[0]); g.addColorStop(1, L.water[1]); c.fillStyle = g; c.fillRect(0, H, w, h - H);
  c.fillStyle = 'rgba(255,255,255,.28)'; c.fillRect(0, H, w, 3);
  /* sun glitter column */
  for (let i = 0; i < 9; i++) { const yy = H + 8 + i * 11, ww = 40 - i * 3 + Math.sin(t / 300 + i) * 8; c.fillStyle = 'rgba(255,250,210,' + (.5 - i * .04) + ')'; c.fillRect(sx - ww / 2, yy, ww, 2); }
  c.strokeStyle = 'rgba(255,255,255,.3)'; c.lineWidth = 2;
  for (let i = 0; i < 5; i++) { const y = H + 14 + i * ((h - H - 14) / 5); c.beginPath(); for (let x = 0; x <= w; x += 8) { const yy = y + Math.sin(x / 22 + t / 700 + i * 1.7) * 2.5; if (x) c.lineTo(x, yy); else c.moveTo(x, yy); } c.stroke(); }
  c.fillStyle = '#fff'; for (let s = 0; s < 10; s++) { const a = Math.max(0, Math.sin(t / 500 + s * 2.3)); c.globalAlpha = a; star4(c, (s * 83 + 30) % w, H + 12 + (s * 37) % (h - H - 20), 2 + a * 2.5); } c.globalAlpha = 1;
  drawJump(c, w, h, H, t, L);
  /* boat */
  const tier = S.boat, s = 1 + .1 * tier, bx = w * .27, by = H + 2 + Math.sin(t / 600) * 2;
  c.lineJoin = 'round'; c.lineWidth = 2.5; c.strokeStyle = INK;
  if (tier >= 2) { c.fillStyle = '#f7f3ea'; c.fillRect(bx - 18 * s, by - 34 * s, 22 * s, 20 * s); c.strokeRect(bx - 18 * s, by - 34 * s, 22 * s, 20 * s); c.fillStyle = '#8fd0ff'; c.fillRect(bx - 13 * s, by - 29 * s, 8 * s, 8 * s); c.fillStyle = 'rgba(255,255,255,.7)'; c.fillRect(bx - 12 * s, by - 28 * s, 2.5 * s, 6 * s); }
  if (tier >= 3) { c.strokeStyle = '#5a4630'; c.lineWidth = 2; c.beginPath(); c.moveTo(bx - 24 * s, by - 14 * s); c.lineTo(bx - 24 * s, by - 54 * s); c.stroke(); c.fillStyle = '#ff7a59'; c.strokeStyle = INK; c.lineWidth = 1.5; c.beginPath(); c.moveTo(bx - 24 * s, by - 54 * s); c.lineTo(bx - 8 * s, by - 49 * s + Math.sin(t / 200) * 2); c.lineTo(bx - 24 * s, by - 44 * s); c.closePath(); c.fill(); c.stroke(); c.lineWidth = 2.5; }
  const px0 = bx + 8 * s, py0 = by - 16 * s;   // where the rod rests on the boat
  /* hull */
  const hullCol = cosCur('boat').hull || BOATS[tier].col;
  c.fillStyle = hullCol; c.beginPath(); c.moveTo(bx - 40 * s, by - 14 * s); c.lineTo(bx + 40 * s, by - 14 * s); c.lineTo(bx + 28 * s, by + 11 * s); c.lineTo(bx - 28 * s, by + 11 * s); c.closePath(); c.fill(); c.stroke();
  c.fillStyle = 'rgba(255,255,255,.28)'; c.beginPath(); c.moveTo(bx - 36 * s, by - 11 * s); c.lineTo(bx + 36 * s, by - 11 * s); c.lineTo(bx + 33 * s, by - 6 * s); c.lineTo(bx - 33 * s, by - 6 * s); c.fill();
  c.fillStyle = 'rgba(0,0,0,.22)'; c.beginPath(); c.moveTo(bx - 30 * s, by + 3 * s); c.lineTo(bx + 30 * s, by + 3 * s); c.lineTo(bx + 28 * s, by + 11 * s); c.lineTo(bx - 28 * s, by + 11 * s); c.fill();
  if (tier >= 4 || cosCur('boat').gold) { c.strokeStyle = '#ffd166'; c.lineWidth = 3; c.beginPath(); c.moveTo(bx - 40 * s, by - 14 * s); c.lineTo(bx + 40 * s, by - 14 * s); c.stroke(); c.strokeStyle = INK; c.lineWidth = 2.5; }
  c.save(); c.globalAlpha = .22; c.fillStyle = hullCol; c.beginPath(); c.moveTo(bx - 34 * s, by + 14 * s); c.lineTo(bx + 34 * s, by + 14 * s); c.lineTo(bx + 24 * s + Math.sin(t / 400) * 3, by + 34 * s); c.lineTo(bx - 24 * s - Math.sin(t / 400) * 3, by + 34 * s); c.closePath(); c.fill(); c.restore();
  /* water around the hull */
  c.strokeStyle = 'rgba(255,255,255,.7)'; c.lineWidth = 2; c.beginPath(); c.ellipse(bx, by + 12 * s, 38 * s + Math.sin(t / 500) * 3, 3, 0, 0, Math.PI); c.stroke();
  /* rod */
  c.fillStyle = '#5a4630'; c.strokeStyle = INK; c.lineWidth = 2; c.beginPath(); c.roundRect ? c.roundRect(px0 - 1, py0 - 12, 8, 14, 2) : c.rect(px0 - 1, py0 - 12, 8, 14); c.fill(); c.stroke();
  const rx = px0 + 3, ry = py0 - 10, tx = bx + 54 * s, ty = by - 52 * s;
  c.strokeStyle = INK; c.lineWidth = 6; c.lineCap = 'round'; c.beginPath(); c.moveTo(rx, ry); c.lineTo(tx, ty); c.stroke();
  c.strokeStyle = curRod().col; c.lineWidth = 3; c.beginPath(); c.moveTo(rx, ry); c.lineTo(tx, ty); c.stroke();
  rodFX(c, tx, ty, cosCur('fx').k, t, rx, ry);
  c.fillStyle = '#ffe3cf'; c.strokeStyle = INK; c.lineWidth = 1.5; c.beginPath(); c.arc(rx, ry, 3.2, 0, 7); c.fill(); c.stroke();
  let trX = null, trY = null;
  const gx = w * .74, gy = H + (h - H) * .38; c.lineWidth = 1.5; c.strokeStyle = 'rgba(255,255,255,.9)';
  const bobber = (x, y, r) => { c.save(); c.lineWidth = 1.5; c.strokeStyle = INK; c.fillStyle = '#fff'; c.beginPath(); c.arc(x, y, r, Math.PI, 0); c.fill(); c.stroke(); c.fillStyle = '#ff4d6d'; c.beginPath(); c.arc(x, y, r, 0, Math.PI); c.fill(); c.stroke(); c.restore(); };
  if (phase === 'idle' || phase === 'result') { c.beginPath(); c.moveTo(tx, ty); c.lineTo(tx + 4, H + 24); c.stroke(); bobber(tx + 4, H + 26, 5); }
  else if (phase === 'waiting' || phase === 'bite') {
    const k = Math.min(1, (t - castAt) / 450); let px = lerp(tx, gx, k), py = lerp(ty, gy, k) - Math.sin(Math.PI * k) * 50;
    py += phase === 'bite' ? Math.abs(Math.sin(t / 55)) * 9 : Math.sin(t / 420) * 2;
    c.beginPath(); c.moveTo(tx, ty); c.quadraticCurveTo((tx + px) / 2, Math.min(ty, py) + 14, px, py); c.stroke();
    bobber(px, py, 5.5); if (k < 1) { trX = px; trY = py; }
    if (k >= 1) { c.strokeStyle = 'rgba(255,255,255,.6)'; c.lineWidth = 1.5; const rr = (t / 40) % 20 + (phase === 'bite' ? 6 : 0); c.beginPath(); c.ellipse(px, py + 5, 8 + rr, 2.5 + rr / 4, 0, 0, 7); c.stroke(); }
    if (phase === 'bite') {
      c.save(); c.translate(px, py - 30); c.rotate(Math.sin(t / 40) * .12); c.fillStyle = '#ffd84a'; c.strokeStyle = INK; c.lineWidth = 2.5; c.beginPath();
      for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2, r = i % 2 ? 11 : 19; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); } c.closePath(); c.fill(); c.stroke();
      c.fillStyle = INK; c.font = '800 20px Fredoka,sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('!', 0, 1); c.restore();
    }
  } else if (phase === 'reeling' && reel) {
    const f = reel.hits / reel.need, px = lerp(gx, tx + 26, f * .85), py = gy + 14 + Math.sin(t / 70) * 3;
    c.beginPath(); c.moveTo(tx, ty); c.lineTo(px, py); c.stroke(); trX = px; trY = py;
    c.save(); c.translate(px, py); c.rotate(Math.sin(t / 60) * .35); c.fillStyle = cur.r === 4 ? 'rgba(255,122,217,.7)' : 'rgba(10,25,50,.5)';
    const sc = 7 + cur.r * 2.5; c.beginPath(); c.ellipse(0, 0, sc * 1.6, sc * .9, 0, 0, 7); c.fill(); c.beginPath(); c.moveTo(sc * 1.4, 0); c.lineTo(sc * 2.5, -sc * .8); c.lineTo(sc * 2.5, sc * .8); c.fill(); c.restore();
    c.fillStyle = 'rgba(255,255,255,.85)'; for (let i = 0; i < 6; i++) { const a = t / 140 + i * 1.05, r = 14 + (i % 3) * 6; c.beginPath(); c.arc(px + Math.cos(a) * r, py - Math.abs(Math.sin(a * 1.3)) * 18 - 6, 1.8, 0, 7); c.fill(); }
  }
  drawTrail(c, dt, trX, trY, cosCur('trail').k, t);
  /* time of day and weather tint over the whole scene */
  if (!deep && SK.ph === 'night') { c.fillStyle = 'rgba(14,22,80,.34)'; c.fillRect(0, 0, w, h); }
  else if (dusk) { c.fillStyle = 'rgba(255,125,70,.15)'; c.fillRect(0, 0, w, h); }
  if (wx === 'rain') { c.fillStyle = 'rgba(40,55,85,.2)'; c.fillRect(0, 0, w, h); drawRain(c, w, h, H, t); }
  if (wx === 'fog') { g = c.createLinearGradient(0, H - 50, 0, h); g.addColorStop(0, 'rgba(235,242,250,0)'); g.addColorStop(.35, 'rgba(235,242,250,.6)'); g.addColorStop(1, 'rgba(235,242,250,.22)'); c.fillStyle = g; c.fillRect(0, H - 50, w, h - H + 50);
    c.fillStyle = 'rgba(240,246,252,.28)'; for (let i = 0; i < 3; i++) c.fillRect(((t * .006 * (i + 1)) % (w + 200)) - 160, H - 18 + i * 22, 220, 12); }
  foreground(c, w, h, L, t);
  /* floating sparkles and petals in front of everything */
  for (let i = 0; i < 14; i++) { const x = (i * 67 + t * (.012 + (i % 4) * .006)) % (w + 20) - 10, y = h - ((i * 41 + t * (.01 + (i % 3) * .008)) % (h + 20)) + 10; const a = .5 + .5 * Math.sin(t / 350 + i * 2);
    c.globalAlpha = .25 + a * .5; c.fillStyle = i % 3 ? '#fff' : '#ffd0e4'; star4(c, x, y, 2 + (i % 3)); } c.globalAlpha = 1;
  petals(c, w, h, L, t);
  drawSplash(c, dt, t, H);
  skyLabel(c, (deep ? 'Always night' : SK.label) + (eventNow() ? ' · Festival' : ''));
  /* anime glow from the sun, then a soft vignette */
  g = c.createRadialGradient(sx, sy, 10, sx, sy, w * .75); g.addColorStop(0, night ? 'rgba(170,180,255,.16)' : 'rgba(255,240,200,.28)'); g.addColorStop(1, 'rgba(255,240,200,0)'); c.fillStyle = g; c.fillRect(0, 0, w, h);

  g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, 'rgba(255,255,255,.12)'); g.addColorStop(.25, 'rgba(255,255,255,0)'); g.addColorStop(.8, 'rgba(10,20,60,0)'); g.addColorStop(1, 'rgba(10,20,60,.28)'); c.fillStyle = g; c.fillRect(0, 0, w, h);
}
/* ================= daily quests, login streak, fish log, festival ================= */
const dayKey = d => { d = d || new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const seedRng = str => { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return () => { h += 0x6D2B79F5; let t = Math.imul(h ^ h >>> 15, 1 | h); t ^= t + Math.imul(t ^ t >>> 7, 61 | t); return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
function newQuests(day) {
  const rng = seedRng('ff' + day), pool = QUESTS.slice(), list = [], lvl = myLevel(), tier = lvl >= 12 ? 2 : lvl >= 5 ? 1 : 0;
  while (list.length < 3 && pool.length) {
    const q = pool.splice(Math.floor(rng() * pool.length), 1)[0], k = Math.min(q.n.length - 1, tier), n = q.n[k];
    list.push({ id: q.id, n, need: q.id === 'big' ? 1 : n, have: 0, r: q.r[k], done: 0, claimed: 0 });
  }
  return list;
}
const questText = q => QUESTS.filter(d => d.id === q.id)[0].t(q.n);
function ensureDaily() {
  if (!S) return; const today = dayKey();
  if (!S.q || S.q.day !== today) S.q = { day: today, list: newQuests(today), locs: [] };
  const st = S.streak;
  if (st.last !== today) {
    const y = dayKey(new Date(Date.now() - 86400000));
    st.n = st.last === y ? st.n + 1 : 1; st.last = today; st.best = Math.max(st.best || 0, st.n);
    persist(); if (S.notifs) notify('info', 'Your daily reward is ready. Open Daily on the Fish tab.', { quiet: true });
  }
  renderToday();
}
function qEv(ev, v) {
  if (!S || !S.q) return; let changed = false;
  S.q.list.forEach(q => {
    if (q.done) return; const def = QUESTS.filter(d => d.id === q.id)[0]; if (!def || def.ev !== ev) return;
    if (ev === 'big') { if (v >= q.n) q.have = 1; else return; } else if (ev === 'loc') q.have = S.q.locs.length; else q.have += v;
    changed = true;
    if (q.have >= q.need) { q.have = q.need; q.done = 1; S.st.quests++; addRP(15); notify('info', 'Quest done: ' + questText(q) + '. Claim it under Daily.', { sound: 'ach' }); }
  });
  if (changed) { renderToday(); if (DLY) renderDaily(); }
}
function renderToday() {
  const el = $('#todayRow'); if (!el || !S || !S.q) return;
  const n = S.q.list.filter(q => q.done && !q.claimed).length + (S.streak.claimed !== dayKey() ? 1 : 0);
  el.innerHTML = '<button type="button" class="chip" data-act="daily">Daily' + (n ? '<span class="dot2">' + n + '</span>' : '') + '</button>' +
    '<button type="button" class="chip rkchip" data-act="season">' + rankSVG(rankOf(S.rk.rp).ti, 18) + 'Season</button>' +
    '<button type="button" class="chip" data-act="contest">Contest</button>' +
    '<button type="button" class="chip' + (eventNow() ? ' hot' : '') + '" data-act="event">Festival' + (eventNow() ? ' ON' : '') + '</button>' +
    '<button type="button" class="chip" data-act="log">Fish log</button>' +
    '<button type="button" class="chip" data-act="tutorial">Help</button>';
}
let DLY = false;
function openDaily() { DLY = true; openModal('Daily', '<div id="dlyBody" class="stack"></div>'); renderDaily(); }
function renderDaily() {
  const body = $('#dlyBody'); if (!body) return;
  const st = S.streak, today = dayKey(), got = st.claimed === today, idx = (st.n - 1) % 7;
  let h = '<section class="panel"><div class="ph2"><h3>Login streak: ' + st.n + (st.n === 1 ? ' day' : ' days') + '</h3><span class="muted">Best ' + (st.best || st.n) + '</span></div>' +
    '<div class="streak">' + STREAK_COINS.map((c, i) => '<div class="sd' + (i < idx || (i === idx && got) ? ' on' : '') + (i === idx ? ' now' : '') + '"><b>' + (i + 1) + '</b><span>' + c + '</span></div>').join('') + '</div>' +
    '<button class="btn primary big" type="button" data-act="streak-claim"' + (got ? ' disabled' : '') + '>' + (got ? 'Claimed today' : 'Claim ' + STREAK_COINS[idx] + ' coins') + '</button></section>';
  h += '<section class="panel"><div class="ph2"><h3>Today\'s quests</h3><span class="muted">New ones at midnight</span></div><div class="stack">' + S.q.list.map((q, i) =>
    '<div class="row"><div class="info"><b>' + esc(questText(q)) + '</b><div class="cap" style="margin:6px 0"><i style="width:' + Math.min(100, q.have / q.need * 100) + '%"></i></div><span>' +
    (q.id === 'big' ? (q.done ? 'Done' : 'Not yet') : q.have.toLocaleString() + ' / ' + q.need.toLocaleString()) + ' · reward ' + coinsHTML(q.r) + '</span></div>' +
    '<button class="btn sm' + (q.done && !q.claimed ? ' primary' : '') + '" type="button" data-act="quest-claim" data-id="' + i + '"' + (q.done && !q.claimed ? '' : ' disabled') + '>' + (q.claimed ? 'Claimed' : 'Claim') + '</button></div>').join('') + '</div></section>';
  body.innerHTML = h;
}
/* ---- fish log ---- */
let LGOPEN = false;
function openLog() { LGOPEN = true; openModal('Fish log', '<div id="logBody"></div>'); renderLog(); }
function renderLog(id) {
  const body = $('#logBody'); if (!body) return;
  if (id) {
    const f = FISH[id], b = S.book[id];
    body.innerHTML = '<div class="logd"><div class="big">' + (b ? fishPic(f) : '<div class="spec un">' + fishPic(f) + '</div>') + '</div><h2>' + (b ? esc(f.name) : '???') + '</h2>' +
      '<div><span class="pill r' + f.r + '">' + RN[f.r] + '</span></div>' +
      '<p class="muted">' + (b ? esc(descOf(f)) : 'You have not caught this one yet. ' + (WHEN[f.id] ? 'Hint: it bites best ' + WHEN_TXT[WHEN[f.id]] + '.' : f.ev ? 'It only shows up during the weekend festival.' : 'Try ' + esc((LOCS.filter(l => l.id === f.loc)[0] || {}).n || 'other waters') + '.')) + '</p>' +
      (b ? '<dl class="rec"><div><dt>Times caught</dt><dd>' + b.n + '</dd></div><div><dt>Best size</dt><dd>' + fmtSize(b.best) + '</dd></div><div><dt>First caught</dt><dd>' + dateStr(b.first) + '</dd></div></dl>' : '') +
      '<button class="btn" type="button" data-act="log-back">Back to the list</button></div>';
    return;
  }
  const tile = f => { const b = S.book[f.id]; return '<button type="button" class="spec pickable r' + f.r + (b ? ' got' : ' un') + '" data-act="log-open" data-id="' + f.id + '">' + fishPic(f) + '<div class="nm">' + (b ? esc(f.name) : '???') + '</div><div class="bs">' + (b ? 'x' + b.n : RN[f.r]) + '</div></button>'; };
  body.innerHTML = '<p class="hint" style="margin-bottom:8px">Tap a fish to read about it.</p>' + LOCS.map(L => '<div class="h"><h3 style="font-size:16px">' + esc(L.n) + '</h3></div><div class="grid" style="margin:8px 0 12px">' + L.fish.map(tile).join('') + '</div>').join('') +
    '<div class="h"><h3 style="font-size:16px">Festival fish</h3></div><div class="grid" style="margin:8px 0">' + EVENT_FISH.map(tile).join('') + '</div>';
}
/* ---- weekend festival ---- */
function openEvent() {
  const on = eventNow();
  openModal('Weekend Festival', '<div class="card"><h3>' + (on ? 'The festival is on!' : 'The festival starts on Saturday') + '</h3><p class="muted" style="margin-top:6px">Every Saturday and Sunday, two special fish can bite in any water. Catching one counts toward the Festival Fan achievement.</p></div>' +
    '<div class="grid">' + EVENT_FISH.map(f => '<div class="spec r' + f.r + (S.book[f.id] ? ' got' : '') + '">' + fishPic(f) + '<div class="nm">' + esc(f.name) + '</div><div class="bs">' + RN[f.r] + (S.book[f.id] ? ' · x' + S.book[f.id].n : '') + '</div></div>').join('') + '</div>' +
    '<p class="hint">About 7 in 100 casts bring a festival fish while it is on, and the Dragonet is very rare.</p>');
}
Object.assign(ACT, {
  'daily': () => openDaily(), 'season': () => openSeason(), 'log': () => openLog(), 'event': () => openEvent(),
  'log-open': a => renderLog(a.dataset.id), 'log-back': () => renderLog(),
  'streak-claim': () => { const st = S.streak, today = dayKey(); if (st.claimed === today) return; const c = STREAK_COINS[(st.n - 1) % 7]; st.claimed = today; S.coins += c; FX.play('coin'); persist(); renderHead(); renderDaily(); renderToday(); toast('+' + c + ' coins. Come back tomorrow!'); },
  'quest-claim': a => { const q = S.q.list[+a.dataset.id]; if (!q || !q.done || q.claimed) return; q.claimed = 1; S.coins += q.r; FX.play('coin'); persist(); renderHead(); renderDaily(); renderToday(); toast('+' + q.r + ' coins'); }
});

/* ================= daily contest, crews, wanted board, sharing, reports ================= */
Object.assign(NET, { crews: [], crewsInit: false, wants: [], crewM: [], crewChat: [], market: [] });
const utcDay = d => (d || new Date()).toISOString().slice(0, 10);
const CONTEST_LOCS = ['pond', 'river', 'lake', 'pond', 'river', 'lake', 'reef'];
const contestLoc = day => LOCS.filter(l => l.id === CONTEST_LOCS[new Date(day + 'T00:00:00Z').getUTCDay()])[0];
const contestKey = day => day + '_' + contestLoc(day).id;
const PRIZES = [1000, 600, 300];
let CT = null, CTU = null;
function contestEntry(d, size) {
  if (!ONLINE || d.ev) return;
  const day = utcDay(), L = contestLoc(day); if (d.loc !== L.id) return;
  const key = contestKey(day); S.tourBest = S.tourBest || {};
  if ((S.tourBest[key] || 0) >= size) return;
  Object.keys(S.tourBest).forEach(k => { if (k < utcDay(new Date(Date.now() - 3 * 86400000))) delete S.tourBest[k]; });
  if (!S.tourBest[key]) addRP(10);
  S.tourBest[key] = size;
  if (!muted2()) DB.submitTourney(key, { name: S.pub.name, fid: d.id, size }).catch(() => {});
}
const muted2 = () => !!NET.myBan;
function openContest() {
  if (!ONLINE) { openModal('Daily contest', offlineCard('The contest')); return; }
  const day = utcDay(), prevKey = contestKey(utcDay(new Date(Date.now() - 86400000)));
  CT = { day, key: contestKey(day), prevKey, list: [], prev: null };
  openModal('Daily contest', '<div id="ctBody" class="stack"></div>');
  CTU = DB.subTourney(CT.key, l => { if (CT) { CT.list = l; renderContest(); } });
  DB.getTourney(prevKey).then(l => { if (CT) { CT.prev = l; renderContest(); } }).catch(() => { if (CT) { CT.prev = []; renderContest(); } });
  renderContest();
}
function renderContest() {
  const body = $('#ctBody'); if (!body || !CT) return;
  const L = contestLoc(CT.day), left = 86400000 - (Date.now() % 86400000), ok = S.boat >= L.boat, mine = S.tourBest && S.tourBest[CT.key];
  const row = (e, i) => '<div class="prow2' + (e.uid === DB.uid ? ' meh' : '') + '"><div class="rank">' + (i + 1) + '</div>' + ava(avOf(e.uid), 'sm') + '<div class="info"><b>' + whoBtn(e.uid) + '</b><span>' + esc((FISH[e.fid] || {}).name || 'Fish') + '</span></div><b>' + fmtSize(+e.size || 0) + '</b></div>';
  let h = '<section class="panel"><div class="ph2"><h3>Today: ' + esc(L.n) + '</h3><span class="muted">' + timeLeft(left) + ' left</span></div>' +
    '<p class="muted" style="margin-bottom:8px">Land the biggest fish in <b>' + esc(L.n) + '</b>. Only fish caught there count. The top 3 win coins tomorrow: ' + PRIZES.map(c => c.toLocaleString()).join(', ') + '. The contest resets at midnight UTC.</p>' +
    '<p>' + (mine ? 'Your best today: <b>' + fmtSize(mine) + '</b>' : 'You have not entered yet.') + '</p>' +
    (ok ? (S.loc === L.id ? '' : '<button class="btn primary" type="button" data-act="contest-go" style="margin-top:8px">Go fishing in ' + esc(L.n) + '</button>') : '<p class="hint" style="margin-top:6px">You need a ' + esc(BOATS[L.boat].n) + ' to fish there.</p>') + '</section>';
  h += '<section class="panel"><div class="ph2"><h3>Leaderboard</h3></div><div class="stack">' + (CT.list.length ? CT.list.slice(0, 10).map(row).join('') : '<p class="muted">No entries yet. Be the first!</p>') + '</div></section>';
  if (CT.prev) {
    const r = CT.prev.findIndex(e => e.uid === DB.uid), pl = contestLoc(utcDay(new Date(Date.now() - 86400000)));
    h += '<section class="panel"><div class="ph2"><h3>Yesterday: ' + esc(pl.n) + '</h3></div><div class="stack">' + (CT.prev.length ? CT.prev.slice(0, 3).map(row).join('') : '<p class="muted">Nobody entered.</p>') + '</div>';
    if (r >= 0 && r < 3) h += (S.tourClaim && S.tourClaim[CT.prevKey]) ? '<p class="hint" style="margin-top:8px">You placed #' + (r + 1) + '. Prize claimed.</p>' : '<button class="btn primary big" type="button" data-act="contest-claim" style="margin-top:10px">You placed #' + (r + 1) + '! Claim ' + PRIZES[r].toLocaleString() + ' coins</button>';
    h += '</section>';
  }
  body.innerHTML = h;
}

/* ---- crews ---- */
const weekKey = () => { const d = new Date(), day = (d.getUTCDay() + 6) % 7; return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - day)).toISOString().slice(0, 10); };
let crewU = [], crewSubFor = '', crewT = 0;
function syncCrewSubs() {
  if (!ONLINE || crewSubFor === S.crew) return;
  crewU.forEach(u => u && u()); crewU = []; crewSubFor = S.crew; NET.crewM = []; NET.crewChat = [];
  if (!S.crew) return;
  crewU.push(DB.subCrewMembers(S.crew, l => { NET.crewM = l; dirty('crew'); }));
  crewU.push(DB.subCrewChat(S.crew, l => { NET.crewChat = l; dirty('crew'); }));
}
const myCrew = () => NET.crews.filter(c => c.id === S.crew)[0];
function crewBump() {
  const wk = weekKey(); if (!S.crewN || S.crewN.wk !== wk) S.crewN = { wk, n: 0 };
  S.crewN.n++;
  if (ONLINE && S.crew) { clearTimeout(crewT); crewT = setTimeout(() => DB.bumpCrew(S.crew, S.crewN.wk, S.crewN.n).catch(() => {}), 2500); }
}
const crewMem = () => { const wk = S.crewN && S.crewN.wk === weekKey() ? S.crewN.n : 0; return { name: S.pub.name, n: wk, wk: weekKey() }; };
function renderCrew() {
  const el = $('#s-crew'); if (!el || !ONLINE) return;
  let h = '';
  if (!S.crew) {
    h = '<div class="card newp"><h3>Start a crew</h3><p class="muted">Fish together. Every catch from every member adds to the crew\'s weekly goal, and everyone gets a reward when it is reached.</p>' +
      '<div><label for="crname">Crew name</label><input type="text" id="crname" maxlength="20" placeholder="The Lucky Hooks"></div>' +
      '<div><label for="crtag">Tag (2 to 4 letters)</label><input type="text" id="crtag" maxlength="4" placeholder="HOOK"></div><div class="err" id="crerr"></div>' +
      '<button class="btn primary" type="button" data-act="crew-create">Create crew</button></div>' +
      '<div class="h"><h3>Join a crew</h3></div>' +
      (NET.crews.length ? NET.crews.map(c => '<div class="prow2"><div class="info"><b>' + esc(c.name) + ' <span class="pill ttl">' + esc(c.tag) + '</span></b><span>' + (c.size || 1) + ' / 20 members</span></div>' +
        '<div class="acts2 col"><button class="btn sm primary" type="button" data-act="crew-join" data-id="' + esc(c.id) + '"' + ((c.size || 1) >= 20 ? ' disabled' : '') + '>Join</button>' +
        (isAdmin() ? '<button class="btn sm danger" type="button" data-act="crew-del" data-id="' + esc(c.id) + '">Delete</button>' : '') + '</div></div>').join('') : '<div class="card muted">No crews yet. Start the first one!</div>');
  } else {
    const c = myCrew();
    if (!c) h = NET.crewsInit ? '<div class="card"><p>Your crew is gone.</p><button class="btn" type="button" data-act="crew-forget" style="margin-top:8px">OK</button></div>' : '<div class="card muted">Loading your crew...</div>';
    else {
      const wk = weekKey(), mem = NET.crewM.map(m => Object.assign({}, m, { wn: m.wk === wk ? m.n : 0 })).sort((a, b) => b.wn - a.wn), total = mem.reduce((s, m) => s + m.wn, 0), goal = Math.max(40, (c.size || mem.length || 1) * 25), done = total >= goal, claimed = S.crewClaim === wk;
      h = '<div class="card"><div class="h"><h2>' + esc(c.name) + ' <span class="pill ttl">' + esc(c.tag) + '</span></h2><span class="muted">' + mem.length + ' members</span></div>' +
        '<p style="margin:8px 0 6px">Weekly goal: <b>' + total.toLocaleString() + ' / ' + goal.toLocaleString() + '</b> catches</p><div class="cap"><i style="width:' + Math.min(100, total / goal * 100) + '%"></i></div>' +
        (done ? '<button class="btn primary" type="button" data-act="crew-claim" style="margin-top:10px"' + (claimed ? ' disabled' : '') + '>' + (claimed ? 'Reward claimed' : 'Claim 400 coins') + '</button>' : '<p class="hint" style="margin-top:6px">Resets every Monday (UTC). Reward: 400 coins each.</p>') + '</div>' +
        '<div class="h"><h3>Members</h3></div>' + mem.map((m, i) => '<div class="prow2"><div class="rank">' + (i + 1) + '</div>' + ava(avOf(m.uid), 'sm') + '<div class="info"><b>' + whoBtn(m.uid) + (m.uid === c.owner ? ' <span class="pill star">owner</span>' : '') + '</b><span>' + m.wn + ' catches this week</span></div></div>').join('') +
        '<div class="h"><h3>Crew chat</h3></div><div class="chatbox" id="crewChat">' + (NET.crewChat.length ? NET.crewChat.slice().reverse().map(m => '<div class="msg' + (m.uid === DB.uid ? ' me' : '') + '">' + ava(avOf(m.uid), 'sm') + '<div class="b"><div class="n">' + whoBtn(m.uid) + '<time>' + timeAgo(m.t) + '</time></div><div class="t">' + esc(m.text) + '</div></div></div>').join('') : '<div class="muted">No messages yet.</div>') + '</div>' +
        '<form class="chatform" id="crewForm" autocomplete="off"><label for="crewText" class="sr">Crew message</label><input type="text" id="crewText" maxlength="300" placeholder="Message your crew"><button class="btn primary" type="submit">Send</button></form>' +
        '<button class="btn" type="button" data-act="crew-leave">Leave crew</button>';
    }
  }
  setHTML(el, h);
  const b = $('#crewChat'); if (b) b.scrollTop = b.scrollHeight;
}
document.addEventListener('submit', async e => {
  if (e.target.id !== 'crewForm') return; e.preventDefault();
  if (muted()) return; const i = $('#crewText'), t = i.value.trim(); if (!t || !S.crew) return; i.value = '';
  try { await DB.sendCrewChat(S.crew, t); } catch (er) { toast('Could not send that.'); }
});

/* ---- wanted board ---- */
function wantsHTML() {
  const l = NET.wants.filter(w => FISH[w.fid]);
  let h = '<div class="h"><h3>Wanted board</h3><button class="btn sm" type="button" data-act="want-new">Post a wish</button></div>';
  h += l.length ? l.slice(0, 10).map(w => '<div class="row"><div class="pic">' + fishPic(FISH[w.fid]) + '</div><div class="info"><b>' + esc(FISH[w.fid].name) + '</b><span>Wanted by ' + whoBtn(w.uid) + (w.note ? ' · ' + esc(w.note) : '') + '</span></div>' +
    '<div class="stack" style="gap:6px">' + (w.uid !== DB.uid ? '<button class="btn sm primary" type="button" data-act="want-offer" data-uid="' + esc(w.uid) + '" data-fid="' + esc(w.fid) + '">I have one</button>' : '') + (w.uid === DB.uid || isAdmin() ? '<button class="btn sm" type="button" data-act="want-del" data-id="' + esc(w.id) + '">Remove</button>' : '') + '</div></div>').join('')
    : '<div class="card muted">Nobody is looking for a fish right now. Post a wish and other anglers can offer you a trade.</div>';
  return h;
}
function wantNew() {
  if (muted()) return;
  if (NET.wants.filter(w => w.uid === DB.uid).length >= 3) { toast('You can have 3 wishes at a time. Remove one first.'); return; }
  const all = LOCS.map(L => '<optgroup label="' + esc(L.n) + '">' + L.fish.map(f => '<option value="' + f.id + '">' + esc(f.name) + '</option>').join('') + '</optgroup>').join('') + '<optgroup label="Festival">' + EVENT_FISH.map(f => '<option value="' + f.id + '">' + esc(f.name) + '</option>').join('') + '</optgroup>';
  openModal('Post a wish', '<div><label for="wfish">Fish you want</label><select id="wfish">' + all + '</select></div><div><label for="wnote">Note (optional)</label><input type="text" id="wnote" maxlength="80" placeholder="I can pay well!"></div>' +
    '<p class="hint">Anglers who have that fish can send you a trade offer.</p><button class="btn primary big" type="button" data-act="want-go">Post wish</button>');
}

/* ---- sharing a catch and gifts ---- */
async function shareCatch(fid, size) {
  if (muted() || !ONLINE) return false;
  const f = FISH[fid]; if (!f) return false;
  try { await DB.addPost('Caught a ' + f.name + ' (' + fmtSize(size) + ')!', { fish: { fid, size } }); S.st.shared++; S.st.posts++; checkAch(); persist(); toast('Shared to the Feed.'); return true; }
  catch (e) { toast('Could not share that.'); return false; }
}
$('#shareBtn').onclick = async () => {
  const c = cur; if (!c) return; const b = $('#shareBtn'); b.disabled = true;
  const ok = await shareCatch(c.d.id, c.size); b.textContent = ok ? 'Shared!' : 'Share on the Feed'; b.disabled = ok;
};
function giftCoins(uid) {
  if (S.coins < 1) { toast('You have no coins to gift.'); return; }
  openModal('Gift coins to ' + nameOf(uid), '<div><label for="gamt2">Coins to send (you have ' + S.coins.toLocaleString() + ')</label><input type="number" id="gamt2" min="1" max="' + S.coins + '" inputmode="numeric" value="' + Math.min(100, S.coins) + '"></div><div class="err" id="gerr"></div><button class="btn primary big" type="button" data-act="gift-go" data-id="' + esc(uid) + '">Send gift</button>');
}

/* ---- reports ---- */
let RP = null; const REPORTED = new Set();
function reportOpen(a) {
  const kind = a.dataset.kind, id = a.dataset.id, uid = a.dataset.uid;
  if (REPORTED.has(kind + id)) { toast('You already reported that.'); return; }
  const src = (kind === 'post' ? NET.posts : kind === 'comment' ? NET.comments : NET.chat).filter(x => x.id === id)[0];
  RP = { kind, id, uid, text: src ? String(src.text || '').slice(0, 200) : '' };
  openModal('Report', '<p class="muted">Tell an admin about this ' + kind + '. They will take a look.</p><div class="card"><div class="txt">' + esc(RP.text) + '</div></div>' +
    '<div><label for="rreason">Reason</label><select id="rreason"><option>Rude or hateful</option><option>Spam</option><option>Scam or cheating</option><option>Not for kids</option><option>Other</option></select></div>' +
    '<button class="btn primary big" type="button" data-act="report-go">Send report</button>');
}
let REPS = [];
function repHTML() {
  return REPS.length ? REPS.map(r => '<div class="admrow" style="align-items:flex-start;flex-wrap:wrap"><div class="t"><b>' + esc(r.kind) + '</b> by ' + esc(nameOf(r.owner)) + ' <span class="muted">(' + esc(r.reason || '') + ')</span><div>' + esc(r.text || '') + '</div><div class="muted" style="font-size:12px">Reported by ' + esc(nameOf(r.by)) + ' ' + timeAgo(r.t) + '</div></div>' +
    '<div class="acts2" style="display:flex;gap:6px;flex-wrap:wrap"><button class="btn sm danger" type="button" data-act="rep-del" data-id="' + esc(r.id) + '">Delete it</button><button class="btn sm" type="button" data-act="rep-mute" data-id="' + esc(r.id) + '">Mute author</button><button class="btn sm" type="button" data-act="rep-dismiss" data-id="' + esc(r.id) + '">Dismiss</button></div></div>').join('') : '<p class="muted">No reports. Nice and quiet.</p>';
}

Object.assign(ACT, {
  'contest': () => openContest(),
  'contest-go': () => { const L = contestLoc(CT ? CT.day : utcDay()); if (S.boat >= L.boat && !sailing) { closeModal(); showTab('fish'); sailTo(L.n, () => { S.loc = L.id; S.st.sailed[L.id] = 1; persist(); renderAll(); toast('Fishing in ' + L.n + '.'); }); } },
  'contest-claim': () => {
    if (!CT || !CT.prev) return; const r = CT.prev.findIndex(e => e.uid === DB.uid); S.tourClaim = S.tourClaim || {};
    if (r < 0 || r > 2 || S.tourClaim[CT.prevKey]) return;
    S.tourClaim[CT.prevKey] = 1; S.coins += PRIZES[r]; S.st.tour++; FX.play('rare'); checkAch(); persist(); renderHead(); renderContest(); toast('+' + PRIZES[r].toLocaleString() + ' coins. Congratulations!');
  },
  'crew-create': async () => {
    if (muted()) return; const name = $('#crname').value.trim(), tag = $('#crtag').value.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (name.length < 2) { $('#crerr').textContent = 'Give your crew a name (2 to 20 letters).'; return; }
    if (tag.length < 2) { $('#crerr').textContent = 'The tag needs 2 to 4 letters or numbers.'; return; }
    try { S.crew = await DB.createCrew(name, tag, crewMem()); checkAch(); persist(); syncCrewSubs(); renderSocial(); toast('Crew created!'); } catch (e) { $('#crerr').textContent = 'Could not create the crew. Try again.'; }
  },
  'crew-join': async a => { if (muted()) return; try { await DB.joinCrew(a.dataset.id, crewMem()); S.crew = a.dataset.id; checkAch(); persist(); syncCrewSubs(); renderSocial(); toast('You joined the crew!'); } catch (e) { toast('Could not join that crew.'); } },
  'crew-leave': () => openModal('Leave crew?', '<p>You can join another crew or start your own later.</p><button class="btn danger big" type="button" data-act="crew-leave-go">Leave</button>'),
  'crew-leave-go': async () => { const c = myCrew(), last = !!c && NET.crewM.length <= 1; try { if (S.crew) await DB.leaveCrew(S.crew, last); } catch (e) { /* leave anyway */ } S.crew = ''; persist(); closeModal(); syncCrewSubs(); renderSocial(); },
  'crew-forget': () => { S.crew = ''; persist(); syncCrewSubs(); renderSocial(); },
  'crew-claim': () => { const wk = weekKey(); if (S.crewClaim === wk) return; S.crewClaim = wk; S.coins += 400; FX.play('rare'); persist(); renderHead(); renderCrew(); toast('+400 coins for the crew goal!'); },
  'crew-del': a => tryAdmin(() => DB.delCrew(a.dataset.id), 'Crew deleted.'),
  'want-new': () => wantNew(),
  'want-go': async () => { if (muted()) return; try { await DB.addWant($('#wfish').value, $('#wnote').value.trim()); closeModal(); toast('Wish posted.'); } catch (e) { toast('Could not post that.'); } },
  'want-del': a => askConfirm('Remove this wish?', 'It will be taken off the wanted board.', 'Remove', () => tryAdmin(() => DB.delWant(a.dataset.id), 'Removed.')),
  'want-offer': a => {
    const fid = a.dataset.fid, i = S.bag.findIndex(f => f.fid === fid);
    if (i < 0) { toast('You do not have a ' + FISH[fid].name + ' in your bag.'); return; }
    openTrade(a.dataset.uid); const sel = $('#tfish'); if (sel) sel.value = String(i);
  },
  'share': async a => { const f = S.bag[+a.dataset.id]; if (f) await shareCatch(f.fid, f.size); },
  'gift-open': a => giftCoins(a.dataset.id),
  'gift-go': async a => {
    const amt = Math.floor(+$('#gamt2').value), uid = a.dataset.id;
    if (!(amt >= 1) || amt > S.coins) { $('#gerr').textContent = 'Enter an amount you can afford.'; return; }
    S.coins -= amt; renderHead();
    try { await DB.gift(uid, amt); S.st.gifts++; checkAch(); persist(); closeModal(); toast('Sent ' + amt.toLocaleString() + ' coins to ' + nameOf(uid) + '.'); }
    catch (e) { S.coins += amt; renderHead(); $('#gerr').textContent = 'The gift did not go through. Your coins are safe.'; }
  },
  'report': a => reportOpen(a),
  'report-go': async () => {
    if (!RP) return; const r = RP; REPORTED.add(r.kind + r.id);
    try { await DB.report({ kind: r.kind, ref: r.id, owner: r.uid, text: r.text, reason: $('#rreason').value }); closeModal(); toast('Thanks. An admin will take a look.'); } catch (e) { REPORTED.delete(r.kind + r.id); toast('Could not send the report.'); }
  },
  'rep-del': async a => { const r = REPS.filter(x => x.id === a.dataset.id)[0]; if (!r) return; try { if (r.kind === 'post') await DB.delPost(r.ref); else if (r.kind === 'comment') await DB.delComment(r.ref); else await DB.delChat(r.ref); } catch (e) { /* maybe already gone */ } try { await DB.delReport(r.id); } catch (e) { /* ignore */ } REPS = REPS.filter(x => x.id !== r.id); renderAdmin(); toast('Deleted.'); },
  'rep-mute': a => { const r = REPS.filter(x => x.id === a.dataset.id)[0]; if (r) tryAdmin(() => DB.ban(r.owner, nameOf(r.owner), 'Reported: ' + (r.reason || '')), 'Muted.'); },
  'rep-dismiss': async a => { try { await DB.delReport(a.dataset.id); } catch (e) { /* ignore */ } REPS = REPS.filter(x => x.id !== a.dataset.id); renderAdmin(); }
});

/* ================= cosmetics, mascot tutorial, backup ================= */
const COSLAB = { boat: 'Boat paint', fx: 'Rod effects', trail: 'Cast trails' }, COSKEY = { boat: 'boat', fx: 'fx', trail: 'trail' };
function cosSwatch(kind, c) {
  if (kind === 'boat') return '<div class="swatch" style="background:' + (c.hull ? 'linear-gradient(' + mixc(c.hull, '#ffffff', .35) + ',' + c.hull + ')' : 'linear-gradient(#e2b182,#a46b3c)') + '"></div>';
  const g = { spark: 'radial-gradient(circle,#fff 0,#ffe27a 35%,#8f5cf0 100%)', flame: 'radial-gradient(circle at 50% 80%,#ffd23f,#ff7a2a 55%,#c4211c)', rainbow: 'linear-gradient(90deg,#ff5d73,#ffd23f,#4cd964,#4dd0ff,#a78bfa)', aurora: 'radial-gradient(circle,#38f0d0,#a78bfa 60%,#ff7ad9)',
    bubble: 'radial-gradient(circle at 35% 35%,#fff,#a9d8ff 60%,#5ea8e8)', star: 'radial-gradient(circle,#fff6c9,#ffd84a 60%,#f1a21c)', heart: 'radial-gradient(circle at 35% 35%,#ffb3c9,#ff5d8f 65%,#c92a62)', petal: 'radial-gradient(circle at 35% 35%,#fff,#ffc2d9 60%,#f08fb4)' };
  return '<div class="swatch" style="background:' + (g[c.k] || 'linear-gradient(#cfd9e4,#9fb2c4)') + '"></div>';
}
function styleHTML() {
  let h = '<div class="h"><h2>Style</h2><span class="muted">Just for looks</span></div>';
  Object.keys(COS).forEach(kind => {
    h += '<div class="muted" style="margin:6px 2px 0;font-weight:800">' + COSLAB[kind] + '</div><div class="list">';
    COS[kind].forEach(c => {
      const own = !!S.cos.own[c.id], on = S.cos[COSKEY[kind]] === c.id;
      h += '<div class="row' + (on ? ' cur' : '') + '">' + cosSwatch(kind, c) + '<div class="info"><b>' + esc(c.n) + '</b></div>' +
        (on ? '<button class="btn" disabled type="button">Equipped</button>' : own ? '<button class="btn" type="button" data-act="cos-equip" data-id="' + c.id + '">Equip</button>' :
          '<button class="btn primary" type="button" data-act="cos-buy" data-id="' + c.id + '"' + (S.coins < c.price ? ' disabled' : '') + '>' + coinsHTML(c.price) + '</button>') + '</div>';
    });
    h += '</div>';
  });
  return h;
}
const cosKind = id => id[0] === 'b' ? 'boat' : id[0] === 'f' ? 'fx' : 'trail';
const cosCur = k => COSN[S.cos[k]] || {};

/* ---- Pip, the guide: a round bubble spirit with no gender ---- */
const mascot = px => '<svg viewBox="0 0 100 100" width="' + px + '" height="' + px + '" aria-hidden="true"><defs><radialGradient id="pipg" cx="38%" cy="32%" r="75%"><stop offset="0" stop-color="#d9f6ff"/><stop offset=".55" stop-color="#7fd0f2"/><stop offset="1" stop-color="#4a8fe0"/></radialGradient></defs>' +
  '<path d="M18 52 Q4 44 8 30 Q22 34 26 46Z" fill="#6fc2ec" stroke="#26467a" stroke-width="2.4" stroke-linejoin="round"/><path d="M82 52 Q96 44 92 30 Q78 34 74 46Z" fill="#6fc2ec" stroke="#26467a" stroke-width="2.4" stroke-linejoin="round"/>' +
  '<circle cx="50" cy="54" r="34" fill="url(#pipg)" stroke="#26467a" stroke-width="3"/><path d="M50 20 Q47 10 52 6" fill="none" stroke="#26467a" stroke-width="2.6" stroke-linecap="round"/><path d="M52 0 L54.4 5 L60 5.6 L55.8 9.4 L57 15 L52 12 L47 15 L48.2 9.4 L44 5.6 L49.6 5Z" fill="#ffd84a" stroke="#26467a" stroke-width="1.6" stroke-linejoin="round"/>' +
  '<ellipse cx="37" cy="52" rx="8.5" ry="10" fill="#fff" stroke="#26467a" stroke-width="2.2"/><ellipse cx="63" cy="52" rx="8.5" ry="10" fill="#fff" stroke="#26467a" stroke-width="2.2"/><circle cx="39" cy="54" r="5.4" fill="#26467a"/><circle cx="61" cy="54" r="5.4" fill="#26467a"/><circle cx="41" cy="51" r="2.2" fill="#fff"/><circle cx="63" cy="51" r="2.2" fill="#fff"/>' +
  '<ellipse cx="27" cy="66" rx="5.5" ry="3.2" fill="#ff8fb4" opacity=".75"/><ellipse cx="73" cy="66" rx="5.5" ry="3.2" fill="#ff8fb4" opacity=".75"/><path d="M43 70 Q50 78 57 70" fill="none" stroke="#26467a" stroke-width="2.6" stroke-linecap="round"/>' +
  '<path d="M26 40 Q32 28 44 26" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".7"/></svg>';
const TUT = [
  ['Hi, I\'m Pip!', 'Welcome to Floppy Fish. I\'ll show you around. It only takes a minute.'],
  ['Cast and hook', 'Tap Cast line, then wait. When the bobber dips and the screen says Bite, tap HOOK IT right away!'],
  ['Reel it in', 'Tap Reel when the white marker is over the green zone. Fill the catch meter before you slip too many times, or the fish gets away.'],
  ['Sell or keep', 'Sell a fish for coins, or keep it in your Bag. Bag fish can go to the Auction, be traded with friends, or be shown in your Display Case.'],
  ['The Town', 'Open Town to visit the Fishing Store (rods, boats, bait, enchants and style items), the Marketplace (sell fish), the Auction House and the Trade Station.'],
  ['Every day', 'Check Daily for quests and a login reward, join the Contest, and look for the weekend Festival. Weather and time of day change which fish bite!'],
  ['Friends and crews', 'Chat, trade and gift with friends, post your catches, or join a crew to hit weekly goals together. Be kind and have fun!']
];
let TUTI = 0;
function openTutorial() { TUTI = 0; openModal('How to play', '<div id="tutBody"></div>'); renderTutorial(); }
function renderTutorial() {
  const b = $('#tutBody'); if (!b) return; const t = TUT[TUTI], last = TUTI === TUT.length - 1;
  b.innerHTML = '<div class="tut"><div class="pip">' + mascot(96) + '</div><div class="bubble"><h3>' + esc(t[0]) + '</h3><p>' + esc(t[1]) + '</p></div>' +
    '<div class="dots">' + TUT.map((x, i) => '<i class="' + (i === TUTI ? 'on' : '') + '"></i>').join('') + '</div>' +
    '<div class="acts">' + (TUTI ? '<button class="btn" type="button" data-act="tut-back">Back</button>' : '<button class="btn" type="button" data-act="tut-skip">Skip</button>') +
    '<button class="btn primary" type="button" data-act="' + (last ? 'tut-skip' : 'tut-next') + '">' + (last ? 'Let\'s fish!' : 'Next') + '</button></div></div>';
}
function endTutorial() { S.tut = 1; persist(); closeModal(); }

/* ---- backup ---- */
let BKP = null;
function exportSave() {
  const j = JSON.stringify(S, null, 1);
  try { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([j], { type: 'application/json' })); a.download = 'floppy-fish-backup-' + dayKey() + '.json'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); toast('Backup file saved.'); }
  catch (e) { toast('Could not make a file. Try Copy backup instead.'); }
}
function copySave() {
  const j = JSON.stringify(S);
  const done = () => toast('Backup copied. Paste it somewhere safe.');
  if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(j).then(done, () => toast('Copy was blocked. Use Download instead.')); else toast('Copy is not available here. Use Download instead.');
}
function openRestore() {
  openModal('Restore a backup', '<p class="muted">This replaces your current game on this account with the backup. Make a backup of the current game first if you want to keep it.</p>' +
    '<div><label for="bkfile">Backup file</label><input type="file" id="bkfile" accept=".json,application/json"></div><div><label for="bktext">...or paste the backup text</label><textarea id="bktext" rows="4" placeholder="{ ... }"></textarea></div>' +
    '<div class="err" id="bkerr" role="alert"></div><button class="btn primary big" type="button" data-act="bk-check">Check backup</button>');
}
document.addEventListener('change', e => {
  if (e.target.id !== 'bkfile' || !e.target.files[0]) return;
  const r = new FileReader(); r.onload = () => { $('#bktext').value = String(r.result).slice(0, 2000000); }; r.readAsText(e.target.files[0]);
});
function checkBackup() {
  let o; try { o = JSON.parse($('#bktext').value); } catch (e) { $('#bkerr').textContent = 'That does not look like a Floppy Fish backup.'; return; }
  if (!o || typeof o !== 'object' || typeof o.coins !== 'number' || !o.pub || typeof o.pub.name !== 'string' || !Array.isArray(o.bag) || !o.st || typeof o.st.caught !== 'number') { $('#bkerr').textContent = 'That file is missing parts of a Floppy Fish save.'; return; }
  if (o.bag.length > 200) { $('#bkerr').textContent = 'That backup has too many fish in the bag.'; return; }
  BKP = o;
  openModal('Replace your game?', '<div class="card"><b>' + esc(o.pub.name) + '</b><div class="muted">' + (+o.coins).toLocaleString() + ' coins · ' + (+o.st.caught).toLocaleString() + ' fish caught · ' + Object.keys(o.book || {}).length + ' species</div></div>' +
    '<p>Your current game will be replaced. This cannot be undone.</p><button class="btn danger big" type="button" data-act="bk-go">Replace my game</button>');
}
function restoreBackup() {
  if (!BKP) return; const keepCrew = S.crew; S = migrate(BKP); BKP = null; if (!S.crew) S.crew = keepCrew || '';
  S.q = null; ensureDaily(); checkAch(); persist(); DB.saveNow(S); syncPub(); syncCrewSubs(); closeModal(); renderAll(); toast('Backup restored.');
}

Object.assign(ACT, {
  'cos-buy': a => {
    const c = COSN[a.dataset.id]; if (!c || S.cos.own[c.id] || S.coins < c.price) return;
    S.coins -= c.price; S.cos.own[c.id] = 1; S.cos[COSKEY[cosKind(c.id)]] = c.id; FX.play('coin'); persist(); renderHead(); renderStore(); toast('Bought ' + c.n + ' and equipped it.');
  },
  'cos-equip': a => { const c = COSN[a.dataset.id]; if (!c || !S.cos.own[c.id]) return; S.cos[COSKEY[cosKind(c.id)]] = c.id; FX.play('click'); persist(); renderStore(); },
  'tutorial': () => openTutorial(), 'tut-next': () => { TUTI = Math.min(TUT.length - 1, TUTI + 1); renderTutorial(); }, 'tut-back': () => { TUTI = Math.max(0, TUTI - 1); renderTutorial(); }, 'tut-skip': () => endTutorial(),
  'bk-export': () => exportSave(), 'bk-copy': () => copySave(), 'bk-open': () => openRestore(), 'bk-check': () => checkBackup(), 'bk-go': () => restoreBackup()
});

/* ================= Town: four places in one tab ================= */
let townView = '';
const townOn = t => t.id !== 'stickers' || FEATURES.stickers;
const TOWN = [
  { id: 'store', n: 'Fishing Store', d: 'Buy rods, boats, bait and more. Sell fish to the shop.', view: '#shopView' },
  { id: 'sell', n: 'Marketplace', d: 'Set your own price and sell fish to other players.', view: '#sellView' },
  { id: 'auction', n: 'Auction House', d: 'Bid on fish or put your own up for auction.', view: '#marketView' },
  { id: 'trade', n: 'Trade Station', d: 'Trade or gift fish with your friends.', view: '#tradeView' },
  { id: 'stickers', n: 'Sticker Gacha', d: 'Pull collectible stickers with coins or diamonds. Gift them and use them in chat.', view: '#stickerView' }
];
function townArt(id) {
  const bg = { store: ['#ffb36b', '#d9602f'], sell: ['#7fd6a4', '#2f9a6a'], auction: ['#b9a2ff', '#5a49c9'], trade: ['#7ec8ff', '#3a6fd9'], stickers: ['#ff9ad5', '#8a5cf0'] }[id];
  let a = '';
  if (id === 'store') a = '<rect x="20" y="62" width="280" height="7" rx="3" fill="#7a4a2a"/><rect x="20" y="100" width="280" height="7" rx="3" fill="#7a4a2a"/>' +
    '<rect x="40" y="36" width="26" height="26" rx="6" fill="#fff" opacity=".85"/><circle cx="53" cy="49" r="7" fill="#ff5d73"/><rect x="45" y="30" width="16" height="8" rx="3" fill="#7a4a2a"/>' +
    '<path d="M120 100 L215 18" stroke="#6b4a2b" stroke-width="5" stroke-linecap="round"/><path d="M215 18 Q240 24 232 52" stroke="#fff" stroke-width="2" fill="none"/><circle cx="232" cy="56" r="5" fill="#ff5d73"/>' +
    '<path d="M255 62 q-4-22 12-22 q16 0 12 22z" fill="#ffd166"/><path d="M262 40 v-8 h10 v8" fill="none" stroke="#fff" stroke-width="3"/>';
  else if (id === 'sell') a = '<path d="M20 30 h280 l-14 26 h-252z" fill="#fff"/>' + [0, 1, 2, 3, 4, 5, 6].map(i => '<path d="M' + (20 + i * 40) + ' 30 h20 l-' + (i % 2 ? 0 : 0) + ' 0 l-7 26 h-14z" fill="#e8504a" opacity="' + (i % 2 ? 0 : 1) + '"/>').join('') +
    '<rect x="30" y="86" width="260" height="22" rx="4" fill="#8a5a33"/><ellipse cx="90" cy="82" rx="30" ry="11" fill="#ffa63d"/><path d="M62 82 l-12-9 v18z" fill="#ffa63d"/><circle cx="104" cy="79" r="3" fill="#fff"/>' +
    '<ellipse cx="200" cy="80" rx="26" ry="10" fill="#6ea8ff"/><path d="M226 80 l12-8 v16z" fill="#6ea8ff"/><circle cx="188" cy="78" r="3" fill="#fff"/><circle cx="270" cy="76" r="9" fill="#ffd166"/>';
  else if (id === 'auction') a = '<rect x="80" y="86" width="160" height="16" rx="5" fill="#4a3a96"/><rect x="104" y="72" width="112" height="14" rx="5" fill="#6a56c8"/>' +
    '<g transform="rotate(-28 160 40)"><rect x="118" y="28" width="68" height="26" rx="7" fill="#c98a4b"/><rect x="146" y="50" width="12" height="46" rx="5" fill="#a56a35"/></g>' +
    '<g fill="#fff" opacity=".9"><path d="M40 28 l3 8 8 3 -8 3 -3 8 -3-8 -8-3 8-3z"/><path d="M270 40 l2 6 6 2 -6 2 -2 6 -2-6 -6-2 6-2z"/><circle cx="262" cy="86" r="6" fill="#ffd166"/></g>';
  else if (id === 'stickers') a = '<g transform="translate(30 6) rotate(-10 40 50)">' + stkSVG('s37', 90) + '</g><g transform="translate(110 14) rotate(8 40 50)">' + stkSVG('s31', 90) + '</g><g transform="translate(200 4) rotate(-6 40 50)">' + stkSVG('s24', 90) + '</g>';
  else a = '<path d="M30 46 q50 -34 110 0 l-8 -9 M140 46 l-10 9" stroke="#fff" stroke-width="5" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="M290 82 q-50 34 -110 0 l8 9 M180 82 l10 -9" stroke="#fff" stroke-width="5" fill="none" stroke-linecap="round" stroke-linejoin="round"/>' +
    '<ellipse cx="70" cy="86" rx="30" ry="12" fill="#ffa63d"/><path d="M40 86 l-14-10 v20z" fill="#ffa63d"/><circle cx="86" cy="83" r="3" fill="#fff"/><ellipse cx="250" cy="36" rx="30" ry="12" fill="#c77dff"/><path d="M280 36 l14 -10 v20z" fill="#c77dff"/><circle cx="234" cy="33" r="3" fill="#fff"/>';
  return '<svg viewBox="0 0 320 110" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs><linearGradient id="tg' + id + '" x1="0" x2="1" y1="0" y2="1"><stop offset="0" stop-color="' + bg[0] + '"/><stop offset="1" stop-color="' + bg[1] + '"/></linearGradient></defs><rect width="320" height="110" fill="url(#tg' + id + ')"/>' + a + '</svg>';
}
function renderTown() {
  const menu = $('#townMenu'), sub = $('#townSub'); if (!menu) return;
  menu.hidden = !!townView; sub.hidden = !townView;
  if (!townView) {
    const live = NET.auctions.filter(a => a.status === 'open' && a.endsAt > Date.now()).length, offers = ONLINE ? incoming().length : 0;
    menu.innerHTML = '<div class="h"><h2>Town</h2><span class="muted">Where do you want to go?</span></div>' + TOWN.filter(townOn).map(t =>
      '<button type="button" class="town" data-act="town-go" data-id="' + t.id + '"><div class="tart">' + townArt(t.id) + '</div><div class="tinfo"><b>' + t.n + '</b><span>' + t.d + '</span></div>' +
      (t.id === 'auction' && live ? '<i class="tbadge">' + live + ' live</i>' : '') + (t.id === 'trade' && offers ? '<i class="tbadge">' + offers + ' new</i>' : '') + (t.id === 'sell' && ONLINE && NET.market.length ? '<i class="tbadge">' + NET.market.length + ' for sale</i>' : '') + '</button>').join('');
    return;
  }
  const T = TOWN.filter(t => t.id === townView)[0];
  $('#townTitle').textContent = T.n;
  TOWN.forEach(t => { $(t.view).hidden = t.id !== townView; });
  ({ store: renderStore, sell: renderMarketplace, auction: renderMarket, trade: renderTrade, stickers: renderStickers })[townView]();
}
function renderTrade() {
  const el = $('#tradeView'); if (!el) return;
  if (!ONLINE) { el.innerHTML = offlineCard('The trade station'); return; }
  const out = NET.trades.filter(t => t.status === 'open' && t.from === DB.uid), inc = incoming();
  let h = '<div class="card pipcard">' + mascot(56) + '<div>Trade or gift fish with your friends. Your fish waits inside the offer until your friend answers.</div></div>' +
    '<button class="btn primary big" type="button" data-act="trade-pick">Start a trade</button>';
  if (inc.length) h += panel('Offers for you', '<div class="list">' + inc.map(tradeRow).join('') + '</div>');
  if (out.length) h += panel('Your offers', '<div class="list">' + out.map(tradeRow).join('') + '</div>');
  h += '<div class="stack">' + wantsHTML() + '</div>';
  setHTML(el, h);
}
Object.assign(ACT, {
  'town-go': a => { townView = a.dataset.id; $('#main').scrollTop = 0; renderTown(); },
  'town-back': () => { townView = ''; $('#main').scrollTop = 0; renderTown(); },
  'trade-pick': () => {
    const fr = Object.keys(NET.friends).sort((a, b) => (isOn(b) - isOn(a)) || nameOf(a).localeCompare(nameOf(b)));
    openModal('Trade with a friend', fr.length ? '<div class="stack">' + fr.map(id => '<div class="prow2">' + avDot(id) + '<div class="info"><b>' + esc(nameOf(id)) + '</b><span>' + (isOn(id) ? 'Online now' : 'Offline') + '</span></div><button class="btn primary sm" type="button" data-act="trade-open" data-id="' + esc(id) + '">Trade</button></div>').join('') + '</div>'
      : '<p class="muted">You have no friends yet. Open Social, then People, and tap Add friend. You can trade once they accept.</p><button class="btn primary big" type="button" data-act="modal-close">OK</button>');
  }
});
/* ask before selling fish */
['sell', 'sellall', 'sellshown'].forEach(k => {
  const orig = ACT[k];
  ACT[k] = (a, e) => {
    let t, m;
    if (k === 'sell') { const f = S.bag[+a.dataset.id]; if (!f || !FISH[f.fid]) return; t = 'Sell the ' + FISH[f.fid].name + '?'; m = fmtSize(f.size) + ' for ' + f.value.toLocaleString() + ' coins.'; }
    else if (k === 'sellall') { if (!S.bag.length) return; t = 'Sell everything?'; m = 'All ' + S.bag.length + ' fish in your bag for ' + S.bag.reduce((s, f) => s + f.value, 0).toLocaleString() + ' coins.'; }
    else { const it = bagItems(); if (!it.length) return; t = 'Sell these ' + it.length + ' fish?'; m = 'You will get ' + it.reduce((s, x) => s + x.f.value, 0).toLocaleString() + ' coins.'; }
    askConfirm(t, m, 'Sell', () => orig(a, e), 'ok');
  };
});

/* ================= Fishing Store (buy / sell to the shop) and Marketplace (players set prices) ================= */
let storeTab = 'buy';
const storeSeg = () => '<div class="seg two"><button type="button" data-act="store-tab" data-id="buy" class="' + (storeTab === 'buy' ? 'on' : '') + '">Buy</button><button type="button" data-act="store-tab" data-id="sell" class="' + (storeTab === 'sell' ? 'on' : '') + '">Sell fish</button></div>';
function renderStore() {
  if (storeTab === 'sell') { renderBag('#shopView', storeSeg()); return; }
  renderShop(); $('#shopView').insertAdjacentHTML('afterbegin', storeSeg());
}
function renderMarketplace() {
  const el = $('#sellView'); if (!el) return;
  if (!ONLINE) { el.innerHTML = offlineCard('The marketplace'); return; }
  const F = FLT.mkt, q = F.q.trim().toLowerCase(), all = NET.market.filter(l => l.status === 'open' && l.fish && FISH[l.fish.fid]);
  const mine = all.filter(l => l.seller === DB.uid);
  let list = all.filter(l => l.seller !== DB.uid);
  const total = list.length;
  if (q) list = list.filter(l => FISH[l.fish.fid].name.toLowerCase().includes(q) || nameOf(l.seller).toLowerCase().includes(q));
  if (F.r !== 'all') list = list.filter(l => FISH[l.fish.fid].r === +F.r);
  const by = { new: (a, b) => b.t - a.t, low: (a, b) => a.price - b.price, high: (a, b) => b.price - a.price, rarity: (a, b) => FISH[b.fish.fid].r - FISH[a.fish.fid].r, size: (a, b) => b.fish.size - a.fish.size };
  list.sort(by[F.s] || by.new);
  const open = !!MORE.mkt, shown = open ? list : list.slice(0, PAGE.mkt);
  const row = (l, own) => { const d = FISH[l.fish.fid];
    return '<div class="row"><div class="pic">' + fishPic(d) + '</div><div class="info"><b>' + esc(d.name) + '</b><span><span class="pill r' + d.r + '">' + RN[d.r] + '</span> ' + fmtSize(l.fish.size) + '</span>' +
      '<span>' + (own ? 'Your listing' : 'Seller ' + whoBtn(l.seller)) + ' · shop pays ' + (l.fish.value || 0).toLocaleString() + '</span></div>' +
      '<div class="stack" style="gap:6px">' + (own ? '<button class="btn sm" type="button" data-act="mk-cancel" data-id="' + esc(l.id) + '">Cancel</button><b class="mkp">' + coinsHTML(l.price) + '</b>'
        : '<button class="btn primary" type="button" data-act="mk-buy" data-id="' + esc(l.id) + '"' + (S.coins < l.price ? ' disabled' : '') + '>' + coinsHTML(l.price) + '</button>' + (S.coins < l.price ? '<span class="hint">Need ' + (l.price - S.coins).toLocaleString() + ' more</span>' : '')) + '</div></div>'; };
  let h = '<div class="h"><h2>Marketplace</h2><span class="muted">5% fee when your fish sells</span></div>' +
    '<button class="btn primary big" type="button" data-act="mk-new">Sell a fish at my price</button>';
  if (mine.length) h += panel('Your listings (' + mine.length + ')', '<div class="list">' + mine.map(l => row(l, true)).join('') + '</div>');
  h += '<div class="h"><h3>For sale</h3><span class="muted">' + total + (total === 1 ? ' fish' : ' fish') + '</span></div>';
  if (total) h += '<div class="fbar"><input type="search" id="mktq" data-flt="mkt.q" placeholder="Search fish or sellers" aria-label="Search the marketplace" value="' + esc(F.q) + '">' +
    '<select data-flt="mkt.r" aria-label="Filter by rarity">' + optsHTML(RAREOPTS, F.r) + '</select>' +
    '<select data-flt="mkt.s" aria-label="Sort listings">' + optsHTML([['new', 'Newest'], ['low', 'Lowest price'], ['high', 'Highest price'], ['rarity', 'Rarest'], ['size', 'Biggest']], F.s) + '</select></div>';
  h += total ? '<div class="list">' + (shown.length ? shown.map(l => row(l, false)).join('') : '<div class="card muted">No listings match that search.</div>') + '</div>' + (list.length > PAGE.mkt ? moreBtn('mkt', list.length - PAGE.mkt, open) : '')
    : '<div class="card muted pipcard">' + mascot(56) + '<div>No fish are for sale right now. Be the first: pick a fish from your bag and set your own price.</div></div>';
  setHTML(el, h);
}
function openMarketList() {
  if (muted()) return;
  if (!S.bag.length) { toast('Your bag is empty. Keep a fish first.'); return; }
  if (NET.market.filter(l => l.seller === DB.uid).length >= 10) { toast('You can have 10 listings at a time.'); return; }
  openModal('Sell to players', '<div><label for="mfish">Fish</label><select id="mfish">' + fishOpts() + '</select></div>' +
    '<div><label for="mprice">Your price (coins)</label><input type="number" id="mprice" min="1" max="100000000" inputmode="numeric" value="' + Math.round(S.bag[0].value * 1.5) + '"></div>' +
    '<p class="hint" id="mhint">The shop would pay ' + S.bag[0].value.toLocaleString() + '. You get 95% of your price when it sells. You can cancel before it sells and the fish comes back.</p><div class="err" id="merr"></div>' +
    '<button class="btn primary big" type="button" data-act="mk-go">List fish</button>');
}
document.addEventListener('change', e => {
  if (e.target.id !== 'mfish') return; const f = S.bag[+e.target.value]; if (!f) return;
  $('#mprice').value = Math.round(f.value * 1.5); $('#mhint').textContent = 'The shop would pay ' + f.value.toLocaleString() + '. You get 95% of your price when it sells. You can cancel before it sells and the fish comes back.';
});
async function listMarket() {
  const i = +$('#mfish').value, price = Math.floor(+$('#mprice').value), f = S.bag[i];
  if (!f) { closeModal(); return; }
  if (!(price >= 1 && price <= 100000000)) { $('#merr').textContent = 'Enter a price between 1 and 100,000,000.'; return; }
  S.bag.splice(i, 1); persist(); renderHead();
  try { await DB.listFish({ fid: f.fid, size: f.size, value: f.value }, price); closeModal(); toast('Listed for ' + price.toLocaleString() + ' coins.'); DB.saveNow(S); renderAll(); }
  catch (e) { S.bag.splice(i, 0, f); persist(); $('#merr').textContent = 'Could not list the fish. Try again.'; renderAll(); }
}
async function buyListing(id) {
  const l = NET.market.filter(x => x.id === id)[0];
  if (!l) { toast('That listing is gone.'); return; }
  if (l.seller === DB.uid) return;
  if (S.coins < l.price) { toast('You do not have enough coins.'); return; }
  S.coins -= l.price; persist(); renderHead();
  let r; try { r = await DB.buyListing(id); } catch (e) { r = { ok: false, err: 'The purchase did not go through. Try again.' }; }
  if (!r.ok) { S.coins += l.price; persist(); renderAll(); toast(r.err); return; }
  FX.play('coin'); DB.saveNow(S); toast('Bought! Your fish is on its way to your bag.'); renderAll();
}
Object.assign(ACT, {
  'store-tab': a => { storeTab = a.dataset.id; renderStore(); },
  'mk-new': () => openMarketList(),
  'mk-go': () => listMarket(),
  'mk-buy': a => { const l = NET.market.filter(x => x.id === a.dataset.id)[0]; if (!l || !FISH[l.fish.fid]) return; askConfirm('Buy the ' + FISH[l.fish.fid].name + '?', fmtSize(l.fish.size) + ' from ' + nameOf(l.seller) + ' for ' + l.price.toLocaleString() + ' coins.', 'Buy', () => buyListing(l.id), 'ok'); },
  'mk-cancel': async a => { let ok = false; try { ok = await DB.cancelListing(a.dataset.id); } catch (e) { /* shown below */ } toast(ok ? 'Listing cancelled. Your fish is coming back to your bag.' : 'Could not cancel. It may already be sold.'); }
});

/* ================= Stickers: gacha, album, gifting, diamonds ================= */
let stkTab = 'pull';
const diaI = n => '<svg class="gem" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 22 L2 9 L7 3 H17 L22 9z" fill="#5bc8ff" stroke="#1d6fd0" stroke-width="1.6" stroke-linejoin="round"/><path d="M2 9 H22 M8 9 L12 22 L16 9 M7 3 L8 9 M17 3 L16 9" stroke="#fff" stroke-width="1.2" fill="none" opacity=".8"/></svg>' + (n == null ? '' : Number(n).toLocaleString());
const stkOwned = () => Object.keys(S.stk || {}).filter(k => STKM[k] && S.stk[k] > 0);
const PAY_ON = () => ONLINE && !!DB.payments;
function stkTile(id, extra) {
  const d = STKM[id], n = (S.stk || {})[id] || 0;
  return '<button type="button" class="stk r' + d[2] + (n ? '' : ' locked') + '" data-act="stk-open" data-id="' + id + '"' + (extra || '') + ' aria-label="' + (n ? esc(d[1]) : 'Locked sticker') + '">' + stkSVG(id) + (n > 1 ? '<i class="cnt">x' + n + '</i>' : '') + '<span>' + (n ? esc(d[1]) : '???') + '</span></button>';
}
function oddsHTML(cur) {
  const o = GACHA[cur].odds;
  return STKR.map((r, i) => '<div class="odd"><span class="pill r' + i + '">' + r + '</span><b>' + o[i] + '%</b></div>').join('');
}
function renderStickers() {
  const el = $('#stickerView'); if (!el) return;
  const own = stkOwned().length, tabs = '<div class="seg small" id="stkSeg"><button type="button" data-act="stk-tab" data-id="pull"' + (stkTab === 'pull' ? ' class="on"' : '') + '>Pull</button><button type="button" data-act="stk-tab" data-id="album"' + (stkTab === 'album' ? ' class="on"' : '') + '>Album ' + own + '/' + STK.length + '</button></div>';
  let h = '<div class="wallet"><span class="wchip">' + coinsHTML(S.coins) + '</span>' + (ONLINE ? '<span class="wchip">' + diaI(NET.dia) + (PAY_ON() ? '<button type="button" class="plus" data-act="dia-topup" aria-label="Top up diamonds">+</button>' : '') + '</span>' : '') + '</div>' + tabs;
  if (stkTab === 'album') {
    h += '<div class="stkgrid">' + STK.slice().sort((x, y) => x[2] - y[2]).map(s => stkTile(s[0])).join('') + '</div>' + '<p class="muted">Tap a sticker to gift it or see its details. Stickers you own can be sent in chat.</p>';
  } else {
    const c = GACHA.coin, d = GACHA.dia, haveD = ONLINE, can = n => S.coins >= n, canD = n => NET.dia >= n;
    h += '<div class="gbanner gcoin"><div class="gtop"><b>Coin Capsule</b><button type="button" class="link" data-act="stk-odds" data-id="coin">Odds</button></div><div class="gart">' + stkSVG('s06', 64) + stkSVG('s02', 64) + stkSVG('s11', 64) + '</div><div class="gbtns">' +
      '<button type="button" class="btn primary" data-act="stk-pull" data-cur="coin" data-n="1"' + (can(c.one) ? '' : ' disabled') + '>Pull x1<small>' + coinsHTML(c.one) + '</small></button>' +
      '<button type="button" class="btn primary" data-act="stk-pull" data-cur="coin" data-n="10"' + (can(c.ten) ? '' : ' disabled') + '>Pull x10<small>' + coinsHTML(c.ten) + '</small></button></div></div>';
    if (haveD) h += '<div class="gbanner gdia"><div class="gtop"><b>Diamond Capsule</b><button type="button" class="link" data-act="stk-odds" data-id="dia">Odds</button></div><div class="gart">' + stkSVG('s31', 64) + stkSVG('s37', 64) + stkSVG('s38', 64) + '</div>' +
      '<p class="gnote">Better odds. A x10 pull always includes a Rare or better. A Epic or better is guaranteed within ' + d.pity + ' pulls (' + Math.max(0, d.pity - (S.stkPity || 0)) + ' left).</p><div class="gbtns">' +
      '<button type="button" class="btn primary" data-act="stk-pull" data-cur="dia" data-n="1"' + (canD(d.one) ? '' : ' disabled') + '>Pull x1<small>' + diaI(d.one) + '</small></button>' +
      '<button type="button" class="btn primary" data-act="stk-pull" data-cur="dia" data-n="10"' + (canD(d.ten) ? '' : ' disabled') + '>Pull x10<small>' + diaI(d.ten) + '</small></button></div>' +
      (PAY_ON() ? '<button type="button" class="btn" data-act="dia-topup">Get diamonds</button>' : '<p class="muted">Diamond top-up is not set up yet.</p>') + '</div>';
    else h += '<p class="muted">Sign in online to use diamonds.</p>';
    h += '<p class="muted tiny">Gacha rewards are random. Odds are shown for every capsule. Stickers are digital collectibles with no cash value.</p>';
  }
  setHTML(el, h);
}
function rollRarity(odds, minR) {
  let t = odds.reduce((a, b) => a + b, 0), x = Math.random() * t, r = 0;
  for (let i = 0; i < odds.length; i++) { x -= odds[i]; if (x < 0) { r = i; break; } }
  return Math.max(r, minR || 0);
}
function pickSticker(r) { const pool = STK.filter(s => s[2] === r); return pool[Math.floor(Math.random() * pool.length)][0]; }
function doPulls(cur, n) {
  const G = GACHA[cur], out = [];
  for (let i = 0; i < n; i++) {
    let minR = 0;
    if (cur === 'dia') {
      if (n === 10 && i === 9 && !out.some(id => STKM[id][2] >= 2)) minR = 2;
      if ((S.stkPity || 0) >= G.pity - 1) minR = Math.max(minR, 3);
    }
    let r = rollRarity(G.odds, minR);
    if (cur === 'dia' && minR === 3 && r === 3 && Math.random() < .15) r = 4;
    if (cur === 'dia') S.stkPity = r >= 3 ? 0 : (S.stkPity || 0) + 1;
    const id = pickSticker(r); out.push(id);
  }
  return out;
}
async function stkPull(cur, n) {
  if (pulling) return; const G = GACHA[cur], cost = n === 10 ? G.ten : G.one;
  if (cur === 'coin') { if (S.coins < cost) { toast('Not enough coins.'); return; } }
  else { if (!ONLINE) { toast('Diamonds need an online account.'); return; } if (NET.dia < cost) { toast('Not enough diamonds.'); return; } }
  pulling = true;
  try {
    if (cur === 'coin') S.coins -= cost; else await DB.spendDia(cost);
    const got = doPulls(cur, n), fresh = got.map(id => !(S.stk[id] > 0));
    got.forEach(id => { S.stk[id] = (S.stk[id] || 0) + 1; }); S.st.stkPulls = (S.st.stkPulls || 0) + n;
    DB.saveNow ? DB.saveNow(S) : persist(); persist(); renderAll(); showPullResult(got, fresh);
    if (got.some(id => STKM[id][2] >= 3)) FX.play('ach'); else FX.play('coin');
  } catch (e) { toast('Pull failed. You were not charged.'); if (cur === 'coin') { S.coins += cost; persist(); } }
  pulling = false;
}
let pulling = false;
function showPullResult(ids, fresh) {
  const best = Math.max.apply(null, ids.map(id => STKM[id][2]));
  openModal(ids.length > 1 ? 'You got ' + ids.length + ' stickers' : 'You got a sticker', '<div class="pullgrid' + (ids.length === 1 ? ' one' : '') + '">' + ids.map((id, i) => {
    const d = STKM[id]; return '<div class="pc r' + d[2] + '" style="--i:' + i + '">' + stkSVG(id) + '<b>' + esc(d[1]) + '</b><span class="pill r' + d[2] + '">' + STKR[d[2]] + '</span>' + (fresh[i] ? '<i class="newb">NEW</i>' : '') + '</div>';
  }).join('') + '</div><div class="acts"><button class="btn primary" type="button" data-act="close-modal">Nice!</button></div>' + (best >= 3 ? '<div class="burst" aria-hidden="true"></div>' : ''));
}
function openTopup() {
  if (!PAY_ON()) { toast('Top-up is not set up yet.'); return; }
  openModal('Get diamonds', '<p class="muted">Pay with GCash, Maya or QR Ph (works with Maribank and most bank apps). You pay on a secure PayMongo page. Diamonds arrive in a few seconds.</p><div class="pkgs">' +
    DPKG.map(p => '<button type="button" class="pkg" data-act="dia-buy" data-id="' + p.id + '">' + (p.tag ? '<i class="ptag">' + p.tag + '</i>' : '') + '<div class="pg">' + diaI(p.dia) + '</div><b>₱' + p.php + '</b></button>').join('') +
    '</div><p class="muted tiny">Diamonds are digital items and are not refundable. Players under 18 should ask a parent or guardian first. Problem with a payment? Message the admin with your PayMongo receipt.</p>');
}
async function buyDia(id) {
  const p = DPKG.filter(x => x.id === id)[0]; if (!p) return;
  askConfirm('Buy ' + p.dia + ' diamonds?', 'You will pay ₱' + p.php + ' on the PayMongo checkout page (GCash, Maya or QR Ph).', 'Continue to payment', async () => {
    toast('Opening checkout...');
    try { const url = await DB.createCheckout(id); DB.saveNow && DB.saveNow(S); location.href = url; } catch (e) { toast('Could not open checkout. Try again.'); }
  }, 'ok');
}
function stkPicker(forChat, to) {
  const own = stkOwned();
  if (!own.length) { openModal('Stickers', '<p class="muted">You do not have stickers yet. Pull some at Town › Sticker Gacha.</p>'); return; }
  openModal(forChat ? 'Send a sticker' : 'Pick a sticker to gift', '<div class="stkgrid">' + own.sort().map(id => '<button type="button" class="stk r' + STKM[id][2] + '" data-act="' + (forChat ? 'th-stk-send' : 'stk-giftgo') + '" data-id="' + id + '"' + (to ? ' data-to="' + esc(to) + '"' : '') + '>' + stkSVG(id) + (S.stk[id] > 1 ? '<i class="cnt">x' + S.stk[id] + '</i>' : '') + '<span>' + esc(STKM[id][1]) + '</span></button>').join('') + '</div>');
}
Object.assign(ACT, {
  'stk-tab': a => { stkTab = a.dataset.id; renderStickers(); },
  'stk-pull': a => { const cur = a.dataset.cur, n = +a.dataset.n, G = GACHA[cur], cost = n === 10 ? G.ten : G.one;
    askConfirm('Pull x' + n + '?', 'This costs ' + cost.toLocaleString() + (cur === 'coin' ? ' coins' : ' diamonds') + '.', 'Pull', () => stkPull(cur, n), 'ok'); },
  'stk-odds': a => openModal(GACHA[a.dataset.id].label + ' odds', '<div class="odds">' + oddsHTML(a.dataset.id) + '</div><p class="muted">Each pull rolls a rarity, then a random sticker of that rarity.' + (a.dataset.id === 'dia' ? ' A x10 pull always includes a Rare or better, and an Epic or better is guaranteed within ' + GACHA.dia.pity + ' pulls.' : '') + '</p>'),
  'stk-open': a => {
    const id = a.dataset.id, d = STKM[id], n = S.stk[id] || 0;
    openModal(n ? d[1] : 'Locked sticker', '<div class="stkdet r' + d[2] + (n ? '' : ' locked') + '">' + stkSVG(id) + '</div><p style="text-align:center"><span class="pill r' + d[2] + '">' + STKR[d[2]] + '</span>' + (n ? ' You own ' + n : ' Not found yet') + '</p>' +
      (n && ONLINE ? '<div class="acts"><button class="btn primary" type="button" data-act="stk-giftpick" data-id="' + id + '">Gift to a friend</button></div>' : ''));
  },
  'stk-giftpick': a => {
    const id = a.dataset.id, fr = Object.keys(NET.friends);
    if (!fr.length) { toast('Add a friend first.'); return; }
    openModal('Gift ' + STKM[id][1], '<div class="list">' + fr.map(f => '<div class="prow2"><div class="avw">' + ava(avOf(f), '') + '</div><div class="info"><b>' + esc(nameOf(f)) + '</b></div><button class="btn primary sm" type="button" data-act="stk-giftsend" data-id="' + id + '" data-to="' + esc(f) + '">Send</button></div>').join('') + '</div>');
  },
  'stk-giftsend': a => {
    const id = a.dataset.id, to = a.dataset.to, n = S.stk[id] || 0; if (!n) return;
    const go = async () => {
      S.stk[id] = n - 1; if (S.stk[id] <= 0) delete S.stk[id]; persist(); closeModal();
      try { await DB.sendMail(to, { type: 'sticker', id, why: 'gift' }); S.st.gifts++; DB.saveNow && DB.saveNow(S); toast('Sticker sent to ' + nameOf(to) + '.'); }
      catch (e) { S.stk[id] = (S.stk[id] || 0) + 1; persist(); toast('Could not send the sticker.'); }
      renderAll();
    };
    if (n === 1) askConfirm('Gift your only copy?', 'You will lose ' + STKM[id][1] + ' from your album.', 'Gift it', go, 'ok'); else go();
  },
  'stk-giftto': a => { closeModal(); stkPicker(false, a.dataset.id); },
  'stk-giftgo': a => ACT['stk-giftsend'](a),
  'dia-topup': () => openTopup(),
  'dia-buy': a => { closeModal(); buyDia(a.dataset.id); },
  'th-stk': () => { if (DMF) stkPicker(true); },
  'th-stk-send': async a => {
    const id = a.dataset.id; if (!DMF || !S.stk[id] || muted() || slow('dm')) return; closeModal();
    try { await DB.sendDM(DMF, 'Sticker', null, id); S.st.chats++; checkAch(); persist(); } catch (e) { toast('Sticker not sent.'); }
  },
  'close-modal': () => closeModal()
});
/* after paying on PayMongo the player returns to ?paid=1 */
(() => {
  try {
    const q = new URLSearchParams(location.search), p = q.get('paid');
    if (p) { history.replaceState(null, '', location.pathname + location.hash); setTimeout(() => { if (p === '1') { notify('info', 'Payment received. Your diamonds will appear in a few seconds.', { sound: 'coin' }); } else toast('Payment cancelled.'); }, 1500); }
  } catch (e) {}
})();

/* ================= Angler Rank + seasons ================= */
let SEAS = false, SEU = null, SEL = [], rkTimer = 0;
const rpOf = st => st && st.rs === seasonNo() ? (st.rp || 0) : 0;
const rkMini = st => st && st.rs === seasonNo() ? '<span class="rkmini" title="' + esc(rankOf(st.rp).label) + '">' + rankSVG(rankOf(st.rp).ti, 16) + '</span>' : '';
function ownedTitles() {
  const L = ACHS.filter(a => a.t && S.ach[a.id]).map(a => ({ id: a.id, t: a.t })), seen = {};
  (S.rk.hist || []).forEach(h => { if (h.ti >= 1) seen[h.ti] = 1; });
  Object.keys(seen).forEach(ti => L.push({ id: 'sr' + ti, t: RANKS[ti].n + ' Angler' }));
  if ((S.rk.hist || []).some(h => h.champ)) L.push({ id: 'srC', t: 'Season Champion' });
  return L;
}
function titleText(id) {
  if (!id) return '';
  if (id === 'srC') return (S.rk.hist || []).some(h => h.champ) ? 'Season Champion' : '';
  if (/^sr\d$/.test(id)) return (S.rk.hist || []).some(h => h.ti === +id.slice(2)) ? RANKS[+id.slice(2)].n + ' Angler' : '';
  return ACH[id] && S.ach[id] ? ACH[id].t || '' : '';
}
function addRP(n) {
  if (!S || !n) return; checkSeason();
  const before = rankOf(S.rk.rp).step; S.rk.rp += n;
  const a = rankOf(S.rk.rp); if (a.ti > S.rk.peak) S.rk.peak = a.ti;
  if (a.step > before) { notify('ach', 'Rank up: ' + a.label + '!', { sound: 'ach' }); FX.buzz([40, 30, 40]); }
  if ($('#todayRow')) renderToday();
  if (SEAS) renderSeason();
  clearTimeout(rkTimer); rkTimer = setTimeout(rkSubmit, 4000);
}
function rkSubmit() { if (ONLINE && S && !muted2() && S.rk.rp > 0) DB.submitSeason(S.rk.s, { name: S.pub.name, rp: S.rk.rp, ti: rankOf(S.rk.rp).ti }).catch(() => {}); }
function checkSeason() {
  if (!S || !S.rk) return;
  const cur = seasonNo();
  if (S.rk.s < cur) {
    const old = S.rk, ti = Math.max(old.peak, rankOf(old.rp).ti), coins = old.rp > 0 ? RANKS[ti].coins : 0;
    const start = RANKS[Math.max(0, ti - 2)].min;
    S.coins += coins;
    old.hist = (old.hist || []).concat([{ s: old.s, rp: old.rp, ti, coins, champ: 0 }]).slice(-12);
    S.rk = { s: cur, rp: start, peak: rankOf(start).ti, hist: old.hist, chk: old.rp >= 100 ? old.s : 0, end: { s: old.s, rp: old.rp, ti, coins, start } };
    persist(); if ($('#todayRow')) { renderToday(); renderHead(); }
    champCheck(); rkSubmit();
  }
  if (S.rk.end && $('#modal').hidden && !$('#game').hidden) showSeasonEnd();
}
function showSeasonEnd() {
  const e = S.rk.end; if (!e) return; S.rk.end = null; persist();
  const r = RANKS[e.ti], ns = rankOf(e.start);
  openModal('Season ' + e.s + ' ended', '<div class="seaend"><div class="seabig">' + rankSVG(e.ti, 96) + '</div><h3>' + r.n + '</h3><p class="muted">You finished with <b>' + e.rp.toLocaleString() + ' RP</b>.</p>' +
    (e.coins ? '<p class="seareward">Reward: ' + coinsHTML(e.coins) + '</p>' : '<p class="muted">No reward this time. Catch something to start earning.</p>') +
    (e.ti >= 1 ? '<p class="muted">You unlocked the title <b>' + r.n + ' Angler</b>. Pick it under Edit profile.</p>' : '') +
    '<p class="muted">Season ' + (e.s + 1) + ' has begun. You start at <b>' + ns.label + '</b>.</p>' +
    (ONLINE && e.rp >= 100 ? '<p class="muted">The top 3 of the season leaderboard get a Champion bonus, paid when the final standings load.</p>' : '') + '</div>');
}
async function champCheck() {
  if (!ONLINE || !S || !S.rk.chk) return;
  const n = S.rk.chk;
  try {
    const top = await DB.getSeasonTop(n, 3), pos = top.findIndex(e => e.uid === DB.uid);
    if (S.rk.chk !== n) return;
    S.rk.chk = 0;
    if (pos >= 0 && top[pos].rp >= 100) {
      const c = CHAMP_COINS[pos], h = (S.rk.hist || []).filter(x => x.s === n)[0];
      if (h) { h.champ = pos + 1; h.coins += c; }
      S.coins += c; notify('ach', 'Season ' + n + ' #' + (pos + 1) + '! Champion bonus: ' + c.toLocaleString() + ' coins.', { sound: 'ach' });
    }
    persist(); renderHead();
  } catch (e) { /* keep the pending flag and try again next time */ }
}
function openSeason() {
  SEAS = true; SEL = [];
  openModal('Angler Rank', '<div id="seaBody" class="stack"></div>');
  if (ONLINE) SEU = DB.subSeasonTop(S.rk.s, l => { SEL = l; if (SEAS) renderSeason(); });
  renderSeason();
}
function renderSeason() {
  const body = $('#seaBody'); if (!body) return; checkSeason();
  const rp = S.rk.rp, k = rankOf(rp), r = RANKS[k.ti], left = seasonEnd(S.rk.s) - Date.now();
  let h = '<section class="panel seahero" style="--rk:' + r.col + '"><div class="seabig">' + rankSVG(k.ti, 88) + '</div><div class="seainfo"><h3>' + esc(k.label) + '</h3><div class="muted">Season ' + S.rk.s + ' · ' + timeLeft(left) + ' left</div>' +
    '<div class="cap lvlbar" role="img" aria-label="Progress to next division"><i style="width:' + k.pct + '%"></i></div>' +
    '<div class="muted">' + rp.toLocaleString() + ' RP' + (k.hi ? ' · ' + k.left.toLocaleString() + ' to ' + esc(k.nextLabel) : ' · top rank') + '</div></div></section>';
  h += '<section class="panel"><div class="ph2"><h3>Top anglers</h3><span class="muted">Season ' + S.rk.s + '</span></div>' + (!ONLINE ? offlineCard('The leaderboard') : SEL.length ? '<div class="stack">' + SEL.map((e, i) => {
    const t = rankOf(e.rp), medal = ['🥇', '🥈', '🥉'];
    return '<div class="prow2' + (e.uid === DB.uid ? ' meh' : '') + '"><div class="rank">' + (i < 3 ? medal[i] : i + 1) + '</div>' + ava(avOf(e.uid), 'sm') + '<div class="info"><b>' + whoBtn(e.uid) + '</b><span>' + esc(t.label) + '</span></div><div class="rkscore">' + rankSVG(t.ti, 22) + '<b>' + (e.rp | 0).toLocaleString() + '</b></div></div>';
  }).join('') + '</div>' : '<p class="muted">No one is on the board yet. Catch a fish to be first.</p>') + '</section>';
  h += '<section class="panel"><div class="ph2"><h3>How to earn RP</h3></div><div class="rptab">' + RP_RULES.map(x => '<div><span>' + x[0] + '</span><b>' + x[1] + '</b></div>').join('') + '</div></section>';
  h += '<section class="panel"><div class="ph2"><h3>Season rewards</h3><span class="muted">By highest rank</span></div><div class="rptab">' + RANKS.map((x, i) => '<div class="' + (i === Math.max(S.rk.peak, k.ti) ? 'now' : '') + '"><span class="rkl">' + rankSVG(i, 22) + x.n + ' <em>' + x.min.toLocaleString() + '+</em></span><b>' + coinsHTML(x.coins) + '</b></div>').join('') + '</div>' +
    '<p class="muted" style="margin-top:8px">Top 3 on the leaderboard also win ' + CHAMP_COINS.map(c => c.toLocaleString()).join(' / ') + ' coins and the Season Champion title. Each season lasts 4 weeks. The next one starts you 2 ranks below your best, so you never start from zero.</p></section>';
  const hist = (S.rk.hist || []).slice().reverse();
  if (hist.length) h += '<section class="panel"><div class="ph2"><h3>Your seasons</h3></div><div class="seahist">' + hist.map(x => '<div class="shist" title="Season ' + x.s + ': ' + x.rp.toLocaleString() + ' RP">' + rankSVG(x.ti, 40) + '<b>S' + x.s + '</b>' + (x.champ ? '<em>#' + x.champ + '</em>' : '') + '</div>').join('') + '</div></section>';
  body.innerHTML = h;
}

function frame(now) {
  const dt = Math.min(.05, (now - (last || now)) / 1000); last = now;
  if (S && !$('#game').hidden) {
    if (phase === 'waiting' && now >= biteAt) { cur = pickFish(); hookBy = now + 1300 + S.rod * 80; setPhase('bite'); FX.play('bite'); FX.buzz(70); { const bp = bobberPos(); splash(bp[0], bp[1] + 6, 8); } }
    else if (phase === 'bite' && now > hookBy) { cur = null; castBait = null; status = ''; say('Too slow. The fish spat the hook.'); setPhase('idle'); }
    else if (phase === 'reeling' && reel) {
      reel.pos += reel.dir * reel.speed * dt;
      if (reel.pos >= 1) { reel.pos = 1; reel.dir = -1; } else if (reel.pos <= 0) { reel.pos = 0; reel.dir = 1; }
      $('#marker').style.left = (reel.pos * 100) + '%';
      const z = $('#zone'); z.style.left = ((reel.zc - reel.zw / 2) * 100) + '%'; z.style.width = (reel.zw * 100) + '%';
    }
    if (tab === 'fish') draw(now);
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
boot();

/* install support: only where a manifest is present (the hosted game), never in the Claude-hosted page */
if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol) && document.querySelector('link[rel="manifest"]')) {
  window.addEventListener('load', () => { navigator.serviceWorker.register('sw.js').catch(() => { /* optional */ }); });
}
