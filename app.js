// Trip Wise — the trip plan for everyone in the group, with a question helper that works on the phone.
// Plain JavaScript, no build step. Shares the Firebase project (and trips) with Splitwiser.
import { firebaseConfig, SPLITWISER_URL } from './config.js';
import {
  KINDS, isDate, isTime, addDays, diffDays, nowIn, t12, dShort, dLong, dayTitle, eventsOn, hotelOn, tripDays, upcoming, happeningNow,
  answer, describe, QUICK, icsFor, tzGuess, TZ_PLACE, toMin, planCommand, PLAN_EXAMPLES,
  countryOf, tripCountries, mapLinks, placeQueries, EMERGENCY, geoQueries,
  planOn, nightOf, stayInfo, checkOutInfo, hasBreakfast, hotelNotes, withBreakfast
} from './core.js';

/* ================= helpers ================= */
const $ = s => document.querySelector(s);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ls = {
  get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } }
};
let toastT;
function toast(m) { const t = $('#toast'); t.textContent = m; t.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 3200); }
// No web links anywhere in the plan (same rule as Splitwiser; the database rejects them too).
const LINK_RE = /(?:[a-z][a-z0-9+.-]*:\/\/|www\.)\S*|(?:[a-z0-9-]+\.)+[a-z]{2,}\/\S*/gi;
const stripLinks = v => typeof v === 'string' ? v.replace(LINK_RE, '').replace(/[ \t]{2,}/g, ' ').trim() : v;
const telOf = p => String(p || '').replace(/[^\d+]/g, '');
const idOf = v => (String(v || '').match(/(?:join=|trip=)?([A-Za-z0-9]{16,40})/) || [])[1] || '';
const ORG_ROLES = ['owner', 'linked', 'admin'];

// PDF reader (only used on the organiser's phone when attaching a PDF, to turn its pages into pictures).
// Loaded from jsDelivr with fingerprint checks, the same pinned copy Splitwiser uses.
const CDN = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/';
const LIBS = { leaflet: ['https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.js', 'sha384-cxOPjt7s7Iz04uaHJceBmS+qpjv2JkIHNVcuOrM+YHwZOmJGBXI00mdUXEq65HTH'], pdf: [CDN + 'build/pdf.min.js', 'sha384-/1qUCSGwTur9vjf/z9lmu/eCUYbpOTgSjmpbMQZ1/CtX2v/WcAIKqRv+U1DUCG6e'], pdfw: [CDN + 'build/pdf.worker.min.js', 'sha384-SnzOobpRMLXZ52iJvZm/C0fYw0OQemTXzTjIsdsfMcrCtCEe9qgzxTd3RSklO5x2'] };
function loadScript(lib, globalName) {
  if (window[globalName]) return Promise.resolve(window[globalName]); const [src, sri] = LIBS[lib];
  return new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.integrity = sri; s.crossOrigin = 'anonymous'; s.referrerPolicy = 'no-referrer'; s.onload = () => res(window[globalName]); s.onerror = () => rej(new Error('load ' + src)); document.head.appendChild(s); });
}
let pdfLoad = null;
async function pdfPages(blob, maxPages = 6) {
  const lib = await (pdfLoad ||= (async () => { await loadScript('pdfw', 'pdfjsWorker'); return loadScript('pdf', 'pdfjsLib'); })().catch(e => { pdfLoad = null; throw e; }));
  lib.GlobalWorkerOptions.workerSrc = LIBS.pdfw[0];
  const doc = await lib.getDocument({ data: new Uint8Array(await blob.arrayBuffer()), isEvalSupported: false, cMapUrl: CDN + 'cmaps/', cMapPacked: true, standardFontDataUrl: CDN + 'standard_fonts/' }).promise;
  const out = [];
  try {
    for (let i = 1; i <= Math.min(doc.numPages, maxPages); i++) {
      const pg = await doc.getPage(i); const v0 = pg.getViewport({ scale: 1 });
      for (const [w, q] of [[1600, .85], [1300, .8], [1000, .75], [800, .7]]) {
        const vp = pg.getViewport({ scale: w / v0.width }); const c = document.createElement('canvas'); c.width = Math.round(vp.width); c.height = Math.round(vp.height);
        const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
        await pg.render({ canvasContext: x, viewport: vp }).promise;
        const u = c.toDataURL('image/jpeg', q); if (u.length < 690000) { out.push(u); break; }
      }
    }
  } finally { doc.destroy(); }
  return out;
}
const blobURL = b => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(b); });
async function shrink(file, max, q) {
  try {
    const bmp = await createImageBitmap(file); const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
    const c = document.createElement('canvas'); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
    const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(bmp, 0, 0, c.width, c.height);
    return await new Promise(r => c.toBlob(b => r(b), 'image/jpeg', q));
  } catch (e) { return null; }
}
// Photos/screenshots of tickets are re-drawn as JPG, kept sharp enough for QR codes, under 700 KB.
async function imageForStore(blob) {
  for (const [mx, q] of [[2000, .85], [1700, .8], [1400, .75], [1100, .7]]) { const b = await shrink(blob, mx, q); if (!b) return null; const u = await blobURL(b); if (!u.startsWith('data:image/jpeg;base64,')) return null; if (u.length < 690000) return u; }
  return null;
}
// Turns stored text back into a photo or PDF. Anything that isn't a genuine JPG or PDF is refused.
function dataToBlob(u, want) {
  const m = /^data:(image\/jpeg|application\/pdf);base64,([A-Za-z0-9+/=]*)$/.exec(typeof u === 'string' ? u : ''); if (!m || (want && m[1] !== want)) return null;
  let bin; try { bin = atob(m[2]); } catch (e) { return null; }
  const a = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i);
  const real = m[1] === 'application/pdf' ? bin.startsWith('%PDF-') : a[0] === 0xFF && a[1] === 0xD8;
  return real ? new Blob([a], { type: m[1] }) : null;
}
const MAX_PDF = 5 * 1024 * 1024, CHUNK = 690000;
const isPdfFile = f => /pdf$/i.test(f.type || '') || /\.pdf$/i.test(f.name || '');
// Tickets saved on this phone (works without internet). Kept in the phone's own storage for this site.
const idb = (() => {
  let p;
  const open = () => p ||= new Promise((res, rej) => { const r = indexedDB.open('tripwise-files', 1); r.onupgradeneeded = () => r.result.createObjectStore('f'); r.onsuccess = () => res(r.result); r.onerror = () => { p = null; rej(r.error); }; });
  const tx = async (mode, fn) => { const db = await open(); return new Promise((res, rej) => { const t = db.transaction('f', mode); const r = fn(t.objectStore('f')); t.oncomplete = () => res(r?.result); t.onerror = () => rej(t.error); t.onabort = () => rej(t.error); }); };
  return { get: k => tx('readonly', s => s.get(k)), put: (k, v) => tx('readwrite', s => s.put(v, k)), del: k => tx('readwrite', s => s.delete(k)), keys: () => tx('readonly', s => s.getAllKeys()) };
})();

/* ================= state ================= */
const S = {
  store: null, uid: null, view: 'home', tab: ls.get('tw-tab', 'today'), tripId: null, role: null,
  trips: ls.get('tw-trips', []), pub: null, info: null, plan: [], planLoaded: false,
  guests: [], roster: undefined, costs: null, key: null, admins: [], linked: [], swTrip: null, swItems: null,
  asks: [], askDraft: '', unsub: [], reqSubs: {}, syncing: false, syncNote: '', autoSpeak: ls.get('tw-speak', false),
  saved: new Set(), fileSync: null, seen: [], lastImport: ls.get('tw-lastimp', null), askMode: ls.get('tw-askmode', 'ask'), planLog: [], planDraft: ''
};
const isOrg = () => ORG_ROLES.includes(S.role);
// People join by typing their name. This is how a typed name is matched: capitals and extra spaces don't matter.
// Splitwiser uses the same rule when it writes the list of names.
const nameKey = v => 'n-' + String(v || '').normalize('NFKC').trim().toLowerCase().replace(/\s+/g, ' ').replace(/\//g, '-').slice(0, 60);
const rosterName = k => S.roster?.show?.[(S.roster?.names || []).indexOf(k)] || '';
const canSync = () => S.role === 'owner' || S.role === 'linked';
function saveTrips() { ls.set('tw-trips', S.trips); }
function upsertTrip(e) { const i = S.trips.findIndex(x => x.id === e.id); if (i < 0) S.trips.push(e); else S.trips[i] = { ...S.trips[i], ...e }; saveTrips(); }
function dropTrip(id) { S.trips = S.trips.filter(x => x.id !== id); saveTrips(); }
const tz = () => S.info?.tz || tzGuess(S.swTrip?.countries) || 'Asia/Singapore';
const now = () => nowIn(tz());
const orgName = () => S.info?.orgName || S.pub?.orgName || 'the organiser';
const myName = () => ls.get('tw-name', '');
function ctx() { return { canFile, entries: S.plan, now: now(), start: S.pub?.start || S.swTrip?.start || '', end: S.pub?.end || S.swTrip?.end || '', tz: tz(), info: { ...(S.info || {}), orgName: orgName() }, tripName: S.pub?.name || '' }; }
function days() { const c = ctx(); return tripDays(S.plan, c.start, c.end); }

/* ================= text size + read aloud ================= */
// Each phone keeps its own size, so friends can use small text while older relatives keep it large.
const SIZES = [[-1, 'Smallest'], [0, 'Small'], [1, 'Normal'], [2, 'Large'], [3, 'Largest']], SIZE_PX = { '-1': 14.5, 0: 16, 1: 18, 2: 21, 3: 24 };
const sizeBtns = () => { const fs = ls.get('tw-fs', 1); return `<div class="sizes" role="group" aria-label="Text size">${SIZES.map(([k, l]) => `<button data-act="fs" data-k="${k}" class="${fs === k ? 'on' : ''}" aria-pressed="${fs === k}"><b style="font-size:${SIZE_PX[k]}px" aria-hidden="true">Aa</b><span>${l}</span></button>`).join('')}</div>`; };
function applySize() { document.documentElement.dataset.fs = String(ls.get('tw-fs', 1)); }
applySize();
function speak(text) {
  if (!('speechSynthesis' in window) || !text) { toast('Reading aloud isn’t available on this phone.'); return; }
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text.replace(/→/g, ' to ').replace(/·/g, ',')); u.rate = 0.9; u.lang = 'en-GB';
  const v = speechSynthesis.getVoices().find(v => /^en-(SG|GB|AU|US)/.test(v.lang) && v.localService); if (v) u.voice = v;
  speechSynthesis.speak(u);
}

/* ================= data store (Firebase, same project as Splitwiser) ================= */
async function firebaseStore(cfg) {
  const B = 'https://www.gstatic.com/firebasejs/10.12.2/';
  const [{ initializeApp }, A, F] = await Promise.all([import(B + 'firebase-app.js'), import(B + 'firebase-auth.js'), import(B + 'firebase-firestore.js')]);
  const app = initializeApp(cfg); const auth = A.getAuth(app);
  const user = await new Promise((res, rej) => { const un = A.onAuthStateChanged(auth, u => { if (u) { un(); res(u); } }); A.signInAnonymously(auth).catch(e => { if (!auth.currentUser) rej(e); }); });
  let db; try { db = F.initializeFirestore(app, { localCache: F.persistentLocalCache({ tabManager: F.persistentMultipleTabManager() }) }); } catch (e) { db = F.getFirestore(app); }
  const { doc, collection, onSnapshot, setDoc, getDoc, getDocFromServer, deleteDoc, updateDoc, deleteField, writeBatch } = F;
  const bg = p => p.catch(e => { console.error(e); toast(e?.code === 'permission-denied' ? 'Not allowed. Only organisers can change the plan.' : 'Couldn’t save. It will retry when you have signal.'); });
  const T = (id, ...p) => doc(db, 'trips', id, ...p);
  const C = (id, c) => collection(db, 'trips', id, c);
  const exists = async r => { try { return (await getDocFromServer(r)).exists(); } catch (e) { if (e?.code === 'permission-denied') return false; try { return (await getDoc(r)).exists(); } catch (x) { return false; } } };
  const read = async r => { try { const s = await getDocFromServer(r); return s.exists() ? s.data() : null; } catch (e) { if (e?.code === 'permission-denied') throw e; const s = await getDoc(r); return s.exists() ? s.data() : null; } };
  const subDoc = (r, cb, err) => onSnapshot(r, s => cb(s.exists() ? s.data() : null), err || (() => cb(null)));
  const subCol = (c, cb, err) => onSnapshot(c, s => cb(s.docs.map(d => ({ ...d.data(), id: d.id }))), err || (() => cb([])));
  return {
    uid: user.uid, del: deleteField,
    newId: id => doc(C(id, 'plan')).id,
    // Splitwiser trip (only the creator, their linked phones and Splitwiser members can read it)
    getTrip: id => read(T(id)),
    hasDoc: (id, ...p) => exists(T(id, ...p)),
    getDocIn: (id, ...p) => read(T(id, ...p)),
    subTrip: (id, cb, err) => subDoc(T(id), cb, err),
    subItems: (id, cb, err) => subCol(C(id, 'items'), cb, err),
    subPlan: (id, cb, err) => subCol(C(id, 'plan'), cb, err),
    subWise: (id, d, cb, err) => subDoc(T(id, 'wise', d), cb, err),
    subSeats: (id, cb) => subCol(C(id, 'seats'), cb),
    subAdmins: (id, cb) => subCol(C(id, 'admins'), cb),
    subLinked: (id, cb) => subCol(C(id, 'linked'), cb),
    subMySeat: (id, k, cb) => subDoc(T(id, 'seats', k), cb),
    subMyAdmin: (id, cb) => subDoc(T(id, 'admins', user.uid), cb),
    getPub: async id => { try { return await read(T(id, 'wise', 'pub')); } catch (e) { return null; } },
    // Joining by name: takes the name for this phone, and lets go of any other name this phone had.
    async takeSeat(id, key, name, pw) {
      const me = T(id, 'seated', user.uid); let old = null; try { old = (await read(me))?.key || null; } catch (e) { }
      if (old === key) { try { if ((await read(T(id, 'seats', key)))?.uid === user.uid) return; } catch (e) { } }
      const b = writeBatch(db); if (old && old !== key) { let mine = false; try { mine = (await read(T(id, 'seats', old)))?.uid === user.uid; } catch (e) { } if (mine) b.delete(T(id, 'seats', old)); }
      b.set(T(id, 'seats', key), { uid: user.uid, name, pw, at: Date.now() }); b.set(me, { key, at: Date.now() }); await b.commit();
    },
    async leaveSeat(id) { try { const k = (await read(T(id, 'seated', user.uid)))?.key; if (k) await deleteDoc(T(id, 'seats', k)); await deleteDoc(T(id, 'seated', user.uid)); } catch (e) { } },
    async freeSeat(id, key, u) { if (u) { await deleteDoc(T(id, 'admins', u)).catch(() => { }); await deleteDoc(T(id, 'seated', u)).catch(() => { }); } await deleteDoc(T(id, 'seats', key)); },
    link: (id, name, code, pw) => setDoc(T(id, 'linked', user.uid), { name, code, pw, at: Date.now() }),
    setWise: (id, d, data, merge = true) => bg(setDoc(T(id, 'wise', d), data, { merge })),
    setWiseNow: (id, d, data) => setDoc(T(id, 'wise', d), data, { merge: true }),
    setAdmin: (id, u, name) => bg(setDoc(T(id, 'admins', u), { name, by: user.uid, at: Date.now() })),
    delAdmin: (id, u) => bg(deleteDoc(T(id, 'admins', u))),
    delLinked: (id, u) => bg(deleteDoc(T(id, 'linked', u))),
    setPlan: (id, pid, data, merge = false) => bg(setDoc(T(id, 'plan', pid), { ...data, by: user.uid, at: Date.now() }, { merge })),
    delPlan: (id, pid) => bg(deleteDoc(T(id, 'plan', pid))),
    // Ticket files: split into pieces of up to 690 KB; PDFs also get one picture per page.
    putWFile: (id, fid, data) => setDoc(T(id, 'wfile', fid), { ...data, by: user.uid, at: Date.now() }),
    getWFile: (id, fid) => read(T(id, 'wfile', fid)),
    delWFile: (id, fid) => deleteDoc(T(id, 'wfile', fid)).catch(() => { }),
    forWFile: (id, fid, f) => updateDoc(T(id, 'wfile', fid), { for: f }),
    setSeen: (id, data) => setDoc(T(id, 'wseen', user.uid), data).catch(() => { }),
    subSeen: (id, cb) => subCol(C(id, 'wseen'), cb),
    async wipe(id, plan, seats, admins, linked, seen) {
      for (const p of plan) { for (const f of p.files || []) for (const fid of fileDocIds(f)) await deleteDoc(T(id, 'wfile', fid)).catch(() => { }); await deleteDoc(T(id, 'plan', p.id)).catch(() => { }); }
      for (const x of seen || []) await deleteDoc(T(id, 'wseen', x.id)).catch(() => { });
      for (const g of seats) { await deleteDoc(T(id, 'seated', g.uid)).catch(() => { }); await deleteDoc(T(id, 'seats', g.id)).catch(() => { }); }
      for (const a of admins) await deleteDoc(T(id, 'admins', a.id)).catch(() => { });
      for (const d of ['access', 'roster', 'costs', 'key', 'info', 'pub']) await deleteDoc(T(id, 'wise', d)).catch(() => { });
      for (const l of linked) await deleteDoc(T(id, 'linked', l.id)).catch(() => { });
    },
    clearCache: async () => { try { await F.terminate(db); await F.clearIndexedDbPersistence(db); } catch (e) { } setTimeout(() => location.reload(), 1200); }
  };
}

/* ================= opening a trip: who am I here? ================= */
function stopTrip() { S.unsub.forEach(u => { try { u(); } catch (e) { } }); S.unsub = []; }
function resetTrip() { S.mapDay = null; S.pinMode = null; MAPFIT = ''; S.planLog = []; S.fileSync = null; S.seen = []; S.pub = null; S.info = null; S.plan = []; S.planLoaded = false; S.guests = []; S.roster = undefined; S.costs = null; S.key = null; S.myGuestName = ''; S.admins = []; S.linked = []; S.swTrip = null; S.swItems = null; S.asks = []; S.syncNote = ''; }
async function roleFor(id) {
  // 1. Splitwiser creator, the creator's linked phone, or a Splitwiser member (same phone/browser as Splitwiser)?
  try {
    const t = await S.store.getTrip(id);
    if (t) {
      S.swTrip = { ...t, id };
      if (t.owner === S.uid) return 'owner';
      if (await S.store.hasDoc(id, 'linked', S.uid)) return 'linked';
      if (await S.store.hasDoc(id, 'admins', S.uid)) return 'admin';
      return 'member';
    }
  } catch (e) { if (e?.code !== 'permission-denied') return S.trips.find(x => x.id === id)?.role || null; }
  // 2. Organiser appointed by someone, or someone who joined by name?
  let mine = null;
  try { const k = (await S.store.getDocIn(id, 'seated', S.uid))?.key; if (k) { const seat = await S.store.getDocIn(id, 'seats', k).catch(e => { if (e?.code === 'permission-denied') return null; throw e; }); if (seat?.uid === S.uid) mine = { k, name: seat.name }; } }
  catch (e) { if (e?.code !== 'permission-denied') return S.trips.find(x => x.id === id)?.role || null; }
  if (mine) { S.mySeat = mine.k; S.myGuestName = mine.name; }
  if (await S.store.hasDoc(id, 'admins', S.uid)) return 'admin';
  if (mine) return 'guest';
  return 'none';
}
async function openTrip(id) {
  stopTrip(); resetTrip(); S.tripId = id; S.role = null; S.view = 'trip'; S.mySeat = null;
  render();
  const role = await roleFor(id);
  if (S.tripId !== id) return;
  if (!role || role === 'none') {
    const known = S.trips.find(x => x.id === id); if (known && role) dropTrip(id);
    S.view = 'home'; S.tripId = null; render(); if (role === 'none') joinSheet(id); return;
  }
  S.role = role; ls.set('tw-last', id);
  if (!isOrg() && S.tab === 'people') S.tab = 'today';
  const lost = () => lostAccess(id);
  S.unsub.push(S.store.subPlan(id, p => { S.plan = p; S.planLoaded = true; render(true); scheduleSync(); scheduleFiles(); }, e => { console.error(e); if (e?.code === 'permission-denied') lost(); }));
  S.unsub.push(S.store.subWise(id, 'pub', d => { S.pub = d; upsertTrip({ id, name: d?.name || S.swTrip?.name || 'Trip', start: d?.start || '', end: d?.end || '', role, state: 'in' }); render(true); }));
  S.unsub.push(S.store.subWise(id, 'info', d => { S.info = d; render(true); }));
  const subCosts = () => { if (S.tripId !== id) return; S.unsub.push(S.store.subWise(id, 'costs', d => { S.costs = d; render(true); }, () => { S.costs = null; render(true); setTimeout(subCosts, 15000); })); }; subCosts();
  if (isOrg()) {
    S.unsub.push(S.store.subSeats(id, g => { S.guests = g; render(true); }));
    S.unsub.push(S.store.subAdmins(id, a => { S.admins = a; render(true); }));
    if (canSync()) S.unsub.push(S.store.subLinked(id, l => { S.linked = l; render(true); }));
    S.unsub.push(S.store.subWise(id, 'roster', d => { S.roster = d; syncRoster(); render(true); }));
    S.unsub.push(S.store.subWise(id, 'key', d => { S.key = d; render(true); }));
    S.unsub.push(S.store.subSeen(id, d => { S.seen = d; render(true); }));
  }
  if (role === 'guest' && S.mySeat) S.unsub.push(S.store.subMySeat(id, S.mySeat, d => { if (d?.name) { S.myGuestName = d.name; if (!myName()) ls.set('tw-name', d.name); } else if (navigator.onLine) lost(); }));
  if (role === 'admin') S.unsub.push(S.store.subMyAdmin(id, d => { if (d === null && S.role === 'admin') { toast('You are no longer an organiser of this trip.'); openTrip(id); } }));
  if (canSync() || role === 'member') {
    S.unsub.push(S.store.subTrip(id, t => {
      if (!t) { lost(); return; } S.swTrip = { ...t, id };
      if (canSync()) { ensureSetup(); syncRoster(); } render(true);
    }, e => { if (e?.code === 'permission-denied') lost(); }));
  }
  if (canSync()) S.unsub.push(S.store.subItems(id, its => { S.swItems = its; scheduleSync(); }, () => { }));
  render(); scrollTo(0, 0);
}
function lostAccess(id) {
  const was = S.role; stopTrip(); dropTrip(id); S.view = 'home'; S.tripId = null; resetTrip(); S.role = null;
  render(); toast(was === 'member' || was === 'guest' ? 'This phone can’t open that trip any more. To get back in, open the Trip Wise link and type your name.' : 'You no longer have access to that trip.'); S.store.clearCache?.();
}
// Join requests from before joining by name: nothing to wait for any more.
function dropPending() { if (S.trips.some(x => x.state === 'pending')) { S.trips = S.trips.filter(x => x.state !== 'pending'); saveTrips(); } }
// The names allowed in are the trip's people in Splitwiser. Splitwiser keeps the list up to date; this covers trips made before that.
function syncRoster() {
  const t = S.swTrip; if (!canSync() || !t || S.roster === undefined) return;
  const names = [], show = []; for (const m of (t.members || []).filter(m => !m.left && m.uid !== t.owner)) { const k = nameKey(m.name); if (!names.includes(k)) { names.push(k); show.push(m.name); } }
  if (S.roster && S.roster.show?.join('\n') === show.join('\n')) return;
  S.roster = { names, show }; S.store.setWise(t.id, 'roster', { names, show, at: Date.now() }, false);
}

/* ================= organiser setup + copying bookings from Splitwiser ================= */
let setupDone = {};
function ensureSetup() {
  const t = S.swTrip; if (!t || setupDone[t.id]) return; setupDone[t.id] = true;
  const me = (t.members || []).find(m => m.uid === S.uid)?.name || myName() || 'Organiser';
  // Trip name/dates for the guest join screen stay in step with Splitwiser.
  const pub = { name: String(t.name || 'Trip').slice(0, 120), start: isDate(t.start) ? t.start : '', end: isDate(t.end) ? t.end : '', orgName: (S.pub?.orgName || me).slice(0, 40), at: Date.now() };
  if (!S.pub || S.pub.name !== pub.name || S.pub.start !== pub.start || S.pub.end !== pub.end) S.store.setWise(t.id, 'pub', pub);
  setTimeout(() => {
    if (S.tripId !== t.id) return;
    const cs = (t.countries || []).filter(c => /^[A-Z]{2}$/.test(c)).slice(0, 20);
    if (!S.info) S.store.setWise(t.id, 'info', { tz: tzGuess(t.countries), orgName: me.slice(0, 40), countries: cs });
    else if ((S.info.countries || []).join() !== cs.join()) S.store.setWise(t.id, 'info', { countries: cs });
  }, 2500);
}
const SYNC_KEYS = ['kind', 'title', 'date', 'until', 'time', 'endTime', 'place', 'address', 'phone', 'city', 'from', 'to', 'fromTerminal', 'toTerminal', 'arrDate', 'arrTime', 'flightNo', 'airline', 'seats', 'gate'];
const LIM = { title: 120, place: 160, address: 300, phone: 40, city: 80, from: 80, to: 80, fromTerminal: 40, toTerminal: 40, flightNo: 20, airline: 60, seats: 80, gate: 20 };
const tm = v => { const s = String(v || ''); const m = s.length > 10 ? s.slice(11, 16) : s.slice(0, 5); return isTime(m) ? m : ''; };
const dt = v => { const s = String(v || '').slice(0, 10); return isDate(s) ? s : ''; };
function clip(o) { const r = {}; for (const [k, v] of Object.entries(o)) { if (v == null || v === '') continue; r[k] = typeof v === 'string' && LIM[k] ? stripLinks(v).slice(0, LIM[k]) : v; } return r; }
// Splitwiser entry → plan entry (no prices, payers or booking codes ever leave Splitwiser).
function fromSplitwiser(items) {
  const out = {}; const x = i => i.details || {};
  for (const i of items) {
    if (i.cat === 'flight') {
      const d = x(i); const date = dt(d.depart) || dt(i.date); if (!date) continue;
      const fromN = d.fromName ? `${d.fromName}${d.from ? ' (' + d.from + ')' : ''}` : d.from, toN = d.toName ? `${d.toName}${d.to ? ' (' + d.to + ')' : ''}` : d.to;
      out['sw_' + i.id] = clip({ kind: 'flight', title: `Flight ${d.flightNo || ''}`.trim() + (d.to ? ` to ${d.toName || d.to}` : ''), date, time: tm(d.depart) || tm(i.time), arrDate: dt(d.arrive), arrTime: tm(d.arrive),
        from: fromN, to: toN, fromTerminal: d.fromTerminal, toTerminal: d.toTerminal, flightNo: d.flightNo, airline: d.airline, seats: d.seats, gate: d.gate });
    } else if (i.cat === 'transport' || i.cat === 'activity') {
      // Only bookings with a set date and time (plain spending like "taxi ¥3,000" stays in Splitwiser).
      const d = x(i); if (!dt(d.depart)) continue;
      out['sw_' + i.id] = clip({ kind: i.cat, title: i.title || (i.cat === 'transport' ? 'Train' : 'Activity'), date: dt(d.depart), time: tm(d.depart), from: d.from, to: d.to, place: d.place });
    }
  }
  // Hotels: one plan entry per hotel stay, even if Splitwiser has one entry per room.
  const stays = {};
  for (const i of items.filter(i => i.cat === 'stay').sort((a, b) => a.id.localeCompare(b.id))) {
    const d = x(i); const ci = dt(d.checkIn) || dt(i.date); if (!ci) continue;
    const k = String(i.title || '').trim().toLowerCase() + '|' + ci; if (stays[k]) continue; stays[k] = 1;
    out['sw_' + i.id] = clip({ kind: 'hotel', title: i.title || 'Hotel', date: ci, until: dt(d.checkOut), time: tm(d.checkInTime), endTime: tm(d.checkOutTime), address: d.address, city: d.city, phone: d.phone });
  }
  return out;
}
let syncT;
function scheduleSync() { if (!canSync() || !S.swItems || !S.planLoaded) return; clearTimeout(syncT); syncT = setTimeout(runSync, 1500); }
async function runSync() {
  if (!canSync() || !S.swItems || !S.planLoaded || S.syncing) return; S.syncing = true;
  try {
    const want = fromSplitwiser(S.swItems); const have = Object.fromEntries(S.plan.filter(p => p.src === 'sw').map(p => [p.id, p]));
    let n = 0;
    for (const [id, w] of Object.entries(want)) {
      const h = have[id];
      const own = h?.own || [];
      const same = h && SYNC_KEYS.every(k => own.includes(k) || (h[k] ?? '') === (w[k] ?? ''));
      if (same) continue;
      const data = { ...w, src: 'sw', srcId: id.slice(3, 63) };
      for (const k of own) delete data[k];
      if (h) for (const k of SYNC_KEYS) if (!own.includes(k) && !(k in w) && k in h) data[k] = S.store.del();
      S.store.setPlan(S.tripId, id, data, true); n++;
    }
    for (const id of Object.keys(have)) if (!want[id]) { delFiles(have[id].files); S.store.delPlan(S.tripId, id); n++; }
    S.syncNote = n ? `Updated ${n} booking${n > 1 ? 's' : ''} from Splitwiser just now.` : 'Up to date with Splitwiser.';
  } finally { S.syncing = false; }
}

/* ================= tickets: saved on every phone for offline use ================= */
const fileDocIds = f => [f.id, ...Array.from({ length: Math.max(0, (f.parts || 1) - 1) }, (_, i) => f.id + '-' + (i + 1)), ...Array.from({ length: f.pages || 0 }, (_, i) => f.id + '-p' + (i + 1))];
function canFile(f) { if (isOrg()) return true; const fr = f?.for || []; return fr.includes('all') || fr.includes(S.uid); }
function myFiles() { const out = []; for (const p of S.plan) { if (p.hidden) continue; for (const f of p.files || []) if (canFile(f)) out.push({ ...f, planId: p.id }); } return out; }
const fkey = id => S.tripId + '/' + id;
function delFiles(files) { for (const f of files || []) for (const fid of fileDocIds(f)) S.store.delWFile(S.tripId, fid); }
async function fetchFile(f) {
  const tid = S.tripId; let main = '';
  for (let i = 0; i < (f.parts || 1); i++) { const d = await S.store.getWFile(tid, i ? f.id + '-' + i : f.id); if (!d) throw new Error('missing part'); main += d.d; }
  const mb = dataToBlob(main, f.mime); if (!mb) throw new Error('not a real photo or PDF');
  const pages = [];
  for (let i = 1; i <= (f.pages || 0); i++) { const d = await S.store.getWFile(tid, f.id + '-p' + i); const b = d && dataToBlob(d.d, 'image/jpeg'); if (b) pages.push(b); }
  const rec = { trip: tid, name: f.name, mime: f.mime, main: mb, pages, at: Date.now() };
  await idb.put(tid + '/' + f.id, rec); if (S.tripId === tid) S.saved.add(tid + '/' + f.id); return rec;
}
let fsRunning = false, fsT;
function scheduleFiles() { clearTimeout(fsT); fsT = setTimeout(syncFiles, 800); }
async function syncFiles() {
  if (fsRunning || !S.tripId || !S.planLoaded || !S.role) return; fsRunning = true; const tid = S.tripId;
  try {
    const want = myFiles(); const need = want.filter(f => !S.saved.has(fkey(f.id)));
    S.fileSync = { total: want.length, done: want.length - need.length, busy: need.length > 0 && navigator.onLine, err: 0 };
    if (S.fileSync.busy) { render(true); navigator.storage?.persist?.().catch(() => { }); }
    for (const f of need) {
      if (!navigator.onLine || S.tripId !== tid) break;
      try { await fetchFile(f); S.fileSync.done++; } catch (e) { console.error(e); S.fileSync.err++; }
      render(true);
    }
    if (S.tripId !== tid) return;
    S.fileSync.busy = false;
    // Forget tickets that were removed from the plan (or are no longer for this person).
    const keep = new Set(want.map(f => fkey(f.id)));
    for (const k of await idb.keys().catch(() => [])) if (String(k).startsWith(tid + '/') && !keep.has(k)) { await idb.del(k).catch(() => { }); S.saved.delete(k); }
    reportSeen(want); render(true);
  } finally { fsRunning = false; }
}
// Lets organisers see whose phone has the tickets saved.
function myDisplayName() {
  return S.myGuestName || (S.swTrip?.members || []).find(m => m.uid === S.uid)?.name
    || S.admins.find(a => a.id === S.uid)?.name || myName() || (isOrg() ? orgName() : 'Someone');
}
function reportSeen(want) {
  if (!want.length || !navigator.onLine) return;
  const have = want.filter(f => S.saved.has(fkey(f.id))).length;
  const sig = `${have}/${want.length}`; const k = 'tw-seen-' + S.tripId; const prev = ls.get(k, null);
  if (prev && prev.sig === sig && Date.now() - prev.at < 6 * 3600e3) return;
  S.store.setSeen(S.tripId, { name: String(myDisplayName()).slice(0, 40), have, need: want.length, at: Date.now() }); ls.set(k, { sig, at: Date.now() });
}
// While a ticket or the taxi card is open: allow pinch-zoom, allow sideways, keep the screen on.
let wakeLock = null;
function bigMode(on) {
  document.body.classList.toggle('bigopen', on);
  $('#vp')?.setAttribute('content', on ? 'width=device-width,initial-scale=1,viewport-fit=cover' : 'width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no,viewport-fit=cover');
  if (on && 'wakeLock' in navigator) navigator.wakeLock.request('screen').then(l => { wakeLock = l; }).catch(() => { });
  if (!on && wakeLock) { wakeLock.release().catch(() => { }); wakeLock = null; }
}
document.addEventListener('visibilitychange', () => { if (!document.hidden && document.body.classList.contains('bigopen') && 'wakeLock' in navigator) navigator.wakeLock.request('screen').then(l => { wakeLock = l; }).catch(() => { }); });
// iPhone ignores "no zoom" in the page settings, so pinch-zoom is stopped here (except on tickets and the map).
for (const t of ['gesturestart', 'gesturechange']) document.addEventListener(t, e => { if (!document.body.classList.contains('bigopen') && !e.target.closest?.('.tripmap')) e.preventDefault(); }, { passive: false });
// While someone pinches to zoom, the bar with the Close button stays at the top of the screen at its normal size.
function pinBar(bar) {
  const v = window.visualViewport; if (!v || !bar) return () => { };
  const f = () => { bar.style.transformOrigin = '0 0'; bar.style.transform = v.scale > 1.01 ? `translate(${v.offsetLeft}px,${v.offsetTop}px) scale(${1 / v.scale})` : ''; };
  v.addEventListener('resize', f); v.addEventListener('scroll', f); f();
  return () => { v.removeEventListener('resize', f); v.removeEventListener('scroll', f); };
}
let unpinBar = null;
function closeBig() { unpinBar?.(); unpinBar = null; bigMode(false); const o = $('#big'); (o._urls || []).forEach(u => URL.revokeObjectURL(u)); o._urls = null; o.hidden = true; o.innerHTML = ''; o.className = ''; }
async function openTicket(planId, fid) {
  const p = S.plan.find(x => x.id === planId); const f = p?.files?.find(x => x.id === fid); if (!f) return;
  const o = $('#big'); o.hidden = false; o.className = 'tv'; bigMode(true);
  o.innerHTML = `<div class="tvbar"><b>${esc(f.name)}</b><button class="btn" data-x><span aria-hidden="true">✕</span> Close</button></div><div class="tvb" id="tvb"><p class="big">Opening…</p></div>`;
  o.querySelector('[data-x]').onclick = closeBig; unpinBar?.(); unpinBar = pinBar(o.querySelector('.tvbar'));
  let rec = await idb.get(fkey(fid)).catch(() => null);
  if (!rec && navigator.onLine) { try { rec = await fetchFile(f); } catch (e) { console.error(e); } }
  const body = o.querySelector('#tvb'); if (!body) return;
  if (!rec) { body.innerHTML = `<p class="big">This ticket isn’t saved on this phone yet.</p><p>Open Trip Wise once with Wi-Fi or mobile data and it saves by itself.</p>`; return; }
  const urls = []; const u = b => { const x = URL.createObjectURL(b); urls.push(x); return x; };
  const isPdf = rec.mime === 'application/pdf'; let imgs = rec.pages?.length ? rec.pages : rec.mime === 'image/jpeg' ? [rec.main] : [];
  // A PDF without page pictures is drawn here, so it never has to open in a page with no way back.
  if (!imgs.length && isPdf) { try { imgs = (await pdfPages(rec.main)).map(d => dataToBlob(d)).filter(Boolean); } catch (e) { console.warn(e); } if (!body.isConnected) return; }
  body.innerHTML = `<p class="tvsub">${esc(p.title)}${p.date ? ' · ' + esc(dShort(p.date)) : ''}${p.time ? ' · ' + esc(t12(p.time)) : ''}</p>
    ${imgs.map((b, i) => `<img class="tvimg" alt="Ticket page ${i + 1}" src="${u(b)}">`).join('')}
    ${isPdf ? `${imgs.length ? '' : '<p>This PDF can’t be shown here right now. Save it to open it in another app.</p>'}<button class="btn wide" data-savepdf>Save or share the PDF</button>` : ''}
    <p class="muted">✓ Saved on this phone. Opens without internet. Turn the screen brightness up when scanning.</p>`;
  o._urls = urls; o.scrollTop = 0; const sv = body.querySelector('[data-savepdf]'); if (sv) sv.onclick = () => saveFile(rec.main, (f.name || 'ticket').replace(/[\\/:*?"<>|]+/g, '').replace(/(\.pdf)?$/i, '.pdf'));
}
function ticketStatus() {
  const fsx = S.fileSync; const n = myFiles().length; if (!n) return '';
  const have = myFiles().filter(f => S.saved.has(fkey(f.id))).length;
  if (fsx?.busy) return `<div class="tstat busy">🎫 Saving tickets on this phone… ${fsx.done} of ${fsx.total}</div>`;
  if (have === n) return `<div class="tstat ok">🎫 ${n === 1 ? 'Your ticket is' : `All ${n} tickets are`} saved on this phone. ${n === 1 ? 'It opens' : 'They open'} without internet.</div>`;
  return `<div class="tstat warn">🎫 ${n - have} ticket${n - have > 1 ? 's are' : ' is'} not saved yet. Open Trip Wise with Wi-Fi or mobile data before you travel.</div>`;
}
function ticketList() {
  const out = []; const ds = days();
  for (const d of ds) for (const x of eventsOn(S.plan, d)) { if (x.sub === 'arr' || x.sub === 'out') continue; for (const f of (x.e?.files || []).filter(canFile)) out.push({ x, d, f }); }
  return out;
}

/* ================= rendering ================= */
const IC = {
  today: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>',
  days: '<svg viewBox="0 0 24 24"><rect x="3" y="4.5" width="18" height="17" rx="2.5"/><path d="M3 9.5h18M8 2.5v4M16 2.5v4"/></svg>',
  ask: '<svg viewBox="0 0 24 24"><path d="M21 12a8.5 8.5 0 0 1-12.6 7.4L3 21l1.6-5.1A8.5 8.5 0 1 1 21 12z"/><path d="M9.6 9.4a2.5 2.5 0 0 1 4.8.9c0 1.7-2.4 2.2-2.4 3.4M12 16.6h.01"/></svg>',
  map: '<svg viewBox="0 0 24 24"><path d="M9 4 3.5 6v14L9 18l6 2 5.5-2V4L15 6 9 4z"/><path d="M9 4v14M15 6v14"/></svg>',
  people: '<svg viewBox="0 0 24 24"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.6a3.5 3.5 0 0 1 0 6.8M18 14a6.5 6.5 0 0 1 3.5 6"/></svg>',
  costs: '<svg viewBox="0 0 24 24"><path d="M5 3v18l2.3-1.5L9.7 21l2.3-1.5 2.3 1.5 2.4-1.5L19 21V3l-2.3 1.5L14.3 3 12 4.5 9.7 3 7.3 4.5z"/><path d="M9 9.5h6M9 13.5h6"/></svg>',
  speaker: '<svg viewBox="0 0 24 24"><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path d="M15.5 8.8a4.5 4.5 0 0 1 0 6.4M18.3 6a8.5 8.5 0 0 1 0 12"/></svg>'
};
function render(keep) {
  const y = scrollY; const f = document.activeElement?.id; const sel = f && document.activeElement.selectionStart;
  if (S.view === 'home') renderHome(); else renderTrip();
  if (keep) { scrollTo(0, y); if (f && document.getElementById(f)) { const el = document.getElementById(f); el.focus(); try { el.setSelectionRange(sel, sel); } catch (e) { } } }
}
function header(title, sub, back) {
  $('#top').innerHTML = `<div class="pad hrow">${back ? `<button class="iconbtn" data-act="home" aria-label="All trips">‹ Trips</button>` : ''}
    <div class="htext"><h1>${esc(title)}</h1>${sub ? `<p>${sub}</p>` : ''}</div>
    <button class="iconbtn aa" data-act="size" aria-label="Change text size">A<span>A</span></button></div>`;
}

/* ---- home ---- */
function renderHome() {
  header('Trip Wise', 'Where are we going next?', false);
  $('#nav').innerHTML = ''; $('#nav').hidden = true;
  const mine = S.trips.filter(t => t.state !== 'removed');
  const sw = (ls.get('tt-trips2', []) || []).filter(t => t && t.state === 'member' && t.id && !mine.some(m => m.id === t.id));
  const card = t => `<button class="tripcard" data-act="open" data-id="${esc(t.id)}">
      <b>${esc(t.name || 'Trip')}</b><span>${t.start ? esc(dShort(t.start)) + (t.end ? ' – ' + esc(dShort(t.end)) : '') : ''}</span>
      <em>${t.role === 'guest' || t.role === 'member' ? 'Open the plan' : ORG_ROLES.includes(t.role) ? 'Organiser' : ''}</em></button>`;
  $('#main').innerHTML = `<div class="pad">
    ${mine.length ? `<h2>Your trips</h2><div class="stack">${mine.map(card).join('')}</div>` : `<div class="hello"><p class="big">Welcome!</p><p>Open the invite link from your organiser to see the trip plan.</p></div>`}
    ${sw.length ? `<h2>Your Splitwiser trips</h2><p class="muted">Trips on this phone from Splitwiser. Open one to plan it.</p><div class="stack">${sw.map(t => card({ ...t, role: t.own ? 'owner' : 'member' })).join('')}</div>` : ''}
    <h2>Join a trip</h2>
    <button class="btn primary wide" data-act="join">I have an invite link</button>
    <details class="orgbox"><summary>For organisers</summary>
      <p class="muted">Plan a trip you created in Splitwiser. On the phone where you use Splitwiser, it appears above by itself. On another phone, link it with your creator code and the Splitwiser trip password.</p>
      <button class="btn wide" data-act="link">Link a Splitwiser trip</button>
    </details>
  </div>`;
}

/* ---- inside a trip ---- */
function renderTrip() {
  const t = S.pub || S.swTrip || S.trips.find(x => x.id === S.tripId) || {};
  const n = now();
  header(t.name || 'Trip', `${esc(dLong(n.date))} · ${esc(t12(String(Math.floor(n.min / 60)).padStart(2, '0') + ':' + String(n.min % 60).padStart(2, '0')))}${TZ_PLACE[tz()] ? ' in ' + esc(TZ_PLACE[tz()]) : ''}`, true);
  if (!S.role) { $('#main').innerHTML = '<div class="pad"><p class="muted big">Opening the trip…</p></div>'; $('#nav').hidden = true; return; }
  const tabs = [['today', 'Today'], ['days', 'All days'], ['ask', isOrg() ? 'Chat' : 'Ask'], ['map', 'Map']]; if (S.costs) tabs.push(['costs', 'Costs']); if (isOrg()) tabs.push(['people', 'Organise']);
  if (!tabs.some(x => x[0] === S.tab)) S.tab = 'today';
  $('#nav').hidden = false; $('#nav').style.gridTemplateColumns = `repeat(${tabs.length},1fr)`;
  $('#nav').innerHTML = tabs.map(([k, l]) => `<button data-tab="${k}" class="${S.tab === k ? 'on' : ''}" aria-current="${S.tab === k ? 'page' : 'false'}">${IC[k === 'people' ? 'people' : k]}<span>${l}</span></button>`).join('');
  const body = { today: viewToday, days: viewDays, ask: viewAsk, map: viewMap, costs: viewCosts, people: viewPeople }[S.tab]();
  $('#main').innerHTML = `<div class="pad">${!S.planLoaded ? '<p class="muted">Loading the plan…</p>' : ''}${body}</div>`;
  if (S.tab === 'map') { const c = document.querySelector('.daychips .on'); if (c) c.parentElement.scrollLeft = c.offsetLeft - (c.parentElement.clientWidth - c.offsetWidth) / 2; mountMap(); runGeo(); }
  if (S.tab === 'days' && S.scrollToday) { S.scrollToday = false; document.getElementById('d-' + now().date)?.scrollIntoView({ block: 'start' }); scrollBy(0, -8); }
}

function relDay(d) { const k = diffDays(now().date, d); return k === 0 ? 'Today' : k === 1 ? 'Tomorrow' : k === -1 ? 'Yesterday' : dShort(d); }
function tixBtns(e) {
  const fs = (e.files || []).filter(canFile); if (!fs.length) return '';
  return `<span class="tix">${fs.map(f => `<button class="tixbtn" data-act="ticket" data-p="${esc(e.id)}" data-f="${esc(f.id)}">🎫 ${fs.length === 1 ? 'Show ticket' : esc(f.name)}${S.saved.has(fkey(f.id)) ? '<small>Saved ✓</small>' : ''}</button>`).join('')}</span>`;
}
// One plan item as a card.
function evCard(x, o = {}) {
  const k = KINDS[x.kind] || KINDS.note; const e = x.e || x;
  const past = o.today && !o.current?.has(x.key) && (toMin(x.endTime) ?? toMin(x.time)) != null && (toMin(x.endTime) ?? (toMin(x.time) + 60)) < o.nowMin;
  const lines = [];
  if (x.kind === 'transport' && (x.from || x.to)) lines.push(`${esc(x.from || '?')} → ${esc(x.to || '?')}`);
  if (x.kind === 'transport' && x.endTime) lines.push(`Arrives ${esc(t12(x.endTime))}`);
  if (x.kind === 'flight') {
    if (x.sub === 'arr') lines.push(`Arrive ${esc(e.to || '')}${e.toTerminal ? ' · Terminal ' + esc(e.toTerminal) : ''}`);
    else {
      lines.push(`${esc(e.from || '?')} → ${esc(e.to || '?')}`);
      const bits = [e.flightNo && 'Flight ' + e.flightNo, e.airline, e.fromTerminal && 'Terminal ' + e.fromTerminal, e.gate && 'Gate ' + e.gate, e.seats && 'Seats ' + e.seats].filter(Boolean);
      if (bits.length) lines.push(esc(bits.join(' · ')));
      if (e.arrTime) lines.push(`Lands ${esc(t12(e.arrTime))}${e.arrDate && e.arrDate !== e.date ? ' on ' + esc(dShort(e.arrDate)) : ''}${e.toTerminal ? ' · Terminal ' + esc(e.toTerminal) : ''}`);
    }
  }
  const pl = x.place || x.address; if (pl) lines.push('📍 ' + esc(pl));
  if (x.meet || x.meetTime) lines.push(`<span class="meet">👋 Meet${x.meet ? ' at ' + esc(x.meet) : ''}${x.meetTime ? ' at <b>' + esc(t12(x.meetTime)) + '</b>' : ''}</span>`);
  if (x.bring) lines.push(`🎒 Bring: ${esc(x.bring)}`);
  if (x.notes) lines.push(`<span class="note">${esc(x.notes)}</span>`);
  if (e.kind !== 'hotel' && x.sub !== 'arr') { const q = placeQueries(e).slice(-1)[0]; if (q) { const l = mapLinks(q.q, cOf(e))[0]; lines.push(`<a class="maplink" href="${esc(l.url)}" target="_blank" rel="noopener noreferrer">🗺️ ${esc(e.kind === 'transport' || e.kind === 'flight' ? q.label : 'Map')} · ${esc(l.name)}</a>`); } }
  const tix = x.sub !== 'arr' && x.sub !== 'out' ? tixBtns(e) : ''; if (tix) lines.push(tix);
  const dayTag = o.showDay && x.day ? `<span class="dtag">${esc(relDay(x.day))}</span>` : '';
  const tag = isOrg() && e.src === 'sw' ? '<span class="swtag">From Splitwiser</span>' : '';
  const editable = isOrg() && !o.noEdit;
  return `<div class="ev k-${esc(x.kind)}${past ? ' past' : ''}${x.now ? ' isnow' : ''}${o.big ? ' bigev' : ''}">
    <div class="evt">${x.time ? `<b>${esc(t12(x.time))}</b>${x.endTime && x.kind !== 'transport' ? `<small>to ${esc(t12(x.endTime))}</small>` : ''}` : `<small>${esc(x.after || 'Any time')}</small>`}</div>
    <div class="evb">${dayTag}<div class="evh"><span class="ico" aria-hidden="true">${k.icon}</span><b>${esc(x.title)}</b>${x.now ? '<span class="nowtag">Now</span>' : ''}</div>${lines.map(l => `<div class="evl">${l}</div>`).join('')}${tag}
    ${editable ? `<button class="linkbtn editbtn" data-act="edit" data-id="${esc(x.id)}">Change${isOrg() ? ' / add tickets' : ''}</button>` : ''}</div>
  </div>`;
}
// Countries in this trip (for picking map apps and emergency numbers).
const tripC = () => tripCountries(S.plan, S.info?.countries || S.swTrip?.countries, tz());
const cOf = e => countryOf([e.title, e.place, e.address, e.localAddress, e.city, e.from, e.to].filter(Boolean).join(' '), tripC(), tz());
const mapA = (q, c, cls = 'btn') => { const ls_ = mapLinks(q, c); return `<a class="${cls}" href="${esc(ls_[0].url)}" target="_blank" rel="noopener noreferrer">🗺️ ${esc(ls_[0].name)}</a>`; };
const copyBtn = (text, label = 'Copy') => `<button class="copybtn" data-act="copytxt" data-t="${esc(text)}" aria-label="${esc(label)}: ${esc(text)}">📋 ${esc(label)}</button>`;
const STAY_ICON = { in: '🔑', bf: '🍳', out: '🧳', until: '🌙' };
const stayLines = (h, night, today) => `<ul class="stay">${stayInfo(S.plan, h, night, today).map(l => `<li class="s-${l.k}"><span aria-hidden="true">${STAY_ICON[l.k]}</span><span>${l.k === 'out' ? `<b>${esc(l.text)}</b>` : esc(l.text)}${l.limit ? `<small>${esc(l.limit)}</small>` : ''}</span></li>`).join('')}</ul>`;
function hotelCard(h, label, big, night) {
  if (!h) return '';
  const c = cOf(h); const q = placeQueries(h)[0]; const n = now(); const nt = night || (hotelOn([h], nightOf(S.plan, n)) ? nightOf(S.plan, n) : h.date); const notes = hotelNotes(h);
  return `<div class="hotel${big ? ' tophotel' : ''}"><div class="lbl">${esc(label || 'Hotel')}</div>
    <div class="cprow"><b class="hn">🏨 ${esc(h.title)}</b>${copyBtn(h.title, 'Copy name')}</div>
    ${stayLines(h, nt, n.date)}
    ${h.localAddress ? `<div class="cprow"><span class="addr">📍 ${esc(h.localAddress)}</span>${copyBtn(h.localAddress, 'Copy address')}</div>` : ''}
    ${h.address ? `<div class="cprow"><span class="addr${h.localAddress ? ' sub' : ''}">${h.localAddress ? '' : '📍 '}${esc(h.address)}</span>${copyBtn(h.address, h.localAddress ? 'Copy' : 'Copy address')}</div>` : ''}
    ${h.phone ? `<div class="evl">☎️ ${esc(h.phone)}</div>` : ''}
    ${notes ? `<div class="evl note">${esc(notes)}</div>` : ''}${tixBtns(h)}
    <div class="actions"><button class="btn" data-act="taxi" data-id="${esc(h.id)}">🚕 Show taxi driver</button>${q ? mapA(q.q, c) : ''}${h.phone && telOf(h.phone) ? `<a class="btn" href="tel:${esc(telOf(h.phone))}">☎️ Call hotel</a>` : ''}</div>${big && isOrg() ? `<button class="linkbtn editbtn" data-act="edit" data-id="${esc(h.id)}">Change hotel / add tickets</button>` : ''}</div>`;
}
// On the day you move on: a slim reminder above tonight's hotel, until it's time to have left.
function leavingStrip(h, n) {
  const o = checkOutInfo(S.plan, h); if (!o || (o.min != null && n.min > o.min)) return '';
  return `<div class="leaving"><span aria-hidden="true">🧳</span><div><b>Check out today${o.text ? ' ' + esc(o.text) : ''}</b><span>${esc(h.title)}${o.limit ? ' · ' + esc(o.limit) : ''}</span>${hasBreakfast(h) ? '<span>🍳 Breakfast is included this morning</span>' : ''}</div></div>`;
}
// Emergency numbers for the trip's countries, plus the organiser's own notes.
function emergencyHtml(open) {
  const cs = tripC().filter(c => EMERGENCY[c]); const notes = S.info?.emergency;
  if (!cs.length && !notes) return '';
  return `<details class="emerg"${open ? ' open' : ''}><summary>🚨 Emergency numbers${cs.length ? ' · ' + cs.map(c => EMERGENCY[c].name).join(', ') : ''}</summary>
    ${cs.map(c => `<h3>${esc(EMERGENCY[c].name)}</h3><div class="stack">${EMERGENCY[c].list.map(([l, n]) => `<a class="emrow" href="tel:${esc(n.replace(/[^\d+]/g, ''))}"><span>${esc(l)}</span><b>${esc(n)}</b></a>`).join('')}</div>`).join('')}
    ${notes ? `<h3>From the organiser</h3><div class="pre">${esc(notes)}</div>` : ''}</details>`;
}
function viewToday() {
  const n = now(); const c = ctx(); const ds = days();
  const evs = planOn(S.plan, n.date);
  const cur = happeningNow(S.plan, n).map(x => ({ ...x, now: true, day: n.date }));
  const nx = upcoming(S.plan, n, ds, x => x.kind !== 'note' && !cur.some(c => c.key === x.key), 1)[0];
  const night = nightOf(S.plan, n); const tonight = hotelOn(S.plan, night);
  const out = S.plan.find(e => !e.hidden && e.kind === 'hotel' && e.until === n.date) || null; const leaving = !tonight ? out : null;
  const tm1 = addDays(n.date, 1);
  const wake = planOn(S.plan, tm1).find(x => x.kind === 'wake');
  const firstTm = planOn(S.plan, tm1).find(x => x.kind !== 'wake' && x.kind !== 'note' && (x.time || x.meetTime));
  let top = '';
  if (ds.length && n.date < ds[0]) { const k = diffDays(n.date, ds[0]); top = `<div class="banner">The trip starts in <b>${k} day${k > 1 ? 's' : ''}</b>, on ${esc(dLong(ds[0]))}.</div>`; }
  else if (ds.length && n.date > ds[ds.length - 1]) top = `<div class="banner">The trip has ended. Welcome home!</div>`;
  const nextBlock = nx ? `<div class="nextbox"><div class="lbl">Next${nx.day !== n.date ? ' · ' + esc(relDay(nx.day)) : ''}</div>${evCard(nx, { big: true })}
      <button class="btn speak" data-act="say" data-text="${esc('Next: ' + describe(nx))}">${IC.speaker} Read aloud</button></div>` : '';
  const notes = evs.filter(x => x.kind === 'note');
  return `${out && tonight && out.id !== tonight.id ? leavingStrip(out, n) : ''}${hotelCard(tonight || leaving, tonight ? 'Tonight’s hotel' : 'Today’s hotel', true, tonight ? night : addDays(n.date, -1))}${top}${ticketStatus()}
    ${notes.map(x => `<div class="notice">📢 <b>${esc(x.title)}</b>${x.notes ? `<div>${esc(x.notes)}</div>` : ''}</div>`).join('')}
    ${cur.length ? `<div class="nowbox"><div class="lbl">Happening now</div>${cur.map(x => evCard(x, { big: true })).join('')}</div>` : ''}
    ${nextBlock}
    <button class="askbig" data-tab="ask" ${isOrg() ? 'data-m="ask"' : ''}>${IC.ask}<span>Ask a question<small>e.g. “What time is breakfast tomorrow?”</small></span></button>
    ${isOrg() ? `<button class="askbig alt" data-tab="ask" data-m="plan"><span class="em" aria-hidden="true">✏️</span><span>Change the plan<small>e.g. “Change breakfast tomorrow from 10am to 9am”</small></span></button>` : ''}
    <h2>${esc(dayTitle(n.date, n.date))}</h2>
    ${evs.filter(x => x.kind !== 'note').length ? `<div class="evs">${evs.filter(x => x.kind !== 'note').map(x => evCard({ ...x, now: cur.some(c => c.key === x.key) }, { today: true, nowMin: n.min, current: new Set(cur.map(c => c.key)) })).join('')}</div>` : `<p class="muted">Nothing planned today.</p>`}
    ${wake || firstTm ? `<h2>Tomorrow</h2><div class="peek">${wake ? `<div>⏰ Wake up at <b>${esc(t12(wake.time))}</b></div>` : ''}${firstTm ? `<div>First: <b>${esc(firstTm.title)}</b> at <b>${esc(t12(firstTm.meetTime || firstTm.time))}</b>${firstTm.meetTime && firstTm.meet ? ' (meet at ' + esc(firstTm.meet) + ')' : ''}</div>` : ''}<button class="linkbtn" data-act="godays">See the whole plan</button></div>` : ''}
    ${isOrg() ? `<button class="btn primary wide addbtn" data-act="add" data-day="${esc(n.date)}">+ Add to today’s plan</button>` : ''}
    ${moreHtml()}`;
}
// Bottom of Today: tickets, emergency numbers, reminders and reading settings.
function moreHtml() {
  const tl = ticketList();
  return `<div class="more">
    ${tl.length ? `<details class="emerg"><summary>🎫 My tickets (${tl.length})</summary><div class="stack">${tl.map(({ x, d, f }) => `<button class="tixrow" data-act="ticket" data-p="${esc(x.id)}" data-f="${esc(f.id)}"><span>🎫</span><span><b>${esc(x.title)}</b><small>${esc(relDay(d))}${relDay(d) !== dShort(d) ? ' · ' + esc(dShort(d)) : ''}${x.time ? ' · ' + esc(t12(x.time)) : ''} · ${esc(f.name)}</small></span><em>${S.saved.has(fkey(f.id)) ? 'Saved ✓' : 'Not saved'}</em></button>`).join('')}</div></details>` : ''}
    ${emergencyHtml(false)}
    <details class="emerg"><summary>⚙️ Settings & reminders</summary>
      <h3>Reminders on your phone</h3><p class="muted">Adds every planned time to your phone’s calendar, with an alert 30 minutes before (and at wake-up time).</p>
      <button class="btn wide" data-act="ics">Add the trip to my calendar</button>
      <h3>Text size</h3>
      ${sizeBtns()}
      <label class="check"><input type="checkbox" data-act="autospeak" ${S.autoSpeak ? 'checked' : ''}> Read answers aloud automatically</label>
      ${isIOS() && !standalone() ? `<h3>Keep it on your phone</h3><p>Tap the Share button ⬆️ then <b>Add to Home Screen</b> so Trip Wise opens like an app.</p>` : !isIOS() && !standalone() ? `<h3>Keep it on your phone</h3><p>In the browser menu (⋮), tap <b>Add to Home screen</b> or <b>Install app</b> so Trip Wise opens like an app.</p>` : ''}
      <p class="muted">${S.role === 'guest' ? S.costs ? 'You can see the plan and a summary of the costs.' : 'You can see the plan, but not any costs.' : S.role === 'member' ? 'You’re in this trip on Splitwiser, so you can see the plan here too.' : 'You are an organiser of this trip.'}</p>
      ${S.role === 'guest' ? `<button class="linkbtn danger" data-act="leave">Leave this trip on this phone</button>` : ''}
    </details></div>`;
}

function glance() {
  const by = (a, b) => ((a.date || '') + (a.time || '')).localeCompare((b.date || '') + (b.time || ''));
  const vis = S.plan.filter(e => !e.hidden && isDate(e.date));
  const hs = vis.filter(e => e.kind === 'hotel').sort(by), fl = vis.filter(e => e.kind === 'flight').sort(by), tr = vis.filter(e => e.kind === 'transport').sort(by);
  if (!hs.length && !fl.length && !tr.length) return '';
  const nights = h => isDate(h.until) ? diffDays(h.date, h.until) : 0;
  const row = (inner, act) => act ? `<button class="glrow" ${act}>${inner}</button>` : `<div class="glrow">${inner}</div>`;
  return `<details class="glance"><summary>Hotels, flights & trains <span class="muted">${[hs.length && hs.length + ' hotel' + (hs.length > 1 ? 's' : ''), fl.length && fl.length + ' flight' + (fl.length > 1 ? 's' : ''), tr.length && tr.length + ' train/bus/car'].filter(Boolean).join(' · ')}</span></summary>
    ${hs.length ? `<h3>🏨 Hotels</h3>${hs.map(h => row(`<b>${esc(h.title)}</b><small>${esc(dShort(h.date))}${h.until ? ' – ' + esc(dShort(h.until)) + ' · ' + nights(h) + ' night' + (nights(h) === 1 ? '' : 's') : ''}${h.time ? ' · check-in ' + esc(t12(h.time)) : ''}${h.endTime ? ' · check-out ' + esc(t12(h.endTime)) : ''}${hasBreakfast(h) ? ' · includes breakfast' : ''}</small>${h.address ? `<small>📍 ${esc(h.address)}</small>` : ''}`, `data-act="taxi" data-id="${esc(h.id)}"`)).join('')}` : ''}
    ${fl.length ? `<h3>✈️ Flights</h3>${fl.map(f => row(`<b>${esc(dShort(f.date))}${f.time ? ' · ' + esc(t12(f.time)) : ''} · ${esc(f.title)}</b><small>${esc(f.from || '?')} → ${esc(f.to || '?')}${f.fromTerminal ? ' · Terminal ' + esc(f.fromTerminal) : ''}${f.arrTime ? ' · lands ' + esc(t12(f.arrTime)) : ''}${f.seats ? ' · seats ' + esc(f.seats) : ''}</small>`)).join('')}` : ''}
    ${tr.length ? `<h3>🚆 Trains, buses & cars</h3>${tr.map(t => row(`<b>${esc(dShort(t.date))}${t.time ? ' · ' + esc(t12(t.time)) : ''} · ${esc(t.title)}</b>${t.from || t.to ? `<small>${esc(t.from || '?')} → ${esc(t.to || '?')}${t.meetTime ? ' · meet ' + esc(t12(t.meetTime)) + (t.meet ? ' at ' + esc(t.meet) : '') : ''}</small>` : ''}`)).join('')}` : ''}
  </details>`;
}
function viewDays() {
  const n = now(); const ds = days();
  if (!ds.length) return `<p class="muted big">Nothing is planned yet.</p>${isOrg() ? `<button class="btn primary wide" data-act="add">+ Add the first plan</button>` : ''}`;
  return `${glance()}${isOrg() ? `<div class="actions top"><button class="btn primary" data-act="add">+ Add a plan</button></div>` : ''}` + ds.map((d, i) => {
    const evs = planOn(S.plan, d); const h = hotelOn(S.plan, d);
    return `<section class="day${d === n.date ? ' istoday' : ''}${d < n.date ? ' isold' : ''}" id="d-${d}">
      <h2><span class="dn">Day ${i + 1}</span> ${esc(dayTitle(d, n.date))}</h2>
      ${evs.length ? `<div class="evs">${evs.map(x => evCard(x, d === n.date ? { today: true, nowMin: n.min } : {})).join('')}</div>` : '<p class="muted">Nothing planned.</p>'}
      ${h ? `<div class="night"><div class="lbl">Tonight’s hotel</div><b>🏨 ${esc(h.title)}</b>${stayLines(h, d, '')}${h.date === d ? `${hotelNotes(h) ? `<div class="evl note">${esc(hotelNotes(h))}</div>` : ''}${tixBtns(h)}${isOrg() ? `<button class="linkbtn editbtn" data-act="edit" data-id="${esc(h.id)}">Change hotel / add tickets</button>` : ''}` : ''}</div>` : ''}
      ${isOrg() ? `<button class="linkbtn" data-act="add" data-day="${d}">+ Add to ${esc(dShort(d))}</button>` : ''}
    </section>`;
  }).join('');
}

function answerHtml(a, i) {
  const r = a.r;
  return `<div class="ans${i === 0 ? ' latest' : ''}"><p class="youasked">You asked: “${esc(a.q)}”</p><p class="head">${esc(r.head)}</p>
    ${r.cards.length ? `<div class="evs">${r.cards.slice(0, 6).map(x => evCard(x, { showDay: true, noEdit: true })).join('')}</div>` : ''}
    ${r.hotel ? hotelCard(r.hotel, r.intent === 'hotel' || r.intent === 'meal' ? 'Hotel' : 'Tonight’s hotel', false, r.night) : ''}${r.help ? emergencyHtml(true) : ''}
    <button class="btn speak" data-act="say" data-text="${esc(r.speak)}">${IC.speaker} Read aloud</button></div>`;
}
function viewAsk() {
  const toggle = isOrg() ? `<div class="modebar"><div class="modes" role="group" aria-label="Chat mode"><button data-act="mode" data-m="ask" class="${S.askMode !== 'plan' ? 'on' : ''}" aria-pressed="${S.askMode !== 'plan'}">💬 Ask about the plan</button><button data-act="mode" data-m="plan" class="${S.askMode === 'plan' ? 'on' : ''}" aria-pressed="${S.askMode === 'plan'}">✏️ Change the plan</button></div>
    <p class="muted small modehint">${S.askMode === 'plan' ? 'Changes mode: type a change, check it, then confirm. Only organisers see this.' : 'Question mode: answers come from the plan. Nothing is changed.'}</p></div>` : '';
  if (isOrg() && S.askMode === 'plan') return toggle + viewPlanChat();
  return toggle + `<form id="askf" class="askf" autocomplete="off"><label for="q" class="lbl">Ask about the trip</label>
      <div class="askrow"><input id="q" name="q" enterkeyhint="send" placeholder="What time must I wake up tomorrow?" value="${esc(S.askDraft)}" maxlength="200"><button class="btn primary">Ask</button></div>
      <p class="muted small">Tip: tap the 🎤 microphone on your keyboard to speak instead of typing.</p></form>
    ${S.asks.length ? `<div class="answers">${S.asks.map(answerHtml).join('')}</div>` : ''}
    <h2>Or tap a question</h2>
    <div class="quick">${QUICK.map(([l, q]) => `<button data-act="quick" data-q="${esc(q)}" data-l="${esc(l)}">${esc(l)}</button>`).join('')}</div>`;
}
// ---- planning chat (organisers only): type a change, see before → after and any clashes, then confirm ----
function viewPlanChat() {
  return `<form id="planf" class="askf" autocomplete="off"><label for="pq" class="lbl">Tell me what to change</label>
      <div class="askrow"><input id="pq" name="pq" enterkeyhint="send" placeholder="Move breakfast tomorrow to 9am" value="${esc(S.planDraft)}" maxlength="300"><button class="btn primary">Check</button></div>
      <p class="muted small">Nothing changes until you tap <b>Yes, change it</b>. You can add a reason, e.g. “…as the train is an hour away”, and I’ll check the timing.</p></form>
    ${S.planLog.length ? `<div class="answers">${S.planLog.map(planEntry).join('')}</div>` : ''}
    <h2>For example</h2><div class="quick">${PLAN_EXAMPLES.map(x => `<button data-act="pex" data-q="${esc(x)}">${esc(x)}</button>`).join('')}</div>`;
}
function planEntry(it, i) {
  const p = it.p;
  const top = `<p class="youasked">You: “${esc(it.q)}”</p>`;
  if (!p.ok) return `<div class="ans${i === 0 ? ' latest' : ''}">${top}<p class="head">${esc(p.msg)}</p>${p.choose ? `<div class="stack">${p.choose.map(c => `<button class="btn" data-act="pchoose" data-i="${i}" data-id="${esc(c.id)}">${esc(c.label)}</button>`).join('')}</div>` : ''}</div>`;
  const checks = (p.checks || []).map(c => `<li class="${c.startsWith('⚠') ? 'warn' : c.startsWith('ℹ') ? 'info' : 'okc'}">${esc(c)}</li>`).join('');
  const scope = p.series && p.action !== 'add' ? `<div class="lbl" style="margin-top:12px">${p.action === 'delete' ? 'Cancel' : 'Change'} which days?</div><div class="seg">${[['one', 'Only ' + dShort(p.day)], ['all', 'Every day (' + p.range + ')']].map(([k, l]) => `<button data-act="pscope" data-i="${i}" data-s="${k}" class="${(it.scope || 'one') === k ? 'on' : ''}" ${it.state !== 'pending' ? 'disabled' : ''}>${esc(l)}</button>`).join('')}</div>` : '';
  const why = p.reason && p.action !== 'delete' ? `<label class="check"><input type="checkbox" data-act="pnote" data-i="${i}" ${it.note ? 'checked' : ''} ${it.state !== 'pending' ? 'disabled' : ''}> Add the reason to the plan: “${esc(p.reason)}”</label>` : p.reason ? `<p class="muted">Reason: ${esc(p.reason)}</p>` : '';
  const foot = it.state === 'pending' ? `<div class="actions"><button class="btn primary" data-act="pyes" data-i="${i}">${p.action === 'add' ? 'Yes, add it' : p.action === 'delete' ? 'Yes, cancel it' : 'Yes, change it'}</button><button class="btn" data-act="pno" data-i="${i}">No</button></div>`
    : it.state === 'done' ? `<p class="okc"><b>✓ Done. ${p.action === 'delete' ? 'It’s been cancelled' : `The schedule for ${esc(dShort(p.day))} now shows: ${esc(p.action === 'move' ? (S.plan.find(x => x.id === p.id)?.title || '') + ' · ' + p.after : p.after)}`}.</b></p><button class="linkbtn" data-act="pundo" data-i="${i}">Undo</button>`
    : it.state === 'undone' ? `<p class="muted"><b>Undone. The plan is back as it was.</b></p>` : `<p class="muted"><b>Not changed.</b></p>`;
  return `<div class="ans plan${i === 0 ? ' latest' : ''}">${top}<p class="head">${esc(p.head)}</p>
    <div class="befaft"><div><span class="lbl">Before</span><b>${esc(p.before)}</b></div><div class="arrow" aria-hidden="true">→</div><div><span class="lbl">After</span><b>${esc(p.after)}</b></div></div>
    ${checks ? `<ul class="checks">${checks}</ul>` : ''}${scope}${why}${foot}</div>`;
}
function planAsk(q) {
  q = String(q || '').trim().slice(0, 300); if (!q) return;
  const pend = S.planLog.find(x => x.state === 'pending' && x.p.ok);
  if (pend && /^(y|yes|yep|ok|okay|sure|confirm|go ahead|do it|yes please)[.! ]*$/i.test(q)) { applyPlan(pend); S.planDraft = ''; return; }
  if (pend && /^(n|no|nope|cancel|stop|don'?t)[.! ]*$/i.test(q)) { pend.state = 'no'; S.planDraft = ''; render(); return; }
  for (const x of S.planLog) if (x.state === 'pending') x.state = 'no'; // a new instruction replaces an unanswered one
  const p = planCommand(q, ctx());
  S.planLog.unshift({ q, p, state: p.ok ? 'pending' : 'info', scope: 'one', note: false }); S.planLog = S.planLog.slice(0, 10); S.planDraft = '';
  render(); document.querySelector('.ans.latest')?.scrollIntoView({ block: 'start', behavior: 'smooth' });
}
function applyPlan(it) {
  const p = it.p; const tid = S.tripId; const undo = [];
  const strip = ({ id, by, at, ...rest }) => rest;
  const snap = e => undo.push({ id: e.id, data: strip(e) });
  const withNote = d => it.note && p.reason ? { notes: ((d.notes ? d.notes + '\n' : '') + p.reason).slice(0, 1000) } : {};
  const e = p.id ? S.plan.find(x => x.id === p.id) : null;
  if (p.action !== 'add' && !e) { toast('That item was changed or removed. Please type it again.'); it.state = 'no'; render(); return; }
  if (p.action === 'add') { const nid = S.store.newId(tid); undo.push({ id: nid, data: null }); S.store.setPlan(tid, nid, { ...p.entry, ...withNote({}) }); }
  else if (p.action === 'delete') {
    snap(e);
    if (p.series && it.scope !== 'all') S.store.setPlan(tid, e.id, { skip: [...new Set([...(e.skip || []), p.day])] }, true);
    else S.store.delPlan(tid, e.id);
  } else {
    const upd = { ...p.upd };
    // Changes to a Splitwiser booking are remembered so the next copy from Splitwiser doesn't undo them.
    if (p.own?.length) upd.own = [...new Set([...(e.own || []), ...p.own])];
    snap(e);
    if (p.series && it.scope !== 'all') {
      // Only this day: leave the repeating item alone on other days, and add a one-day copy with the new time.
      S.store.setPlan(tid, e.id, { skip: [...new Set([...(e.skip || []), p.day])] }, true);
      const { id, by, at, until, skip, files, src, srcId, ...rest } = e; const nid = S.store.newId(tid); undo.push({ id: nid, data: null });
      S.store.setPlan(tid, nid, { ...rest, date: p.day, ...upd, ...withNote(rest) });
    } else S.store.setPlan(tid, e.id, { ...upd, ...withNote(e) }, true);
  }
  it.state = 'done'; it.undo = undo; render(true); toast('Changed. Everyone sees the new plan.');
}
function undoPlan(it) {
  for (const u of [...(it.undo || [])].reverse()) { if (u.data) S.store.setPlan(S.tripId, u.id, u.data); else S.store.delPlan(S.tripId, u.id); }
  it.state = 'undone'; render(true); toast('Undone');
}
function ask(q, label) {
  q = String(q || '').trim().slice(0, 200); if (!q) return;
  const r = answer(q, ctx()); S.asks.unshift({ q: label || q, r }); S.asks = S.asks.slice(0, 8); S.askDraft = '';
  render(); const a = document.querySelector('.ans.latest'); if (a) a.scrollIntoView({ block: 'start', behavior: 'smooth' });
  if (S.autoSpeak) speak(r.speak);
}

/* ---- Map tab: a real map (OpenStreetMap) with numbered pins, plus the list of places under it ---- */
const LEAFLET_CSS = ['https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.css', 'sha384-sHL9NAb7lN7rfvG5lfHpm643Xkcjzp4jFvuavGOndn6pjVqS6ny56CAt3nsEVT4H'];
let leafletLoad = null;
function loadLeaflet() {
  return leafletLoad ||= (async () => {
    if (!document.getElementById('lfcss')) { const l = document.createElement('link'); l.id = 'lfcss'; l.rel = 'stylesheet'; l.href = LEAFLET_CSS[0]; l.integrity = LEAFLET_CSS[1]; l.crossOrigin = 'anonymous'; l.referrerPolicy = 'no-referrer'; document.head.appendChild(l); }
    return loadScript('leaflet', 'L');
  })().catch(e => { leafletLoad = null; throw e; });
}
// Address → map position, looked up once with OpenStreetMap's free search (Nominatim, max 1 a second) and remembered.
const GEO = ls.get('tw-geo', {});
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function geocode(q, cc) {
  const u = `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&accept-language=en&q=${encodeURIComponent(q)}${cc ? '&countrycodes=' + cc.toLowerCase() : ''}`;
  const r = await fetch(u, { referrerPolicy: 'strict-origin-when-cross-origin', headers: { Accept: 'application/json' } });
  if (!r.ok) throw new Error('lookup ' + r.status);
  const j = await r.json(); const x = j && j[0]; const lat = x && +x.lat, lng = x && +x.lon;
  return x && isFinite(lat) && isFinite(lng) ? [lat, lng] : null;
}
const GK = { main: ['lat', 'lng', 'geoq'], from: ['flat', 'flng', 'fgeoq'] };
// The map spots for one plan item (main place, and the start for trains/flights), with a position if known.
function pointsOf(e) {
  const gq = geoQueries(e); const out = [];
  for (const which of ['from', 'main']) {
    const q = gq[which]; if (!q) continue; const [la, lo, qk] = GK[which];
    const fixed = (e.geofix || []).includes(which);
    let ll = null;
    if (typeof e[la] === 'number' && typeof e[lo] === 'number' && (fixed || e[qk] === q)) ll = [e[la], e[lo]];
    else if (Array.isArray(GEO[q])) ll = GEO[q];
    out.push({ which, q, ll, fixed });
  }
  return out;
}
function savePin(e, which, ll, manual) {
  const [la, lo, qk] = GK[which]; const q = geoQueries(e)[which] || '';
  const d = { [la]: +ll[0].toFixed(6), [lo]: +ll[1].toFixed(6), [qk]: q.slice(0, 300) };
  if (manual) d.geofix = [...new Set([...(e.geofix || []), which])];
  if (q) { GEO[q] = [d[la], d[lo]]; ls.set('tw-geo', GEO); }
  S.store.setPlan(S.tripId, e.id, d, true);
}
let geoRun = false;
async function runGeo() {
  if (geoRun || !S.planLoaded || !navigator.onLine || !S.tripId) return; geoRun = true; const tid = S.tripId;
  try {
    const todo = [];
    for (const e of S.plan) {
      if (e.hidden || !isDate(e.date)) continue;
      for (const p of pointsOf(e)) {
        const [la, , qk] = GK[p.which];
        if (p.ll) { if (isOrg() && !p.fixed && (e[qk] !== p.q || typeof e[la] !== 'number')) savePin(e, p.which, p.ll); continue; }
        if (GEO[p.q] === 0) continue; // looked up before and not found: an organiser can place it by hand
        if (todo.some(t => t.p.q === p.q)) { todo.push({ e, p, dup: true }); continue; }
        todo.push({ e, p });
      }
    }
    if (!todo.length) return;
    S.geoProg = { done: 0, total: Math.min(todo.length, 40) }; updateMap();
    for (const { e, p, dup } of todo.slice(0, 40)) {
      if (S.tripId !== tid || !navigator.onLine) break;
      let ll = null;
      if (GEO[p.q] !== undefined) ll = Array.isArray(GEO[p.q]) ? GEO[p.q] : null; // same address as one just looked up
      else { try { ll = await geocode(p.q, cOf(e)); } catch (x) { console.error(x); break; } }
      GEO[p.q] = ll || 0; ls.set('tw-geo', GEO);
      if (ll && isOrg()) savePin(e, p.which, ll);
      S.geoProg.done++; updateMap();
      if (!dup) await sleep(1100);
    }
  } finally { geoRun = false; S.geoProg = null; updateMap(); }
}
// Everything to show for the chosen day (numbered in time order), or the whole trip (numbered by day).
function mapPoints() {
  const ds = days(); const d = S.mapDay; const pts = []; const seen = new Set();
  const add = (e, x, which, n, extra = {}) => {
    const pp = pointsOf(e).find(z => z.which === which); if (!pp) return;
    const key = pp.q.toLowerCase(); if (seen.has(key)) return; seen.add(key);
    const st = which === 'from' ? e.from : e.kind === 'transport' || e.kind === 'flight' ? e.to : '';
    pts.push({ n, e, x, which, q: pp.q, ll: pp.ll, hotel: e.kind === 'hotel',
      title: e.kind === 'hotel' ? e.title : st ? `${e.title} · ${which === 'from' ? 'from' : 'to'} ${st}` : e.title,
      time: x?.time || '', copy: e.kind === 'hotel' ? e.title : st || e.place || e.title, addr: e.kind === 'hotel' ? (e.localAddress || e.address || '') : (e.address || ''), ...extra });
  };
  if (d === 'all') {
    ds.forEach((day, i) => {
      for (const x of eventsOn(S.plan, day)) { if (x.sub === 'arr' || x.sub === 'out') continue; for (const w of ['from', 'main']) add(x.e, x, w, i + 1, { day }); }
    });
  } else {
    let n = 0;
    for (const x of eventsOn(S.plan, d)) {
      if (x.sub === 'arr' || x.e.kind === 'hotel') continue;
      for (const w of ['from', 'main']) { const before = pts.length; add(x.e, x, w, n + 1); if (pts.length > before) n++; }
    }
    const h = hotelOn(S.plan, d) || S.plan.find(e => !e.hidden && e.kind === 'hotel' && e.until === d);
    if (h) add(h, null, 'main', 0, { night: true });
  }
  return pts;
}
let MAP = null, MAPEL = null, MAPLAYER = null, MAPFIT = '';
async function mountMap() {
  const slot = document.getElementById('mapslot'); if (!slot) return;
  if (!MAPEL) { MAPEL = document.createElement('div'); MAPEL.className = 'tripmap'; MAPEL.setAttribute('aria-label', 'Map of the trip'); }
  if (MAPEL.parentElement !== slot) slot.prepend(MAPEL);
  let L; try { L = await loadLeaflet(); } catch (e) { if (!MAP) slot.innerHTML = '<p class="mapmsg">The map needs internet the first time it opens. The list below still works.</p>'; return; }
  if (!document.getElementById('mapslot')) return;
  if (!MAP) {
    MAP = L.map(MAPEL, { zoomControl: true, tap: true });
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© OpenStreetMap contributors', referrerPolicy: 'strict-origin-when-cross-origin' }).addTo(MAP);
    MAP.attributionControl.setPrefix(false);
    MAP.setView([30, 125], 4);
    MAP.on('click', ev => { if (!S.pinMode) return; const pm = S.pinMode; S.pinMode = null; const e = S.plan.find(x => x.id === pm.id); if (e) { savePin(e, pm.which, [ev.latlng.lat, ev.latlng.lng], true); toast('Pin placed. Everyone will see it here.'); } MAPEL.classList.remove('placing'); });
  }
  setTimeout(() => { MAP.invalidateSize(); updateMap(); }, 30);
}
function popupHtml(p) {
  const c = cOf(p.e); const links = mapLinks(p.q, c);
  return `<div class="pop"><b>${p.hotel ? '🏨' : esc(String(p.n))}. ${esc(p.title)}</b>${p.time ? `<div>${esc(t12(p.time))}${p.day ? ' · ' + esc(dShort(p.day)) : ''}</div>` : p.day ? `<div>${esc(dShort(p.day))}</div>` : ''}${p.addr ? `<div class="muted">${esc(p.addr)}</div>` : ''}
    <a class="btn primary" href="${esc(links[0].url)}" target="_blank" rel="noopener noreferrer">Open in ${esc(links[0].name)}</a>
    <div class="popalt">${copyBtn(p.copy, 'Copy')}${links.slice(1).map(l => `<a href="${esc(l.url)}" target="_blank" rel="noopener noreferrer">${esc(l.name)}</a>`).join('')}</div>
    ${isOrg() ? '<div class="muted small">Organisers: drag the pin to move it.</div>' : ''}</div>`;
}
function updateMap() {
  const st = document.getElementById('geostat');
  if (st) st.textContent = S.geoProg ? `Finding places on the map… ${S.geoProg.done} of ${S.geoProg.total}` : '';
  if (!MAP || !window.L || !document.getElementById('mapslot')) return;
  const L = window.L; if (MAPLAYER) MAPLAYER.remove(); MAPLAYER = L.layerGroup().addTo(MAP);
  const pts = mapPoints(); const placed = pts.filter(p => p.ll);
  for (const p of placed) {
    const icon = L.divIcon({ className: 'pin' + (p.hotel ? ' pin-h' : '') + (S.mapDay === 'all' && !p.hotel ? ' pin-s' : ''), html: p.hotel ? '🏨' : esc(String(p.n)), iconSize: p.hotel ? [38, 38] : S.mapDay === 'all' ? [26, 26] : [34, 34] });
    const m = L.marker(p.ll, { icon, draggable: isOrg(), title: p.title, keyboard: true, zIndexOffset: p.hotel ? 500 : 0 }).addTo(MAPLAYER);
    m.bindPopup(popupHtml(p), { maxWidth: 290, minWidth: 230, autoPanPadding: [24, 24] });
    if (isOrg()) m.on('dragend', ev => { const ll = ev.target.getLatLng(); savePin(p.e, p.which, [ll.lat, ll.lng], true); toast('Pin moved. Saved for everyone.'); });
  }
  // The day's route in order (dotted), or the hotels in order for the whole trip.
  const line = S.mapDay === 'all' ? placed.filter(p => p.hotel).sort((a, b) => a.e.date.localeCompare(b.e.date)) : placed.filter(p => !p.hotel).concat(placed.filter(p => p.hotel));
  if (line.length > 1) L.polyline(line.map(p => p.ll), { color: '#0d5c63', weight: 3, opacity: .75, dashArray: '6 8' }).addTo(MAPLAYER);
  const key = S.mapDay + '|' + placed.map(p => p.ll.join()).join(';');
  if (key !== MAPFIT && placed.length) {
    MAPFIT = key;
    if (placed.length === 1) MAP.setView(placed[0].ll, 15); else MAP.fitBounds(placed.map(p => p.ll), { padding: [36, 36], maxZoom: 16 });
  }
  const empty = document.getElementById('mapempty'); if (empty) empty.hidden = placed.length > 0 || !!S.geoProg;
}
/* ---- costs (view only, shown while the trip creator has the switch on in Splitwiser) ---- */
const sgd = n => (n < 0 ? '-' : '') + 'S$' + Math.abs(Number(n) || 0).toLocaleString('en-SG', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
function viewCosts() {
  const c = S.costs || {}; const ppl = c.people || [], pays = c.pays || [];
  return `<h2>Trip costs</h2><div class="hello" style="margin-top:8px"><p class="muted">Total so far</p><p class="big">${esc(sgd(c.total))}</p></div>
    <h2>To settle up</h2>${pays.length ? `<div class="stack">${pays.map(x => `<div class="prow"><b>${esc(x.from)} pays ${esc(x.to)}</b><span style="font-size:1.1rem;font-weight:700">${esc(sgd(x.amount))}</span></div>`).join('')}</div>` : '<p>Everyone is square. Nobody needs to pay anyone.</p>'}
    <h2>Each person</h2><div class="stack">${ppl.map(x => `<div class="prow"><b>${esc(x.name)}</b><div style="width:100%">Paid ${esc(sgd(x.paid))} · Their share is ${esc(sgd(x.share))}</div></div>`).join('')}</div>
    ${c.missing ? `<p class="muted">${Number(c.missing)} cost${c.missing > 1 ? 's are' : ' is'} not counted yet because the exchange rate is missing.</p>` : ''}
    <p class="muted">You can look but not change anything here. If something is wrong, tell ${esc(orgName())}.${c.at ? ' Updated ' + esc(new Date(c.at).toLocaleString('en-SG', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })) + '.' : ''}</p>`;
}
function viewMap() {
  const n = now(); const ds = days();
  if (!ds.length) return '<p class="muted big">Nothing is planned yet.</p>';
  if (!S.mapDay || (S.mapDay !== 'all' && !ds.includes(S.mapDay))) S.mapDay = ds.includes(n.date) ? n.date : n.date < ds[0] ? ds[0] : 'all';
  const d = S.mapDay;
  const chips = `<div class="daychips" role="group" aria-label="Choose a day"><button data-act="mapday" data-d="all" class="${d === 'all' ? 'on' : ''}"><b>Whole trip</b><small>All places</small></button>${ds.map((x, i) => `<button data-act="mapday" data-d="${x}" class="${x === d ? 'on' : ''}"><b>${esc(relDay(x) === dShort(x) ? 'Day ' + (i + 1) : relDay(x))}</b><small>${esc(dShort(x))}</small></button>`).join('')}</div>`;
  const pts = mapPoints();
  const list = pts.map(p => {
    const links = mapLinks(p.q, cOf(p.e));
    return `<div class="maprow"><a class="mapmain" href="${esc(links[0].url)}" target="_blank" rel="noopener noreferrer">
        <span class="mnum${p.hotel ? ' h' : ''}">${p.hotel ? '🏨' : esc(String(p.n))}</span><span class="mbody"><b>${esc(p.title)}</b><small>${p.time ? esc(t12(p.time)) + (p.day ? ' · ' : '') : ''}${p.day ? esc(dShort(p.day)) : ''}${p.night ? 'Tonight’s hotel' : ''}</small>${p.addr ? `<small>${esc(p.addr)}</small>` : ''}</span><span class="mgo">Open in<br>${esc(links[0].name)}</span></a>
      <div class="mapalt">${copyBtn(p.copy, 'Copy')}${p.addr && p.addr !== p.copy ? copyBtn(p.addr, 'Copy address') : ''}${links.slice(1).map(l => `<a href="${esc(l.url)}" target="_blank" rel="noopener noreferrer">${esc(l.name)}</a>`).join('')}
      ${!p.ll ? `<span class="muted small">Not on the map yet</span>${isOrg() ? `<button class="linkbtn" data-act="pinmode" data-id="${esc(p.e.id)}" data-w="${p.which}">📍 Put it on the map</button>` : ''}` : ''}</div></div>`;
  }).join('');
  const notes = [pts.some(p => cOf(p.e) === 'CN') && 'In mainland China, Google Maps doesn’t work, so Amap (高德) is used.', pts.some(p => cOf(p.e) === 'KR') && 'In Korea, Naver Map or Kakao Map work best.'].filter(Boolean).join(' ');
  return `${chips}<h2>${d === 'all' ? 'The whole trip' : esc(dayTitle(d, n.date))}</h2>
    <div id="mapslot" class="mapslot"><p id="mapempty" class="mapmsg" hidden>No places with an address yet${d === 'all' ? '' : ' on this day'}.</p></div>
    <p class="muted small" id="geostat" aria-live="polite"></p>
    ${pts.length ? `<p class="muted small">${d === 'all' ? 'Numbers show the day of the trip; 🏨 are hotels.' : 'Numbers show the order of the day; 🏨 is where you sleep.'} Tap a pin or a place to open it in the map app. ${notes}</p><div class="stack">${list}</div>` : '<p class="muted">No places with an address on this day yet.</p>'}`;
}

/* ---- organisers ---- */
function inviteLink() { return location.origin + location.pathname.replace(/index\.html$/, '') + '?join=' + S.tripId; }
function viewPeople() {
  const names = S.roster?.names || []; const seats = Object.fromEntries(S.guests.map(g => [g.id, g])); const inN = names.filter(k => seats[k]).length;
  const adminIds = new Set(S.admins.map(a => a.id));
  const sw = (S.swTrip?.members || []).filter(m => m.uid && m.uid !== S.swTrip.owner);
  const i = S.info || {};
  const creator = S.swTrip ? (S.swTrip.members || []).find(m => m.uid === S.swTrip.owner)?.name : S.pub?.orgName;
  return `
    <h2>Import a plan</h2>
    <p class="muted">Got a Trip Wise plan file (for example one Claude made for you from your bookings)? Add it here. You’ll see everything before it’s added, and you can change or delete any of it afterwards.</p>
    <div class="actions"><label class="btn primary">📥 Import from a file<input type="file" id="impfile" accept=".json,.txt,application/json,text/plain" hidden></label><button class="btn" data-act="imppaste">Paste instead</button></div>
    ${S.lastImport && S.lastImport.trip === S.tripId ? `<div class="notice">Imported ${S.lastImport.ids.length} item${S.lastImport.ids.length === 1 ? '' : 's'}. <button class="linkbtn" data-act="impundo">Undo this import</button></div>` : ''}
    <h2>Invite people</h2>
    <p class="muted">They open the link, type their <b>name exactly as below</b>, and the <b>group password</b>. They can see the plan and ask questions, but can’t change anything. ${S.costs ? 'They can also see the cost summary, because you turned that on in Splitwiser.' : 'They don’t see any costs.'}</p>
    ${S.key ? `<div class="code">${esc(inviteLink())}</div>
      <div class="pwrow"><span class="muted">Group password</span><b>${S.showPw ? esc(S.key.pw) : '••••••'}</b><button class="linkbtn" data-act="showpw">${S.showPw ? 'Hide' : 'Show'}</button><button class="linkbtn" data-act="setpw">Change</button></div>
      <div class="actions"><button class="btn primary" data-act="share">Send invite</button><button class="btn" data-act="copy">Copy link</button></div>`
      : `<button class="btn primary" data-act="setpw">Set the group password</button>`}

    <h2>People (${inN} of ${names.length} joined)</h2>
    ${names.length ? `<div class="stack">${names.map(k => { const g = seats[k]; return `<div class="prow"><b>${esc(rosterName(k) || k.slice(2))}</b>${g ? adminIds.has(g.uid) ? '<span class="pill">Organiser</span>' : '<span class="pill">Joined</span>' : '<span class="muted">Not joined yet</span>'}${g ? `<div class="actions">
        ${adminIds.has(g.uid) ? `<button class="btn" data-act="unadmin" data-u="${esc(g.uid)}">Remove as organiser</button>` : `<button class="btn" data-act="mkadmin" data-u="${esc(g.uid)}" data-n="${esc(rosterName(k) || g.name)}">Make organiser</button>`}
        <button class="btn" data-act="reseat" data-k="${esc(k)}" data-n="${esc(rosterName(k) || g.name)}">Reset</button></div>` : ''}</div>`; }).join('')}</div>` : '<p class="muted">No names yet.</p>'}
    <p class="muted small">These are the trip’s people in Splitwiser, so nobody else can join. ${canSync() ? 'To add, rename or remove someone, go to <b>People</b> in Splitwiser.' : 'Only the trip creator can change them.'} Each name works on one phone. Tap <b>Reset</b> if someone changes phones.</p>

    <h2>Organisers</h2>
    <p class="muted">Like WhatsApp group admins: only organisers can add, change or delete anything in the plan.</p>
    <div class="stack">
      <div class="prow"><b>${esc(creator || 'Trip creator')}</b><span class="pill">Creator</span></div>
      ${S.linked.map(l => `<div class="prow"><b>${esc(l.name)}</b><span class="pill">Creator’s other device</span>${S.role !== 'admin' ? `<div class="actions"><button class="btn" data-act="unlink" data-u="${esc(l.id)}">Unlink</button></div>` : ''}</div>`).join('')}
      ${S.admins.map(a => `<div class="prow"><b>${esc(a.name)}</b><span class="pill">Organiser</span><div class="actions"><button class="btn" data-act="unadmin" data-u="${esc(a.id)}">${a.id === S.uid ? 'Step down' : 'Remove as organiser'}</button></div></div>`).join('')}
    </div>
    ${sw.length && canSync() ? `<h3>Splitwiser members</h3><p class="muted">Already see the plan (on the phone where they use Splitwiser).</p><div class="stack">${sw.map(m => `<div class="prow"><b>${esc(m.name)}</b>${adminIds.has(m.uid) ? '<span class="pill">Organiser</span>' : `<div class="actions"><button class="btn" data-act="mkadmin" data-u="${esc(m.uid)}" data-n="${esc(m.name)}">Make organiser</button></div>`}</div>`).join('')}</div>` : ''}

    ${seenBlock()}
    <h2>Trip details</h2>
    <form id="infof" class="form">
      <label>Organiser name shown on the join screen<input name="orgName" maxlength="40" value="${esc(i.orgName || '')}"></label>
      <label>Extra emergency notes (shown under the emergency numbers)<textarea name="emergency" maxlength="1000" placeholder="Travel insurance hotline: … · Embassy: …">${esc(i.emergency || '')}</textarea></label>
      <label>Trip time zone<select name="tz">${tzOptions(i.tz || tz())}</select></label>
      <button class="btn primary">Save</button>
    </form>

    ${canSync() ? `<h2>Splitwiser</h2><p class="muted">Flights, hotels, and trains and activities that have a set date and time are copied across from Splitwiser automatically. Prices, payers and booking codes are never copied. ${esc(S.syncNote)}</p>
      <div class="actions"><button class="btn" data-act="sync">Update now</button><a class="btn" href="${esc(SPLITWISER_URL)}">Open Splitwiser</a></div>` : ''}
    ${canSync() ? `<h2>Delete</h2><button class="btn danger" data-act="wipe">Delete this trip’s plan</button>` : ''}`;
}
function seenBlock() {
  const all = []; for (const p of S.plan) for (const f of p.files || []) all.push(f); if (!all.length) return '';
  const by = Object.fromEntries(S.seen.map(x => [x.id, x]));
  const people = [...S.guests.map(g => ({ uid: g.uid, name: rosterName(g.id) || g.name })), ...(canSync() ? (S.swTrip?.members || []).filter(m => m.uid).map(m => ({ uid: m.uid, name: m.name })) : [])];
  for (const x of S.seen) if (!people.some(p => p.uid === x.id)) people.push({ uid: x.id, name: x.name });
  const row = p => { const s = by[p.uid]; const need = all.filter(f => (f.for || []).includes('all') || (f.for || []).includes(p.uid)).length;
    const st = !need ? '<span class="muted">No tickets for them</span>' : !s ? '<span class="warn">Hasn’t opened Trip Wise yet</span>' : s.have >= s.need && s.need >= need ? `<span class="okc">✓ ${s.have} saved</span>` : `<span class="warn">${s.have} of ${Math.max(need, s.need)} saved</span>`;
    return `<div class="prow"><b>${esc(p.name)}</b>${st}</div>`; };
  return `<h2>Tickets saved on phones</h2><p class="muted">Each phone saves its tickets the first time Trip Wise is opened with internet. Check everyone is ✓ before you fly.</p><div class="stack">${[...new Map(people.map(p => [p.uid, p])).values()].map(row).join('')}</div>`;
}
// ---- Import a plan file: {"tripwise":1,"items":[{kind,title,date,time,...}]} ----
const IMP_KEYS = ['kind', 'title', 'date', 'until', 'time', 'endTime', 'place', 'address', 'localAddress', 'phone', 'meet', 'meetTime', 'bring', 'notes', 'from', 'to', 'fromTerminal', 'toTerminal', 'arrDate', 'arrTime', 'flightNo', 'airline', 'seats', 'gate', 'city'];
function parsePlanFile(text) {
  let j; try { j = JSON.parse(String(text || '').trim().replace(/^```(?:json)?|```$/g, '')); } catch (e) { return { error: 'That isn’t a Trip Wise plan file (it couldn’t be read).' }; }
  const raw = Array.isArray(j) ? j : Array.isArray(j?.items) ? j.items : null;
  if (!raw) return { error: 'That file has no plan items in it.' };
  const items = [], bad = [];
  raw.slice(0, 300).forEach((r, i) => {
    if (!r || typeof r !== 'object') { bad.push(`Item ${i + 1}: not readable`); return; }
    const d = {};
    for (const k of IMP_KEYS) { const v = r[k]; if (v == null || v === '') continue; d[k] = typeof v === 'string' ? stripLinks(v.trim()).slice(0, MAX[k] || 300) : String(v).slice(0, 300); }
    if (!KINDS[d.kind]) { bad.push(`Item ${i + 1} (${d.title || 'no name'}): unknown type “${r.kind}”`); return; }
    if (!d.title) { bad.push(`Item ${i + 1}: no name`); return; }
    if (!isDate(d.date)) { bad.push(`${d.title}: no date`); return; }
    for (const k of ['until', 'arrDate']) if (d[k] && !isDate(d[k])) delete d[k];
    if (d.until && d.until < d.date) delete d.until;
    for (const k of ['time', 'endTime', 'meetTime', 'arrTime']) if (d[k] && !isTime(d[k])) { const t = String(d[k]).padStart(5, '0'); if (isTime(t)) d[k] = t; else delete d[k]; }
    if (d.kind !== 'hotel' && d.until && !KINDS[d.kind].repeat) delete d.until;
    if (d.kind === 'hotel' && r.breakfast === true) d.notes = withBreakfast(d.notes, true).slice(0, 1000);
    items.push(d);
  });
  return { items, bad, name: typeof j?.trip === 'string' ? j.trip.slice(0, 80) : '' };
}
const normT = t => String(t || '').toLowerCase().replace(/[^a-z0-9À-￿]+/g, '');
// Is this item already in the plan (e.g. a flight or hotel copied from Splitwiser)?
function dupOf(d) {
  return S.plan.find(e => !e.hidden && e.kind === d.kind && e.date === d.date && (
    (d.kind === 'flight' && d.flightNo && normT(e.flightNo) === normT(d.flightNo)) ||
    normT(e.title) === normT(d.title) || (d.kind === 'hotel' && (normT(e.title).includes(normT(d.title).slice(0, 12)) || normT(d.title).includes(normT(e.title).slice(0, 12))))));
}
function importSheet(text) {
  const r = parsePlanFile(text);
  if (r.error) { toast(r.error); return; }
  const ds = days(); const first = S.pub?.start || ds[0], last = S.pub?.end || ds[ds.length - 1];
  const rows = r.items.map((d, i) => ({ d, i, dup: dupOf(d), out: first && last && (d.date < addDays(first, -3) || d.date > addDays(last, 3)) })).sort((a, b) => (a.d.date + (a.d.time || '')).localeCompare(b.d.date + (b.d.time || '')));
  const sh = openSheet(`<h2>Import a plan${r.name ? ': ' + esc(r.name) : ''}</h2>
    <p class="muted">${rows.length} item${rows.length === 1 ? '' : 's'} found. Untick anything you don’t want. Items already in the plan are unticked.</p>
    ${r.bad.length ? `<div class="notice"><b>Skipped (couldn’t be read):</b><div class="pre">${esc(r.bad.join('\n'))}</div></div>` : ''}
    <div class="imp">${rows.map(({ d, i, dup, out }, k) => `${k === 0 || rows[k - 1].d.date !== d.date ? `<h3>${esc(dLong(d.date))}</h3>` : ''}
      <label class="improw${dup ? ' isdup' : ''}"><input type="checkbox" data-i="${i}" ${dup ? '' : 'checked'}>
        <span><b>${esc(KINDS[d.kind].icon)} ${d.time ? esc(t12(d.time)) + ' · ' : ''}${esc(d.title)}</b>
        <small>${[d.kind === 'hotel' && d.until ? 'until ' + dShort(d.until) : '', d.until && d.kind !== 'hotel' ? 'every day until ' + dShort(d.until) : '', d.from || d.to ? (d.from || '?') + ' → ' + (d.to || '?') : '', d.place, d.meetTime ? 'meet ' + t12(d.meetTime) + (d.meet ? ' at ' + d.meet : '') : ''].filter(Boolean).map(esc).join(' · ')}</small>
        ${d.notes ? `<small class="note">${esc(d.notes)}</small>` : ''}
        ${dup ? `<em>Already in the plan${dup.src === 'sw' ? ' (from Splitwiser)' : ''}</em>` : out ? '<em>Outside the trip dates</em>' : ''}</span></label>`).join('')}</div>
    <p class="err" id="imperr"></p>
    <div class="actions"><button class="btn primary" id="impgo">Add ticked items</button><button class="btn" data-close>Cancel</button></div>`);
  sh.querySelectorAll('[data-close]').forEach(b => b.onclick = closeSheet);
  const count = () => { const n = sh.querySelectorAll('.imp input:checked').length; sh.querySelector('#impgo').textContent = n ? `Add ${n} item${n === 1 ? '' : 's'}` : 'Nothing ticked'; sh.querySelector('#impgo').disabled = !n; };
  sh.querySelectorAll('.imp input').forEach(c => c.onchange = count); count();
  sh.querySelector('#impgo').onclick = () => {
    const pick = [...sh.querySelectorAll('.imp input:checked')].map(c => r.items[+c.dataset.i]);
    const imp = 'i' + Date.now().toString(36); const ids = [];
    for (const d of pick) { const id = S.store.newId(S.tripId); ids.push(id); S.store.setPlan(S.tripId, id, { ...d, imp }); }
    S.lastImport = { trip: S.tripId, imp, ids }; ls.set('tw-lastimp', S.lastImport); closeSheet(); render(true); toast(`Added ${ids.length} item${ids.length === 1 ? '' : 's'} to the plan`);
  };
}
function pasteSheet() {
  const sh = openSheet(`<h2>Paste a plan</h2><p class="muted">Paste the whole plan text (it starts with <code>{</code>).</p>
    <form id="pastef" class="form"><textarea name="t" rows="8" autocapitalize="off" autocomplete="off" spellcheck="false"></textarea><button class="btn primary wide">Check it</button></form>`);
  sh.querySelector('#pastef').onsubmit = ev => { ev.preventDefault(); const t = ev.target.t.value; closeSheet(); importSheet(t); };
}
function tzOptions(cur) {
  const zs = [...new Set(['Asia/Tokyo', 'Asia/Seoul', 'Asia/Singapore', 'Asia/Kuala_Lumpur', 'Asia/Bangkok', 'Asia/Jakarta', 'Asia/Ho_Chi_Minh', 'Asia/Manila', 'Asia/Hong_Kong', 'Asia/Taipei', 'Asia/Shanghai', 'Asia/Kolkata', 'Asia/Dubai', 'Europe/London', 'Europe/Paris', 'Australia/Sydney', 'Pacific/Auckland', 'America/Los_Angeles', 'America/New_York', cur])];
  return zs.map(z => `<option value="${esc(z)}"${z === cur ? ' selected' : ''}>${esc(z.replace(/_/g, ' '))}${TZ_PLACE[z] ? ' (' + esc(TZ_PLACE[z]) + ')' : ''}</option>`).join('');
}

/* ================= sheets (pop-up forms) ================= */
function openSheet(html) {
  const r = $('#sheetroot'); r.innerHTML = `<div class="scrim" data-close></div><div class="sheet" role="dialog" aria-modal="true"><button class="x" data-close aria-label="Close">✕</button>${html}</div>`;
  r.querySelectorAll('[data-close]').forEach(b => b.onclick = closeSheet); document.body.classList.add('noscroll');
  setTimeout(() => r.querySelector('input:not([type=hidden]),select,textarea')?.focus({ preventScroll: true }), 60);
  return r.querySelector('.sheet');
}
function closeSheet() { $('#sheetroot').innerHTML = ''; document.body.classList.remove('noscroll'); }

function setSize(k) { if (!SIZES.some(x => x[0] === k)) return; ls.set('tw-fs', k); applySize(); render(true); }
function sizeSheet() {
  const sh = openSheet(`<h2>Text size</h2><p class="muted">Only changes this phone.</p><div id="szs"></div><div class="actions"><button class="btn primary wide" data-done>Done</button></div>`);
  const draw = () => { const z = sh.querySelector('#szs'); z.innerHTML = sizeBtns(); z.querySelectorAll('button').forEach(b => b.onclick = e => { e.stopPropagation(); setSize(+b.dataset.k); draw(); }); };
  draw(); sh.querySelector('[data-done]').onclick = closeSheet;
}
const isIOS = () => /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
// On iPhone, a Home Screen app keeps its own storage, separate from Safari. Join from inside it so the
// approval and the saved tickets live where they'll be used.
const iosTip = () => isIOS() && !standalone() ? `<div class="notice"><b>On iPhone, do this first:</b> tap the Share button <span aria-hidden="true">⬆️</span>, then <b>Add to Home Screen</b>. Open Trip Wise from the Home Screen, tap <b>I have an invite link</b>, and paste the link there. That way your tickets stay saved for offline use.</div>` : '';
function joinSheet(pre) {
  const sh = openSheet(`<h2>Join a trip</h2>${iosTip()}<form id="jf" class="form">
    <label>Invite link or trip code<input name="code" value="${esc(pre || '')}" autocapitalize="off" autocomplete="off"></label>
    <p id="jinfo" class="muted"></p>
    <label>Your name, exactly as the organiser gave it to you<input name="name" maxlength="40" value="${esc(myName())}" autocapitalize="words" autocomplete="off"></label>
    <label>Group password<input name="pw" maxlength="40" autocomplete="off" autocapitalize="off"></label>
    <p class="err" id="jerr"></p><button class="btn primary wide">Open the plan</button></form>`);
  const f = sh.querySelector('#jf'); const info = sh.querySelector('#jinfo'); const err = m => sh.querySelector('#jerr').textContent = m;
  const look = async () => { const id = idOf(f.code.value); if (!id) { info.textContent = ''; return; } const p = await S.store.getPub(id); info.innerHTML = p ? `Trip: <b>${esc(p.name)}</b>${p.orgName ? ' · organised by ' + esc(p.orgName) : ''}` : 'Can’t find that trip. Check the link.'; };
  f.code.onchange = look; if (pre) look();
  f.onsubmit = async ev => {
    ev.preventDefault(); const id = idOf(f.code.value), name = stripLinks(f.name.value.trim()).slice(0, 40), pw = f.pw.value.trim();
    if (!id) return err('Paste the invite link.'); if (!name) return err('Type your name.'); if (!pw) return err('Type the group password.');
    const b = f.querySelector('.btn'); b.disabled = true; b.textContent = 'Opening…';
    try { await S.store.takeSeat(id, nameKey(name), name, pw); ls.set('tw-name', name); closeSheet(); toast(`Welcome, ${name}!`); openTrip(id); }
    catch (x) { console.error(x); b.disabled = false; b.textContent = 'Open the plan'; err(x?.code === 'permission-denied' ? 'That name and password didn’t work. Type your name the way the organiser wrote it. If it’s right, your name may already be in use on another phone, so ask the organiser to reset it.' : 'Couldn’t connect. You need signal for this step.'); }
  };
}
function linkSheet() {
  const sh = openSheet(`<h2>Link a Splitwiser trip</h2><p class="muted">For the trip creator’s other phones. You need your creator code and the trip’s Splitwiser password.</p><form id="lf" class="form">
    <label>Splitwiser invite link or trip code<input name="code" autocapitalize="off" autocomplete="off"></label>
    <label>Trip password (or group password)<input name="pw" autocomplete="off" autocapitalize="off"></label>
    <label>Your creator code<input name="cc" type="password" autocomplete="off"></label>
    <label>Name for this phone<input name="name" maxlength="40" value="${esc(myName() || 'My phone')}"></label>
    <p class="err" id="lerr"></p><button class="btn primary wide">Link</button></form>`);
  const f = sh.querySelector('#lf'); const err = m => sh.querySelector('#lerr').textContent = m;
  f.onsubmit = async ev => {
    ev.preventDefault(); const id = idOf(f.code.value); if (!id) return err('Paste the Splitwiser invite link.');
    const b = f.querySelector('.btn'); b.disabled = true;
    try { await S.store.link(id, stripLinks(f.name.value.trim()).slice(0, 40) || 'Phone', f.cc.value.trim(), f.pw.value.trim()); closeSheet(); toast('Linked. You’re an organiser on this phone.'); openTrip(id); }
    catch (x) { console.error(x); b.disabled = false; err(x?.code === 'permission-denied' ? 'That didn’t match. Check the trip password and your creator code.' : 'Couldn’t link. You need signal for this step.'); }
  };
}
function pwSheet() {
  const sh = openSheet(`<h2>Group password</h2><form id="pf" class="form"><label>New group password (at least 8 characters)<input name="pw" minlength="8" maxlength="40" autocomplete="off" autocapitalize="off" value=""></label>
    <p class="muted small">Everyone types this with their name. Changing it doesn’t remove people already in.</p><p class="err" id="perr"></p><button class="btn primary wide">Save</button></form>`);
  const f = sh.querySelector('#pf');
  f.onsubmit = async ev => {
    ev.preventDefault(); const pw = f.pw.value.trim(); if (pw.length < 8) { sh.querySelector('#perr').textContent = 'At least 8 characters, so it’s hard to guess.'; return; }
    try {
      await S.store.setWiseNow(S.tripId, 'key', { pw });
      closeSheet(); toast('Group password saved');
    } catch (x) { sh.querySelector('#perr').textContent = 'Couldn’t save. You need signal.'; }
  };
}

// Add / change a plan item (organisers only).
const FIELDS = {
  wake: ['title', 'date', 'until', 'time', 'notes'],
  meal: ['title', 'date', 'until', 'time', 'endTime', 'place', 'address', 'meet', 'meetTime', 'notes'],
  meet: ['title', 'date', 'until', 'time', 'place', 'bring', 'notes'],
  activity: ['title', 'date', 'time', 'endTime', 'place', 'address', 'meet', 'meetTime', 'bring', 'notes'],
  transport: ['title', 'from', 'to', 'date', 'time', 'endTime', 'meet', 'meetTime', 'bring', 'notes'],
  flight: ['title', 'flightNo', 'airline', 'from', 'to', 'date', 'time', 'fromTerminal', 'arrDate', 'arrTime', 'toTerminal', 'seats', 'gate', 'meet', 'meetTime', 'bring', 'notes'],
  hotel: ['title', 'date', 'time', 'until', 'endTime', 'address', 'localAddress', 'phone', 'city', 'notes'],
  note: ['title', 'date', 'until', 'time', 'notes'],
  free: ['title', 'date', 'until', 'time', 'endTime', 'place', 'notes']
};
const EXTRAS = ['meet', 'meetTime', 'bring', 'notes', 'localAddress'];
// Everyone a ticket can be for: guests, organisers and Splitwiser members (organisers see these lists).
function tripPeople() {
  const m = new Map();
  for (const g of S.guests) m.set(g.uid, rosterName(g.id) || g.name);
  for (const a of S.admins) if (!m.has(a.id)) m.set(a.id, a.name);
  for (const x of S.swTrip?.members || []) if (x.uid && !m.has(x.uid)) m.set(x.uid, x.name);
  if (!m.has(S.uid)) m.set(S.uid, myDisplayName() + ' (me)');
  // Someone who uses Splitwiser and also joined by name has two sign-ins: tell them apart.
  const n = {}; for (const v of m.values()) n[v] = (n[v] || 0) + 1; for (const [u, v] of m) if (n[v] > 1 && !S.guests.some(g => g.uid === u)) m.set(u, v + ' (Splitwiser phone)');
  return [...m].map(([uid, name]) => ({ uid, name }));
}
function label(kind, f) {
  const L = {
    title: kind === 'hotel' ? 'Hotel name' : kind === 'note' ? 'Notice (short)' : 'What', date: kind === 'hotel' ? 'Check-in date' : kind === 'flight' ? 'Departure date' : 'Date',
    until: kind === 'hotel' ? 'Check-out date' : 'Repeat every day until (optional)', time: kind === 'hotel' ? 'Check-in time' : kind === 'flight' ? 'Departs (local time)' : kind === 'transport' ? 'Departs' : 'Time',
    endTime: kind === 'hotel' ? 'Check-out time' : kind === 'transport' ? 'Arrives (optional)' : 'Ends (optional)', place: 'Place', address: 'Address', localAddress: 'Address in the local language (shown to taxi drivers)',
    phone: 'Phone', city: 'City', meet: 'Meeting point', meetTime: 'Meet at (time)', bring: 'What to bring', notes: kind === 'note' ? 'Details' : 'Notes',
    from: 'From', to: 'To', flightNo: 'Flight no.', airline: 'Airline', fromTerminal: 'Departure terminal', toTerminal: 'Arrival terminal', arrDate: 'Arrival date', arrTime: 'Arrives (local time)', seats: 'Seats', gate: 'Gate'
  };
  return L[f] || f;
}
const TYPE = { date: 'date', until: 'date', arrDate: 'date', time: 'time', endTime: 'time', meetTime: 'time', arrTime: 'time' };
const MAX = { title: 120, place: 160, address: 300, localAddress: 300, phone: 40, meet: 160, bring: 300, notes: 1000, city: 80, from: 80, to: 80, fromTerminal: 40, toTerminal: 40, flightNo: 20, airline: 60, seats: 80, gate: 20 };
function editSheet(id, preDay) {
  if (!isOrg()) return;
  const cur = id ? S.plan.find(p => p.id === id) : null;
  const synced = cur?.src === 'sw';
  let kind = cur?.kind || 'activity';
  const draw = () => {
    const v = cur || {}; const flds = FIELDS[kind];
    sh.querySelector('#efields').innerHTML = flds.map(f => {
      const ro = synced && !EXTRAS.includes(f) && !(kind === 'transport' && f === 'endTime');
      const val = (kind === 'hotel' && f === 'notes' && cur ? hotelNotes(cur) : v[f]) ?? (f === 'date' ? (preDay || now().date) : f === 'title' && !cur ? (KINDS[kind].title || '') : '');
      const input = f === 'notes' || f === 'bring' || f === 'address' || f === 'localAddress'
        ? `<textarea name="${f}" maxlength="${MAX[f] || 300}" ${ro ? 'readonly' : ''}>${esc(val)}</textarea>`
        : `<input name="${f}" type="${TYPE[f] || 'text'}" ${MAX[f] ? `maxlength="${MAX[f]}"` : ''} value="${esc(val)}" ${ro ? 'readonly' : ''}>`;
      return `<label class="${TYPE[f] ? 'half' : ''}">${esc(label(kind, f))}${input}</label>`;
    }).join('') + (kind === 'hotel' ? `<label class="check bfcheck"><input type="checkbox" id="ebf" ${cur ? (hasBreakfast(cur) ? 'checked' : '') : ''}> 🍳 Breakfast is included</label>` : '') + (kind === 'meal' && !synced ? `<div class="seg mealpick">${['Breakfast', 'Lunch', 'Dinner'].map(m => `<button type="button" data-m="${m}">${m}</button>`).join('')}</div>` : '');
    sh.querySelectorAll('.kindpick button').forEach(b => b.classList.toggle('on', b.dataset.k === kind));
    sh.querySelectorAll('.mealpick button').forEach(b => b.onclick = () => { sh.querySelector('[name=title]').value = b.dataset.m; });
  };
  const sh = openSheet(`<h2>${cur ? 'Change plan' : 'Add to the plan'}</h2>
    ${synced ? `<p class="muted">Copied from Splitwiser. Change the booking there. ${cur.kind === 'hotel' ? 'You can still tick breakfast and add notes or the local address here.' : cur.kind === 'transport' ? 'You can still add the arrival time, a meeting point, what to bring and notes here.' : 'You can still add a meeting point, what to bring and notes here.'}</p>` : `<div class="seg kindpick">${Object.entries(KINDS).map(([k, x]) => `<button type="button" data-k="${k}">${x.icon} ${esc(x.l)}</button>`).join('')}</div>`}
    <form id="ef" class="form"><div id="efields" class="efields"></div>
      <fieldset class="files"><legend>Tickets & files</legend><p class="muted small">PDF tickets, or photos/screenshots of tickets. Everyone they’re for gets them saved on their phone, so they open without internet.</p>
        <div id="eflist"></div>
        <label class="btn wide" id="efadd">Attach ticket PDF or photo<input type="file" accept="application/pdf,image/*" multiple hidden></label></fieldset>
      ${synced ? `<label class="check"><input type="checkbox" name="hidden" ${cur.hidden ? 'checked' : ''}> Hide this from the plan</label>` : ''}
      <p class="err" id="eerr"></p>
      <div class="actions"><button class="btn primary">Save</button>${cur && !synced ? '<span class="sp"></span><button type="button" class="btn danger" id="edel">Delete</button>' : ''}</div></form>`);
  sh.querySelectorAll('.kindpick button').forEach(b => b.onclick = () => {
    const keep = Object.fromEntries([...sh.querySelectorAll('#efields [name]')].map(i => [i.name, i.value]));
    kind = b.dataset.k; draw();
    for (const [k, v] of Object.entries(keep)) { const i = sh.querySelector(`#efields [name=${k}]`); if (i && v && !(k === 'title' && Object.values(KINDS).some(x => x.title === v))) i.value = v; }
  });
  draw();
  // Tickets: existing files (keep), new ones (add), and who each one is for.
  const keep = (cur?.files || []).map(f => ({ ...f, for: [...(f.for || ['all'])], for0: (f.for || ['all']).join() }));
  const add = []; const people = tripPeople();
  const forChips = (f, k) => `<div class="seg forpick" data-k="${k}"><button type="button" data-u="all" class="${f.for.includes('all') ? 'on' : ''}">Everyone</button>${people.map(p => `<button type="button" data-u="${esc(p.uid)}" class="${f.for.includes(p.uid) ? 'on' : ''}">${esc(p.name)}</button>`).join('')}</div>`;
  const drawFiles = () => {
    const el = sh.querySelector('#eflist');
    el.innerHTML = [...keep.map((f, i) => ['k' + i, f]), ...add.map((f, i) => ['a' + i, f])].map(([k, f]) => `<div class="fitem"><div class="frow"><b>${f.mime === 'application/pdf' ? 'PDF' : 'Photo'}</b><span>${esc(f.name)}</span><button type="button" class="linkbtn danger" data-rm="${k}">Remove</button></div><div class="muted small">Who is it for?</div>${forChips(f, k)}</div>`).join('');
    el.querySelectorAll('[data-rm]').forEach(b => b.onclick = () => { const k = b.dataset.rm; (k[0] === 'k' ? keep : add).splice(+k.slice(1), 1); drawFiles(); });
    el.querySelectorAll('.forpick button').forEach(b => b.onclick = () => {
      const k = b.closest('.forpick').dataset.k; const f = (k[0] === 'k' ? keep : add)[+k.slice(1)]; const u = b.dataset.u;
      if (u === 'all') f.for = ['all']; else { f.for = f.for.filter(x => x !== 'all'); f.for = f.for.includes(u) ? f.for.filter(x => x !== u) : [...f.for, u]; if (!f.for.length) f.for = ['all']; }
      drawFiles();
    });
    sh.querySelector('#efadd').hidden = keep.length + add.length >= 8;
  };
  drawFiles();
  sh.querySelector('#efadd input').onchange = async ev => {
    for (const fl of [...ev.target.files]) {
      if (keep.length + add.length >= 8) { toast('Up to 8 files per plan item.'); break; }
      if (isPdfFile(fl)) {
        let head = ''; try { head = String.fromCharCode(...new Uint8Array(await fl.slice(0, 5).arrayBuffer())); } catch (e) { }
        if (head !== '%PDF-') { toast(`${fl.name} isn’t a real PDF.`); continue; }
        if (fl.size > MAX_PDF) { toast(`${fl.name} is over 5 MB.`); continue; }
        add.push({ blob: fl, name: stripLinks(fl.name || 'Ticket.pdf').slice(0, 80), mime: 'application/pdf', for: ['all'] });
      } else if (/^image\//.test(fl.type) && !/svg/i.test(fl.type)) add.push({ blob: fl, name: stripLinks(fl.name || 'Ticket photo').slice(0, 80), mime: 'image/jpeg', for: ['all'] });
      else toast(`${fl.name} isn’t a PDF or photo.`);
    }
    ev.target.value = ''; drawFiles();
  };
  // Uploads new files and returns the list to save on the plan item.
  const saveFiles = async status => {
    const tid = S.tripId; const out = [];
    if ((add.length || keep.some(f => f.for.join() !== f.for0)) && !navigator.onLine) throw new Error('You need internet to upload tickets.');
    for (const f of keep) {
      if (f.for.join() !== f.for0) for (const fid of fileDocIds(f)) await S.store.forWFile(tid, fid, f.for);
      const { for0, ...m } = f; out.push(m);
    }
    let n = 0;
    for (const f of add) {
      n++; status(`Preparing ${f.name} (${n} of ${add.length})…`);
      const id = S.store.newId(tid); let parts = [], pages = [];
      if (f.mime === 'application/pdf') {
        const data = await blobURL(new Blob([f.blob], { type: 'application/pdf' })); if (!data.startsWith('data:application/pdf;base64,')) throw new Error(`${f.name} couldn’t be read.`);
        for (let i = 0; i < data.length; i += CHUNK) parts.push(data.slice(i, i + CHUNK));
        try { pages = await pdfPages(f.blob); } catch (e) { console.error(e); toast('Couldn’t make page pictures for that PDF; the PDF itself is still saved.'); }
      } else { const d = await imageForStore(f.blob); if (!d) throw new Error(`${f.name} couldn’t be read as a photo.`); parts = [d]; }
      if (parts.length > 12) throw new Error(`${f.name} is too big.`);
      status(`Uploading ${f.name} (${n} of ${add.length})…`);
      await Promise.all([...parts.map((d, i) => S.store.putWFile(tid, i ? id + '-' + i : id, { d, for: f.for })), ...pages.map((d, i) => S.store.putWFile(tid, id + '-p' + (i + 1), { d, for: f.for }))]);
      out.push({ id, name: f.name, mime: f.mime, parts: parts.length, pages: pages.length, size: f.blob.size, for: f.for });
    }
    for (const f of cur?.files || []) if (!keep.some(k => k.id === f.id)) delFiles([f]);
    return out;
  };
  const del = sh.querySelector('#edel'); if (del) del.onclick = () => { if (confirm('Delete this from the plan for everyone?')) { delFiles(cur.files); S.store.delPlan(S.tripId, cur.id); closeSheet(); toast('Deleted'); } };
  sh.querySelector('#ef').onsubmit = async ev => {
    ev.preventDefault(); const f = ev.target; const err = m => { sh.querySelector('#eerr').textContent = m; };
    const btn = f.querySelector('.btn.primary');
    const withFiles = async d => {
      btn.disabled = true; const st = m => { sh.querySelector('#eerr').textContent = ''; btn.textContent = m; };
      try { const files = await saveFiles(st); if (files.length) d.files = files; else if (cur?.files?.length) d.files = synced ? S.store.del() : []; return true; }
      catch (x) { console.error(x); btn.disabled = false; btn.textContent = 'Save'; err(x?.code === 'permission-denied' ? 'Not allowed. Only organisers can add tickets.' : x.message || 'Couldn’t upload. Check your internet.'); return false; }
    };
    const get = n => { const i = f.querySelector(`[name=${n}]`); return i ? stripLinks(i.value.trim()).slice(0, MAX[n] || 300) : ''; };
    if (synced) {
      const d = {}; for (const k of EXTRAS) { if (!FIELDS[kind].includes(k) && k !== 'localAddress') continue; const v = get(k); d[k] = v || S.store.del(); }
      if (kind !== 'hotel') delete d.localAddress; else d.notes = withBreakfast(get('notes'), sh.querySelector('#ebf')?.checked).slice(0, 1000) || S.store.del();
      if (kind === 'transport') { const v = get('endTime'); if (v && !isTime(v)) return err('Check the arrival time.'); if (v !== (cur.endTime || '')) { d.endTime = v || S.store.del(); d.own = [...new Set([...(cur.own || []), 'endTime'])]; } }
      for (const k of ['meetTime']) if (d[k] && typeof d[k] === 'string' && !isTime(d[k])) return err('Check the meeting time.');
      d.hidden = !!f.hidden?.checked; if (!(await withFiles(d))) return; S.store.setPlan(S.tripId, cur.id, d, true); closeSheet(); toast('Saved'); return;
    }
    const d = { kind }; for (const k of FIELDS[kind]) { const v = get(k); if (v) d[k] = v; }
    if (kind === 'hotel') { const nt = withBreakfast(d.notes, sh.querySelector('#ebf')?.checked).slice(0, 1000); if (nt) d.notes = nt; else delete d.notes; }
    for (const k of ['lat', 'lng', 'flat', 'flng', 'geoq', 'fgeoq', 'geofix']) if (cur && cur[k] != null) d[k] = cur[k];
    if (cur?.skip?.length && d.until) { const sk = cur.skip.filter(x => x >= (d.date || '') && x <= d.until); if (sk.length) d.skip = sk; }
    if (!d.title) return err(kind === 'hotel' ? 'Type the hotel name.' : 'Type what it is.');
    if (!isDate(d.date)) return err('Pick a date.');
    if (d.until && !isDate(d.until)) delete d.until;
    if (d.until && d.until < d.date) return err(kind === 'hotel' ? 'Check-out must be after check-in.' : 'The “repeat until” date is before the start date.');
    for (const k of ['time', 'endTime', 'meetTime', 'arrTime']) if (d[k] && !isTime(d[k])) return err('Check the times.');
    const pid = cur?.id || S.store.newId(S.tripId);
    if (!(await withFiles(d))) return;
    if (Array.isArray(d.files) && !d.files.length) delete d.files;
    S.store.setPlan(S.tripId, pid, d); closeSheet(); toast(cur ? 'Saved' : 'Added to the plan');
  };
}

function taxiView(id) {
  const h = S.plan.find(p => p.id === id); if (!h) return;
  const o = $('#big'); o.hidden = false; o.className = ''; bigMode(true);
  o.innerHTML = `<div class="bigin"><p class="lbl">Please take me to</p><p class="bh">${esc(h.title)}</p>${h.localAddress ? `<p class="ba">${esc(h.localAddress)}</p>` : ''}${h.address ? `<p class="${h.localAddress ? 'bs' : 'ba'}">${esc(h.address)}</p>` : ''}${h.phone ? `<p class="bs">☎️ ${esc(h.phone)}</p>` : ''}
    <div class="actions">${copyBtn(h.title, 'Copy name')}${h.localAddress || h.address ? copyBtn(h.localAddress || h.address, 'Copy address') : ''}</div>
    <button class="btn wide" data-act="closebig">Close</button></div>`;
  o.querySelector('[data-act=closebig]').onclick = closeBig;
  o.querySelectorAll('[data-act=copytxt]').forEach(b => b.onclick = () => copyText(b.dataset.t));
}

/* ================= actions ================= */
// Copy to the clipboard (for pasting into Grab, DiDi, Kakao T, etc.).
async function copyText(t) {
  try { await navigator.clipboard.writeText(t); toast('Copied. Paste it into your taxi or map app.'); return; } catch (e) { }
  const ta = document.createElement('textarea'); ta.value = t; ta.setAttribute('readonly', ''); ta.style.cssText = 'position:fixed;top:0;left:0;opacity:0'; document.body.appendChild(ta); ta.select(); ta.setSelectionRange(0, t.length);
  let ok = false; try { ok = document.execCommand('copy'); } catch (e) { } ta.remove(); toast(ok ? 'Copied. Paste it into your taxi or map app.' : 'Couldn’t copy. Press and hold the text to copy it.');
}
async function saveFile(blob, name) {
  const file = new File([blob], name, { type: blob.type });
  if (navigator.canShare?.({ files: [file] }) && /Mobi|Android|iPhone|iPad/.test(navigator.userAgent)) { try { await navigator.share({ files: [file], title: name }); return; } catch (e) { if (e?.name === 'AbortError') return; } }
  download(name, blob, blob.type);
}
function download(name, text, type) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000);
}
document.addEventListener('click', async ev => {
  const tb = ev.target.closest('[data-tab]');
  if (tb && !ev.target.closest('#sheetroot')) { if (tb.dataset.m) { S.askMode = tb.dataset.m; ls.set('tw-askmode', S.askMode); } S.tab = tb.dataset.tab; ls.set('tw-tab', S.tab); if (S.tab === 'days') S.scrollToday = true; render(); if (S.tab !== 'days') scrollTo(0, 0); if (S.tab === 'ask') setTimeout(() => $(isOrg() && S.askMode === 'plan' ? '#pq' : '#q')?.focus({ preventScroll: true }), 50); return; }
  const b = ev.target.closest('[data-act]'); if (!b || ev.target.closest('#sheetroot')) return;
  const a = b.dataset.act; const t = S.tripId;
  if (a === 'home') { stopTrip(); resetTrip(); S.view = 'home'; S.tripId = null; S.role = null; history.replaceState(null, '', location.pathname); render(); scrollTo(0, 0); }
  else if (a === 'open') openTrip(b.dataset.id);
  else if (a === 'join') joinSheet('');
  else if (a === 'link') linkSheet();
  else if (a === 'size') sizeSheet();
  else if (a === 'fs') setSize(+b.dataset.k);
  else if (a === 'say') speak(b.dataset.text);
  else if (a === 'quick') ask(b.dataset.q, b.dataset.l);
  else if (a === 'mode') { S.askMode = b.dataset.m; ls.set('tw-askmode', S.askMode); render(); setTimeout(() => $(S.askMode === 'plan' ? '#pq' : '#q')?.focus({ preventScroll: true }), 50); }
  else if (a === 'pex') { S.planDraft = b.dataset.q; render(true); const i = $('#pq'); if (i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } }
  else if (a === 'pyes') { const it = S.planLog[+b.dataset.i]; if (it?.state === 'pending') applyPlan(it); }
  else if (a === 'pno') { const it = S.planLog[+b.dataset.i]; if (it) { it.state = 'no'; render(true); } }
  else if (a === 'pundo') { const it = S.planLog[+b.dataset.i]; if (it?.state === 'done') undoPlan(it); }
  else if (a === 'pscope') { const it = S.planLog[+b.dataset.i]; if (it?.state === 'pending') { it.scope = b.dataset.s; render(true); } }
  else if (a === 'pchoose') { const it = S.planLog[+b.dataset.i]; if (it) { const p = planCommand(it.q, ctx(), b.dataset.id); Object.assign(it, { p, state: p.ok ? 'pending' : 'info' }); render(true); } }
  else if (a === 'godays') { S.tab = 'days'; S.scrollToday = true; render(); }
  else if (a === 'taxi') taxiView(b.dataset.id);
  else if (a === 'ticket') openTicket(b.dataset.p, b.dataset.f);
  else if (a === 'copytxt') copyText(b.dataset.t);
  else if (a === 'imppaste') pasteSheet();
  else if (a === 'impundo') {
    const li = S.lastImport; if (!li || li.trip !== t) return;
    if (!confirm(`Remove the ${li.ids.length} items you just imported? Changes you made to them since will be lost too.`)) return;
    for (const p of S.plan.filter(p => p.imp === li.imp)) { delFiles(p.files); S.store.delPlan(t, p.id); }
    S.lastImport = null; ls.set('tw-lastimp', null); render(true); toast('Import undone');
  }
  else if (a === 'mapday') { S.mapDay = b.dataset.d; S.pinMode = null; render(true); }
  else if (a === 'pinmode') { S.pinMode = { id: b.dataset.id, which: b.dataset.w }; MAPEL?.classList.add('placing'); MAPEL?.scrollIntoView({ block: 'center', behavior: 'smooth' }); toast('Tap the map where it is.'); }
  else if (a === 'add') editSheet(null, b.dataset.day);
  else if (a === 'edit') editSheet(b.dataset.id);
  else if (a === 'ics') { const c = ctx(); download((S.pub?.name || 'trip').replace(/[^\w -]+/g, '').trim().slice(0, 40) + ' plan.ics', icsFor(S.plan, days(), c.tz, S.pub?.name), 'text/calendar'); }
  else if (a === 'leave') { if (confirm('Leave this trip on this phone? You’ll need the link, your name and the group password to come back.')) { await S.store.leaveSeat(t); lostAccess(t); } }
  else if (a === 'showpw') { S.showPw = !S.showPw; render(true); }
  else if (a === 'setpw') pwSheet();
  else if (a === 'copy') { try { await navigator.clipboard.writeText(inviteLink()); toast('Invite link copied'); } catch (x) { toast(inviteLink()); } }
  else if (a === 'share') {
    const text = `You’re invited to see our trip plan for “${S.pub?.name || 'our trip'}” on Trip Wise. Type your name the way I gave it to you. I’ll send the group password separately.`;
    if (navigator.share) navigator.share({ title: 'Trip Wise', text, url: inviteLink() }).catch(() => { }); else { try { await navigator.clipboard.writeText(text + ' ' + inviteLink()); toast('Invite copied'); } catch (x) { } }
  }
  else if (a === 'reseat') {
    const g = S.guests.find(x => x.id === b.dataset.k); if (!g) return;
    if (!confirm(`Reset ${b.dataset.n}? The phone using this name now will lose the plan. They can join again with the link. If a ticket was only for them, choose them again on that ticket.`)) return;
    try { await S.store.freeSeat(t, g.id, g.uid); toast(`${b.dataset.n} can join again`); } catch (x) { toast('Couldn’t reset. You need signal.'); }
  }
  else if (a === 'mkadmin') { if (confirm(`Make ${b.dataset.n} an organiser? They’ll be able to change the plan (but not see Splitwiser spending).`)) { S.store.setAdmin(t, b.dataset.u, b.dataset.n.slice(0, 40)); toast(`${b.dataset.n} is now an organiser`); } }
  else if (a === 'unadmin') { const self = b.dataset.u === S.uid; if (confirm(self ? 'Step down as organiser? You’ll still see the plan.' : 'Remove as organiser? They’ll still see the plan.')) S.store.delAdmin(t, b.dataset.u); }
  else if (a === 'unlink') { if (confirm('Unlink that phone? It will stop being an organiser.')) S.store.delLinked(t, b.dataset.u); }
  else if (a === 'sync') { S.syncNote = 'Checking…'; render(true); await runSync(); render(true); }
  else if (a === 'wipe') {
    if (!confirm('Delete the whole Trip Wise plan, group password and settings for this trip? Everyone will need to join again. Splitwiser isn’t affected. This can’t be undone.')) return;
    const id = t; const seen = S.seen; stopTrip(); await S.store.wipe(id, S.plan, S.guests, S.admins, S.linked.filter(l => l.id !== S.uid), seen); setupDone[id] = false; dropTrip(id); S.view = 'home'; S.tripId = null; resetTrip(); render(); toast('Trip Wise data deleted');
  }
});
document.addEventListener('change', ev => {
  if (ev.target.id === 'impfile') {
    const f = ev.target.files?.[0]; ev.target.value = ''; if (!f || !isOrg()) return;
    if (f.size > 500000) { toast('That file is too big for a plan file.'); return; }
    f.text().then(importSheet).catch(() => toast('Couldn’t read that file.'));
  }
  const b = ev.target.closest('[data-act=autospeak]'); if (b) { S.autoSpeak = b.checked; ls.set('tw-speak', S.autoSpeak); }
  const n = ev.target.closest('[data-act=pnote]'); if (n) { const it = S.planLog[+n.dataset.i]; if (it) it.note = n.checked; }
});
document.addEventListener('input', ev => { if (ev.target.id === 'q') S.askDraft = ev.target.value; if (ev.target.id === 'pq') S.planDraft = ev.target.value; });
document.addEventListener('submit', ev => {
  if (ev.target.id === 'askf') { ev.preventDefault(); ask(ev.target.q.value); $('#q')?.blur(); }
  if (ev.target.id === 'planf') { ev.preventDefault(); if (isOrg()) planAsk(ev.target.pq.value); $('#pq')?.blur(); }
  if (ev.target.id === 'infof') {
    ev.preventDefault(); const f = ev.target; const g = n => stripLinks(f[n].value.trim());
    S.store.setWise(S.tripId, 'info', { orgName: g('orgName').slice(0, 40), emergency: g('emergency').slice(0, 1000), tz: /^[A-Za-z_/+-]{1,40}$/.test(f.tz.value) ? f.tz.value : 'Asia/Singapore' });
    if (S.pub && g('orgName')) S.store.setWise(S.tripId, 'pub', { orgName: g('orgName').slice(0, 40) });
    toast('Saved');
  }
});
document.addEventListener('keydown', ev => { if (ev.key === 'Escape') { if (!$('#big').hidden) closeBig(); else closeSheet(); } });
// Keep "now" and "next" up to date.
setInterval(() => { if (S.view === 'trip' && S.tab !== 'ask' && !$('#sheetroot').innerHTML) render(true); }, 60000);
document.addEventListener('visibilitychange', () => { if (!document.hidden && S.view === 'trip' && !$('#sheetroot').innerHTML) render(true); });

/* ================= start ================= */
async function start() {
  if (window.top !== window.self) { document.body.innerHTML = ''; return; } // never run inside another site
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => { });
  try { S.store = window.__TW_STORE || await firebaseStore(firebaseConfig); S.uid = S.store.uid; }
  catch (e) { console.error(e); $('#main').innerHTML = '<div class="pad"><p class="big">Can’t connect.</p><p>Check your internet and open Trip Wise again.</p></div>'; return; }
  try { S.saved = new Set((await idb.keys()).map(String)); } catch (e) { }
  addEventListener('online', () => { if (S.view === 'trip') scheduleFiles(); });
  dropPending();
  const p = new URLSearchParams(location.search); const j = idOf(p.get('join'));
  if (j) {
    history.replaceState(null, '', location.pathname);
    return openTrip(j); // works out whether this phone is already in; if not, shows the join form
  }
  const last = ls.get('tw-last', null);
  if (last && S.trips.some(x => x.id === last && x.state === 'in')) return openTrip(last);
  render();
}
start();
