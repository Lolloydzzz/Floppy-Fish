/* db.js - the whole data layer. Every read and write the game makes goes through DB.
   It talks to the Claude Artifact `db` capability (a realtime document store with a
   Firestore-style API: doc/collection/get/set/update/delete/add/onSnapshot/where/orderBy/limit/acquire).
   To move the game to another backend (Firebase, Supabase) only this file has to change.

   Collections (see database/schema.md):
     data/users/<uid>/save        private game save (coins, bag, book, stats...)
     players/<uid>                public profile
     chat/<id>                    chat messages
     posts/<id>, comments/<id>, reacts/<postId>_<uid>
     auctions/<id>                auction listings
     mail/<uid>/items/<id>        inbox: coins and fish delivered by other players
     visits/<ownerUid>/by/<visitorUid>   who viewed a profile
*/
'use strict';

const DB = {
  db: null, uid: null, canWrite: false, online: false, why: '', needsAuth: false, acct: { mode: 'claude' },
  _saveTimer: 0, _saveChain: Promise.resolve(), _lastSaved: '',
  _pubChain: Promise.resolve(), _lastPub: '', _visited: {}
};

/* The rules the artifact declares when it is published (also in database/rules.json). */
DB.RULES = [
  { path: 'players', read: 'view', write: 'owner' },
  { path: 'players/{self}', read: 'view', write: 'interact' },
  { path: 'mail', read: 'interact', write: 'interact' },
  { path: 'visits', read: 'interact', write: 'interact' },
  { path: 'tourney', read: 'interact', write: 'interact' },
  { path: 'crews', read: 'interact', write: 'interact' },
  { path: 'wants', read: 'interact', write: 'interact' },
  { path: 'reports', read: 'interact', write: 'interact' }
];

DB.init = async function () {
  try {
    if (!(window.claude && window.claude.use)) {
      DB.why = 'Not connected to the shared database, so you are playing offline on this device.';
      return;
    }
    const user = await window.claude.use('user');
    DB.db = await window.claude.use('db');
    if (user) {
      DB.uid = await user.id();
      const cw = await user.can('data.write');
      DB.canWrite = cw !== false;
    }
    if (!DB.db) DB.why = 'The shared database is not available here, so you are playing offline on this device.';
    else if (!DB.uid) DB.why = 'Sign in to claude.ai to use online features. You are playing offline on this device.';
    else if (!DB.canWrite) DB.why = 'You have view-only access. Ask the owner for Contributor access to play online.';
    DB.online = !!(DB.db && DB.uid && DB.canWrite);
  } catch (e) {
    DB.why = 'Could not reach the shared database. You are playing offline on this device.';
    DB.online = false;
  }
};

DB.lkey = () => 'ff2.' + (DB.uid || 'local');
const clone = o => JSON.parse(JSON.stringify(o));

/* ---------- private save ---------- */
DB.loadSave = async function () {
  let s = null;
  if (DB.online) {
    try { const snap = await DB.db.doc('data/users/' + DB.uid + '/save').get(); if (snap.exists) s = snap.data(); } catch (e) { /* fall back to local */ }
  }
  if (!s) { try { const r = localStorage.getItem(DB.lkey()); if (r) s = JSON.parse(r); } catch (e) { /* none */ } }
  return s ? clone(s) : null;
};
DB.save = function (S) { clearTimeout(DB._saveTimer); DB._saveTimer = setTimeout(() => DB.saveNow(S), 700); };
DB.saveNow = function (S) {
  const j = JSON.stringify(S);
  try { localStorage.setItem(DB.lkey(), j); } catch (e) { /* storage blocked */ }
  if (!DB.online || j === DB._lastSaved) return DB._saveChain;
  DB._lastSaved = j;
  DB._saveChain = DB._saveChain
    .then(() => DB.db.doc('data/users/' + DB.uid + '/save').set(JSON.parse(j)))
    .catch(e => console.warn('save failed', e));
  return DB._saveChain;
};

/* ---------- public profile ---------- */
DB.publishProfile = function (pub) {
  if (!DB.online) return;
  const j = JSON.stringify(pub);
  if (j === DB._lastPub) return;
  DB._lastPub = j;
  DB._pubChain = DB._pubChain
    .then(() => DB.db.doc('players/' + DB.uid).set(JSON.parse(j)))
    .catch(e => console.warn('profile publish failed', e));
};

/* ---------- subscriptions (each called once at start-up) ---------- */
DB.sub = function (query, cb) {
  return query.onSnapshot(
    snap => cb(snap.docs.map(d => Object.assign({ id: d.id }, d.data()))),
    e => console.warn('subscription ended', e && e.code)
  );
};
DB.subPlayers  = cb => DB.sub(DB.db.collection('players'), cb);
DB.subChat     = cb => DB.sub(DB.db.collection('chat').orderBy('t', 'desc').limit(60), cb);
DB.subPosts    = cb => DB.sub(DB.db.collection('posts').orderBy('t', 'desc').limit(50), cb);
DB.subComments = cb => DB.sub(DB.db.collection('comments').orderBy('t', 'desc').limit(500), cb);
DB.subReacts   = cb => DB.sub(DB.db.collection('reacts').limit(1000), cb);
DB.subAuctions = cb => DB.sub(DB.db.collection('auctions').orderBy('t', 'desc').limit(100), cb);
DB.subMail     = cb => DB.sub(DB.db.collection('mail/' + DB.uid + '/items'), cb);
DB.subVisits   = cb => DB.sub(DB.db.collection('visits/' + DB.uid + '/by').orderBy('t', 'desc').limit(50), cb);

/* ---------- chat, posts, comments, reactions ---------- */
DB.sendChat    = (text, sys) => DB.db.collection('chat').add({ uid: DB.uid, text: String(text).slice(0, 300), t: Date.now(), sys: sys ? 1 : 0 });
DB.addPost     = (text, extra) => DB.db.collection('posts').add(Object.assign({ uid: DB.uid, text: String(text).slice(0, 500), t: Date.now() }, extra || {}));
DB.delPost     = id => DB.db.doc('posts/' + id).delete();
DB.addComment  = (post, text) => DB.db.collection('comments').add({ post, uid: DB.uid, text: String(text).slice(0, 300), t: Date.now() });
DB.delComment  = id => DB.db.doc('comments/' + id).delete();
/* v is 1 (heart) or -1 (dislike). Pressing the same one again removes it. */
DB.react = async function (post, v, current) {
  const ref = DB.db.doc('reacts/' + post + '_' + DB.uid);
  if (current === v) await ref.delete();
  else await ref.set({ post, uid: DB.uid, v, t: Date.now() });
};

/* ---------- mail: how one player delivers coins or a fish to another ---------- */
DB.sendMail = (to, msg) => DB.db.collection('mail/' + to + '/items').add(Object.assign({ t: Date.now(), from: DB.uid }, msg));
DB.delMail  = id => DB.db.doc('mail/' + DB.uid + '/items/' + id).delete();

/* ---------- profile visits ("who looked at my profile") ---------- */
DB.visit = async function (owner, count) {
  if (!DB.online || owner === DB.uid) return;
  const now = Date.now();
  if (DB._visited[owner] && now - DB._visited[owner] < 1800000) return;   // once per 30 minutes
  DB._visited[owner] = now;
  try { await DB.db.doc('visits/' + owner + '/by/' + DB.uid).set({ t: now, n: count }); } catch (e) { /* ignore */ }
};

/* ---------- auctions ----------
   Coins are held in escrow: a bidder pays when bidding, the previous top bidder is refunded
   by mail, the seller is paid by mail when the auction ends. A short lease on the auction
   document makes bids and settlement happen one at a time. */
DB.AUCTION_FEE = 0.05;
DB.minBid = a => (a.bids > 0 ? a.bid + Math.max(1, Math.ceil(a.bid * 0.05)) : a.start);

DB.createAuction = async function (fish, start, minutes) {
  const ref = await DB.db.collection('auctions').add({
    seller: DB.uid, fish, start, bid: 0, bidder: null, bids: 0,
    endsAt: Date.now() + minutes * 60000, status: 'open', t: Date.now()
  });
  return ref.id;
};

DB.bid = async function (aid, amount) {
  const ref = DB.db.doc('auctions/' + aid);
  const lease = await ref.acquire({ holder: DB.uid, ttlMs: 6000 });
  if (!lease.acquired) return { ok: false, err: 'Someone else is bidding right now. Try again.' };
  const snap = await ref.get();
  if (!snap.exists) return { ok: false, err: 'That auction is gone.' };
  const a = snap.data();
  if (a.status !== 'open' || Date.now() >= a.endsAt) return { ok: false, err: 'This auction has ended.' };
  if (a.seller === DB.uid) return { ok: false, err: 'You cannot bid on your own fish.' };
  if (a.bidder === DB.uid) return { ok: false, err: 'You are already the top bidder.' };
  if (amount < DB.minBid(a)) return { ok: false, err: 'Someone bid first. The minimum is now ' + DB.minBid(a) + '.' };
  await ref.update({ bid: amount, bidder: DB.uid, bids: (a.bids || 0) + 1, endsAt: Math.max(a.endsAt, Date.now() + 30000) });
  if (a.bidder) await DB.sendMail(a.bidder, { type: 'coins', amt: a.bid, why: 'refund' });
  return { ok: true };
};

DB.settle = async function (aid) {
  const ref = DB.db.doc('auctions/' + aid);
  const lease = await ref.acquire({ holder: DB.uid, ttlMs: 8000 });
  if (!lease.acquired) return;
  const snap = await ref.get();
  if (!snap.exists) return;
  const a = snap.data();
  if (a.status !== 'open' || Date.now() < a.endsAt) return;
  await ref.update({ status: a.bidder ? 'sold' : 'expired' });
  if (a.bidder) {
    await DB.sendMail(a.seller, { type: 'coins', amt: Math.max(1, Math.floor(a.bid * (1 - DB.AUCTION_FEE))), why: 'sale', fid: a.fish.fid });
    await DB.sendMail(a.bidder, { type: 'fish', fish: a.fish, why: 'won' });
  } else {
    await DB.sendMail(a.seller, { type: 'fish', fish: a.fish, why: 'unsold' });
  }
};

DB.cancelAuction = async function (aid) {
  const ref = DB.db.doc('auctions/' + aid);
  const lease = await ref.acquire({ holder: DB.uid, ttlMs: 6000 });
  if (!lease.acquired) return false;
  const snap = await ref.get();
  if (!snap.exists) return false;
  const a = snap.data();
  if (a.status !== 'open' || a.bidder || a.seller !== DB.uid) return false;
  await ref.update({ status: 'cancelled' });
  await DB.sendMail(DB.uid, { type: 'fish', fish: a.fish, why: 'unsold' });
  return true;
};

/* Admin tools exist only in the Firebase version. These stubs keep the shared game code working. */
const _none = () => () => {};
DB.subAdmins = cb => { cb([]); return _none(); };
DB.subBans = cb => { cb([]); return _none(); };
DB.subMyBan = cb => { cb(null); return _none(); };
DB.subAnnouncements = cb => { cb([]); return _none(); };

/* delete this player's saved data (the Claude page has no separate login to remove) */
DB.deleteAccount = async function () {
  await DB.db.doc('presence/' + DB.uid).delete().catch(() => {});
  await DB.db.doc('players/' + DB.uid).delete().catch(() => {});
  await DB.db.doc('data/users/' + DB.uid + '/save').delete();
};


/* ---------- friends, private messages, online status and trading (same interface as the Firebase file) ----------
   In the Claude-hosted version these documents are readable by other players of the page (a limit of its rules). */
DB.pair = fid => [DB.uid, fid].sort().join('_');
DB.subFriends = cb => DB.sub(DB.db.collection('friends/' + DB.uid + '/with'), cb);
DB.subSent    = cb => DB.sub(DB.db.collection('friends/' + DB.uid + '/sent'), cb);
DB.subReqs    = cb => DB.sub(DB.db.collection('reqs/' + DB.uid + '/from'), cb);
DB.sendReq = async to => { const t = Date.now(); await DB.db.doc('reqs/' + to + '/from/' + DB.uid).set({ t }); await DB.db.doc('friends/' + DB.uid + '/sent/' + to).set({ t }); };
DB.acceptReq = async from => {
  const t = Date.now();
  await DB.db.doc('friends/' + DB.uid + '/with/' + from).set({ t });
  await DB.db.doc('friends/' + from + '/with/' + DB.uid).set({ t });
  await DB.db.doc('reqs/' + DB.uid + '/from/' + from).delete().catch(() => {});
  await DB.db.doc('friends/' + from + '/sent/' + DB.uid).delete().catch(() => {});
};
DB.declineReq = async from => { await DB.db.doc('reqs/' + DB.uid + '/from/' + from).delete().catch(() => {}); await DB.db.doc('friends/' + from + '/sent/' + DB.uid).delete().catch(() => {}); };
DB.cancelReq  = async to => { await DB.db.doc('reqs/' + to + '/from/' + DB.uid).delete().catch(() => {}); await DB.db.doc('friends/' + DB.uid + '/sent/' + to).delete().catch(() => {}); };
DB.unfriend   = async fid => { await DB.db.doc('friends/' + DB.uid + '/with/' + fid).delete().catch(() => {}); await DB.db.doc('friends/' + fid + '/with/' + DB.uid).delete().catch(() => {}); };
DB.subDMLast = (fid, cb) => DB.sub(DB.db.collection('dms/' + DB.pair(fid) + '/msgs').orderBy('t', 'desc').limit(1), cb);
DB.subDM     = (fid, cb) => DB.sub(DB.db.collection('dms/' + DB.pair(fid) + '/msgs').orderBy('t', 'desc').limit(60), cb);
DB.sendDM    = (fid, text, rto, stk) => DB.db.collection('dms/' + DB.pair(fid) + '/msgs').add(Object.assign({ uid: DB.uid, text: String(text).slice(0, 300), t: Date.now() }, stk ? { stk: String(stk).slice(0, 8) } : {}, rto ? { rto: { uid: String(rto.uid), text: String(rto.text).slice(0, 80) } } : {}));
DB.reactDM   = async (fid, id, emoji) => { const ref = DB.db.doc('dms/' + DB.pair(fid) + '/msgs/' + id), d = await ref.get(), o = d.data ? d.data() : null; if (!o) return; o.rx = Object.assign({}, o.rx, { [DB.uid]: emoji || '' }); await ref.set(o); };
DB.beat = () => DB.online ? DB.db.doc('presence/' + DB.uid).set({ t: Date.now() }).catch(() => {}) : null;
DB.subPresence = cb => DB.sub(DB.db.collection('presence').limit(300), cb);

DB.subTrades = cb => DB.sub(DB.db.collection('trades').orderBy('t', 'desc').limit(200), l => cb(l.filter(t => t.from === DB.uid || t.to === DB.uid)));
DB.offerTrade = async (to, fish, askCoins, swap) => (await DB.db.collection('trades').add({ from: DB.uid, to, fish, askCoins: askCoins || 0, swap: !!swap, status: 'open', t: Date.now() })).id;
DB.answerTrade = async function (id, action, myFish) {
  const ref = DB.db.doc('trades/' + id);
  try {
    const lease = await ref.acquire({ holder: DB.uid, ttlMs: 8000 });
    if (!lease.acquired) return { ok: false, err: 'Someone else is answering this offer. Try again.' };
    const s = await ref.get();
    if (!s.exists) return { ok: false, err: 'That offer is gone.' };
    const t = s.data();
    if (t.status !== 'open') return { ok: false, err: 'That offer is no longer open.' };
    if (action === 'cancel') {
      if (t.from !== DB.uid) return { ok: false, err: 'That offer is not yours.' };
      await ref.update({ status: 'cancelled' }); await DB.sendMail(t.from, { type: 'fish', fish: t.fish, why: 'unsold' });
      return { ok: true };
    }
    if (t.to !== DB.uid) return { ok: false, err: 'That offer is not for you.' };
    if (action === 'decline') { await ref.update({ status: 'declined' }); await DB.sendMail(t.from, { type: 'fish', fish: t.fish, why: 'unsold' }); return { ok: true }; }
    if (t.swap && !myFish) return { ok: false, err: 'Pick a fish to give.' };
    await ref.update({ status: 'done' });
    if (t.swap) await DB.sendMail(t.from, { type: 'fish', fish: myFish, why: 'trade' });
    else if (t.askCoins > 0) await DB.sendMail(t.from, { type: 'coins', amt: t.askCoins, why: 'trade', fid: t.fish.fid });
    await DB.sendMail(DB.uid, { type: 'fish', fish: t.fish, why: 'trade' });
    return { ok: true };
  } catch (e) { return { ok: false, err: 'The trade did not go through. Try again.' }; }
};

/* ---------- daily contest, crews, wanted board, reports (same interface as the Firebase file) ---------- */
DB.subTourney = (key, cb) => DB.sub(DB.db.collection('tourney/' + key + '/entries'), l => cb(l.sort((a, b) => b.size - a.size).slice(0, 20)));
DB.getTourney = async key => { const q = await DB.db.collection('tourney/' + key + '/entries').get(); return q.docs.map(d => Object.assign({ id: d.id }, d.data())).sort((a, b) => b.size - a.size).slice(0, 20); };
DB.subSeasonTop = (n, cb) => DB.sub(DB.db.collection('season/' + n + '/entries'), l => cb(l.sort((a, b) => b.rp - a.rp).slice(0, 20)));
DB.getSeasonTop = async (n, k) => { const q = await DB.db.collection('season/' + n + '/entries').get(); return q.docs.map(d => Object.assign({ id: d.id }, d.data())).sort((a, b) => b.rp - a.rp).slice(0, k || 20); };
DB.submitSeason = (n, e) => DB.db.doc('season/' + n + '/entries/' + DB.uid).set(Object.assign({ uid: DB.uid, t: Date.now() }, e));
DB.submitTourney = (key, e) => DB.db.doc('tourney/' + key + '/entries/' + DB.uid).set(Object.assign({ uid: DB.uid, t: Date.now() }, e));

DB.subCrews = cb => DB.sub(DB.db.collection('crews').orderBy('t', 'desc').limit(40), cb);
DB.subCrewMembers = (cid, cb) => DB.sub(DB.db.collection('crews/' + cid + '/m'), cb);
DB.subCrewChat = (cid, cb) => DB.sub(DB.db.collection('crews/' + cid + '/chat').orderBy('t', 'desc').limit(60), cb);
DB.createCrew = async (name, tag, mem) => {
  const ref = await DB.db.collection('crews').add({ name: String(name).slice(0, 20), tag: String(tag).slice(0, 4), owner: DB.uid, t: Date.now(), size: 1 });
  await DB.db.doc('crews/' + ref.id + '/m/' + DB.uid).set(Object.assign({ uid: DB.uid, t: Date.now(), n: 0, wk: '' }, mem));
  return ref.id;
};
DB.joinCrew = async (cid, mem) => {
  await DB.db.doc('crews/' + cid + '/m/' + DB.uid).set(Object.assign({ uid: DB.uid, t: Date.now(), n: 0, wk: '' }, mem));
  const s = await DB.db.doc('crews/' + cid).get(); if (s.exists) await DB.db.doc('crews/' + cid).update({ size: (s.data().size || 0) + 1 });
};
DB.leaveCrew = async (cid, last) => {
  await DB.db.doc('crews/' + cid + '/m/' + DB.uid).delete();
  if (last) { await DB.db.doc('crews/' + cid).delete(); return; }
  const s = await DB.db.doc('crews/' + cid).get(); if (s.exists) await DB.db.doc('crews/' + cid).update({ size: Math.max(0, (s.data().size || 1) - 1) });
};
DB.bumpCrew = (cid, wk, n) => DB.db.doc('crews/' + cid + '/m/' + DB.uid).update({ wk, n });
DB.sendCrewChat = (cid, text) => DB.db.collection('crews/' + cid + '/chat').add({ uid: DB.uid, text: String(text).slice(0, 300), t: Date.now() });
DB.delCrew = cid => DB.db.doc('crews/' + cid).delete();

DB.subWants = cb => DB.sub(DB.db.collection('wants').orderBy('t', 'desc').limit(40), cb);
DB.addWant = (fid, note) => DB.db.collection('wants').add({ uid: DB.uid, fid, note: String(note || '').slice(0, 80), t: Date.now() });
DB.delWant = id => DB.db.doc('wants/' + id).delete();

DB.report = r => DB.db.collection('reports').add(Object.assign({ by: DB.uid, t: Date.now() }, r));
DB.getReports = async () => { const q = await DB.db.collection('reports').orderBy('t', 'desc').limit(50).get(); return q.docs.map(d => Object.assign({ id: d.id }, d.data())); };
DB.delReport = id => DB.db.doc('reports/' + id).delete();
DB.gift = (uid, amt) => DB.sendMail(uid, { type: 'coins', amt, why: 'gift' });


/* ---------- marketplace: fixed-price listings from players ---------- */
DB.subMarket = cb => DB.sub(DB.db.collection('market').orderBy('t', 'desc').limit(200), l => cb(l.filter(x => x.status === 'open')));
DB.listFish = async (fish, price) => (await DB.db.collection('market').add({ seller: DB.uid, fish, price, status: 'open', t: Date.now() })).id;
DB.buyListing = async function (id) {
  const ref = DB.db.doc('market/' + id);
  try {
    const lease = await ref.acquire({ holder: DB.uid, ttlMs: 6000 });
    if (!lease.acquired) return { ok: false, err: 'Someone else is buying this right now. Try again.' };
    const s = await ref.get();
    if (!s.exists) return { ok: false, err: 'That listing is gone.' };
    const l = s.data();
    if (l.status !== 'open') return { ok: false, err: 'Someone else bought it first.' };
    if (l.seller === DB.uid) return { ok: false, err: 'That is your own listing.' };
    await ref.update({ status: 'sold', buyer: DB.uid, soldAt: Date.now() });
    await DB.sendMail(l.seller, { type: 'coins', amt: Math.max(1, Math.floor(l.price * (1 - DB.AUCTION_FEE))), why: 'msale', fid: l.fish.fid });
    await DB.sendMail(DB.uid, { type: 'fish', fish: l.fish, why: 'bought' });
    return { ok: true, price: l.price };
  } catch (e) { return { ok: false, err: 'The purchase did not go through. Try again.' }; }
};
DB.cancelListing = async function (id) {
  const ref = DB.db.doc('market/' + id);
  try {
    const lease = await ref.acquire({ holder: DB.uid, ttlMs: 6000 });
    if (!lease.acquired) return false;
    const s = await ref.get();
    if (!s.exists) return false;
    const l = s.data();
    if (l.status !== 'open' || l.seller !== DB.uid) return false;
    await ref.update({ status: 'cancelled' });
    await DB.sendMail(DB.uid, { type: 'fish', fish: l.fish, why: 'unsold' });
    return true;
  } catch (e) { return false; }
};


/* ---------- diamonds: preview only (real payments exist only in the Firebase build) ---------- */
DB.payments = false;
DB.subWallet = cb => { const ref = DB.db.doc('wallets/' + DB.uid); let off = null; try { off = ref.onSnapshot(d => cb(d.exists ? (d.data().dia || 0) : 0)); } catch (e) { cb(0); } return () => off && off(); };
DB.spendDia = async n => { const ref = DB.db.doc('wallets/' + DB.uid), d = await ref.get(), cur = d.exists ? (d.data().dia || 0) : 0; if (cur < n) throw new Error('short'); await ref.set({ dia: cur - n }); };
DB.createCheckout = async () => { throw new Error('off'); };
