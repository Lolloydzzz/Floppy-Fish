/* db.firebase.js - the data layer backed by Firebase (Cloud Firestore + Authentication).
   It has exactly the same functions as db.claude.js, so the game code does not change.
   Needs: the Firebase compat SDK scripts, firebase-config.js, and the rules in database/firestore.rules.

   Collections:
     saves/<uid>                          private game save
     players/<uid>                        public profile
     chat/<id>, posts/<id>, comments/<id>, reacts/<postId>_<uid>
     auctions/<id>                        auction listings
     mail/<uid>/items/<id>                inbox (coins and fish sent by other players)
     visits/<ownerUid>/by/<visitorUid>    who viewed a profile
*/
'use strict';

const DB = {
  fs: null, auth: null, user: null, uid: null, canWrite: false, online: false, why: '', needsAuth: false, acct: { mode: 'offline' },
  _saveTimer: 0, _saveChain: Promise.resolve(), _lastSaved: '',
  _pubChain: Promise.resolve(), _lastPub: '', _visited: {}
};
const clone = o => JSON.parse(JSON.stringify(o));

DB._setUser = function (user) {
  DB.user = user; DB.uid = user.uid; DB.canWrite = true; DB.online = true;
  DB.acct = user.isAnonymous ? { mode: 'guest' } : { mode: 'email', email: user.email || user.displayName || 'your account' };
};

DB.init = async function () {
  try {
    if (typeof firebase === 'undefined') { DB.why = 'Could not load Firebase, so you are playing offline on this device.'; return; }
    if (typeof FIREBASE_CONFIG === 'undefined' || /YOUR_/.test(FIREBASE_CONFIG.apiKey)) {
      DB.why = 'Firebase is not set up yet (add your config to firebase-config.js). You are playing offline on this device.'; return;
    }
    firebase.initializeApp(FIREBASE_CONFIG);
    DB.auth = firebase.auth();
    DB.fs = firebase.firestore();
    const user = await new Promise(res => { let off = null; off = DB.auth.onAuthStateChanged(u => { if (off) off(); res(u); }); });
    if (!user) { DB.needsAuth = true; return; }          // the app shows the log in / sign up screen
    DB._setUser(user);
  } catch (e) {
    console.error(e);
    DB.why = 'Could not reach the game server (' + ((e && (e.code || e.message)) || 'error') + '). You are playing offline on this device.';
    DB.online = false;
  }
};

/* ---------- accounts ---------- */
DB.authError = function (e) {
  const c = (e && e.code) || '';
  const m = {
    'auth/email-already-in-use': 'That email already has an account. Try logging in instead.',
    'auth/invalid-email': 'That email address does not look right.',
    'auth/missing-password': 'Enter your password.',
    'auth/weak-password': 'Use a password with at least 6 characters.',
    'auth/invalid-credential': 'Email or password is wrong.',
    'auth/wrong-password': 'Email or password is wrong.',
    'auth/user-not-found': 'Email or password is wrong.',
    'auth/too-many-requests': 'Too many tries. Wait a minute and try again.',
    'auth/operation-not-allowed': 'This sign-in method is not turned on in Firebase yet (Authentication, Sign-in method).',
    'auth/popup-closed-by-user': 'The sign-in window was closed.',
    'auth/popup-blocked': 'Your browser blocked the sign-in window. Allow pop-ups and try again.',
    'auth/network-request-failed': 'No connection. Check your internet and try again.',
    'auth/credential-already-in-use': 'That account already has a game profile. Log out and log in with it instead.',
    'auth/unauthorized-domain': 'This website address is not allowed in Firebase yet (Authentication, Settings, Authorized domains).'
  };
  return m[c] || ('Sign-in failed (' + (c || 'error') + ').');
};
/* Create an account. A guest is upgraded in place, so the profile and progress stay. Returns 'linked' or 'created'. */
DB.signUp = async function (email, pw) {
  if (DB.user && DB.user.isAnonymous) {
    const r = await DB.user.linkWithCredential(firebase.auth.EmailAuthProvider.credential(email, pw));
    DB._setUser(r.user); return 'linked';
  }
  await DB.auth.createUserWithEmailAndPassword(email, pw); return 'created';
};
DB.logIn = (email, pw) => DB.auth.signInWithEmailAndPassword(email, pw);
DB.google = async function () {
  const prov = new firebase.auth.GoogleAuthProvider();
  if (DB.user && DB.user.isAnonymous) { const r = await DB.user.linkWithPopup(prov); DB._setUser(r.user); return 'linked'; }
  await DB.auth.signInWithPopup(prov); return 'signed-in';
};
DB.guest = () => DB.auth.signInAnonymously();
DB.resetPassword = email => DB.auth.sendPasswordResetEmail(email);
DB.logOut = () => DB.auth.signOut();

DB.lkey = () => 'ff2.' + (DB.uid || 'local');

/* ---------- private save ---------- */
DB.loadSave = async function () {
  let s = null;
  if (DB.online) {
    try { const snap = await DB.fs.doc('saves/' + DB.uid).get(); if (snap.exists) s = snap.data(); } catch (e) { /* fall back to local */ }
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
  DB._saveChain = DB._saveChain.then(() => DB.fs.doc('saves/' + DB.uid).set(JSON.parse(j))).catch(e => console.warn('save failed', e));
  return DB._saveChain;
};

/* ---------- public profile ---------- */
DB.publishProfile = function (pub) {
  if (!DB.online) return;
  const j = JSON.stringify(pub);
  if (j === DB._lastPub) return;
  DB._lastPub = j;
  DB._pubChain = DB._pubChain.then(() => DB.fs.doc('players/' + DB.uid).set(JSON.parse(j))).catch(e => console.warn('profile publish failed', e));
};

/* ---------- subscriptions ---------- */
DB.sub = function (query, cb) {
  return query.onSnapshot(
    snap => cb(snap.docs.map(d => Object.assign({ id: d.id }, d.data()))),
    e => console.warn('subscription ended', e && e.code)
  );
};
DB.subPlayers  = cb => DB.sub(DB.fs.collection('players'), cb);
DB.subChat     = cb => DB.sub(DB.fs.collection('chat').orderBy('t', 'desc').limit(60), cb);
DB.subPosts    = cb => DB.sub(DB.fs.collection('posts').orderBy('t', 'desc').limit(50), cb);
DB.subComments = cb => DB.sub(DB.fs.collection('comments').orderBy('t', 'desc').limit(500), cb);
DB.subReacts   = cb => DB.sub(DB.fs.collection('reacts').limit(1000), cb);
DB.subAuctions = cb => DB.sub(DB.fs.collection('auctions').orderBy('t', 'desc').limit(100), cb);
DB.subMail     = cb => DB.sub(DB.fs.collection('mail/' + DB.uid + '/items'), cb);
DB.subVisits   = cb => DB.sub(DB.fs.collection('visits/' + DB.uid + '/by').orderBy('t', 'desc').limit(50), cb);

/* ---------- chat, posts, comments, reactions ---------- */
DB.sendChat   = (text, sys) => DB.fs.collection('chat').add({ uid: DB.uid, text: String(text).slice(0, 300), t: Date.now(), sys: sys ? 1 : 0 });
DB.addPost    = text => DB.fs.collection('posts').add({ uid: DB.uid, text: String(text).slice(0, 500), t: Date.now() });
DB.delPost    = id => DB.fs.doc('posts/' + id).delete();
DB.addComment = (post, text) => DB.fs.collection('comments').add({ post, uid: DB.uid, text: String(text).slice(0, 300), t: Date.now() });
DB.delComment = id => DB.fs.doc('comments/' + id).delete();
DB.react = async function (post, v, current) {
  const ref = DB.fs.doc('reacts/' + post + '_' + DB.uid);
  if (current === v) await ref.delete();
  else await ref.set({ post, uid: DB.uid, v, t: Date.now() });
};

/* ---------- mail ---------- */
DB._mailRef = to => DB.fs.collection('mail/' + to + '/items').doc();
DB._mailBody = msg => Object.assign({ t: Date.now(), from: DB.uid }, msg);
DB.sendMail = (to, msg) => DB._mailRef(to).set(DB._mailBody(msg));
DB.delMail  = id => DB.fs.doc('mail/' + DB.uid + '/items/' + id).delete();

/* ---------- profile visits ---------- */
DB.visit = async function (owner, count) {
  if (!DB.online || owner === DB.uid) return;
  const now = Date.now();
  if (DB._visited[owner] && now - DB._visited[owner] < 1800000) return;
  DB._visited[owner] = now;
  try { await DB.fs.doc('visits/' + owner + '/by/' + DB.uid).set({ t: now, n: count }); } catch (e) { /* ignore */ }
};

/* ---------- auctions ----------
   Each step is one Firestore transaction, so bids and settlement happen one at a time and the
   auction update and the mail it triggers are saved together or not at all. */
DB.AUCTION_FEE = 0.05;
DB.minBid = a => (a.bids > 0 ? a.bid + Math.max(1, Math.ceil(a.bid * 0.05)) : a.start);

DB.createAuction = async function (fish, start, minutes) {
  const ref = await DB.fs.collection('auctions').add({
    seller: DB.uid, fish, start, bid: 0, bidder: null, bids: 0,
    endsAt: Date.now() + minutes * 60000, status: 'open', t: Date.now()
  });
  return ref.id;
};

DB.bid = async function (aid, amount) {
  const ref = DB.fs.doc('auctions/' + aid);
  try {
    return await DB.fs.runTransaction(async tx => {
      const snap = await tx.get(ref);
      if (!snap.exists) return { ok: false, err: 'That auction is gone.' };
      const a = snap.data();
      if (a.status !== 'open' || Date.now() >= a.endsAt) return { ok: false, err: 'This auction has ended.' };
      if (a.seller === DB.uid) return { ok: false, err: 'You cannot bid on your own fish.' };
      if (a.bidder === DB.uid) return { ok: false, err: 'You are already the top bidder.' };
      if (amount < DB.minBid(a)) return { ok: false, err: 'Someone bid first. The minimum is now ' + DB.minBid(a) + '.' };
      tx.update(ref, { bid: amount, bidder: DB.uid, bids: (a.bids || 0) + 1, endsAt: Math.max(a.endsAt, Date.now() + 30000) });
      if (a.bidder) tx.set(DB._mailRef(a.bidder), DB._mailBody({ type: 'coins', amt: a.bid, why: 'refund' }));
      return { ok: true };
    });
  } catch (e) { return { ok: false, err: 'The bid did not go through. Try again.' }; }
};

DB.settle = async function (aid) {
  const ref = DB.fs.doc('auctions/' + aid);
  await DB.fs.runTransaction(async tx => {
    const snap = await tx.get(ref);
    if (!snap.exists) return;
    const a = snap.data();
    if (a.status !== 'open' || Date.now() < a.endsAt) return;
    tx.update(ref, { status: a.bidder ? 'sold' : 'expired' });
    if (a.bidder) {
      tx.set(DB._mailRef(a.seller), DB._mailBody({ type: 'coins', amt: Math.max(1, Math.floor(a.bid * (1 - DB.AUCTION_FEE))), why: 'sale', fid: a.fish.fid }));
      tx.set(DB._mailRef(a.bidder), DB._mailBody({ type: 'fish', fish: a.fish, why: 'won' }));
    } else {
      tx.set(DB._mailRef(a.seller), DB._mailBody({ type: 'fish', fish: a.fish, why: 'unsold' }));
    }
  });
};

DB.cancelAuction = async function (aid) {
  const ref = DB.fs.doc('auctions/' + aid);
  return DB.fs.runTransaction(async tx => {
    const snap = await tx.get(ref);
    if (!snap.exists) return false;
    const a = snap.data();
    if (a.status !== 'open' || a.bidder || a.seller !== DB.uid) return false;
    tx.update(ref, { status: 'cancelled' });
    tx.set(DB._mailRef(DB.uid), DB._mailBody({ type: 'fish', fish: a.fish, why: 'unsold' }));
    return true;
  });
};

/* ---------- admin tools ----------
   Admins are the people who have a document in the "admins" collection. Only the Firebase console can
   create those documents (see database/firestore.rules). Every action below is checked by the rules. */
DB.subAdmins        = cb => DB.sub(DB.fs.collection('admins'), cb);
DB.subBans          = cb => DB.sub(DB.fs.collection('bans'), cb);
DB.subMyBan         = cb => DB.fs.doc('bans/' + DB.uid).onSnapshot(s => cb(s.exists ? s.data() : null), e => console.warn('ban watch ended', e && e.code));
DB.subAnnouncements = cb => DB.sub(DB.fs.collection('announcements').orderBy('t', 'desc').limit(5), cb);
DB.postAnnouncement = text => DB.fs.collection('announcements').add({ uid: DB.uid, text: String(text).slice(0, 300), t: Date.now() });
DB.delAnnouncement  = id => DB.fs.doc('announcements/' + id).delete();
DB.ban   = (uid, name, reason) => DB.fs.doc('bans/' + uid).set({ uid, name: String(name || '').slice(0, 16), reason: String(reason || '').slice(0, 100), t: Date.now(), by: DB.uid });
DB.unban = uid => DB.fs.doc('bans/' + uid).delete();
DB.delChat = id => DB.fs.doc('chat/' + id).delete();
DB.gift  = (uid, amt) => DB.sendMail(uid, { type: 'coins', amt, why: 'gift' });
