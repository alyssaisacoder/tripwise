// Trip Wise core: dates, the day-by-day schedule, and the on-phone question answerer.
// Pure functions only (no page, no database), so they work offline and can be tested.

export const KINDS = {
  wake: { l: 'Wake-up', icon: '⏰', title: 'Wake up', repeat: true },
  meal: { l: 'Meal', icon: '🍚', title: 'Breakfast', repeat: true },
  meet: { l: 'Meet-up', icon: '👋', title: 'Meet in the lobby', repeat: true },
  activity: { l: 'Activity', icon: '📍', title: '' },
  transport: { l: 'Train / bus / car', icon: '🚆', title: '' },
  flight: { l: 'Flight', icon: '✈️', title: 'Flight' },
  hotel: { l: 'Hotel', icon: '🏨', title: '' },
  note: { l: 'Notice', icon: '📢', title: '', repeat: true },
  free: { l: 'Free time', icon: '☕', title: 'Free time', repeat: true }
};
export const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const WDL = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const pad = n => String(n).padStart(2, '0');
export const isDate = s => /^\d{4}-\d{2}-\d{2}$/.test(s || '');
export const isTime = s => /^([01]\d|2[0-3]):[0-5]\d$/.test(s || '');
export function addDays(ymd, n) { const d = new Date(ymd + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }
export function diffDays(a, b) { return Math.round((Date.parse(b + 'T12:00:00Z') - Date.parse(a + 'T12:00:00Z')) / 864e5); }
export function wday(ymd) { return new Date(ymd + 'T12:00:00Z').getUTCDay(); }
export const toMin = t => isTime(t) ? +t.slice(0, 2) * 60 + +t.slice(3) : null;

// Countries → time zone (for the trip's local clock). Organisers can change it.
export const COUNTRY_TZ = {
  JP: 'Asia/Tokyo', KR: 'Asia/Seoul', CN: 'Asia/Shanghai', TW: 'Asia/Taipei', HK: 'Asia/Hong_Kong', MO: 'Asia/Macau', TH: 'Asia/Bangkok',
  MY: 'Asia/Kuala_Lumpur', ID: 'Asia/Jakarta', VN: 'Asia/Ho_Chi_Minh', PH: 'Asia/Manila', KH: 'Asia/Phnom_Penh', MM: 'Asia/Yangon', LA: 'Asia/Vientiane',
  BN: 'Asia/Brunei', SG: 'Asia/Singapore', IN: 'Asia/Kolkata', LK: 'Asia/Colombo', MV: 'Indian/Maldives', NP: 'Asia/Kathmandu', AE: 'Asia/Dubai',
  TR: 'Europe/Istanbul', AU: 'Australia/Sydney', NZ: 'Pacific/Auckland', GB: 'Europe/London', FR: 'Europe/Paris', IT: 'Europe/Rome', DE: 'Europe/Berlin',
  ES: 'Europe/Madrid', NL: 'Europe/Amsterdam', AT: 'Europe/Vienna', PT: 'Europe/Lisbon', GR: 'Europe/Athens', FI: 'Europe/Helsinki', IE: 'Europe/Dublin',
  CH: 'Europe/Zurich', NO: 'Europe/Oslo', SE: 'Europe/Stockholm', DK: 'Europe/Copenhagen', IS: 'Atlantic/Reykjavik', CZ: 'Europe/Prague',
  US: 'America/Los_Angeles', CA: 'America/Toronto', MX: 'America/Mexico_City', EG: 'Africa/Cairo', ZA: 'Africa/Johannesburg', SA: 'Asia/Riyadh', QA: 'Asia/Qatar'
};
export const TZ_PLACE = {
  'Asia/Tokyo': 'Japan', 'Asia/Seoul': 'Korea', 'Asia/Shanghai': 'China', 'Asia/Taipei': 'Taiwan', 'Asia/Hong_Kong': 'Hong Kong', 'Asia/Bangkok': 'Thailand',
  'Asia/Kuala_Lumpur': 'Malaysia', 'Asia/Jakarta': 'Jakarta', 'Asia/Ho_Chi_Minh': 'Vietnam', 'Asia/Manila': 'the Philippines', 'Asia/Singapore': 'Singapore',
  'Europe/London': 'the UK', 'Europe/Paris': 'France', 'Australia/Sydney': 'Sydney'
};
export function tzGuess(countries) { const c = (countries || []).find(x => x !== 'SG') || (countries || [])[0]; return COUNTRY_TZ[c] || 'Asia/Singapore'; }

// The trip's local date and time right now.
export function nowIn(tz, at = new Date()) {
  let p; try { p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: tz || 'Asia/Singapore', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(at).map(x => [x.type, x.value])); }
  catch (e) { return nowIn('Asia/Singapore', at); }
  return { date: `${p.year}-${p.month}-${p.day}`, min: (+p.hour % 24) * 60 + +p.minute };
}

// ---- wording ----
export function t12(t) { if (!isTime(t)) return ''; let h = +t.slice(0, 2); const m = t.slice(3); const ap = h < 12 ? 'am' : 'pm'; h = h % 12 || 12; return `${h}:${m} ${ap}`; }
export function dShort(ymd) { if (!isDate(ymd)) return ''; return `${WD[wday(ymd)]} ${+ymd.slice(8)} ${MON[+ymd.slice(5, 7) - 1]}`; }
export function dLong(ymd) { if (!isDate(ymd)) return ''; return `${WDL[wday(ymd)]} ${+ymd.slice(8)} ${MON[+ymd.slice(5, 7) - 1]}`; }
// "today (Thu 24 Dec)", "tomorrow (Fri 25 Dec)", "on Sat 26 Dec"
export function dayWords(day, today) {
  const n = diffDays(today, day);
  if (n === 0) return `today (${dShort(day)})`; if (n === 1) return `tomorrow (${dShort(day)})`; if (n === -1) return `yesterday (${dShort(day)})`;
  return `on ${dShort(day)}`;
}
export function dayTitle(day, today) {
  const n = diffDays(today, day);
  return (n === 0 ? 'Today · ' : n === 1 ? 'Tomorrow · ' : n === -1 ? 'Yesterday · ' : '') + dLong(day);
}
export const cap = s => s ? s[0].toUpperCase() + s.slice(1) : s;

// ---- schedule ----
// Turns saved plan entries into the things happening on one day, in time order.
// Hotels appear as "Check in" on the first day and "Check out" on the last; flights also show their arrival.
export function eventsOn(entries, day) {
  const out = [];
  for (const e of entries || []) {
    if (!e || e.hidden || !isDate(e.date)) continue;
    if (e.kind === 'hotel') {
      if (e.date === day) out.push({ ...ev(e, 'in'), title: 'Check in: ' + e.title, time: e.time || '', endTime: '' });
      if (e.until === day) out.push({ ...ev(e, 'out'), title: 'Check out: ' + e.title, time: e.endTime || '', endTime: '' });
      continue;
    }
    if (e.kind === 'flight') {
      if (e.date === day) out.push(ev(e, 'dep'));
      if (isDate(e.arrDate) && e.arrDate !== e.date && e.arrDate === day) out.push({ ...ev(e, 'arr'), title: 'Arrive: ' + e.title, time: e.arrTime || '', endTime: '' });
      continue;
    }
    const rep = KINDS[e.kind]?.repeat && isDate(e.until) && e.until > e.date;
    if (Array.isArray(e.skip) && e.skip.includes(day)) continue;
    if (e.date === day || (rep && day > e.date && day <= e.until)) out.push(ev(e, ''));
  }
  return placeUntimed(out.sort((a, b) => (toMin(a.time) ?? -1) - (toMin(b.time) ?? -1) || order(a) - order(b) || a.title.localeCompare(b.title)));
}
// Things with no set time normally come first. But if they happen where a flight or train arrives that day
// (e.g. the trip from Narita Airport, after landing at Narita), they go after that leg instead.
const PLAIN = /^(airport|station|terminal|international|hotel|city|park|train|from|with|line|north|south|east|west|central|building|district|road|street)$/;
const placeWords = v => new Set(String(v || '').toLowerCase().split(/[^a-zÀ-￿]+/).filter(w => w.length > 3 && !PLAIN.test(w)));
function placeUntimed(list) {
  const legs = list.filter(x => toMin(x.time) != null && (x.kind === 'transport' || (x.kind === 'flight' && x.sub !== 'arr')));
  if (!legs.length) return list;
  const res = list.slice();
  for (const x of list) {
    if (x.time || x.meetTime || !['transport', 'activity', 'meal', 'free'].includes(x.kind)) continue;
    const mine = placeWords(x.kind === 'transport' ? x.from : [x.place, x.address, x.title].join(' '));
    const leg = legs.filter(l => { const a = placeWords(l.to), b = placeWords(l.from); return [...a].some(w => mine.has(w) && !b.has(w)); }).pop();
    if (!leg) continue;
    const moved = { ...x, after: leg.kind === 'flight' ? 'After you land' : 'After you arrive' };
    res.splice(res.indexOf(x), 1); let i = res.indexOf(leg) + 1; while (res[i]?.after) i++; res.splice(i, 0, moved);
  }
  return res;
}
const ORDER = { note: 0, wake: 1, meal: 2, meet: 3, transport: 4, flight: 4, activity: 5, free: 6, hotel: 7 };
const order = x => ORDER[x.kind] ?? 9;
function ev(e, sub) {
  return { key: e.id + (sub ? ':' + sub : ''), id: e.id, kind: e.kind, sub, title: e.title || KINDS[e.kind]?.l || '', time: e.time || '', endTime: e.endTime || '', place: e.place || '', address: e.address || '',
    meet: e.meet || '', meetTime: e.meetTime || '', bring: e.bring || '', notes: e.notes || '', from: e.from || '', to: e.to || '', e };
}
// The hotel you sleep in on the night of `day`.
export function hotelOn(entries, day) {
  const hs = (entries || []).filter(e => e && !e.hidden && e.kind === 'hotel' && isDate(e.date));
  return hs.find(h => h.date <= day && (isDate(h.until) ? day < h.until : day === h.date)) || null;
}
// What people actually do that day, in time order. Hotels aren't timed plans: they have their own fixed spot (see stayInfo).
export const planOn = (entries, day) => eventsOn(entries, day).filter(x => x.kind !== 'hotel');
// The night we're in. After midnight and before 5 am it's still last night's hotel.
export function nightOf(entries, now) { const y = addDays(now.date, -1); return now.min < 300 && hotelOn(entries, y) ? y : now.date; }
// "Includes breakfast" is kept as a line in the hotel's notes.
const BF_LINE = /^\s*(includes breakfast|breakfast (is )?included)\s*[.!]?\s*$/i;
export function hasBreakfast(h) {
  return String(h?.notes || '').split(/[\n.;]/).some(l => /breakfast/i.test(l) && !/\b(no|not|without|excl\w*|extra|none|isn.?t)\b/i.test(l) && /\b(incl\w*|with|free|for \d)\b/i.test(l));
}
export const hotelNotes = h => String(h?.notes || '').split('\n').filter(l => !BF_LINE.test(l)).join('\n').trim();
export function withBreakfast(notes, on) { const rest = hotelNotes({ notes }); return on ? ['Includes breakfast', rest].filter(Boolean).join('\n') : rest; }
// How a trip leg is named in a sentence: "your 9:40 am flight", "your 7:24 pm train".
const legName = (x, t) => `your ${t12(t)} ${x.kind === 'flight' ? 'flight' : /\b(train|shinkansen|express|[GDCKZT]\d{2,5})\b/i.test(x.title) ? 'train' : /\b(bus|coach|shuttle)\b/i.test(x.title) ? 'bus' : 'trip'}`;
// Check-in: normally "from 3:00 pm", but if we only reach the city after that, "after you land at 11:20 pm".
export function checkInInfo(entries, h) {
  const at = toMin(h.time) ?? -1; const near = [h.city, h.address, h.title].join(' ').toLowerCase(); const arr = [];
  for (const e of entries || []) {
    if (!e || e.hidden || !isDate(e.date)) continue;
    if (e.kind === 'flight' && isTime(e.arrTime)) { const n = diffDays(h.date, isDate(e.arrDate) ? e.arrDate : e.date); const m = toMin(e.arrTime); if (n === 0 || (n === 1 && m < 360)) arr.push({ m: m + n * 1440, t: e.arrTime, w: 'land' }); }
    if (e.kind === 'transport' && e.date === h.date && isTime(e.endTime) && e.to) { const w = e.to.toLowerCase().split(/[^a-zÀ-￿]+/).find(x => x.length > 3 && near.includes(x)); if (w) arr.push({ m: toMin(e.endTime), t: e.endTime, w: 'arrive' }); }
  }
  const last = arr.sort((a, b) => a.m - b.m).pop();
  if (last && last.m > at) return { min: last.m, text: `after you ${last.w} at ${t12(last.t)}` };
  return { min: at < 0 ? null : at, text: isTime(h.time) ? `from ${t12(h.time)}` : '' };
}
// Check-out: before the hotel's limit, or before that day's flight or train if it leaves earlier.
export function checkOutInfo(entries, h) {
  if (!isDate(h.until)) return null;
  const lim = toMin(h.endTime); const t = x => toMin(x.meetTime) ?? toMin(x.time);
  const leg = eventsOn(entries, h.until).filter(x => (x.kind === 'transport' || (x.kind === 'flight' && x.sub !== 'arr')) && toMin(x.time) != null).sort((a, b) => t(a) - t(b))[0];
  if (leg && (lim == null ? leg.kind === 'flight' : t(leg) < lim)) return { min: t(leg), early: true, text: `before ${legName(leg, leg.time)}`, limit: h.endTime ? `The hotel’s latest is ${t12(h.endTime)}` : '' };
  return { min: lim, early: false, text: isTime(h.endTime) ? `before ${t12(h.endTime)}` : '', limit: '' };
}
// The short lines under a hotel for one night: check-in, breakfast and check-out.
export function stayInfo(entries, h, night, today = '') {
  const day = d => { const n = today ? diffDays(today, d) : null; return n === 0 ? 'today' : n === 1 ? 'tomorrow' : 'on ' + dShort(d); };
  const out = []; const j = (...a) => a.filter(Boolean).join(' ');
  if (night === h.date && (!today || today <= night)) { const i = checkInInfo(entries, h); if (i.text) out.push({ k: 'in', text: j('Check in', i.text) }); }
  if (hasBreakfast(h)) out.push({ k: 'bf', text: 'Includes breakfast' });
  const o = checkOutInfo(entries, h);
  if (o && addDays(night, 1) === h.until) out.push({ k: 'out', text: j('Check out', today ? day(h.until) : 'the next day', o.text), limit: o.limit });
  else if (o) out.push({ k: 'until', text: 'Staying until ' + dShort(h.until) });
  return out;
}
export function tripDays(entries, start, end) {
  const ds = new Set();
  for (const e of entries || []) { if (!e || e.hidden || !isDate(e.date)) continue; ds.add(e.date); if (isDate(e.until)) ds.add(e.until); if (isDate(e.arrDate)) ds.add(e.arrDate); }
  let a = isDate(start) ? start : [...ds].sort()[0], b = isDate(end) ? end : [...ds].sort().pop();
  for (const d of ds) { if (!a || d < a) a = d; if (!b || d > b) b = d; }
  if (!a) return [];
  const out = []; for (let d = a; d <= b && out.length < 120; d = addDays(d, 1)) out.push(d); return out;
}
// Everything from now onwards (current day after `min`, then later days).
export function upcoming(entries, now, days, filter = () => true, limit = 3, hotels = false) {
  const out = []; const last = days.length ? days[days.length - 1] : now.date;
  for (let d = now.date; d <= last && out.length < limit; d = addDays(d, 1)) {
    for (const x of hotels ? eventsOn(entries, d) : planOn(entries, d)) {
      if (!filter(x)) continue;
      if (d === now.date) { const m = toMin(x.meetTime) ?? toMin(x.time); if (m == null || m < now.min) continue; }
      out.push({ ...x, day: d }); if (out.length >= limit) break;
    }
  }
  return out;
}
// Something happening right now (started, and its end time hasn't passed).
// Outings with no end time count as "now" until the next plan that day starts (up to 10 hours).
export function happeningNow(entries, now) {
  const evs = planOn(entries, now.date);
  return evs.filter((x, i) => {
    const a = toMin(x.time); if (a == null || a > now.min) return false;
    let b = toMin(x.endTime);
    if (b == null) {
      if (!['activity', 'free'].includes(x.kind)) return false;
      const nx = evs.slice(i + 1).map(y => toMin(y.meetTime) ?? toMin(y.time)).filter(m => m != null && m > a);
      b = Math.min(nx.length ? Math.min(...nx) : 1440, a + 600);
    }
    return now.min < b;
  });
}

// ---- understanding questions ----
const MONTHS = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, sept: 9, oct: 10, nov: 11, dec: 12 };
const WDAYS = { sun: 0, mon: 1, tue: 2, wed: 3, thu: 4, fri: 5, sat: 6 };
export function norm(q) {
  return String(q || '').toLowerCase().replace(/[’‘`]/g, "'").replace(/[“”"?!,;()]/g, ' ').replace(/\.(?!\d)/g, ' ').replace(/\s+/g, ' ').trim();
}
function pickYear(m, d, ctx) {
  const base = +(ctx.start || ctx.now.date).slice(0, 4);
  const cands = [base, base + 1, base - 1].map(y => `${y}-${pad(m)}-${pad(d)}`).filter(isDate);
  const inTrip = cands.find(c => (!ctx.start || c >= ctx.start) && (!ctx.end || c <= ctx.end));
  if (inTrip) return inTrip;
  return cands.sort((a, b) => Math.abs(diffDays(ctx.now.date, a)) - Math.abs(diffDays(ctx.now.date, b)))[0];
}
// Which day the question is about, or null if it doesn't say.
export function parseDay(s, ctx) {
  const today = ctx.now.date;
  if (/\bday after (tomorrow|tmr|tmrw|tml)\b/.test(s)) return addDays(today, 2);
  if (/\b(tomorrow|tmr|tmrw|tml|tmw|tomoro|tomorow|tommorow|tommorrow|tomorrw|tomolo|2moro|2mr|tomorrow's)\b/.test(s)) return addDays(today, 1);
  if (/\b(yesterday|ytd)\b/.test(s)) return addDays(today, -1);
  if (/\bchristmas eve\b|\bxmas eve\b/.test(s)) return pickYear(12, 24, ctx);
  if (/\bnew year'?s? eve\b|\bnye\b/.test(s)) return pickYear(12, 31, ctx);
  if (/\b(christmas|xmas)( day)?\b/.test(s)) return pickYear(12, 25, ctx);
  if (/\bnew year'?s?( day)?\b/.test(s)) return pickYear(1, 1, ctx);
  let m;
  if ((m = s.match(/\b(\d{1,2})(?:st|nd|rd|th)?(?: of)? (jan|feb|mar|apr|may|jun|jul|aug|sept?|oct|nov|dec)[a-z]*\b/))) return pickYear(MONTHS[m[2]], +m[1], ctx);
  if ((m = s.match(/\b(jan|feb|mar|apr|may|jun|jul|aug|sept?|oct|nov|dec)[a-z]* (\d{1,2})(?:st|nd|rd|th)?\b/))) return pickYear(MONTHS[m[1]], +m[2], ctx);
  if ((m = s.match(/\b(\d{1,2})\/(\d{1,2})\b/))) return pickYear(+m[2], +m[1], ctx);
  if ((m = s.match(/\bday (\d{1,2})\b/)) && ctx.start) return addDays(ctx.start, +m[1] - 1);
  if (/\bfirst day\b/.test(s) && ctx.start) return ctx.start;
  if (/\blast day\b/.test(s) && ctx.end) return ctx.end;
  if ((m = s.match(/\b(?:the )?(\d{1,2})(st|nd|rd|th)\b/))) {
    const d = +m[1]; const ref = ctx.start || today;
    for (let x = ref; x <= (ctx.end || addDays(ref, 31)); x = addDays(x, 1)) if (+x.slice(8) === d) return x;
  }
  if ((m = s.match(/\b(next )?(sun|mon|tue|wed|thu|fri|sat)(day|days|nesday|rsday|urday|s|es|ur|urs)?\b/))) {
    let n = (WDAYS[m[2]] - wday(today) + 7) % 7; if (m[1] && n === 0) n = 7; return addDays(today, n);
  }
  if (/\b(today|tonight|tonite|this morning|this afternoon|this evening|now)\b/.test(s)) return today;
  return null;
}

const STOP = new Set(('what when where which who whom how is are was were be the a an to for at in on of our my your i me we us you must should need do does did go going '
  + 'get got time times tomorrow today tonight tmr tmrw yesterday will can could would there it its this that these those and or with from up down please tell '
  + 'about any have has had day days morning afternoon evening night leave start next plan plans eat food much many by am pm o clock clocks again there '
  + 'christmas xmas eve new year years jan feb mar apr may jun jul aug sep sept oct nov dec january february march april june july august september october november december '
  + 'monday tuesday wednesday thursday friday saturday sunday mon tue wed thu fri sat sun first last week tonite').split(' '));
function words(s) { return s.split(/[^a-z0-9']+/).filter(w => w.length >= 3 && !STOP.has(w)); }
// Finds plan entries whose name or place matches words in the question (e.g. "Disney", "Chiikawa market").
export function matchTitles(s, entries) {
  const ws = words(s); if (!ws.length) return [];
  const scored = [];
  for (const e of entries || []) {
    if (!e || e.hidden) continue;
    const toks = v => String(v || '').toLowerCase().split(/[^a-z0-9']+/).filter(Boolean);
    const tw = toks([e.title, e.flightNo].join(' ')), ow = toks([e.place, e.to, e.from, e.city, e.airline].join(' '));
    const hit = (arr, w) => arr.some(h => h === w || (w.length >= 4 && (h.startsWith(w) || w.startsWith(h) && h.length >= 4)));
    let sc = 0;
    for (const w of ws) sc += hit(tw, w) ? 2 : hit(ow, w) ? 1 : 0;
    if (sc) scored.push({ e, sc });
  }
  if (!scored.length) return [];
  const best = Math.max(...scored.map(x => x.sc));
  return scored.filter(x => x.sc === best).map(x => x.e);
}

const RX = {
  card: /\b(arrival|landing|immigration|disembarkation|entry|customs) (card|cards|form|forms)\b|\be-?arrival\b|\bsgac\b|\bvisit japan( web)?\b/,
  ticket: /\b(ticket|tickets|e-?ticket|qr|qr code|boarding pass|boarding passes|pass|voucher)\b/,
  help: /\b(lost|help|emergency|police|hospital|ambulance|sick|unwell|injured|hurt|doctor|clinic|contact|call|phone|number|organi[sz]er|missing|can'?t find|cannot find|where is everyone|separated)\b/,
  timenow: /\b(what time is it|what'?s the time|time now|local time|current time|what is the time)\b/,
  home: /\b(go(ing)? home|go back|fly(ing)? back|back to singapore|back home|flight home|return flight|when .*home)\b/,
  wake: /\b(wake|waking|woke|wakeup|get up|getting up|alarm|rise)\b/,
  meal: /\b(breakfast|brekkie|lunch|dinner|supper|brunch|eat|eating|meal|meals|food|hungry|makan|restaurant)\b/,
  checkout: /\bcheck[\s-]?out\b|\bcheckout\b/,
  checkin: /\bcheck[\s-]?in\b|\bcheckin\b/,
  flight: /\b(flight|flights|fly|flying|plane|airport|terminal|gate|boarding|board|airline|seat|seats)\b/,
  transport: /\b(train|trains|bus|buses|coach|taxi|cab|car|cars|transport|shinkansen|subway|metro|mrt|ferry|shuttle|drive|driving|station|jr|transfer|pick ?up)\b|\bhow (do|are|will) we (go|get|travel)\b/,
  hotel: /\b(hotel|hotels|stay|staying|sleep|sleeping|room|airbnb|lodging|accommodation|accomodation|address|bed)\b/,
  meet: /\b(meet|meeting|gather|gathering|assemble|lobby|meeting point|wait for)\b/,
  bring: /\b(bring|pack|packing|carry|need to take|take along|wear|prepare|passport)\b/,
  leave: /\b(leave|leaving|depart|departing|set off|go out|head out|move|moving|ready)\b/,
  next: /\b(next|after this|after that|then|now|later|where are we|where we|where to|going)\b/,
  plan: /\b(plan|plans|schedule|itinerary|programme|program|activities|activity|happening|doing|agenda|do)\b/
};
const MEALS = { breakfast: [/\b(breakfast|brekkie)\b/, 0, 11 * 60], lunch: [/\b(lunch|brunch)\b/, 11 * 60, 15 * 60], dinner: [/\b(dinner|supper)\b/, 16 * 60, 24 * 60] };

function where(x) { return x.place || x.address || ''; }
export function describe(x) {
  // One plain sentence about an event, e.g. "Disney Sea at 9:00 am, at Maihama. Meet at the lobby at 8:30 am."
  let s = x.title;
  if (x.kind === 'transport' && (x.from || x.to) && !/→/.test(s)) { const tl = s.toLowerCase(); if (x.from && !tl.includes(x.from.toLowerCase())) s += ` from ${x.from}`; if (x.to && !tl.includes(x.to.toLowerCase())) s += ` to ${x.to}`; }
  if (x.time) s += ` at ${t12(x.time)}`; if (x.endTime) s += `${x.kind === 'transport' ? ', arriving at' : ' until'} ${t12(x.endTime)}`;
  const w = where(x); if (w && !s.toLowerCase().includes(w.toLowerCase())) s += `, at ${w}`;
  s += '.';
  if (x.meet || x.meetTime) s += ` Meet${x.meet ? ' at ' + x.meet : ''}${x.meetTime ? ' at ' + t12(x.meetTime) : ''}.`;
  if (x.bring) s += ` Bring: ${x.bring}.`;
  return s;
}

// Main entry point. ctx = { entries, now:{date,min}, start, end, tz, info:{orgName, orgPhone, emergency}, tripName }
// Returns { head, cards:[events with .day], hotel, help, speak, intent }.
export function answer(question, ctx) {
  const s = norm(question);
  const days = tripDays(ctx.entries, ctx.start, ctx.end);
  const today = ctx.now.date; const org = ctx.info?.orgName || 'the organiser';
  const day = parseDay(s, ctx);
  const R = (intent, head, extra = {}) => { const r = { intent, head, cards: [], hotel: null, help: false, ...extra }; r.speak = [r.head, ...(r.say || [])].join(' '); return r; };
  const on = (d, f, hotels) => (hotels ? eventsOn : planOn)(ctx.entries, d).filter(f).map(x => ({ ...x, day: d }));
  // If no day is named: today if it's still coming up today, otherwise the next day that has one.
  const autoDay = f => {
    const left = on(today, f).filter(x => (toMin(x.meetTime) ?? toMin(x.time) ?? 0) >= ctx.now.min);
    if (left.length) return today;
    for (let d = addDays(today, 1), i = 0; i < 60; d = addDays(d, 1), i++) { if (days.length && d > days[days.length - 1]) break; if (on(d, f).length) return d; }
    return addDays(today, 1);
  };
  if (!s) return R('empty', 'Type or tap a question below.');
  const has = k => RX[k].test(s);
  const before = days.length && today < days[0], after = days.length && today > days[days.length - 1];
  const titles = matchTitles(s, ctx.entries);
  const nothing = d => `Nothing is planned yet for ${dayWords(d, today)}. Please ask ${org}.`;

  if (has('card')) {
    const all = arrivalCards(ctx.entries).filter(a => a.date >= today); const c = /\bsgac\b/.test(s) ? 'SG' : stopCountry(s); const xs = c ? all.filter(a => a.c === c) : all;
    if (!xs.length) return R('card', c && ARRIVAL[c] ? `I can’t see a flight into ${ARRIVAL[c].name} in the plan, so there’s no arrival card to fill in.` : 'There are no more arrival cards to fill in for this trip.');
    return R('card', xs.map(a => a.paper ? `${a.name}: fill in the paper card ${cardWhen(a)}.` : `${a.form}: fill it in ${cardWhen(a, ctx.now)}.`).join(' '), { arrival: xs.map(a => a.key) });
  }
  if (has('ticket')) {
    // Tickets this person can open (ctx.canFile decides: theirs, everyone's, or all for organisers).
    const mineF = x => (x.e?.files || []).some(f => !ctx.canFile || ctx.canFile(f));
    const isTravel = has('transport') || has('flight');
    const f = x => mineF(x) && x.sub !== 'arr' && x.sub !== 'out' && (!isTravel || x.kind === 'transport' || x.kind === 'flight');
    let ts = day ? on(day, f, true) : upcoming(ctx.entries, ctx.now, days, f, titles.length ? 30 : 4, true);
    if (titles.length) { const t2 = ts.filter(x => titles.some(e => e.id === x.id)); ts = t2.length ? t2 : ts.slice(0, 4); }
    if (!ts.length && !day) { const all = []; for (const d of days) all.push(...on(d, f, true)); ts = all.slice(-2); }
    if (!ts.length) return R('ticket', `No tickets have been added for you ${day ? dayWords(day, today) : 'yet'}. Please ask ${org}.`);
    const x = ts[0];
    return R('ticket', `Your ticket for ${x.title} ${dayWords(x.day, today)}${x.time ? ' at ' + t12(x.time) : ''}. Tap “Show ticket” below. It opens without internet.`, { cards: ts.slice(0, 3) });
  }
  if (has('help')) {
    const h = hotelOn(ctx.entries, day || nightOf(ctx.entries, ctx.now)) || hotelOn(ctx.entries, addDays(today, -1));
    return R('help', h ? `Don't worry. Your hotel is ${h.title}. Show it to a taxi driver, or copy the name and address into a taxi app.` : `Don't worry. The emergency numbers are below.`, { help: true, hotel: h });
  }
  if (has('timenow')) {
    const pl = TZ_PLACE[ctx.tz]; return R('timenow', `It is ${t12(pad(Math.floor(ctx.now.min / 60)) + ':' + pad(ctx.now.min % 60))}${pl ? ' in ' + pl : ''} now, ${dLong(today)}.`);
  }
  if (has('home')) {
    const fl = (ctx.entries || []).filter(e => e && !e.hidden && e.kind === 'flight' && isDate(e.date)).sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
    const last = fl[fl.length - 1];
    if (!last) return R('home', `No flight home has been added yet. Please ask ${org}.`);
    const x = { ...eventsOn([last], last.date)[0], day: last.date };
    return R('home', `The flight home is ${dayWords(last.date, today)}: ${describe(x)}`, { cards: [x] });
  }
  if (has('wake')) {
    const d = day || autoDay(x => x.kind === 'wake');
    const w = on(d, x => x.kind === 'wake');
    const first = on(d, x => x.kind !== 'wake' && x.kind !== 'note' && (x.time || x.meetTime));
    if (w.length) return R('wake', `Wake up at ${t12(w[0].time)} ${dayWords(d, today)}.`, { cards: [w[0], ...first.slice(0, 2)], say: first[0] ? ['Then: ' + describe(first[0])] : [] });
    if (first.length) return R('wake', `No wake-up time has been set for ${dayWords(d, today)}. The first plan is ${describe(first[0])}`, { cards: first.slice(0, 3) });
    return R('wake', nothing(d));
  }
  if (has('meal')) {
    const which = Object.keys(MEALS).find(k => MEALS[k][0].test(s));
    const isIt = x => {
      if (x.kind !== 'meal') return false; if (!which) return true;
      const t = x.title.toLowerCase(); if (MEALS[which][0].test(t)) return true;
      if (Object.values(MEALS).some(m => m[0].test(t))) return false;
      const m = toMin(x.time); return m != null && m >= MEALS[which][1] && m < MEALS[which][2];
    };
    const d = day || autoDay(isIt);
    const ms = on(d, isIt);
    const nm = which || 'meal';
    if (!ms.length) {
      const any = on(d, x => x.kind === 'meal');
      const bh = which === 'breakfast' ? hotelOn(ctx.entries, addDays(d, -1)) : null;
      if (bh && hasBreakfast(bh)) return R('meal', `Breakfast ${dayWords(d, today)} is included at ${bh.title}. No time has been set, so ask the hotel what time it starts.`, { hotel: bh });
      return R('meal', `No ${which ? which + ' time' : 'meals'} added ${day || any.length ? 'for ' + dayWords(d, today) : 'yet'}. Please ask ${org}.`, { cards: any.slice(0, 3) });
    }
    if (ms.length === 1 || which) return R('meal', `${cap(which ? nm : ms[0].title)} ${dayWords(d, today)}: ${describe(ms[0])}`, { cards: ms });
    return R('meal', `Meals ${dayWords(d, today)}:`, { cards: ms, say: ms.map(describe) });
  }
  if (has('checkout') || has('checkin')) {
    const out = has('checkout');
    const hs = (ctx.entries || []).filter(e => e && !e.hidden && e.kind === 'hotel').sort((a, b) => a.date.localeCompare(b.date));
    const ref = day || today;
    const h = out ? (hs.find(x => x.until === ref) || (day ? null : hs.find(x => x.until && x.until >= ref)))
      : (hs.find(x => x.date === ref) || (day ? null : hs.find(x => x.date >= ref)));
    if (!h) return R('hotel', `No hotel ${out ? 'check-out' : 'check-in'} ${day ? dayWords(day, today) : 'coming up'}.`, { hotel: hotelOn(ctx.entries, ref) });
    const d = out ? h.until : h.date, i = out ? checkOutInfo(ctx.entries, h) : checkInInfo(ctx.entries, h);
    return R('hotel', `${out ? 'Check out of' : 'Check in to'} ${h.title} ${dayWords(d, today)}${i.text ? ' ' + i.text : ''}.${i.limit ? ' ' + i.limit + '.' : ''}`, { hotel: h, night: out ? addDays(h.until, -1) : h.date });
  }
  if (has('flight')) {
    let fl = day ? on(day, x => x.kind === 'flight') : upcoming(ctx.entries, ctx.now, days, x => x.kind === 'flight', titles.length ? 20 : 2);
    if (titles.length) { const f2 = fl.filter(x => titles.some(e => e.id === x.id)); if (f2.length) fl = f2; }
    fl = fl.slice(0, 2);
    if (!fl.length) return R('flight', day ? `No flight ${dayWords(day, today)}.` : `No more flights in the plan.`, { cards: day ? [] : upcoming(ctx.entries, ctx.now, days, x => x.kind === 'flight', 1) });
    const x = fl[0];
    let extra = []; if (x.e?.fromTerminal) extra.push(`Terminal ${x.e.fromTerminal}`); if (x.e?.seats) extra.push(`Seats ${x.e.seats}`);
    return R('flight', `The flight is ${dayWords(x.day, today)}: ${describe(x)}${extra.length ? ' ' + extra.join('. ') + '.' : ''}`, { cards: fl });
  }
  if (has('transport')) {
    const f = x => x.kind === 'transport' || (x.kind === 'flight' && x.sub !== 'arr');
    let tr = day ? on(day, f) : upcoming(ctx.entries, ctx.now, days, f, titles.length ? 30 : 3);
    if (titles.length) {
      const t2 = tr.filter(x => titles.some(e => e.id === x.id));
      if (t2.length) tr = t2;
      else {
        tr = tr.slice(0, 3);
        // "How do we get to Disney?" → the trains/cars on Disney's day, before it starts, plus Disney itself.
        const tgt = titles.filter(e => e.kind !== 'transport' && isDate(e.date)).sort((a, b) => a.date.localeCompare(b.date)).find(e => !day || e.date === day);
        if (tgt) {
          const te = on(tgt.date, x => x.id === tgt.id)[0];
          const legs = on(tgt.date, f).filter(x => !te || !te.time || !x.time || x.time <= te.time);
          if (te) return R('transport', legs.length ? `${cap(dayWords(tgt.date, today))}: ${describe(legs[0])} Then ${describe(te)}` : `No train or car is listed for ${te.title}. ${cap(dayWords(tgt.date, today))}: ${describe(te)}`, { cards: [...legs, te] });
        }
      }
    }
    if (!tr.length) {
      const nx = upcoming(ctx.entries, { date: day ? addDays(day, 1) : today, min: 0 }, days, f, 1);
      return R('transport', `No train, bus or car trip is planned ${day ? dayWords(day, today) : 'from now'}.${nx[0] ? ` The next one is ${dayWords(nx[0].day, today)}: ${describe(nx[0])}` : ''}`, { cards: nx });
    }
    const x = tr[0];
    return R('transport', `${cap(dayWords(x.day, today))}: ${describe(x)}`, { cards: tr, say: tr.slice(1).map(describe) });
  }
  if (has('hotel')) {
    // After midnight, "tonight" is still the hotel we're sleeping in now.
    const d = day && day !== today ? day : nightOf(ctx.entries, ctx.now);
    const h = hotelOn(ctx.entries, d);
    if (!h) return R('hotel', `No hotel is listed for the night of ${dShort(d)}. Please ask ${org}.`);
    const n = diffDays(nightOf(ctx.entries, ctx.now), d);
    const when = n === 0 ? 'Tonight' : n === 1 ? 'Tomorrow night' : `On the night of ${dShort(d)}`;
    const si = stayInfo(ctx.entries, h, d, today).filter(l => l.k !== 'until');
    return R('hotel', `${when} we stay at ${h.title}.${si.map(l => ' ' + (l.k === 'bf' ? 'Breakfast is included' : l.text) + '.').join('')}`, { hotel: h, night: d, say: h.address ? ['Address: ' + h.address + '.'] : [] });
  }
  // From here on, a named place/activity wins over generic words like "leave" or "plan".
  const titleAns = () => {
    const ht = titles.every(e => e.kind === 'hotel') && titles.slice().sort((a, b) => a.date.localeCompare(b.date)).find(e => (e.until || e.date) >= today);
    if (ht) { const i = checkInInfo(ctx.entries, ht), o = checkOutInfo(ctx.entries, ht); return R('hotel', `We stay at ${ht.title} from ${dShort(ht.date)}${isDate(ht.until) ? ' to ' + dShort(ht.until) : ''}.${i.text ? ' Check in ' + i.text + '.' : ''}${o?.text ? ' Check out ' + o.text + '.' : ''}`, { hotel: ht, night: ht.date }); }
    const xs = []; for (const e of titles) for (const d of days) for (const x of eventsOn([e], d)) xs.push({ ...x, day: d });
    xs.sort((a, b) => (a.day + (a.time || '')).localeCompare(b.day + (b.time || '')));
    const pick = day ? xs.filter(x => x.day === day) : (xs.filter(x => x.day > today || (x.day === today && (toMin(x.time) ?? 1440) >= ctx.now.min)).length ? xs.filter(x => x.day > today || (x.day === today && (toMin(x.time) ?? 1440) >= ctx.now.min)) : xs);
    const ys = (pick.length ? pick : xs).slice(0, 3);
    if (!ys.length) return null;
    return R('title', `${cap(dayWords(ys[0].day, today))}: ${describe(ys[0])}`, { cards: ys });
  };
  if (has('meet')) {
    if (titles.length) { const r = titleAns(); if (r) return r; }
    const f = x => !!(x.meet || x.meetTime);
    const ms = day ? on(day, f) : upcoming(ctx.entries, ctx.now, days, f, 2);
    if (!ms.length) return R('meet', `No meeting point has been set ${day ? dayWords(day, today) : 'yet'}. Please ask ${org}.`);
    const x = ms[0];
    return R('meet', `Meet${x.meet ? ' at ' + x.meet : ''}${x.meetTime ? ' at ' + t12(x.meetTime) : ''} ${dayWords(x.day, today)}, for ${x.title}.`, { cards: ms });
  }
  if (has('bring')) {
    const f = x => !!x.bring;
    let bs = day ? on(day, f) : upcoming(ctx.entries, ctx.now, days, f, titles.length ? 30 : 3);
    if (titles.length) { const b2 = bs.filter(x => titles.some(e => e.id === x.id)); bs = b2.length ? b2 : bs.slice(0, 3); }
    if (!bs.length) return R('bring', `Nothing special to bring ${day ? dayWords(day, today) : 'for the next plans'}. Remember your passport and phone.`);
    return R('bring', `For ${bs[0].title} ${dayWords(bs[0].day, today)}, bring: ${bs[0].bring}.`, { cards: bs });
  }
  const dayPlan = d => {
    const xs = on(d, () => true); const h = hotelOn(ctx.entries, d);
    if (!xs.length) return R('plan', nothing(d), { hotel: h });
    return R('plan', `${cap(dayWords(d, today))} there ${xs.length === 1 ? 'is 1 plan' : 'are ' + xs.length + ' plans'}.`, { cards: xs, hotel: h, say: xs.map(describe) });
  };
  if (day && has('plan') && !has('next') && !has('leave')) return dayPlan(day);
  if (titles.length) { const r = titleAns(); if (r) return r; }
  if (has('leave')) {
    const f = x => ['activity', 'transport', 'flight', 'meet'].includes(x.kind) && x.sub !== 'arr' && (x.time || x.meetTime);
    const d = day || autoDay(f);
    const xs = on(d, f).sort((a, b) => (toMin(a.meetTime) ?? toMin(a.time)) - (toMin(b.meetTime) ?? toMin(b.time)));
    if (!xs.length) return R('leave', `No outing is planned ${dayWords(d, today)}.`, { cards: on(d, () => true).slice(0, 3) });
    const x = xs[0]; const tm = x.meetTime || x.time;
    return R('leave', `${cap(dayWords(d, today))} we leave at ${t12(tm)}${x.meet ? ', meeting at ' + x.meet : ''}, for ${x.title}.`, { cards: xs.slice(0, 3) });
  }
  if (has('next') && (!day || day === today)) {
    if (after) return R('next', `The trip has ended. Welcome home!`);
    if (before) {
      const first = upcoming(ctx.entries, { date: days[0], min: 0 }, days, () => true, 2);
      return R('next', `The trip starts ${dayWords(days[0], today)}.${first[0] ? ' First: ' + describe(first[0]) : ''}`, { cards: first });
    }
    const cur = happeningNow(ctx.entries, ctx.now).map(x => ({ ...x, day: today, now: true }));
    const nx = upcoming(ctx.entries, ctx.now, days, x => !cur.some(c => c.key === x.key) && x.kind !== 'wake' && x.kind !== 'note', 3);
    if (!nx.length && !cur.length) return R('next', `Nothing else is planned. Rest well!`, { hotel: hotelOn(ctx.entries, today) });
    const lead = nx[0];
    const head = (cur.length ? `Now: ${cur[0].title}${cur[0].endTime ? ' until ' + t12(cur[0].endTime) : ''}. ` : '')
      + (lead ? `Next, ${dayWords(lead.day, today)}: ${describe(lead)}` : '');
    const tonight = lead && lead.day !== today ? hotelOn(ctx.entries, today) : null;
    return R('next', head.trim(), { cards: [...cur, ...nx], hotel: tonight });
  }
  if (has('plan') || has('next') || day) return dayPlan(day || today);
  // Didn't understand: show what's next so the answer is still useful.
  const nx = upcoming(ctx.entries, ctx.now, days, () => true, 2);
  return R('unknown', `Sorry, I didn't understand. Try a button below, or ask like "What time is breakfast tomorrow?"`, { cards: nx, unknown: true });
}

// The quick-question buttons (big, for tapping instead of typing).
export const QUICK = [
  ['What’s next?', 'what is next'], ['Wake-up time tomorrow', 'what time must i wake up tomorrow'], ['Breakfast tomorrow', 'what time is breakfast tomorrow'],
  ['Today’s plan', 'what is the plan today'], ['Tomorrow’s plan', 'what is the plan tomorrow'], ['Train / bus / car', 'when is the next train'],
  ['Hotel tonight', 'which hotel tonight'], ['When do we leave tomorrow?', 'what time do we leave tomorrow'], ['Flight home', 'when is our flight home'],
  ['Show my tickets', 'show my tickets'], ['Arrival cards', 'which arrival cards do we fill in'], ['I’m lost / need help', 'help i am lost']
];

// ---- calendar file (.ics) so people get phone reminders without any server ----
export function icsFor(entries, days, tz, tripName, today = '', only = '') {
  const esc = v => String(v || '').replace(/[\\;,]/g, m => '\\' + m).replace(/\n/g, '\\n');
  const L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Trip Wise//EN', 'CALSCALE:GREGORIAN', 'X-WR-CALNAME:' + esc(tripName || 'Trip')];
  const stamp = new Date().toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z';
  // Hotels: only a check-out reminder, and only when the hotel's time is what matters (not a flight that leaves before it).
  const cal = d => eventsOn(entries, d).filter(x => x.kind !== 'hotel' || (x.sub === 'out' && !checkOutInfo(entries, x.e)?.early));
  // Arrival cards: an alert at 10 am on the day each form opens (or tomorrow, if it's open already).
  for (const a of arrivalCards(entries)) {
    let d = a.paper ? addDays(a.date, -1) : a.remind; let at = '100000';
    if (d === a.remind && a.opensAt > '10:00') { if (a.opensAt <= '21:00') at = a.opensAt.replace(':', '') + '00'; else d = addDays(d, 1); }
    if (today && d <= today) { d = addDays(today, 1); at = '100000'; } if (d > a.date) continue; if (d === a.date && a.time && toMin(a.time) < 600) at = '000500'; const sum = a.paper ? `${a.name}: paper arrival card` : `Fill in: ${a.form}`;
    L.push('BEGIN:VEVENT', `UID:card-${a.key}@tripwise`, 'DTSTAMP:' + stamp, `DTSTART;TZID=${tz}:${d.replace(/-/g, '')}T${at}`, 'DURATION:PT15M', 'SUMMARY:' + esc(sum),
      'DESCRIPTION:' + esc([a.paper || `Fill it in ${cardWhen(a)}.`, a.who, a.flights.length ? 'Flight: ' + a.flights.join(', ') : '', a.hotel ? 'First hotel: ' + [a.hotel.title, a.hotel.address].filter(Boolean).join(', ') : '', a.paper ? '' : 'Official site: ' + a.url].filter(Boolean).join('\n')),
      ...(a.paper ? [] : ['URL:' + a.url]), 'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + esc(sum), 'TRIGGER:PT0M', 'END:VALARM', 'END:VEVENT');
  }
  if (only !== 'cards') for (const d of days) for (const x of cal(d)) {
    const tm = x.time; if (!isTime(tm)) continue;
    const st = d.replace(/-/g, '') + 'T' + tm.replace(':', '') + '00';
    let en = isTime(x.endTime) && x.endTime > tm ? d.replace(/-/g, '') + 'T' + x.endTime.replace(':', '') + '00' : null;
    if (!en) { const m = toMin(tm) + 30; en = m < 1440 ? d.replace(/-/g, '') + 'T' + pad(Math.floor(m / 60)) + pad(m % 60) + '00' : d.replace(/-/g, '') + 'T235900'; }
    const alarm = x.kind === 'wake' ? 0 : 30;
    const desc = [x.meet || x.meetTime ? `Meet${x.meet ? ' at ' + x.meet : ''}${x.meetTime ? ' at ' + t12(x.meetTime) : ''}` : '', x.bring ? 'Bring: ' + x.bring : '', x.notes].filter(Boolean).join('\n');
    L.push('BEGIN:VEVENT', 'UID:' + esc(x.key) + '-' + d + '@tripwise', 'DTSTAMP:' + stamp, `DTSTART;TZID=${tz}:${st}`, `DTEND;TZID=${tz}:${en}`, 'SUMMARY:' + esc(x.title));
    if (where(x)) L.push('LOCATION:' + esc(where(x))); if (desc) L.push('DESCRIPTION:' + esc(desc));
    L.push('BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + esc(x.title), `TRIGGER:-PT${alarm}M`, 'END:VALARM', 'END:VEVENT');
  }
  L.push('END:VCALENDAR');
  return L.join('\r\n');
}


// ===================== arrival cards =====================
// Government arrival forms, worked out from the flights in the plan. Checked 16 Dec 2026 against the official sites and notices.
// opens: how many days before landing the form accepts you (Japan has no limit, so it's shown a week before).
export const ARRIVAL = {
  CN: { name: 'China', form: 'China arrival card', url: 'https://s.nia.gov.cn/ArrivalCardFillingPC/entry-registation-home', opens: 3, hours: true, who: 'Everyone entering on a foreign passport.', tip: 'Save the QR code it gives you.' },
  JP: { name: 'Japan', form: 'Visit Japan Web', url: 'https://www.vjw.digital.go.jp/main/#/vjwplo001', opens: 7, who: 'Covers immigration and customs. It’s optional, but faster than paper forms at the airport.', tip: 'Finish it before you fly and save the QR code.' },
  KR: { name: 'Korea', form: 'Korea e-Arrival card', url: 'https://www.e-arrivalcard.go.kr/', opens: 3, who: 'Not needed if you have a valid K-ETA.', tip: 'Keep the confirmation on your phone.',
    paper: { until: '2027-01-06', text: 'The online form is closed for maintenance until about 6 Jan 2027. Fill in the paper card on the plane or at the airport instead.' } },
  SG: { name: 'Singapore', form: 'SG Arrival Card', url: 'https://eservices.ica.gov.sg/arrivalcard/sgac', opens: 2, who: 'Everyone landing in Singapore, including Singaporeans coming home.', tip: 'It’s free.' }
};
// Each time the group enters a country with a form: when they land, when to fill it in, and what to have ready.
export function arrivalCards(entries) {
  const legs = [];
  for (const e of entries || []) {
    if (!e || e.hidden || !isDate(e.date) || !(e.kind === 'flight' || e.kind === 'transport')) continue;
    const to = stopCountry(e.to), from = stopCountry(e.from); if (!ARRIVAL[to] || to === from) continue;
    if (e.kind === 'transport' && !from) continue; // trains and ferries only count when both ends are known
    const time = e.kind === 'flight' ? e.arrTime : e.endTime; let date = isDate(e.arrDate) ? e.arrDate : e.date;
    if (!isDate(e.arrDate) && isTime(time) && isTime(e.time) && time < e.time) date = addDays(date, 1);
    legs.push({ c: to, date, time: isTime(time) ? time : '', e });
  }
  legs.sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
  const out = [];
  for (const l of legs) {
    const no = l.e.flightNo || ''; const was = out.find(o => o.c === l.c && o.date === l.date);
    if (was) { if (no && !was.flights.includes(no)) was.flights.push(no); continue; } // two groups landing the same day
    const a = ARRIVAL[l.c]; const paper = a.paper && l.date <= a.paper.until ? a.paper.text : '';
    // The first night: either that date, or the night before if we land after midnight.
    const near = h => stopCountry([h.title, h.address, h.localAddress, h.city].join(' ')) === l.c;
    const hotels = (entries || []).filter(h => h && !h.hidden && h.kind === 'hotel' && isDate(h.date));
    const hotel = hotels.find(h => [l.date, addDays(l.date, -1)].includes(h.date) && near(h)) || null;
    const stays = hotels.some(h => near(h) && h.date <= addDays(l.date, 1) && (h.until || h.date) >= l.date);
    const next = legs.find(x => (x.date + x.time) > (l.date + l.time) && stopCountry(x.e.from) === l.c && diffDays(l.date, x.e.date) <= 1);
    out.push({ key: l.c + '-' + l.date, c: l.c, ...a, paper, date: l.date, time: l.time, remind: addDays(l.date, -a.opens), opensAt: a.hours && isTime(l.time) ? l.time : '', flights: no ? [no] : [], hotel: l.c === 'SG' ? null : hotel, transit: !!next && !stays && l.c !== 'SG' });
  }
  return out;
}
// The ones to show now: from the day the form opens until a couple of hours after landing.
export const cardsDue = (entries, now) => arrivalCards(entries).filter(a => now.date >= a.remind && diffDays(now.date, a.date) * 1440 + (a.time ? toMin(a.time) : 1380) + 120 > now.min);
// Is the form taking answers yet? (China: from 72 hours before landing, so it opens at the landing time, 3 days earlier.)
export const cardOpen = (a, now) => now.date > a.remind || (now.date === a.remind && (!a.opensAt || now.min >= toMin(a.opensAt)));
// One line for the calendar, the Ask answer and the plan overview.
export const cardWhen = (a, now) => now && !a.paper && a.c !== 'JP' && cardOpen(a, now) ? `now (you land on ${dShort(a.date)}${a.time ? ' at ' + t12(a.time) : ''})` : a.paper ? `on the plane or when you land on ${dShort(a.date)}` : a.c === 'JP' ? `any time before you fly (you land on ${dShort(a.date)})` : `from ${dShort(a.remind)} (you land on ${dShort(a.date)}${a.time ? ' at ' + t12(a.time) : ''})`;

// ===================== planning chat (organisers) =====================
// Understands plain instructions such as "move breakfast tomorrow to 9am, as the travel time to the train takes one hour",
// "push dinner back 30 minutes", "cancel lunch on 24 Dec", "add lunch at 1pm tomorrow at Ichiran", "meet at 8:30 for DisneySea".
// It never changes anything itself: it returns a proposal (before → after, clashes, checks) for the organiser to confirm.
const NUMW = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, ten: 10, fifteen: 15, twenty: 20, thirty: 30, forty: 40, 'forty-five': 45, fortyfive: 45, ninety: 90 };
const MONRX = '(?:jan|feb|mar|apr|may|jun|jul|aug|sept?|oct|nov|dec)[a-z]*';
const hm = m => pad(Math.floor(((m % 1440) + 1440) % 1440 / 60)) + ':' + pad(((m % 60) + 60) % 60);
// Minutes in a phrase like "one hour", "30 mins", "1.5 hours", "half an hour", "an hour and a half".
export function parseDur(s) {
  if (/\bhalf an? hour\b/.test(s)) return 30;
  if (/\b(an?|one) hour and a half\b|\b(one and a half|1\.5) ?(hours?|hrs?|h)\b/.test(s)) return 90;
  const m = s.match(/\b(\d+(?:\.\d+)?|an?|one|two|three|four|five|six|ten|fifteen|twenty|thirty|forty|forty-five|ninety)\s*(hours?|hrs?|h|minutes?|mins?|m)\b/);
  if (!m) return null; const n = /^\d/.test(m[1]) ? parseFloat(m[1]) : NUMW[m[1]]; if (!n) return null;
  return Math.round(/^h/.test(m[2]) ? n * 60 : n);
}
// A clock time in the text ("9am", "9:30pm", "21:00", "noon", or "to 9"), as HH:MM. `near` picks am/pm for bare hours.
export function parseClock(s, near) {
  s = s.replace(new RegExp(`\\b\\d{1,2}(?:st|nd|rd|th)?(?: of)? ${MONRX}\\b|\\b${MONRX} \\d{1,2}(?:st|nd|rd|th)?\\b|\\b\\d{1,2}/\\d{1,2}\\b|\\bday \\d{1,2}\\b`, 'g'), ' ');
  let m;
  if ((m = s.match(/\b(\d{1,2})(?:[:.](\d{2}))?\s*(am|pm|a\.m\.?|p\.m\.?)(?![a-z])/))) {
    let h = +m[1] % 12; if (/^p/.test(m[3])) h += 12; const mi = +(m[2] || 0); if (h > 23 || mi > 59) return null; return pad(h) + ':' + pad(mi);
  }
  if (/\b(noon|midday)\b/.test(s)) return '12:00';
  if (/\bmidnight\b/.test(s)) return '00:00';
  const amb = (h, mi) => {
    if (h > 12 || h === 0) return pad(h % 24) + ':' + pad(mi);
    const a = (h % 12) * 60 + mi, p = a + 720; const n = toMin(near);
    if (n != null) return hm(Math.abs(a - n) <= Math.abs(p - n) ? a : p);
    return hm(h >= 7 && h <= 11 ? a : h === 12 ? 720 + mi : p);
  };
  if ((m = s.match(/\b([01]?\d|2[0-3])[:.]([0-5]\d)\b/))) return amb(+m[1], +m[2]);
  if ((m = s.match(/\b(?:to|at|for|by|from)\s+(\d{1,2})\b(?!\s*(?:min|mins|minutes?|hours?|hrs?|h\b|people|pax|st\b|nd\b|rd\b|th\b|\/|[.:]\d))/))) { const h = +m[1]; if (h <= 24) return amb(h % 24, 0); }
  return null;
}
// "+30" for "30 minutes later / push back 30 mins / delay by half an hour", "-60" for "an hour earlier / bring forward 1h".
export function parseShift(s) {
  const d = parseDur(s); if (d == null) return null;
  if (/\b(earlier|forward|sooner|before|advance|bring (it )?forward|move up)\b/.test(s)) return -d;
  if (/\b(later|back|delay|delayed|postpone|push(ed)?|after)\b/.test(s)) return d;
  return null;
}
const DUR = { meal: 60, activity: 60, free: 60, meet: 15, transport: 0, flight: 0, wake: 0, note: 0, hotel: 0 };
const CMD_STOP = new Set(('move moved change changed shift reschedule set make push pushed back forward delay delayed postpone earlier later sooner cancel cancelled delete remove skip drop scrap add new create schedule put '
  + 'min mins minute minutes hour hours hr hrs until till end ends finish instead please pls can could you also the to for from by on at in into of and a an it its time timing ok okay '
  + 'meet meeting gather assemble everyone group lobby').split(' '));
const KIND_HINT = [
  [/\b(breakfast|brekkie)\b/, x => x.kind === 'meal' && (/breakfast/i.test(x.title) || (toMin(x.time) ?? 0) < 660)],
  [/\b(lunch|brunch)\b/, x => x.kind === 'meal' && (/lunch|brunch/i.test(x.title) || ((toMin(x.time) ?? 0) >= 660 && (toMin(x.time) ?? 0) < 900))],
  [/\b(dinner|supper)\b/, x => x.kind === 'meal' && (/dinner|supper/i.test(x.title) || (toMin(x.time) ?? 0) >= 960)],
  [/\b(wake|wakeup|wake-up|alarm)\b/, x => x.kind === 'wake'],
  [/\b(train|bus|coach|taxi|car|transport|shinkansen|subway|metro|ferry|shuttle|transfer)\b/, x => x.kind === 'transport'],
  [/\b(flight|plane)\b/, x => x.kind === 'flight' && x.sub !== 'arr'],
  [/\bcheck[\s-]?out\b/, x => x.kind === 'hotel' && x.sub === 'out'],
  [/\bcheck[\s-]?in\b/, x => x.kind === 'hotel' && x.sub === 'in'],
  [/\b(notice|reminder)\b/, x => x.kind === 'note'],
  [/\bfree time\b/, x => x.kind === 'free']
];
function cmdWords(s) { return s.split(/[^a-z0-9']+/).filter(w => w.length >= 3 && !STOP.has(w) && !CMD_STOP.has(w) && !/^\d/.test(w) && !/^(am|pm)$/.test(w)); }
function scoreEv(x, ws, hints) {
  const hay = [x.title, x.place, x.from, x.to].join(' ').toLowerCase().split(/[^a-z0-9']+/).filter(Boolean);
  let sc = 0; for (const w of ws) if (hay.some(h => h === w || (w.length >= 4 && (h.startsWith(w) || (w.startsWith(h) && h.length >= 4))))) sc += 2;
  for (const [rx, f] of hints) if (f(x)) sc += 3;
  return sc;
}
// Finds which plan item the instruction is about. Returns the best matches (one day; several only if it's a tie).
function findTarget(s, ctx, day, days, extra = {}) {
  const ws = cmdWords(s); const hints = KIND_HINT.filter(([rx]) => rx.test(s));
  if (!ws.length && !hints.length && !extra.oldT) return [];
  const scan = day ? [day] : days.filter(d => d >= ctx.now.date);
  const all = [];
  for (const d of scan) {
    let xs = eventsOn(ctx.entries, d).map(x => ({ ...x, day: d }));
    if (!day && d === ctx.now.date) xs = xs.filter(x => (toMin(x.time) ?? 1440) >= ctx.now.min);
    for (const x of xs) {
      let sc = scoreEv(x, ws, hints); if (sc <= 0 && !extra.oldT) continue;
      if (extra.oldT && (x.time === extra.oldT || x.meetTime === extra.oldT)) sc += 4;
      if (extra.st) { if (sameish(x.from, extra.st.a)) sc += 3; if (sameish(x.to, extra.st.b)) sc += 3; }
      if (extra.place && sameish(x.place, extra.place)) sc += 2;
      if (sc > 0 && (scoreEv(x, ws, hints) > 0 || sc >= 4 && ws.length + hints.length === 0)) all.push({ x, sc });
    }
  }
  if (!all.length) return [];
  // Best match overall; if it happens on several days, the soonest one.
  const best = Math.max(...all.map(o => o.sc)); const top = all.filter(o => o.sc === best);
  const d0 = top[0].x.day; return top.filter(o => o.x.day === d0).map(o => o.x);
}
function reasonSplit(text) {
  const m = /\b(as|because|since|cos|coz|cause|so that|due to)\b/i.exec(text);
  if (!m || m.index < 4) return { main: text, reason: '' };
  let r = text.slice(m.index + m[0].length).trim().replace(/^[,:\s]+/, '').replace(/[.\s]+$/, '');
  return { main: text.slice(0, m.index), reason: r ? r[0].toUpperCase() + r.slice(1) + '.' : '' };
}
function rangeOf(x) {
  const a = toMin(x.time); if (a == null) return null;
  const b = toMin(x.endTime); return { a, b: b != null && b > a ? b : a + (DUR[x.kind] ?? 0), assumed: !(b != null && b > a) && (DUR[x.kind] ?? 0) > 0 };
}
const label = x => `${x.title}${x.time ? ' (' + t12(x.time) + ')' : ''}`;
// Checks a new time against everything else that day; returns lines starting with ✓ or ⚠.
function checkDay(ctx, day, id, kind, start, end, reason, field, title) {
  const out = []; const others = eventsOn(ctx.entries, day).filter(x => x.id !== id && x.kind !== 'note');
  if (field === 'meetTime') return out;
  const s = toMin(start); if (s == null) return out;
  const dur = end ? toMin(end) - s : DUR[kind] ?? 0; const e = s + Math.max(dur, 0);
  const assumed = !end && (DUR[kind] ?? 0) > 0;
  const clashes = [];
  for (const o of others) {
    if (o.kind === 'wake') { if (kind !== 'wake' && toMin(o.time) > s) out.push(`⚠ Wake-up is at ${t12(o.time)}, after this starts at ${t12(start)}.`); continue; }
    if (o.kind === 'hotel') { const h = toMin(o.time); if (o.sub === 'out' && h != null && h > s && h < e) out.push(`⚠ Hotel check-out is at ${t12(o.time)}, before this ends (${t12(hm(e))}).`); continue; }
    const r = rangeOf(o); if (!r) continue;
    const hit = e > s ? (s < Math.max(r.b, r.a + 1) && r.a < e) : (s >= r.a && s < Math.max(r.b, r.a + 1));
    if (hit) clashes.push(o);
    const mt = toMin(o.meetTime); if (mt != null && mt >= s && mt < e && !hit) out.push(`⚠ The meet-up for ${o.title} (${t12(o.meetTime)}) is during this.`);
  }
  for (const c of clashes) out.push(`⚠ Clashes with ${label(c)}${c.endTime ? ' until ' + t12(c.endTime) : ''}.`);
  // Travel time in the reason, e.g. "the travel time to the train takes one hour".
  const travel = reason ? parseDur(reason.toLowerCase()) : null;
  if (travel != null) {
    const rs = norm(reason);
    const hints = KIND_HINT.filter(([rx]) => rx.test(rs)); const ws = cmdWords(rs);
    const later = others.filter(o => o.kind !== 'wake' && (toMin(o.meetTime) ?? toMin(o.time) ?? -1) >= s).map(o => ({ o, sc: scoreEv(o, ws, hints) })).filter(z => z.sc > 0).sort((a, b) => b.sc - a.sc || (toMin(a.o.time) - toMin(b.o.time)));
    const t = later[0]?.o;
    if (t) {
      const need = toMin(t.meetTime) ?? toMin(t.time); const ready = e + travel; const slack = need - ready;
      const what = t.meetTime ? `the ${t.title} meet-up at ${t12(t.meetTime)}` : `${t.title} at ${t12(t.time)}`;
      out.push(slack >= 0
        ? `✓ ${title || 'This'} ends ${t12(hm(e))}${assumed ? ' (assuming ' + dur + ' min)' : ''}. Plus ${travel} min travel = ${t12(hm(ready))}, in time for ${what}${slack ? ` with ${slack} min to spare` : ''}.`
        : `⚠ ${title || 'This'} ends ${t12(hm(e))}${assumed ? ' (assuming ' + dur + ' min)' : ''}. Plus ${travel} min travel = ${t12(hm(ready))}, which is ${-slack} min late for ${what}.`);
    }
  }
  if (!clashes.length && !out.some(l => l.startsWith('⚠'))) out.unshift(`✓ No clash with anything else on ${dShort(day)}.`);
  return out;
}
// "from 10am to 9am", "from 3pm to 2.54 pm", "10:00 → 9:00": the old time (to find the item) and the new time.
const TOK = '(\\d{1,2}(?:[:.]\\d{2})?\\s*(?:am|pm|a\\.m\\.?|p\\.m\\.?)?|noon|midday|midnight)';
function fromTo(s) {
  const m = s.match(new RegExp(`\\bfrom\\s+${TOK}\\s+(?:to|till|until|->|→)\\s+${TOK}(?![a-z0-9])`)) || s.match(new RegExp(`\\b${TOK}\\s*(?:->|→)\\s*${TOK}(?![a-z0-9])`));
  if (!m) return null;
  const a = parseClock('at ' + m[1]); const b = a && parseClock('at ' + m[2], a);
  return a && b ? { fromT: a, toT: b, rest: s.replace(m[0], ' ') } : null;
}
// "from Shanghai to Shenyang" (stations/places, not times).
function stations(s) {
  const m = s.match(/\bfrom\s+(?!\d)([a-zÀ-￿][a-zÀ-￿ .'-]*?)\s+to\s+(?!\d)([a-zÀ-￿][a-zÀ-￿ .'-]*?)(?=\s+(?:on|at|tomorrow|today|tonight|from|to|by|for|instead|please|tmr|tmrw)\b|[,.]|$)/);
  return m ? { a: m[1].trim(), b: m[2].trim(), raw: m[0] } : null;
}
// "at Hotel buffet", "in Shibuya", "location to Ichiran" (not a time, not "in the morning").
function placeIn(raw) {
  const m = raw.match(/\b(?:at|in|location(?:\s+(?:is|to))?|venue(?:\s+(?:is|to))?|place(?:\s+(?:is|to))?)\s+(?!\d|noon\b|midday\b|midnight\b|the (?:morning|afternoon|evening|night)\b|(?:morning|afternoon|evening|night)\b)([A-Za-zÀ-￿][^,]*?)(?=\s+(?:on|tomorrow|today|tonight|tmr|tmrw|at\s+\d|from|for|by|until|till|to|instead|please|as|because|since)\b|\s+\d|[,.]|$)/i);
  if (!m || /^(the )?(same|usual)\b/i.test(m[1])) return null;
  const p = m[1].trim().replace(/^the\s+/i, ''); if (!p) return null;
  return { place: (p[0].toUpperCase() + p.slice(1)).slice(0, 160), raw: m[0] };
}
const sameish = (a, b) => !!a && !!b && (a.toLowerCase().includes(b.toLowerCase()) || b.toLowerCase().includes(a.toLowerCase()));
function itemName(x) {
  const e = x.e || x;
  if (e.kind === 'hotel') return `${x.sub === 'out' ? 'check-out' : 'check-in'} at ${e.title}`;
  if (e.kind === 'transport' || e.kind === 'flight') return `${e.title}${e.from || e.to ? ` (${e.from || '?'} → ${e.to || '?'})` : ''}`;
  return `${e.title}${e.place && !e.title.toLowerCase().includes(e.place.toLowerCase()) ? ' at ' + e.place : ''}`;
}
// The main entry point for the planning chat. Always ends in a question the organiser confirms.
export function planCommand(text, ctx, forcedId) {
  const orig = String(text || '').trim(); if (!orig) return { ok: false, msg: 'Tell me what to change.' };
  const { main: mainRaw0, reason } = reasonSplit(orig);
  let s = norm(mainRaw0); const days = tripDays(ctx.entries, ctx.start, ctx.end);
  const day = parseDay(s, ctx);
  const isDel = /\b(cancel|delete|remove|skip|drop|scrap)\b/.test(s);
  const isAdd = /^(add|new|plus|create|schedule|put|include)\b/.test(s) || /\badd\b/.test(s);
  const meetish = /\b(meet|meeting|gather|assemble)\b/.test(s);
  const ft = fromTo(s); if (ft) s = ft.rest;
  const st = stations(s);
  const mainRaw = ft ? mainRaw0.replace(new RegExp(`\\bfrom\\s+${TOK}\\s+(?:to|till|until|->|→)\\s+${TOK}`, 'i'), ' ') : mainRaw0;
  const pl = placeIn(st ? mainRaw.replace(new RegExp(st.raw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i'), ' ') : mainRaw);
  const extra = { oldT: ft?.fromT, st, place: pl?.place };
  const targets = forcedId ? (() => { const xs = []; const dd = day ? [day] : days.filter(d => d >= ctx.now.date); for (const d of dd) { const x = eventsOn(ctx.entries, d).find(y => y.id === forcedId); if (x) { xs.push({ ...x, day: d }); break; } } return xs; })() : (isAdd ? [] : findTarget(s, ctx, day, days, extra));
  if (targets.length > 1) return { ok: false, msg: `I found more than one${day ? ' on ' + dShort(day) : ''}. Which one do you mean?`, choose: targets.slice(0, 6).map(x => ({ id: x.id, label: `${t12(x.time) || 'Any time'} · ${itemName(x)}${day ? '' : ' · ' + dShort(x.day)}` })) };
  const x = targets[0];

  // ---- add something new (or offer to, when it isn't in the plan) ----
  if (!x || isAdd) {
    if (isDel) return { ok: false, msg: `I couldn't find that ${day ? 'on ' + dShort(day) : 'in the coming plan'}. Use the name as it shows in the plan, e.g. “cancel Dinner on 24 Dec”.` };
    const t = ft?.toT || parseClock(s);
    if (!t) return { ok: false, msg: !isAdd ? `I couldn't find that in the plan. Try the name as it shows in the plan (e.g. “Breakfast”, or the train number), or include a time to add something new, e.g. “add lunch at 1pm tomorrow at Ichiran”.` : 'What time? e.g. “add lunch at 1pm tomorrow”.' };
    let kind = 'activity', title = '';
    const mealM = s.match(/\b(breakfast|lunch|dinner|supper|brunch)\b/);
    if (mealM) { kind = 'meal'; title = cap(mealM[1]); }
    else if (/\b(wake|wakeup|wake-up|alarm)\b/.test(s)) { kind = 'wake'; title = 'Wake up'; }
    else if (/\b(meet|meeting|gather|assemble)\b/.test(s)) { kind = 'meet'; }
    else if (/\b(train|bus|coach|taxi|car|transport|shinkansen|subway|metro|ferry|shuttle)\b/.test(s)) kind = 'transport';
    else if (/\b(free time|rest|nap)\b/.test(s)) kind = 'free';
    else if (/\b(notice|reminder|remind)\b/.test(s)) kind = 'note';
    const place = kind === 'transport' ? '' : pl?.place || '';
    if (!title) {
      let rest = mainRaw.replace(/^\s*(please\s+)?(add|new|plus|create|schedule|put|include|change|move)\b/i, '').replace(pl ? pl.raw : '', ' ').replace(st ? new RegExp(st.raw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i') : /$^/, ' ')
        .replace(/\b(tomorrow|today|tonight|tmr|tmrw|on\s+\w+(\s+\w+)?|at\s+\d[\d:.]*\s*(am|pm)?|to\s+\d[\d:.]*\s*(am|pm)?|\d{1,2}([:.]\d{2})?\s*(am|pm)|noon|midday)\b/gi, ' ').replace(/\s+/g, ' ').trim();
      title = cap(rest).slice(0, 120) || KINDS[kind].l;
    }
    const d = day || (toMin(t) > ctx.now.min ? ctx.now.date : addDays(ctx.now.date, 1));
    const entry = { kind, title, date: d, time: t, ...(place ? { place } : {}), ...(kind === 'transport' && st ? { from: cap(st.a), to: cap(st.b) } : {}) };
    const lead = isAdd ? '' : `I couldn't find ${title.toLowerCase()} ${day ? 'on ' + dShort(d) : 'in the plan'}. `;
    return { ok: true, action: 'add', day: d, entry, reason, head: `${lead}Do you want me to add ${title}${entry.from ? ` (${entry.from} → ${entry.to})` : ''} on ${dLong(d)} at ${t12(t)}${place ? ', at ' + place : ''}?`,
      before: '—', after: `${t12(t)} · ${title}${place ? ' · ' + place : ''}${entry.from ? ' · ' + entry.from + ' → ' + entry.to : ''}`, checks: checkDay(ctx, d, null, kind, t, null, reason, 'time', title) };
  }

  const e = x.e; const series = !!(KINDS[e.kind]?.repeat && isDate(e.until) && e.until > e.date);
  const nm = itemName(x);
  // ---- cancel ----
  if (isDel) {
    if (e.files?.length) return { ok: false, msg: `${e.title} has tickets attached. To delete it, open it in the plan and tap Change → Delete.` };
    if (e.src === 'sw') return { ok: false, msg: `${e.title} is a booking copied from Splitwiser. Delete it there, or open it here and tick “Hide this from the plan”.` };
    if (e.kind === 'hotel' || e.kind === 'flight') return { ok: false, msg: `To remove a ${KINDS[e.kind].l.toLowerCase()}, open it in the plan and tap Change → Delete.` };
    return { ok: true, action: 'delete', id: e.id, day: x.day, series, range: series ? `${dShort(e.date)} – ${dShort(e.until)}` : '', reason,
      head: `Do you want me to cancel ${nm}${x.time ? ' (' + t12(x.time) + ')' : ''} on ${dLong(x.day)}?`, before: `${x.time ? t12(x.time) + ' · ' : ''}${x.title}`, after: 'Cancelled', checks: [] };
  }
  // ---- change time and/or place ----
  let field = 'time';
  if (meetish && e.kind !== 'meet') field = 'meetTime';
  else if (e.kind === 'hotel') field = x.sub === 'out' ? 'endTime' : 'time';
  const base = field === 'meetTime' ? e.meetTime || '' : (field === 'endTime' ? e.endTime : e.time) || '';
  const sh = parseShift(s);
  let to = ft?.toT || parseClock(s, base || x.time);
  if (!ft && sh != null && base && !/\b(to|at)\s+\d/.test(s) && !/\d\s*(am|pm)\b/.test(s)) to = hm(toMin(base) + sh);
  // New place: if a place is named and it isn't the one already there (meeting point for meet-ups changes `meet`).
  const placeKey = field === 'meetTime' ? 'meet' : e.kind === 'transport' || e.kind === 'flight' || e.kind === 'hotel' ? null : 'place';
  const newPlace = placeKey && pl?.place && !sameish(e[placeKey], pl.place) ? pl.place : '';
  // Stations named for a train with none set yet get saved too.
  const newSt = e.kind === 'transport' && st && !e.from && !e.to ? { from: cap(st.a), to: cap(st.b) } : null;
  if (!to && !newPlace && !newSt) return { ok: false, msg: sh != null && !base ? `${e.title} has no time yet. Say the new time, e.g. “… to 9am”.` : `What would you like to change for ${nm}? e.g. “change ${e.title.toLowerCase()} from ${base ? t12(base).replace(':00', '') : '10am'} to 9am”, or a new place “… at the hotel café”.` };
  let endTo = null;
  if (to) {
    const um = s.match(/\b(?:until|till|ends? at|finish(?:es)? at)\s+(.+)$/); if (um && field === 'time' && !ft) { endTo = parseClock('at ' + um[1], e.endTime || to); if (endTo) to = parseClock(s.slice(0, um.index), base || x.time) || to; }
    if (!endTo && field === 'time' && e.endTime && e.time) endTo = hm(toMin(e.endTime) + (toMin(to) - toMin(e.time)));
  }
  const timeChange = !!to && to !== base;
  if (!timeChange && !newPlace && !newSt) return { ok: false, msg: `${cap(nm)} on ${dShort(x.day)} is already at ${t12(to || base)}${pl?.place ? ', at ' + pl.place : ''}. Nothing to change.` };
  const upd = {};
  if (timeChange) { upd[field] = to; if (field === 'time' && endTo && endTo !== e.endTime) upd.endTime = endTo; }
  if (newPlace) upd[placeKey] = newPlace;
  if (newSt) Object.assign(upd, newSt);
  // Head: a plain question naming exactly what will change.
  const when = `on ${dLong(x.day)}`;
  const pWord = field === 'meetTime' ? 'meeting point' : 'place';
  const tPart = timeChange ? (base ? `from ${t12(base)} to ${t12(to)}` : `to ${t12(to)}`) : '';
  const pPart = newPlace ? (e[placeKey] ? `from ${e[placeKey]} to ${newPlace}` : `to ${newPlace}`) : '';
  let head;
  if (field === 'meetTime') {
    head = timeChange
      ? `Do you want me to ${base ? 'change' : 'set'} the meeting time for ${nm} ${when} ${tPart}${newPlace ? (e.meet ? `, and the meeting point ${pPart}` : `, meeting at ${newPlace}`) : ''}?`
      : `Do you want me to change the meeting point for ${nm} ${when} ${pPart}?`;
  } else if (timeChange) head = `Do you want me to change ${nm} ${when} ${tPart}${newPlace ? `, and the ${pWord} ${pPart}` : ''}${newSt ? `, and set the route to ${newSt.from} → ${newSt.to}` : ''}?`;
  else if (newPlace) head = `Do you want me to change the ${pWord} for ${nm} ${when} ${pPart}${newSt ? `, and set the route to ${newSt.from} → ${newSt.to}` : ''}?`;
  else head = `Do you want me to set the route for ${nm} ${when} to ${newSt.from} → ${newSt.to}?`;
  const line = (t, en, plc, fr, tt) => `${t ? t12(t) : '—'}${en ? ' – ' + t12(en) : ''}${plc ? ' · ' + plc : ''}${newSt && (fr || tt) ? ' · ' + (fr || '?') + ' → ' + (tt || '?') : ''}`;
  const curPlace = placeKey ? e[placeKey] : '';
  const showT = field === 'time' ? null : base;
  const before = field === 'meetTime' ? `Meet ${base ? t12(base) : '—'}${e.meet ? ' at ' + e.meet : ''}` : line(base, field === 'time' ? e.endTime : '', curPlace, e.from, e.to);
  const after = field === 'meetTime' ? `Meet ${t12(to || base) || '—'}${(upd.meet || e.meet) ? ' at ' + (upd.meet || e.meet) : ''}` : line(to || base, field === 'time' ? (upd.endTime || e.endTime) : '', upd[placeKey] || curPlace, upd.from || e.from, upd.to || e.to);
  const checks = timeChange ? checkDay(ctx, x.day, e.id, e.kind, to, field === 'time' ? (upd.endTime || e.endTime || null) : null, reason, field, e.title) : [];
  if (ft && ft.fromT !== base) checks.unshift(`ℹ The plan had it at ${base ? t12(base) : 'no set time'}, not ${t12(ft.fromT)}.`);
  if (field === 'meetTime' && timeChange && x.time && toMin(to) > toMin(x.time)) checks.push(`⚠ The meeting time is after ${e.title} starts (${t12(x.time)}).`);
  const own = e.src === 'sw' ? Object.keys(upd).filter(k => ['time', 'endTime', 'from', 'to', 'place'].includes(k)) : [];
  if (own.length) checks.push(`ℹ This booking came from Splitwiser${timeChange && field !== 'meetTime' && base ? `, which says ${t12(base)}` : ''}. Trip Wise will show your change to everyone and keep it, even if Splitwiser is edited later.`);
  return { ok: true, action: 'move', id: e.id, day: x.day, field, upd, own, series, range: series ? `${dShort(e.date)} – ${dShort(e.until)}` : '', reason, head, before, after, checks };
}
export const PLAN_EXAMPLES = ['Change breakfast tomorrow from 10am to 9am', 'Push dinner tonight back 30 minutes', 'Meet at 8:30am for DisneySea', 'Cancel lunch on 24 Dec', 'Add lunch at 1pm tomorrow at Ichiran', 'Change train from 3pm to 2.54pm from Shanghai to Shenyang'];


// ===================== countries, maps and emergency numbers =====================
const KW = {
  KR: /\b(korea|seoul|jeju|seogwipo|busan|incheon|gimpo|gangnam|myeongdong|hongdae|insadong|andeok|aewol|hallasan|gyeongju|daegu|jeonju|sokcho)\b|[가-힯]/i,
  JP: /\b(japan|tokyo|chiba|osaka|kyoto|narita|haneda|ikebukuro|akasaka|shibuya|shinjuku|ginza|asakusa|ueno|karuizawa|makuhari|maihama|disneysea|hokkaido|sapporo|fukuoka|okinawa|nagoya|yokohama|nara|hakone|kobe|hiroshima|kanazawa|nikko|kamakura)\b|[぀-ヿ]/i,
  CN: /\b(china|shanghai|beijing|shenyang|hangzhou|guangzhou|shenzhen|chengdu|chongqing|xi'?an|harbin|nanjing|suzhou|wuhan|kunming|guilin|hongqiao|pudong|dalian|qingdao|xiamen|zhangjiajie|changsha|tianjin|lhasa|sanya|hainan|meizhou|meixian|chaozhou|chaoshan|shantou|quanzhou|fujian|guangdong)\b|上海|北京|沈阳|杭州|广州|深圳|成都|重庆|西安|哈尔滨|南京|苏州|虹桥|浦东/i
};
const TZ_C = { 'Asia/Tokyo': 'JP', 'Asia/Seoul': 'KR', 'Asia/Shanghai': 'CN', 'Asia/Chongqing': 'CN', 'Asia/Harbin': 'CN', 'Asia/Urumqi': 'CN' };
// Which country a place is in, from its name/address, the trip's countries and the trip's time zone.
export function countryOf(text, tripCountries = [], tz = '') {
  const t = String(text || '');
  for (const c of ['KR', 'JP', 'CN']) if (KW[c].test(t)) return c;
  const tc = (tripCountries || []).filter(c => c !== 'SG');
  if (/[一-鿿]/.test(t)) { if (tc.includes('CN') && !tc.includes('JP')) return 'CN'; if (tc.includes('JP') && !tc.includes('CN')) return 'JP'; }
  if (tc.length === 1) return tc[0];
  return TZ_C[tz] || tc[0] || '';
}
export function tripCountries(entries, saved, tz) {
  const set = new Set((saved || []).filter(c => c !== 'SG'));
  for (const e of entries || []) { if (!e || e.hidden) continue; const t = [e.title, e.place, e.address, e.localAddress, e.city, e.from, e.to].join(' '); for (const c of ['KR', 'JP', 'CN']) if (KW[c].test(t)) set.add(c); }
  if (!set.size && TZ_C[tz]) set.add(TZ_C[tz]);
  return [...set];
}
// The map app that works best in each country: Amap in mainland China, Kakao Map in Korea, Google Maps elsewhere.
// Amap needs its own app (its website asks for a login), so iPhones also get Apple Maps in China.
export function mapLinks(query, country, iphone = false) {
  const q = encodeURIComponent(String(query || '').trim().slice(0, 200));
  const g = { name: 'Google Maps', url: `https://www.google.com/maps/search/?api=1&query=${q}` };
  const amap = { name: 'Amap (高德)', url: `https://uri.amap.com/search?keyword=${q}&callnative=1` };
  const apple = { name: 'Apple Maps', url: `https://maps.apple.com/?q=${q}` };
  const kakao = { name: 'Kakao Map', url: `https://map.kakao.com/link/search/${q}` };
  if (country === 'CN') return iphone ? [amap, apple, g] : [amap, g];
  if (country === 'KR') return [kakao, g];
  return [g];
}
// Local names for common airports, stations and sights, because Amap and Kakao often can't find the English ones.
// Hotels aren't listed here: their local name is part of the plan. [what the English looks like, local name]
const LOCAL = {
  CN: [
    [/pudong(?!.*(?:hotel|road|new area))/i, '上海浦东国际机场', 1], [/hongqiao.*(station|railway)/i, '上海虹桥站'], [/hongqiao/i, '上海虹桥国际机场', 1],
    [/gaoqi.*(station|railway)/i, '厦门高崎站'], [/gaoqi|xiamen.*(airport|\(xmn\))/i, '厦门高崎国际机场', 1], [/xiamen ?(north|bei)/i, '厦门北站'], [/^xiamen( (railway )?station)?$/i, '厦门站'],
    [/meizhou ?(west|xi)/i, '梅州西站'], [/(meixian|meizhou).*airport/i, '梅州梅县机场'], [/^meizhou( (railway )?station)?$/i, '梅州站'], [/(jieyang|chaoshan).*airport/i, '揭阳潮汕国际机场', 1], [/chaoshan/i, '潮汕站'], [/^shantou( (railway )?station)?$/i, '汕头站'],
    [/beijing.*(daxing|\(pkx\))|daxing.*airport/i, '北京大兴国际机场'], [/beijing.*(capital|airport|\(pek\))/i, '北京首都国际机场', 1], [/baiyun.*airport|guangzhou.*(airport|\(can\))/i, '广州白云国际机场', 1], [/guangzhou ?(south|nan)/i, '广州南站'], [/bao'?an.*airport|shenzhen.*(airport|\(szx\))/i, '深圳宝安国际机场'], [/shenzhen ?(north|bei)/i, '深圳北站'],
    [/xiaoshan|hangzhou.*(airport|\(hgh\))/i, '杭州萧山国际机场', 1], [/hangzhou ?(east|dong)/i, '杭州东站'], [/tianfu.*airport|\(tfu\)/i, '成都天府国际机场', 1], [/shuangliu|\(ctu\)/i, '成都双流国际机场', 1], [/chengdu ?(east|dong)/i, '成都东站'], [/harbin.*(airport|\(hrb\))/i, '哈尔滨太平国际机场'], [/shenyang.*(airport|\(she\))/i, '沈阳桃仙国际机场'],
    [/^dabu\b/i, '大埔县'], [/qiaoxi/i, '桥溪古韵'], [/yannan ?fei/i, '雁南飞茶田'], [/nanhua ?youlu/i, '南华又庐'], [/tai'?an ?lou/i, '泰安楼'], [/hua'?e ?lou/i, '花萼楼'], [/chen ci ?hong/i, '陈慈黉故居'], [/xiaogongyuan/i, '汕头小公园'], [/laomagong/i, '老妈宫'], [/longhu ancient/i, '龙湖古寨'], [/fenghuang/i, '凤凰镇'],
    [/guangji bridge/i, '广济桥'], [/paifang street/i, '潮州牌坊街'], [/gulangyu/i, '鼓浪屿'], [/nanputuo/i, '南普陀寺'], [/shapowei/i, '沙坡尾'], [/jimei school/i, '集美学村'], [/kaiyuan temple.*quanzhou|quanzhou.*kaiyuan/i, '泉州开元寺'], [/xunpu/i, '蟳埔村'], [/zhongshan road.*xiamen|xiamen.*zhongshan road/i, '厦门中山路步行街'], [/\bthe bund\b/i, '外滩'], [/yu ?yuan|yu garden/i, '豫园'], [/shanghai disney/i, '上海迪士尼乐园']
  ],
  KR: [
    [/jeju.*(airport|\(cju\))/i, '제주국제공항'], [/lotte rent.*jeju|jeju auto ?house/i, '롯데렌터카 제주오토하우스'], [/seogwipo.*court/i, '제주지방법원 서귀포시법원'], [/jeju.*court/i, '제주지방법원'], [/incheon.*(airport|\(icn\))/i, '인천국제공항', 1], [/gimpo.*(airport|\(gmp\))/i, '김포국제공항'], [/gimhae|busan.*airport|\(pus\)/i, '김해국제공항'], [/^seoul station$/i, '서울역'], [/^busan station$/i, '부산역'],
    [/seongsan ilchulbong|sunrise peak/i, '성산일출봉'], [/hallasan/i, '한라산'], [/dongmun.*market/i, '제주동문시장'], [/seogwipo.*(olle )?market/i, '서귀포매일올레시장'], [/osulloc/i, '오설록 티뮤지엄'], [/myeongdong/i, '명동'], [/gyeongbokgung/i, '경복궁']
  ]
};
const SCRIPT = { CN: /[\u4e00-\u9fff][\u4e00-\u9fff\w·()（）\-]*/g, KR: /[\uac00-\ud7a3][\uac00-\ud7a3\w·\- ]*/g };
const airportTerminal = (text, term) => (`${term || ''}`.match(/\d/) || `${text}`.match(/\b(?:terminal|t) ?(\d)\b/i)?.slice(1) || [])[0];
// The Chinese or Korean name of a place: typed in the text itself ("Hua'e Lou (花萼楼)"), or from the list above. '' if not known.
// A bare town name only counts as its station or airport when it's where a trip starts or ends (stop).
const TOWN = /^(xiamen|meizhou|chaoshan|shantou|jeju|pudong|hongqiao)( city)?$/i;
export function localName(text, country, term = '', stop = false) {
  const t = String(text || '').trim(); if (!t || !SCRIPT[country]) return '';
  const own = (t.match(SCRIPT[country]) || []).map(x => { x = x.trim(); while (/[)）]$/.test(x) && (x.match(/[(（]/g) || []).length < (x.match(/[)）]/g) || []).length) x = x.slice(0, -1); return x; }).filter(x => x.length > 1).sort((a, b) => b.length - a.length)[0];
  if (own) return own;
  if (!stop && TOWN.test(t)) return '';
  const hit = LOCAL[country].find(([re]) => re.test(t)); if (!hit) return '';
  const n = hit[2] && airportTerminal(t, term); return hit[1] + (n ? (country === 'CN' ? `T${n}航站楼` : ` 제${n}여객터미널`) : '');
}
// What to search for in a map app for one plan item (local-language address first, as taxi drivers and local maps prefer it).
export function placeQueries(e) {
  if (!e) return [];
  if (e.kind === 'hotel') return [{ label: e.title, q: e.localAddress || [e.title, e.address || e.city].filter(Boolean).join(' '), copy: e.title, addr: e.localAddress || e.address || '' }];
  if (e.kind === 'transport' || e.kind === 'flight') return [e.from && { label: 'From: ' + e.from, q: e.from, copy: e.from }, e.to && { label: 'To: ' + e.to, q: e.to, copy: e.to }].filter(Boolean);
  const p = e.localAddress || [e.place, e.address].filter(Boolean).join(' ');
  return p ? [{ label: e.place || e.address, q: p, copy: e.place || e.address, addr: e.address || '' }] : [];
}
// Emergency numbers (checked Dec 2026 against official sources: Chinese government sites, JNTO, Korea Tourism Organization).
export const EMERGENCY = {
  CN: { name: 'China', list: [['Police', '110'], ['Ambulance', '120'], ['Fire', '119'], ['Traffic accidents', '122']] },
  JP: { name: 'Japan', list: [['Police', '110'], ['Fire & ambulance', '119'], ['Japan Visitor Hotline (24 h, English/Chinese/Korean)', '050-3816-2787']] },
  KR: { name: 'Korea', list: [['Police', '112'], ['Fire & ambulance', '119'], ['Korea Travel Hotline (interpreting)', '1330']] }
};

// What to look up on the map for one plan item: the main place, and the starting station/airport for trips.
const isGeneric = p => /\b(lobby|reception|room|front desk|floor|\d+\s*f\b|hotel restaurant|hotel cafe|hotel café|breakfast room|our hotel|the hotel|hotel)\b/i.test(p) && p.split(/\s+/).length <= 4;
const RAIL = /\b(train|shinkansen|express|rail|line|metro|subway|[GDCKZT]\d{2,5})\b/i;
function stopQ(v, e) {
  const t = String(v || '').trim(); if (!t) return '';
  if (e.kind === 'flight') { const code = (t.match(/\(([A-Z]{3})\)/) || [])[1]; const name = t.replace(/\([A-Z]{3}\)/, '').trim(); return /airport|机场|機場|空港|공항/i.test(name) ? name : `${name || code} Airport`; }
  if (/station|airport|port|terminal|pier|hotel|站|駅|역/i.test(t) || !RAIL.test(e.title)) return t;
  return `${t} Station`;
}
const tidyPlace = v => String(v || '').replace(/\([^)]*\b(min|mins|minutes?|walk|on foot)\b[^)]*\)/gi, '').replace(/^\s*(near|around|opposite)\s+/i, '').replace(/\s+/g, ' ').trim();
// The local name for where a trip or flight starts or ends.
export const localStop = (e, which, country) => {
  const v = String((which === 'from' ? e.from : e.to) || '').trim(); if (!v) return '';
  if (e.kind !== 'flight') return localName(v, country, '', true);
  return localName(/airport|机场|공항/i.test(v) ? v : v + ' Airport', country, which === 'from' ? e.fromTerminal : e.toTerminal, true);
};
// What to type into a map for one plan item: 'main' is the place itself (or where a trip ends), 'from' is where a trip starts.
export function mapQuery(e, which = 'main', country = '') {
  if (!e) return '';
  if (e.kind === 'transport' || e.kind === 'flight') return localStop(e, which, country) || stopQ(which === 'from' ? e.from : e.to, e);
  if (which === 'from') return '';
  if (e.kind === 'hotel') {
    if (country === 'CN' || country === 'KR') {
      const own = e.localAddress || localName([e.title, e.address].join(' '), country); if (own) return own;
      if (country === 'KR') return /\d/.test(e.address || '') ? e.address : e.title; // Kakao turns English street addresses into Korean ones by itself
      return [e.title, e.address || e.city].filter(Boolean).join(' ');
    }
    const name = /\b(airbnb|apartment|guest ?house|homestay|villa)\b/i.test(e.title) && e.address ? '' : e.localAddress || e.title;
    return [name, e.address || e.city].filter(Boolean).join(', ');
  }
  if (e.localAddress) return e.localAddress;
  const own = localName(e.place, country) || localName(e.address, country) || (e.place ? '' : localName(e.title, country)); if (own) return own;
  const place = e.place && !isGeneric(e.place) ? tidyPlace(e.place) : '';
  if (place) return [place, /\d/.test(e.address || '') ? e.address : e.city && !place.includes(e.city) ? e.city : ''].filter(Boolean).join(', ');
  return e.address || '';
}
// Which country one stop is in, from its own words ('' if they don't say).
export function stopCountry(text) { const t = String(text || ''); if (/singapore|changi/i.test(t)) return 'SG'; for (const c of ['KR', 'JP', 'CN']) if (KW[c].test(t)) return c; return ''; }
// Google Maps directions. No starting point = from where the phone is now.
export function gDir(to, from = '', { via = [], mode = '' } = {}) {
  const c = v => encodeURIComponent(String(v).trim().slice(0, 160));
  return 'https://www.google.com/maps/dir/?api=1' + (from ? '&origin=' + c(from) : '') + '&destination=' + c(to) + (via.length ? '&waypoints=' + via.map(c).join('%7C') : '') + (mode ? '&travelmode=' + mode : '');
}
// The same place said two ways: "Tokyo Narita Airport" and "Narita Airport Terminal 1", or a hotel and a trip that starts at it.
function sameStop(a, b) {
  const x = a.q.toLowerCase(), y = b.q.toLowerCase(); if (x === y || ((a.hotel || b.hotel) && a.label.toLowerCase() === b.label.toLowerCase())) return true;
  if (!/airport/.test(x) || !/airport/.test(y)) return false; const w = placeWords(x); return [...placeWords(y)].some(z => w.has(z));
}
// A day's stops as Google Maps routes. A flight starts a new route, stops in China and Korea are left out
// (no Google directions there), and a link holds at most 5 stops (Google's limit on phones).
export function dayRoutes(stops) {
  const runs = [[]];
  for (const s of stops) {
    if (s.cut) runs.push([]);
    if (['CN', 'KR'].includes(s.c)) { runs.push([]); continue; }
    if (s.vague) continue;
    const r = runs[runs.length - 1], last = r[r.length - 1];
    if (last && sameStop(last, s)) { if (/terminal/i.test(s.q) && !/terminal/i.test(last.q)) r[r.length - 1] = s; continue; }
    r.push(s);
  }
  const out = [];
  for (const r of runs) for (let i = 0; i < r.length - 1; i += 4) { const p = r.slice(i, i + 5); out.push({ stops: p.map(x => x.label), url: gDir(p[p.length - 1].q, p[0].q, { via: p.slice(1, -1).map(x => x.q) }) }); }
  return out;
}
