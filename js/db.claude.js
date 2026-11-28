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
  { path: 'visits', read: 'interact', write: 'interact' }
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
DB.addPost     = text => DB.db.collection('posts').add({ uid: DB.uid, text: String(text).slice(0, 500), t: Date.now() });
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
