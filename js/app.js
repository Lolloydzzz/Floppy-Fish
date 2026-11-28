/* app.js - screens, fishing game loop, and all button handling. Reads and writes data only through DB (db.js). */
'use strict';

const $ = s => document.querySelector(s);
let S = null;               // this player's save (private)
let ONLINE = false;         // true when the shared database is usable
let tab = 'fish', socialTab = 'feed', psort = 'species';
const NET = { players: {}, posts: [], comments: [], reacts: [], chat: [], auctions: [], visits: [], chatInit: false, seenChat: 0, admins: {}, bans: [], announcements: [], myBan: null };
const isAdmin = () => !!(DB.uid && NET.admins[DB.uid]);
const muted = () => { if (NET.myBan) { toast('An admin has muted your account, so you cannot do that.'); return true; } return false; };

const curLoc = () => LOCS.filter(l => l.id === S.loc)[0];
const curRod = () => RODS[S.rod];
const curBoat = () => BOATS[S.boat];
const nameOf = uid => (NET.players[uid] && NET.players[uid].name) || 'Angler';
const avOf = uid => (NET.players[uid] && NET.players[uid].av) || { k: 'fish', col: '#8fb8c9', acc: 'none' };
const ava = (av, cls) => '<div class="avc ' + (cls || '') + '">' + avatarSVG(av) + '</div>';
const whoBtn = uid => '<button type="button" class="link" data-act="profile" data-id="' + esc(uid) + '">' + esc(nameOf(uid)) + (uid === DB.uid ? ' (you)' : '') + '</button>' + (NET.admins[uid] ? '<span class="pill adm">Admin</span>' : '');

/* ---------- save shape ---------- */
function newSave(name, av) {
  return {
    v: 2, coins: 0, rod: 0, boat: 0, loc: 'pond', bait: {}, baitEq: 'none', bag: [], book: {},
    st: { caught: 0, earned: 0, baitUsed: 0, won: 0, sold: 0, posts: 0, chats: 0, sailed: { pond: 1 } },
    ach: {}, seenMail: [], vc: {},
    pub: { name, bio: '', av, show: [], dispAch: [], joined: Date.now() }
  };
}
function migrate(s) {
  const d = newSave((s.pub && s.pub.name) || 'Angler', { k: 'fish', col: SWATCH[0], acc: 'none' });
  Object.keys(d).forEach(k => { if (s[k] == null) s[k] = d[k]; });
  Object.keys(d.st).forEach(k => { if (s.st[k] == null) s.st[k] = d.st[k]; });
  Object.keys(d.pub).forEach(k => { if (s.pub[k] == null) s.pub[k] = d.pub[k]; });
  return s;
}
function myPublic() {
  const c = ctxOf(S);
  return { name: S.pub.name, bio: S.pub.bio, av: S.pub.av, show: S.pub.show, dispAch: S.pub.dispAch, ach: Object.keys(S.ach), joined: S.pub.joined,
    stats: { caught: S.st.caught, species: c.sp, earned: S.st.earned, boat: S.boat, rod: S.rod } };
}
let pubTimer = 0;
function persist() { DB.save(S); clearTimeout(pubTimer); pubTimer = setTimeout(syncPub, 2500); }
function syncPub() { if (ONLINE && S) DB.publishProfile(myPublic()); }

function checkAch() {
  const c = ctxOf(S), got = [];
  ACHS.forEach(a => { if (!S.ach[a.id] && a.ck(S, c)) { S.ach[a.id] = Date.now(); got.push(a.n); } });
  if (got.length) { toast('Achievement: ' + got.join(', ')); persist(); }
}

let toastT;
function toast(m) { const t = $('#toast'); t.textContent = m; t.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => { t.hidden = true; }, 2600); }

/* ---------- boot, create profile ---------- */
let AV = null;   // avatar being edited: { av, root }
const withTimeout = (p, ms, fallback) => Promise.race([p, new Promise(r => setTimeout(() => r(fallback), ms))]);
function bootError(msg) { const m = $('#bootmsg'); if (m && !$('#boot').hidden) m.textContent = msg; }
window.addEventListener('error', e => bootError('Error: ' + e.message));
window.addEventListener('unhandledrejection', e => bootError('Error: ' + ((e.reason && e.reason.message) || e.reason)));
async function boot() {
  $('#bootfish').innerHTML = fishSVG('#ff8a3d');
  try {
    if (typeof DB === 'undefined') throw new Error('The database file did not load. Check the script lines at the bottom of index.html.');
    const ready = await withTimeout(DB.init().then(() => true), 12000, false);
    if (!ready) { DB.online = false; DB.why = 'The game server did not answer in time, so you are playing offline on this device.'; }
    if (DB.needsAuth) { showAuth(); return; }
    let saved = await withTimeout(DB.loadSave(), 8000, undefined);
    if (saved === undefined) {            // never create a new profile over a save we could not read
      DB.online = false; DB.why = 'Could not load your online save in time. Playing offline so nothing is overwritten.';
      saved = await DB.loadSave();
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

function renderPicker() {
  const root = AV.root, av = AV.av;
  root.querySelector('[data-avprev]').innerHTML = avatarSVG(av);
  const species = S ? Object.keys(S.book).filter(id => FISH[id]) : [];
  let h = '<div class="pick"><div><small>Colour</small><div class="row2">' +
    SWATCH.map(c => '<button type="button" class="sw' + (av.k === 'fish' && av.col === c ? ' on' : '') + '" style="background:' + c + '" data-act="av-col" data-v="' + c + '" aria-label="Colour ' + c + '"></button>').join('') + '</div></div>' +
    '<div><small>Accessory</small><div class="row2">' +
    ACCS.map(a => '<button type="button" class="opt' + (av.acc === a[0] ? ' on' : '') + '" data-act="av-acc" data-v="' + a[0] + '">' + a[1] + '</button>').join('') + '</div></div>';
  if (species.length) {
    h += '<div><small>Or use a fish you caught</small><div class="row2">' +
      species.map(id => '<button type="button" class="opt' + (av.k === 'catch' && av.fid === id ? ' on' : '') + '" data-act="av-catch" data-v="' + id + '">' + esc(FISH[id].name) + '</button>').join('') + '</div></div>';
  }
  root.querySelector('[data-avpick]').innerHTML = h + '</div>';
}

function startGame() {
  $('#boot').hidden = true; $('#create').hidden = true; $('#game').hidden = false;
  if (!ONLINE && DB.why) { $('#notice').hidden = false; $('#notice').textContent = DB.why; }
  checkAch(); persist(); DB.saveNow(S);
  renderAll(); resize();
  if (ONLINE) { subscribe(); syncPub(); }
  setInterval(tick1s, 1000);
}

/* ---------- live data ---------- */
const DIRTY = new Set(); let raf = 0;
function dirty(k) { DIRTY.add(k); if (!raf) raf = requestAnimationFrame(flush); }
function flush() {
  raf = 0; const d = new Set(DIRTY); DIRTY.clear();
  if (d.has('players')) ['feed', 'chat', 'market', 'people', 'me', 'pv', 'comments', 'admin'].forEach(k => d.add(k));
  if (d.has('feed') && tab === 'social' && socialTab === 'feed') renderFeed();
  if (d.has('chat')) renderChat();
  if (d.has('people') && tab === 'social' && socialTab === 'people') renderPeople();
  if (d.has('market') && tab === 'market') renderMarket();
  if (d.has('me') && tab === 'me') renderMe();
  if (d.has('pv') && PV) renderPV();
  if (d.has('comments') && CM) renderComments();
  if (d.has('admin') && ADM) renderAdmin();
}
function subscribe() {
  DB.subPlayers(l => { NET.players = {}; l.forEach(p => { NET.players[p.id] = p; }); dirty('players'); });
  DB.subChat(l => { NET.chat = l; if (!NET.chatInit) { NET.chatInit = true; NET.seenChat = l[0] ? l[0].t : 0; } dirty('chat'); });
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
    if (m.why === 'sale') { S.st.sold++; S.st.earned += m.amt; toast('Your fish sold at auction for ' + m.amt.toLocaleString() + ' coins.'); }
    else if (m.why === 'gift') toast('An admin sent you ' + m.amt.toLocaleString() + ' coins.');
    else toast('You were outbid. ' + m.amt.toLocaleString() + ' coins refunded.');
  } else if (m.type === 'fish' && m.fish && FISH[m.fish.fid]) {
    S.bag.push({ fid: m.fish.fid, size: m.fish.size, value: m.fish.value });
    if (m.why === 'won') { S.st.won++; toast('You won the auction! ' + FISH[m.fish.fid].name + ' is in your bag.'); }
    else toast('Your ' + FISH[m.fish.fid].name + ' is back in your bag.');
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
  ['fish', 'bag', 'shop', 'market', 'social', 'me'].forEach(k => $('#t-' + k).classList.toggle('on', k === t));
  document.querySelectorAll('#nav button').forEach(b => b.classList.toggle('on', b.dataset.id === t));
  $('#main').scrollTop = 0;
  renderAll();
}
function renderAll() {
  if (!S) return;
  renderHead();
  ({ fish: renderFish, bag: renderBag, shop: renderShop, market: renderMarket, social: renderSocial, me: renderMe })[tab]();
}
/* light / dark mode: the saved choice wins, otherwise the device setting (set early by a script in index.html) */
const SUN = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><circle cx="12" cy="12" r="4.5" fill="currentColor"/><g stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1"/></g></svg>';
const MOON = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M20 14.5A8.5 8.5 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.5z" fill="currentColor"/></svg>';
function paintTheme() {
  const dark = document.documentElement.dataset.theme === 'dark', b = $('#themeBtn');
  if (b) { b.innerHTML = dark ? SUN : MOON; b.title = dark ? 'Switch to light mode' : 'Switch to dark mode'; }
}
function setTheme(t) {
  document.documentElement.dataset.theme = t;
  try { localStorage.setItem('ff2.theme', t); } catch (e) { /* storage blocked */ }
  paintTheme();
}
paintTheme();
function renderHead() {
  $('#topav').innerHTML = avatarSVG(S.pub.av);
  $('#pn').textContent = S.pub.name;
  let lv = 1; try { lv = anglerLevel(S.pub.stats || { caught: S.st.caught, species: 0, earned: S.st.earned }).lvl; } catch (e) { /* keep level 1 */ }
  $('#locline').textContent = 'Level ' + lv + ' · ' + curLoc().n + ' · ' + curBoat().n;
  $('#coins').innerHTML = coinsHTML(S.coins);
  $('#bagdot').hidden = !S.bag.length; $('#bagdot').textContent = S.bag.length;
}
const offlineCard = what => '<div class="card"><h3>' + what + ' needs an online profile</h3><p class="muted" style="margin-top:6px">' + esc(DB.why || '') + '</p></div>';

/* ---------- bag ---------- */
function renderBag() {
  const cap = curBoat().cap, n = S.bag.length, total = S.bag.reduce((s, f) => s + f.value, 0);
  let h = '<div class="h"><h2>Bag</h2><span class="muted">' + n + ' / ' + cap + ' fish</span></div><div class="cap"><i style="width:' + Math.min(100, n / cap * 100) + '%"></i></div>';
  if (!n) h += '<div class="card muted">Your bag is empty. Keep a fish after a catch and it shows up here. A bigger boat holds more.</div>';
  else {
    h += '<button class="btn primary" type="button" data-act="sellall">Sell all for ' + coinsHTML(total) + '</button><div class="list">';
    S.bag.forEach((f, i) => {
      const d = FISH[f.fid];
      h += '<div class="row"><div class="pic">' + fishPic(d) + '</div><div class="info"><b>' + esc(d.name) + '</b><span><span class="pill r' + d.r + '">' + RN[d.r] + '</span> ' + fmtSize(f.size) + '</span></div>' +
        '<div class="stack" style="gap:6px"><button class="btn" type="button" data-act="sell" data-id="' + i + '">' + coinsHTML(f.value) + '</button>' +
        (ONLINE ? '<button class="btn sm" type="button" data-act="auc-new" data-id="' + i + '">Auction</button>' : '') + '</div></div>';
    });
    h += '</div>';
  }
  $('#bagView').innerHTML = h;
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
  h += '</div><div class="h"><h2>Bait</h2><span class="muted">Used up one per cast</span></div><div class="list">';
  BAITS.forEach(b => {
    h += '<div class="row"><div class="pic">' + baitSVG(b.id) + '</div>' +
      '<div class="info"><b>' + esc(b.n) + '</b><span>' + esc(b.d) + '</span><div class="stat"><span>You have ' + (S.bait[b.id] || 0) + '</span></div></div>' +
      '<div class="stack" style="gap:6px"><button class="btn primary sm" type="button" data-act="buybait" data-id="' + b.id + '" data-n="5"' + (S.coins < b.p * 5 ? ' disabled' : '') + '>5 for ' + coinsHTML(b.p * 5) + '</button>' +
      '<button class="btn sm" type="button" data-act="buybait" data-id="' + b.id + '" data-n="1"' + (S.coins < b.p ? ' disabled' : '') + '>1 for ' + coinsHTML(b.p) + '</button></div></div>';
  });
  $('#shopView').innerHTML = h + '</div><div class="hint">Rods and boats unlock in order. Sell fish to afford the next one.</div>';
}

/* ---------- auction house ---------- */
function renderMarket() {
  const el = $('#marketView');
  if (!ONLINE) { el.innerHTML = offlineCard('The auction house'); return; }
  const now = Date.now();
  const open = NET.auctions.filter(a => a.status === 'open' && a.endsAt > now && a.fish && FISH[a.fish.fid]).sort((a, b) => a.endsAt - b.endsAt);
  const hist = NET.auctions.filter(a => (a.status !== 'open' || a.endsAt <= now) && a.fish && FISH[a.fish.fid] && (a.seller === DB.uid || a.bidder === DB.uid)).slice(0, 10);
  let h = '<div class="h"><h2>Auction House</h2><span class="muted">5% seller fee</span></div>';
  h += open.length ? open.map(aucCard).join('') : '<div class="card muted">No fish for sale right now. List one from your Bag.</div>';
  if (hist.length) h += '<div class="h"><h3>Your recent auctions</h3></div>' + hist.map(histRow).join('');
  el.innerHTML = h;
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
    '<div class="row"><div class="pic">' + fishPic(d) + '</div><div class="info"><b>' + esc(d.name) + '</b><span>' + fmtSize(fish.size) + ' · shop value ' + fish.value.toLocaleString() + ' coins</span></div></div>' +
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
  try { await DB.createAuction({ fid: fish.fid, size: fish.size, value: fish.value }, price, mins); closeModal(); toast('Listed for auction.'); DB.saveNow(S); showTab('market', true); }
  catch (e) { S.bag.splice(i, 0, fish); persist(); $('#aerr').textContent = 'Could not list the fish. Try again.'; renderAll(); }
}

/* ---------- social ---------- */
function renderSocial() {
  $('#seg').hidden = !ONLINE;
  let off = $('#socOff'); if (!off) { off = document.createElement('div'); off.id = 'socOff'; $('#seg').after(off); }
  off.hidden = ONLINE; if (!ONLINE) off.innerHTML = offlineCard('Social features');
  ['feed', 'chat', 'people'].forEach(k => { $('#s-' + k).hidden = !ONLINE || socialTab !== k; });
  document.querySelectorAll('#seg button').forEach(b => b.classList.toggle('on', b.dataset.id === socialTab));
  if (!ONLINE) return;
  if (socialTab === 'feed') renderFeed(); else if (socialTab === 'chat') renderChat(true); else renderPeople();
}
function renderFeed() {
  const rx = {}; NET.reacts.forEach(r => { const o = rx[r.post] || (rx[r.post] = { h: 0, d: 0, mine: 0 }); if (r.v === 1) o.h++; else if (r.v === -1) o.d++; if (r.uid === DB.uid) o.mine = r.v; });
  const cc = {}; NET.comments.forEach(c => { cc[c.post] = (cc[c.post] || 0) + 1; });
  const el = $('#feedList');
  el.innerHTML = NET.posts.length ? NET.posts.map(p => {
    const m = rx[p.id] || { h: 0, d: 0, mine: 0 };
    return '<article class="post"><div class="ph">' + ava(avOf(p.uid), 'sm') + '<div class="grow"><b>' + whoBtn(p.uid) + '</b><time>' + timeAgo(p.t) + '</time></div>' +
      (p.uid === DB.uid || isAdmin() ? '<button class="btn sm" type="button" data-act="post-del" data-id="' + esc(p.id) + '">Delete</button>' : '') + '</div>' +
      '<div class="txt">' + esc(p.text) + '</div><div class="react">' +
      '<button class="btn' + (m.mine === 1 ? ' on' : '') + '" type="button" data-act="react" data-id="' + esc(p.id) + '" data-v="1" aria-pressed="' + (m.mine === 1) + '">&#9829; Heart ' + m.h + '</button>' +
      '<button class="btn' + (m.mine === -1 ? ' on' : '') + '" type="button" data-act="react" data-id="' + esc(p.id) + '" data-v="-1" aria-pressed="' + (m.mine === -1) + '">&#9662; Dislike ' + m.d + '</button>' +
      '<button class="btn" type="button" data-act="comments" data-id="' + esc(p.id) + '">Comments ' + (cc[p.id] || 0) + '</button></div></article>';
  }).join('') : '<div class="card muted">No posts yet. Be the first to share a catch.</div>';
}
function renderChat(forceScroll) {
  if (!ONLINE) return;
  const visible = tab === 'social' && socialTab === 'chat', latest = NET.chat[0];
  if (visible) {
    const box = $('#chatList'), near = box.scrollHeight - box.scrollTop - box.clientHeight < 80;
    box.innerHTML = NET.chat.length ? NET.chat.slice().reverse().map(m => m.sys
      ? '<div class="msg sys">' + esc(nameOf(m.uid)) + ' ' + esc(m.text) + (isAdmin() ? '<button type="button" class="link xdel" data-act="chat-del" data-id="' + esc(m.id) + '">delete</button>' : '') + '</div>'
      : '<div class="msg' + (m.uid === DB.uid ? ' me' : '') + '">' + ava(avOf(m.uid), 'sm') + '<div class="b"><div class="n">' + whoBtn(m.uid) + '<time>' + timeAgo(m.t) + '</time>' + (isAdmin() && m.uid !== DB.uid ? '<button type="button" class="link xdel" data-act="chat-del" data-id="' + esc(m.id) + '">delete</button>' : '') + '</div><div class="t">' + esc(m.text) + '</div></div></div>'
    ).join('') : '<div class="muted">No messages yet. Say hello.</div>';
    if (near || forceScroll) box.scrollTop = box.scrollHeight;
    if (latest) NET.seenChat = latest.t;
  }
  const unread = !visible && latest && latest.t > NET.seenChat && latest.uid !== DB.uid;
  $('#socdot').hidden = !unread; $('#socdot').textContent = '!';
}
function renderPeople() {
  const q = ($('#psearch').value || '').trim().toLowerCase();
  const L = Object.keys(NET.players).map(id => NET.players[id]).filter(p => !q || (p.name || '').toLowerCase().includes(q));
  L.sort((a, b) => ((b.stats && b.stats[psort]) || 0) - ((a.stats && a.stats[psort]) || 0));
  document.querySelectorAll('#psort button').forEach(b => b.classList.toggle('on', b.dataset.id === psort));
  $('#peopleList').innerHTML = L.length ? L.map((p, i) => {
    const st = p.stats || {};
    return '<div class="prow2"><div class="rank">' + (i + 1) + '</div>' + ava(p.av, '') + '<div class="info"><b>' + esc(p.name) + (p.id === DB.uid ? ' (you)' : '') + (NET.admins[p.id] ? ' <span class="pill adm">Admin</span>' : '') + '</b><span>' + (st.species || 0) + '/' + TOTAL + ' species · ' + (st.caught || 0).toLocaleString() + ' caught · ' + (st.earned || 0).toLocaleString() + ' coins</span></div>' +
      '<button class="btn sm" type="button" data-act="profile" data-id="' + esc(p.id) + '">View</button></div>';
  }).join('') : '<div class="card muted">No players found.</div>';
}
const lastSend = {};
const slow = kind => { const n = Date.now(); if (n - (lastSend[kind] || 0) < 1500) { toast('Slow down a little.'); return true; } lastSend[kind] = n; return false; };
$('#chatForm').addEventListener('submit', async e => {
  e.preventDefault();
  const t = $('#chatText').value.trim(); if (!t || muted() || slow('chat')) return;
  $('#chatText').value = '';
  try { await DB.sendChat(t, false); S.st.chats++; checkAch(); persist(); } catch (er) { toast('Message not sent.'); $('#chatText').value = t; }
});
$('#psearch').addEventListener('input', renderPeople);

let CM = null;
function openComments(pid) {
  const p = NET.posts.filter(x => x.id === pid)[0]; if (!p) return;
  CM = pid;
  openModal('Comments',
    '<div class="card"><div class="muted" style="font-size:13px">' + esc(nameOf(p.uid)) + '</div><div class="txt" style="white-space:pre-wrap;overflow-wrap:anywhere">' + esc(p.text) + '</div></div>' +
    '<div class="cmlist" id="cmlist"></div>' +
    '<div class="chatform"><label for="cmText" class="sr">Comment</label><input type="text" id="cmText" maxlength="300" placeholder="Write a comment"><button class="btn primary" type="button" data-act="cm-send">Send</button></div>');
  renderComments();
}
function renderComments() {
  const el = $('#cmlist'); if (!el || !CM) return;
  const l = NET.comments.filter(c => c.post === CM).sort((a, b) => a.t - b.t);
  el.innerHTML = l.length ? l.map(c => '<div class="cm">' + ava(avOf(c.uid), 'sm') + '<div><div class="n">' + whoBtn(c.uid) + ' · ' + timeAgo(c.t) + '</div><div class="t">' + esc(c.text) + '</div></div>' +
    (c.uid === DB.uid || isAdmin() ? '<button class="btn sm" type="button" data-act="cm-del" data-id="' + esc(c.id) + '">Delete</button>' : '<span></span>') + '</div>').join('') : '<div class="muted">No comments yet.</div>';
}

/* ---------- profiles ---------- */
let PV = null;
function achRow(id, earned) { const a = ACH[id]; return '<div class="ach' + (earned ? '' : ' locked') + '"><i>' + (earned ? '&#9733;' : '&middot;') + '</i><div><b>' + esc(a.n) + '</b><span>' + esc(a.d) + '</span></div></div>'; }
const panel = (title, body, action) => '<section class="panel"><div class="ph2"><h3>' + title + '</h3>' + (action || '') + '</div>' + body + '</section>';
function recordsHTML(p) {
  const st = p.stats || {};
  const rows = [['Joined', dateStr(p.joined)], ['Fish caught', (st.caught || 0).toLocaleString()], ['Species found', (st.species || 0) + ' / ' + TOTAL],
    ['Coins earned', coinsHTML(st.earned || 0)], ['Rod', esc(RODS[st.rod || 0].n)], ['Boat', esc(BOATS[st.boat || 0].n)]];
  return '<dl class="rec">' + rows.map(r => '<div><dt>' + r[0] + '</dt><dd>' + r[1] + '</dd></div>').join('') + '</dl>';
}
function caseHTML(p, isMe) {
  const show = (p.show || []).filter(s => FISH[s.fid]);
  if (!show.length) return '<p class="muted">' + (isMe ? 'Pick your best catches to show off.' : 'Nothing on display yet.') + '</p>';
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
  let h = '<div class="phero"><div class="avc xxl">' + avatarSVG(p.av) + '</div><div class="grow"><h2>' + esc(p.name) + (uid && NET.admins[uid] ? ' <span class="pill adm">Admin</span>' : '') + '</h2>' +
    '<div class="lvl">Angler level <b>' + L.lvl + '</b></div><div class="cap lvlbar" role="img" aria-label="Level progress"><i style="width:' + L.pct + '%"></i></div>' +
    '<div class="xp">Angler points: ' + L.xp.toLocaleString() + ' / ' + L.hi.toLocaleString() + '</div>' +
    (p.bio ? '<p class="bio">' + esc(p.bio) + '</p>' : (isMe ? '<p class="muted">Add a bio with Edit profile.</p>' : '')) + '</div>' +
    (isMe ? '<button class="btn primary sm" type="button" data-act="edit-profile">Edit profile</button>' : '') + '</div>';
  const left = [panel('Game Records', recordsHTML(p))];
  if (isMe && ONLINE) left.push(panel('Last Visitors', visitorsHTML()));
  if (ONLINE) left.push(panel('Posts', postsHTML(uid)));
  if (isMe) left.push(panel('Account', accountHTML() + accountExtras()));
  const right = [
    panel('Display Case', caseHTML(p, isMe), isMe ? '<button class="btn sm" type="button" data-act="show-edit">Edit</button>' : ''),
    panel('Achievements', da.length ? '<div class="achs">' + da.map(id => achRow(id, true)).join('') + '</div>' : '<p class="muted">' + (isMe ? 'Choose up to 5 earned achievements to display.' : 'No achievements on display.') + '</p>',
      isMe ? '<button class="btn sm" type="button" data-act="ach-edit">Choose</button>' : '<span class="muted">' + (p.ach || []).length + ' / ' + ACHS.length + '</span>')
  ];
  if (isMe) {
    const ao = !!MORE.ach, shown = ao ? ACHS : ACHS.slice(0, 4);
    right.push(panel('All achievements', '<div class="achs">' + shown.map(a => achRow(a.id, !!S.ach[a.id])).join('') + '</div>' + moreBtn('ach', ACHS.length - 4, ao), '<span class="muted">' + Object.keys(S.ach).length + ' / ' + ACHS.length + '</span>'));
    right.push(panel('Collection', collectionHTML(true)));
  }
  return h + '<div class="pgrid"><div class="pcol">' + left.join('') + '</div><div class="pcol">' + right.join('') + '</div></div>';
}
/* long lists start short; "See more" opens them. The open/closed choice is kept until the page reloads. */
const MORE = {};
const moreBtn = (id, n, open) => '<button type="button" class="btn sm more" data-act="more" data-id="' + id + '" aria-expanded="' + open + '">' + (open ? 'See less' : 'See more (' + n + ')') + '</button>';
function collectionHTML() {
  const open = !!MORE.col, PEEK = 6;
  const seen = Object.keys(S.book).filter(id => FISH[id]).length;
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
    '<div><label>Profile picture</label><div data-avpick></div></div><div class="err" id="eerr"></div>' +
    '<button class="btn primary big" type="button" data-act="save-profile">Save profile</button>');
  AV = { av: Object.assign({}, S.pub.av), root: $('#modal') }; renderPicker();
}
function saveProfile() {
  const name = $('#ename').value.trim(); if (!name) { $('#eerr').textContent = 'Name cannot be empty.'; return; }
  S.pub.name = name; S.pub.bio = $('#ebio').value.trim().slice(0, 160); S.pub.av = Object.assign({}, AV.av);
  persist(); syncPub(); closeModal(); renderAll(); toast('Profile saved.');
}
let SH = null;
function showEdit() {
  const have = Object.keys(S.book).filter(id => FISH[id]).sort((a, b) => FISH[b].r - FISH[a].r || FISH[b].base - FISH[a].base);
  if (!have.length) { toast('Catch a fish first, then show it off.'); return; }
  SH = { sel: S.pub.show.map(s => s.fid).filter(id => S.book[id]) };
  openModal('Display case', '<p class="hint">Pick up to 6 of your catches. Others see your best size of each.</p><div class="grid">' + have.map(id => {
    const f = FISH[id];
    return '<button type="button" class="spec pickable r' + f.r + (SH.sel.includes(id) ? ' sel' : '') + '" data-act="show-toggle" data-id="' + id + '">' + fishPic(f) + '<div class="nm">' + esc(f.name) + '</div><div class="bs">Best ' + fmtSize(S.book[id].best) + '</div></button>';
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
    '<section class="panel"><div class="ph2"><h3>Overview</h3></div><div id="admStats" class="rec"></div></section>');
  renderAdmin();
}
function renderAdmin() {
  if (!$('#annList')) return;
  $('#annList').innerHTML = NET.announcements.length ? NET.announcements.map(a => '<div class="admrow"><div class="t">' + esc(a.text) + '<div class="muted" style="font-size:12px">' + timeAgo(a.t) + '</div></div><button class="btn sm" type="button" data-act="ann-del" data-id="' + esc(a.id) + '">Delete</button></div>').join('') : '<p class="muted">No announcements.</p>';
  $('#banList').innerHTML = NET.bans.length ? '<div class="muted" style="font-size:13px">Muted players</div>' + NET.bans.map(b => '<div class="admrow"><div class="t"><b>' + esc(nameOf(b.id) === 'Angler' && b.name ? b.name : nameOf(b.id)) + '</b>' + (b.reason ? '<div class="muted" style="font-size:12px">' + esc(b.reason) + '</div>' : '') + '</div><button class="btn sm" type="button" data-act="adm-unban" data-id="' + esc(b.id) + '">Unmute</button></div>').join('') : '<p class="muted">Nobody is muted.</p>';
  const open = NET.auctions.filter(a => a.status === 'open' && a.endsAt > Date.now()).length;
  $('#admStats').innerHTML = [['Players', Object.keys(NET.players).length], ['Admins', Object.keys(NET.admins).length], ['Muted', NET.bans.length], ['Recent posts', NET.posts.length], ['Open auctions', open]].map(r => '<div><dt>' + r[0] + '</dt><dd>' + r[1] + '</dd></div>').join('');
}
const tryAdmin = async (fn, ok) => { try { await fn(); if (ok) toast(ok); } catch (e) { toast('Not allowed or the request failed.'); } };

/* ---------- modal ---------- */
function openModal(title, html) { $('#modalTitle').textContent = title; $('#modalBody').innerHTML = html; $('#modal').hidden = false; $('#modal .in').scrollTop = 0; }
function closeModal() { ADM = false; $('#modal').hidden = true; $('#modalBody').innerHTML = ''; CM = null; AUC = null; SH = null; AC = null; if (AV && AV.root === $('#modal')) AV = null; }
$('#modal').addEventListener('click', e => { if (e.target.id === 'modal') closeModal(); });

/* ---------- button handling ---------- */
const ACT = {
  tab: a => showTab(a.dataset.id),
  stab: a => { socialTab = a.dataset.id; if (socialTab === 'chat') NET.seenChat = NET.chat[0] ? NET.chat[0].t : NET.seenChat; renderSocial(); },
  psort: a => { psort = a.dataset.id; renderPeople(); },
  loc: a => {
    if (busy()) { toast('Finish this catch first.'); return; }
    if (phase === 'waiting') abortCast('');
    S.loc = a.dataset.id; S.st.sailed[S.loc] = 1; status = ''; checkAch(); persist(); renderAll(); toast('Sailed to ' + curLoc().n + '.');
  },
  bait: a => { if (phase !== 'idle') { toast('Change bait before you cast.'); return; } S.baitEq = a.dataset.id; persist(); renderBaitRow(); },
  sell: a => { const f = S.bag.splice(+a.dataset.id, 1)[0]; if (!f) return; S.coins += f.value; S.st.earned += f.value; checkAch(); persist(); toast('Sold ' + FISH[f.fid].name + ' for ' + f.value + ' coins.'); renderAll(); },
  sellall: () => { const t = S.bag.reduce((s, f) => s + f.value, 0); S.coins += t; S.st.earned += t; S.bag = []; checkAch(); persist(); toast('Sold everything for ' + t.toLocaleString() + ' coins.'); renderAll(); },
  buy: a => {
    const k = a.dataset.kind, list = k === 'rod' ? RODS : BOATS, u = list[S[k] + 1];
    if (!u || S.coins < u.p) { toast('Not enough coins yet.'); return; }
    S.coins -= u.p; S[k]++; checkAch(); persist(); toast('Bought the ' + u.n + '.'); renderAll();
  },
  buybait: a => {
    const b = BAITS.filter(x => x.id === a.dataset.id)[0], n = +a.dataset.n;
    if (S.coins < b.p * n) { toast('Not enough coins yet.'); return; }
    S.coins -= b.p * n; S.bait[b.id] = (S.bait[b.id] || 0) + n; if (S.baitEq === 'none') S.baitEq = b.id; persist(); toast('Bought ' + n + ' ' + b.n + '.'); renderAll();
  },
  'auc-new': a => { const f = S.bag[+a.dataset.id]; if (f) openAuctionModal(f); },
  'auc-go': () => listAuction(),
  bid: a => doBid(a.dataset.id, +a.dataset.amt),
  'auc-cancel': async a => { try { const ok = await DB.cancelAuction(a.dataset.id); toast(ok ? 'Listing cancelled.' : 'Too late to cancel.'); } catch (e) { toast('Could not cancel.'); } },
  post: async () => {
    const t = $('#postText').value.trim(); if (!t || muted() || slow('post')) return;
    try { await DB.addPost(t); $('#postText').value = ''; S.st.posts++; checkAch(); persist(); toast('Posted.'); } catch (e) { toast('Post failed. Try again.'); }
  },
  'post-del': async a => { try { await DB.delPost(a.dataset.id); } catch (e) { toast('Could not delete.'); } },
  react: async a => {
    if (muted()) return;
    const id = a.dataset.id, v = +a.dataset.v, mine = NET.reacts.filter(r => r.post === id && r.uid === DB.uid)[0];
    try { await DB.react(id, v, mine ? mine.v : 0); } catch (e) { toast('Reaction failed.'); }
  },
  comments: a => openComments(a.dataset.id),
  'cm-send': async () => {
    const t = $('#cmText').value.trim(); if (!t || !CM || muted() || slow('comment')) return;
    try { await DB.addComment(CM, t); $('#cmText').value = ''; } catch (e) { toast('Comment failed.'); }
  },
  'cm-del': async a => { try { await DB.delComment(a.dataset.id); } catch (e) { toast('Could not delete.'); } },
  profile: a => openProfile(a.dataset.id),
  'pv-close': () => closePV(),
  'edit-profile': () => editProfile(),
  'save-profile': () => saveProfile(),
  'show-edit': () => showEdit(),
  'show-toggle': a => {
    const id = a.dataset.id, i = SH.sel.indexOf(id);
    if (i >= 0) SH.sel.splice(i, 1); else if (SH.sel.length >= 6) { toast('You can show up to 6 fish.'); return; } else SH.sel.push(id);
    a.classList.toggle('sel', i < 0);
  },
  'save-show': () => { S.pub.show = SH.sel.map(id => ({ fid: id, size: S.book[id].best })); persist(); syncPub(); closeModal(); renderAll(); toast('Display case saved.'); },
  'ach-edit': () => achEdit(),
  'ach-toggle': a => {
    const id = a.dataset.id, i = AC.sel.indexOf(id);
    if (i >= 0) AC.sel.splice(i, 1); else if (AC.sel.length >= 5) { toast('You can show up to 5 achievements.'); return; } else AC.sel.push(id);
    a.classList.toggle('sel', i < 0);
  },
  'save-ach': () => { S.pub.dispAch = AC.sel.slice(); persist(); syncPub(); closeModal(); renderAll(); toast('Achievements saved.'); },
  'av-col': a => { AV.av = { k: 'fish', col: a.dataset.v, acc: AV.av.acc }; renderPicker(); },
  'av-acc': a => { AV.av.acc = a.dataset.v; renderPicker(); },
  'av-catch': a => { AV.av = { k: 'catch', fid: a.dataset.v, acc: AV.av.acc }; renderPicker(); },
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
  'chat-del': a => tryAdmin(() => DB.delChat(a.dataset.id)),
  'more': a => { MORE[a.dataset.id] = !MORE[a.dataset.id]; renderMe(); },
  'theme': () => setTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark')
};
document.addEventListener('click', e => {
  const a = e.target.closest('[data-act]');
  if (!a || a.disabled) return;
  const fn = ACT[a.dataset.act]; if (fn) fn(a, e);
});
document.addEventListener('visibilitychange', () => { if (document.hidden && S) DB.saveNow(S); });

/* ---------- fishing ---------- */
let phase = 'idle', castAt = 0, biteAt = 0, hookBy = 0, cur = null, reel = null, last = 0, status = '', castBait = null;
function setStatus(h) { $('#status').innerHTML = h; }
function renderFish() { renderChips(); renderBaitRow(); updateFishUI(); }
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
    (owned.length ? '' : '<span class="hint" style="align-self:center;white-space:nowrap">Buy bait in the Shop</span>');
}
function updateFishUI() {
  const b = $('#mainbtn'); b.className = 'btn primary'; $('#reelbox').hidden = phase !== 'reeling';
  if (phase === 'idle') { b.textContent = 'Cast line'; if (!status) setStatus('Cast into <b>' + esc(curLoc().n) + '</b> and wait for a bite.'); else setStatus(status); $('#hint').textContent = curRod().n + ' · Bag ' + S.bag.length + '/' + curBoat().cap; }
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
      S.bait[eq]--; S.st.baitUsed++; castBait = BAITS.filter(b => b.id === eq)[0];
      if (S.bait[eq] <= 0) S.baitEq = 'none';
      persist(); renderBaitRow();
    }
    status = ''; castAt = performance.now();
    biteAt = castAt + (1600 + Math.random() * 3600) / (curRod().speed * (castBait ? castBait.speed : 1));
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
  const L = curLoc(), luck = curRod().luck + (castBait ? castBait.luck : 0), base = [60, 28, 10, 2, .35], cnt = [0, 0, 0, 0, 0];
  L.fish.forEach(f => { cnt[f.r]++; });
  const w = L.fish.map(f => base[f.r] * (1 + luck * f.r) * (f.r === 4 && castBait ? castBait.myth : 1) / cnt[f.r]);
  let x = Math.random() * w.reduce((a, b) => a + b, 0);
  for (let i = 0; i < w.length; i++) { x -= w[i]; if (x <= 0) return L.fish[i]; }
  return L.fish[0];
}
function startReel() {
  const r = cur.r, zw = curRod().zone * (1 - .1 * r);
  reel = { need: 3 + r, hits: 0, slips: 0, maxSlips: r === 4 ? 4 : 3, pos: 0, dir: 1, speed: .9 + .3 * r, zw, zc: 0 };
  newZone(); $('#hits').textContent = '0/' + reel.need; $('#slips').textContent = '0/' + reel.maxSlips;
  setPhase('reeling');
}
function newZone() { const m = reel.zw / 2 + .04; reel.zc = rnd(m, 1 - m); }
function flash(c) { const b = $('#bar'); b.classList.remove('hit', 'miss'); void b.offsetWidth; b.classList.add(c); setTimeout(() => b.classList.remove(c), 180); }
function tapReel() {
  if (Math.abs(reel.pos - reel.zc) <= reel.zw / 2) {
    reel.hits++; flash('hit'); reel.speed *= 1.05; $('#hits').textContent = reel.hits + '/' + reel.need;
    if (reel.hits >= reel.need) { landed(); return; }
    newZone();
  } else {
    reel.slips++; flash('miss'); $('#slips').textContent = reel.slips + '/' + reel.maxSlips;
    try { navigator.vibrate && navigator.vibrate(40); } catch (e) { /* no haptics */ }
    if (reel.slips >= reel.maxSlips) { const n = cur.name; cur = null; castBait = null; status = ''; say('The ' + esc(n) + ' got away.'); setPhase('idle'); }
  }
}
function landed() {
  const d = cur, ratio = (Math.random() + Math.random()) / 2, size = Math.round((d.min + (d.max - d.min) * ratio) * 10) / 10, value = Math.round(d.base * (.6 + .8 * ratio));
  const b = S.book[d.id], badges = [];
  if (!b) { S.book[d.id] = { n: 1, best: size }; badges.push('New species'); }
  else { b.n++; if (size > b.best) { b.best = size; badges.push('New record'); } }
  if (d.r >= 3) badges.push(RN[d.r] + '!');
  S.st.caught++; castBait = null;
  cur = { d, size, value }; checkAch(); persist();
  if (ONLINE && d.r >= 3) DB.sendChat('caught a ' + RN[d.r] + ' ' + d.name + ' (' + fmtSize(size) + ')!', true).catch(() => {});
  $('#shfish').innerHTML = fishPic(d);
  $('#shbadges').innerHTML = badges.map(t => '<span class="badge">' + esc(t) + '</span>').join('');
  $('#shn').textContent = d.name;
  $('#shinfo').innerHTML = '<span class="pill r' + d.r + '">' + RN[d.r] + '</span> &nbsp;' + fmtSize(size);
  $('#sell').innerHTML = 'Sell ' + coinsHTML(value);
  const full = S.bag.length >= curBoat().cap;
  $('#keep').textContent = full ? 'Bag full ' + S.bag.length + '/' + curBoat().cap : 'Keep in bag'; $('#keep').disabled = full;
  $('#sheet').hidden = false; setPhase('result'); renderHead(); $('#sell').focus();
}
function closeSheet(msg) { $('#sheet').hidden = true; status = ''; say(msg); cur = null; setPhase('idle'); renderAll(); }
$('#sell').onclick = () => { S.coins += cur.value; S.st.earned += cur.value; const n = cur.d.name, v = cur.value; checkAch(); persist(); closeSheet('Sold the ' + esc(n) + ' for <b>' + v.toLocaleString() + '</b> coins.'); };
$('#keep').onclick = () => {
  if (S.bag.length >= curBoat().cap) return;
  S.bag.push({ fid: cur.d.id, size: cur.size, value: cur.value }); const n = cur.d.name; persist(); closeSheet('Kept the ' + esc(n) + '. Sell it or auction it from your Bag.');
};

/* ---------- scene ---------- */
const cv = $('#scene'), ctx = cv.getContext('2d'); let dpr = 1;
function resize() { if (!cv.clientWidth) return; dpr = Math.min(2, window.devicePixelRatio || 1); cv.width = Math.round(cv.clientWidth * dpr); cv.height = Math.round(cv.clientHeight * dpr); }
window.addEventListener('resize', resize);
const lerp = (a, b, k) => a + (b - a) * k;
function draw(t) {
  const c = ctx, w = cv.clientWidth, h = cv.clientHeight; if (!w) return;
  if (cv.width !== Math.round(w * dpr)) resize();
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  const L = curLoc(), H = Math.round(h * .42); let g = c.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, L.sky[0]); g.addColorStop(1, L.sky[1]); c.fillStyle = g; c.fillRect(0, 0, w, H + 2);
  c.fillStyle = L.sun; c.beginPath(); c.arc(w * .84, H * .42, 16, 0, 7); c.fill();
  if (L.id === 'deep') { c.fillStyle = 'rgba(255,255,255,.7)'; for (let s = 0; s < 14; s++) c.fillRect((s * 97) % w, (s * 53) % (H - 10), 2, 2); }
  g = c.createLinearGradient(0, H, 0, h); g.addColorStop(0, L.water[0]); g.addColorStop(1, L.water[1]); c.fillStyle = g; c.fillRect(0, H, w, h - H);
  c.strokeStyle = 'rgba(255,255,255,.18)'; c.lineWidth = 2;
  for (let i = 0; i < 5; i++) { const y = H + 12 + i * ((h - H - 12) / 5); c.beginPath(); for (let x = 0; x <= w; x += 8) { const yy = y + Math.sin(x / 22 + t / 700 + i * 1.7) * 2.5; if (x) c.lineTo(x, yy); else c.moveTo(x, yy); } c.stroke(); }
  const tier = S.boat, s = 1 + .1 * tier, bx = w * .27, by = H + 2 + Math.sin(t / 600) * 2;
  c.fillStyle = BOATS[tier].col; c.beginPath(); c.moveTo(bx - 38 * s, by - 14 * s); c.lineTo(bx + 38 * s, by - 14 * s); c.lineTo(bx + 27 * s, by + 10 * s); c.lineTo(bx - 27 * s, by + 10 * s); c.closePath(); c.fill();
  c.fillStyle = 'rgba(0,0,0,.18)'; c.fillRect(bx - 34 * s, by - 3 * s, 68 * s, 4 * s);
  if (tier >= 2) { c.fillStyle = '#f3efe4'; c.fillRect(bx - 16 * s, by - 34 * s, 24 * s, 20 * s); c.fillStyle = '#4a7fa8'; c.fillRect(bx - 11 * s, by - 29 * s, 8 * s, 8 * s); }
  if (tier >= 3) { c.strokeStyle = '#5a4630'; c.lineWidth = 2; c.beginPath(); c.moveTo(bx - 22 * s, by - 14 * s); c.lineTo(bx - 22 * s, by - 52 * s); c.stroke(); c.fillStyle = '#ff7a59'; c.beginPath(); c.moveTo(bx - 22 * s, by - 52 * s); c.lineTo(bx - 8 * s, by - 47 * s); c.lineTo(bx - 22 * s, by - 42 * s); c.fill(); }
  if (tier >= 4) { c.strokeStyle = '#ffd166'; c.lineWidth = 2; c.beginPath(); c.moveTo(bx - 38 * s, by - 14 * s); c.lineTo(bx + 38 * s, by - 14 * s); c.stroke(); }
  const rx = bx + 14 * s, ry = by - 14 * s, tx = bx + 50 * s, ty = by - 48 * s;
  c.strokeStyle = curRod().col; c.lineWidth = 3.5; c.lineCap = 'round'; c.beginPath(); c.moveTo(rx, ry); c.lineTo(tx, ty); c.stroke();
  const gx = w * .74, gy = H + (h - H) * .38; c.lineWidth = 1.5; c.strokeStyle = 'rgba(255,255,255,.85)';
  if (phase === 'idle' || phase === 'result') { c.beginPath(); c.moveTo(tx, ty); c.lineTo(tx + 4, H + 24); c.stroke(); c.fillStyle = '#ff5a4d'; c.beginPath(); c.arc(tx + 4, H + 26, 4, 0, 7); c.fill(); }
  else if (phase === 'waiting' || phase === 'bite') {
    const k = Math.min(1, (t - castAt) / 450); let px = lerp(tx, gx, k), py = lerp(ty, gy, k) - Math.sin(Math.PI * k) * 50;
    py += phase === 'bite' ? Math.abs(Math.sin(t / 55)) * 9 : Math.sin(t / 420) * 2;
    c.beginPath(); c.moveTo(tx, ty); c.quadraticCurveTo((tx + px) / 2, Math.min(ty, py) + 14, px, py); c.stroke();
    c.fillStyle = '#fff'; c.beginPath(); c.arc(px, py, 5, Math.PI, 0); c.fill(); c.fillStyle = '#ff5a4d'; c.beginPath(); c.arc(px, py, 5, 0, Math.PI); c.fill();
    if (k >= 1) { c.strokeStyle = 'rgba(255,255,255,.5)'; c.lineWidth = 1.5; const rr = (t / 40) % 20 + (phase === 'bite' ? 6 : 0); c.beginPath(); c.ellipse(px, py + 5, 8 + rr, 2.5 + rr / 4, 0, 0, 7); c.stroke(); }
    if (phase === 'bite') { c.fillStyle = '#ffd166'; c.font = '700 26px Fredoka,sans-serif'; c.textAlign = 'center'; c.fillText('!', px, py - 14); }
  } else if (phase === 'reeling' && reel) {
    const f = reel.hits / reel.need, px = lerp(gx, tx + 26, f * .85), py = gy + 14 + Math.sin(t / 70) * 3;
    c.beginPath(); c.moveTo(tx, ty); c.lineTo(px, py); c.stroke();
    c.save(); c.translate(px, py); c.rotate(Math.sin(t / 60) * .35); c.fillStyle = cur.r === 4 ? 'rgba(255,122,217,.6)' : 'rgba(5,20,30,.55)';
    const sc = 7 + cur.r * 2.5; c.beginPath(); c.ellipse(0, 0, sc * 1.6, sc * .9, 0, 0, 7); c.fill(); c.beginPath(); c.moveTo(sc * 1.4, 0); c.lineTo(sc * 2.5, -sc * .8); c.lineTo(sc * 2.5, sc * .8); c.fill(); c.restore();
  }
}
function frame(now) {
  const dt = Math.min(.05, (now - (last || now)) / 1000); last = now;
  if (S && !$('#game').hidden) {
    if (phase === 'waiting' && now >= biteAt) { cur = pickFish(); hookBy = now + 1300 + S.rod * 80; setPhase('bite'); try { navigator.vibrate && navigator.vibrate(70); } catch (e) { /* no haptics */ } }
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
