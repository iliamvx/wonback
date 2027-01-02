/* WonBack plan: who to message today, what to say, and what came back. No network, no DOM.
   Rules work per person, not per quote: one card a day, gaps, replies and "do not contact" cover all their quotes. */
(function (root) {
  const DAY = 864e5, MAX = 3, GAP = [3, 5, 10], DAILY = 5;
  const low = s => String(s ?? '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase();
  /* Short code, so saved progress shows no names. It is not secret: someone could guess a name or number and compare. */
  function hash(s) {
    let a = 0xdeadbeef, b = 0x41c6ce57;
    for (const c of s) { const n = c.codePointAt(0); a = Math.imul(a ^ n, 2654435761); b = Math.imul(b ^ n, 1597334677); }
    a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
    b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
    return (b >>> 0).toString(36).padStart(7, '0') + (a >>> 0).toString(36).padStart(7, '0');
  }
  const BLANK = /^(n\/?a|none|nil|null|unknown|no name|untitled|tb[ac]|test|misc|cash sale|walk-?in|customer|client|homeowner|tenant|owner|resident|-+|\.+|\?+)$/i;
  const TRADE = /^(heating|cooling|air|hvac|plumbing|electric(al)?|roofing|refrigeration|services?|repairs?|sales|rentals?|llc|inc|ltd|co|corp|pty|plc|gmbh|llp)$/i;
  /* The person inside a name cell. QuickBooks writes "Customer:Job". Owners add "- 12 Oak St", "(rental)", ", slow pay" or "*". */
  /* "Smith, John", "De La Cruz, Maria", "smith, john & mary". Not "Karen Schultz, slow pay" or "Oak Dental, LLC". */
  const PART = '(?:(?:de|del|della|dela|la|las|los|van|von|der|den|di|da|dos|du|le|san|st\\.?|santa|el|al|bin|ibn|abu|ten|ter) )*', W = "[\\p{L}'’-]+", U = "\\p{Lu}[\\p{L}'’-]*\\.?";
  const LF = [new RegExp(`^(${PART}${W}), ?(${U}(?: ${U}){0,2}(?: (?:&|and) ${U})?)$`, 'iu'), new RegExp(`^(${U} ${U}), ?(${U}(?: \\p{Lu}\\.?)?)$`, 'u')];
  function lastFirst(s) {
    for (const [i, re] of LF.entries()) {
      const m = s.match(re); if (!m) continue;
      const low1 = s === s.toLowerCase(), first = m[2].split(/ (?:&|and) | /);
      if (first.some(w => TRADE.test(w) || ODD.test(w)) || TRADE.test(m[1])) return null;
      if (!i && !low1 && !first.every(w => /^\p{Lu}/u.test(w))) return null;
      return [m[1], m[2]];
    }
    return null;
  }
  function base(v) {
    const raw = String(v ?? '').trim(); let s = (raw.split(':')[0] || raw).trim();
    s = s.replace(/^[*#\s]+/, ''); const cut = s.replace(/\s*[\[*|].*$|\s+[-–—(\/].*$/, '').replace(/[\s,;]+$/, '');
    if (cut) s = cut;
    if (!lastFirst(s)) { const i = s.indexOf(','); if (i > 0 && !/^\s*\p{L}\.?(\s|$)/u.test(s.slice(i + 1))) s = s.slice(0, i); }
    /* "Miller - 12 Oak St" and "Miller - 9 Elm St" may be two people, so a lone surname keeps its ending. */
    return s.trim() || raw;
  }
  const who = v => { const b = base(v), raw = String(v ?? '').trim(); return /\s/.test(b) || !/[-–—(]/.test(raw) ? b : raw.split(':')[0]; };
  function name(v) {
    const s = low(who(v)); if (BLANK.test(s)) return '';
    const all = s.replace(/['’.]/g, '').split(/[^\p{L}\p{N}]+/u).filter(Boolean);
    const words = all.filter(w => !/^(mr|mrs|ms|miss|dr|jr|sr|llc|inc|ltd|pty|co|corp|the|and)$/.test(w)), long = words.filter(w => w.length > 1 || /\d/.test(w));
    /* Initials matter only when little else is left: J. Smith is not R. Smith. */
    const t = long.length > 1 && !long.every(w => TRADE.test(w)) ? long : words;
    return (t.length ? t : all).sort().join(' ');
  }
  /* "+44 (0)7700 900123": the bracketed zero is only for calls inside the country. */
  const phones = v => rawPhones(v).map(x => x.replace(/^\+(61|64|44|353)0(?=\d)/, '+$1')), rawPhones = v => { const all = []; for (const part of String(v ?? '').replace(/[\u200b-\u200f\u202a-\u202e\u2060-\u2069\ufeff]|^\s*['’](?=[+\d])/g, '').replace(/\((\+\d{1,3})\)/g, '$1 ').replace(/(\+\d{1,3}[\s.\-]*)\(0\)/g, '$1').split(/[\/,;\n]|\bor\b|\be?xt?\.?\s*\d+$/i)) { const s = part.replace(/\b(cell|home|work|mobile|mob|phone|ph|tel|[chwmp])\b[.:]?|[()]\s*(?=[()]|$)/gi, '').trim().replace(/\.0$/, ''), d = s.replace(/\D/g, ''); if (!/^\+?[\d\s().\-]+$/.test(s)) { if (/[@&=?<>]|https?:|www\.|#/i.test(s)) continue; /* "0491 570 156 (wife)" */ const run = s.match(/[+(]?\d[\d\s().\-]{6,}\d/g) || [], e = run.length === 1 && s.replace(run[0], '').search(/\d/) < 0 ? run[0].replace(/\D/g, '') : ''; if (e.length >= 8 && e.length <= 15 && (e.length <= 10 || /^[+0(1]/.test(run[0])) && !/(\d)\1{6}$/.test(e)) all.push((run[0][0] === '+' ? '+' : '') + e); } else if (d.length >= 8 && d.length <= 15 && !/(\d)\1{6}$/.test(d) && !/^1?0?123456789?0?$/.test(d) && /^\+?[\d\s().\-]+$/.test(s)) all.push((s[0] === '+' ? '+' : '') + d); } return all; }, phone = v => phones(v)[0] || '';
  const email = v => { const m = String(v ?? '').trim(); return /^[^\s@,;:?&]+@[^\s@,;:?&]+\.[a-z]{2,}$/i.test(m) && !/^(none|no-?e?mail|na|n\.a|test|unknown|no|no-?reply|do-?not-?reply|x+)@|@(none|no-?e?mail|test|example|unknown)\./i.test(m) ? m : ''; };
  const num = q => low(q.fam || q.num).replace(/^[^\d]+(?=\d)/, '').replace(/^0+(?=\d)/, '').replace(/\s+/g, '');
  const tails = q => [...new Set(phones(q.phone).map(p => p.replace(/\D/g, '').slice(-8)))];
  /* "Mike" on two different numbers is two people. A one-word name counts as the same person only when there is no number or email to go by. */
  const lone = q => { const n = name(q.client); return n && !n.includes(' ') ? n : ''; }, reach = q => tails(q)[0] || low(email(q.email));
  const plain = q => name(q.client) + '|' + low(q.title) + '|' + (q.sent ?? '');
  /* With no quote number and no job, the amount is all that tells two quotes for one person apart. */
  const job = q => hash('j' + (q.num ? num(q) + '|' + name(q.client) : plain(q) + (name(q.client) && !(lone(q) && reach(q)) ? '' : '|' + reach(q)) + (low(q.title) || !Number.isFinite(q.total) ? '' : '|=' + q.total)));
  /* Codes from before 29 December 2026, so saved marks are found again. */
  const old = q => q.num ? '' : hash('j' + plain(q) + (name(q.client) ? '' : '|' + reach(q)));
  function adopt(quotes, log) {
    let diff = false;
    for (const exact of [true, false]) for (const q of quotes) {
      const a = old(q), b = job(q), e = a && a !== b && !log.jobs[b] && log.jobs[a]; if (!e || exact && e.total !== q.total || !ids(q).some(i => e.ids.includes(i))) continue;
      log.jobs[b] = Object.assign({}, e, { ids: [...new Set([...e.ids.filter(i => !(nick(q) && i === hash('n' + lone(q)))), ...ids(q)])] }, nick(q) ? { nick: nick(q) } : null); delete log.jobs[a]; diff = true;
    }
    return diff;
  }
  function ids(q) {
    const o = [], n = name(q.client), e = low(email(q.email));
    /* Every number in the cell, so STOP holds for the one that was texted and for the other one. */
    if (n && !(lone(q) && reach(q))) o.push(hash('n' + n)); tails(q).forEach(p => o.push(hash('p' + p))); if (e) o.push(hash('e' + e));
    return o.length ? o : [job(q)];
  }
  /* The bare name of someone we know by number. It links to a row that has only that name, never to another number. */
  const nick = q => lone(q) && reach(q) ? hash('x' + lone(q)) : '', bare = q => lone(q) && !reach(q) ? hash('x' + lone(q)) : '';
  /* A stop is wide: a one-word name with less to go by than the one who asked is left alone too. */
  const halt = q => { const o = ids(q), l = lone(q), p = tails(q).length; if (l) { if (reach(q)) o.push(hash('n' + l)); if (!p) o.push(hash('x' + l)); else if (!email(q.email)) o.push(hash('w' + l)); } return o; };
  const asks = q => [...ids(q), nick(q), bare(q), nick(q) && !tails(q).length ? hash('w' + lone(q)) : ''].filter(Boolean);
  /* An office number beside different people's own mobiles does not make them one customer. STOP still covers it. */
  let office = new Set();
  function shared(quotes) {
    const first = new Map(), out = new Set();
    for (const q of quotes) {
      const l = [...new Set(phones(q.phone).map(p => p.replace(/\D/g, '').slice(-8)))], n = name(q.client).split(' ').filter(Boolean); if (l.length < 2 || !n.length) continue;
      for (const p of l) { const f = first.get(p); if (!f) first.set(p, { l, n }); else if (!f.n.some(w => n.includes(w)) && !f.l.some(x => x !== p && l.includes(x))) out.add(hash('p' + p)); }
    }
    return out;
  }
  const common = p => office.has(hash('p' + p.replace(/\D/g, '').slice(-8)));
  const own = q => { const o = ids(q), l = o.filter(i => !office.has(i)); return l.length ? l : o; };
  /* log = {stop: {personCode: day}, jobs: {jobCode: {n, last, res, at, until, back, sent, ans, total, ids}}}
     n = messages in this round, sent = all messages, res = ''|replied|later|won|lost, at = day of the mark. */
  const empty = () => ({ stop: Object.create(null), jobs: Object.create(null) });
  const stopped = (q, log) => halt(q).some(i => log.stop[i]);
  const LATER = 30, FAR = 730, PAUSE = 14, OLD = 180;
  /* A later export may leave finished jobs out, so keep the result once the file has shown it. True when something changed. */
  function remember(quotes, log) {
    const file = new Map(); let diff = false;
    for (const q of quotes) { const k = job(q); if (log.jobs[k] && log.jobs[k].sent) file.has(k) ? file.get(k).push(q) : file.set(k, [q]); }
    for (const [k, f] of file) {
      const hit = f.find(q => q.bucket === 'won'), seen = hit ? 'won' : f.every(q => q.bucket === 'lost') ? 'lost' : f.some(q => q.bucket === 'open') ? '' : log.jobs[k].seen || '', e = log.jobs[k], sum = hit ? hit.total : e.seenSum || 0;
      if ((e.seen || '') !== seen || (hit && e.seenSum !== sum)) { log.jobs[k] = Object.assign({}, e, { seen, seenSum: seen === 'won' ? sum : 0 }); diff = true; }
    }
    return diff;
  }
  function plan(list, log, today, quotes, blind) {
    office = shared(quotes || list);
    const g = { held: [], sold: [], due: [], wait: [], talk: [], done: [], stop: [], old: [], later: [], marked: [] }, used = new Map(), by = new Map(), state = new Map(), seen = new Set();
    for (const k in log.jobs) for (const i of log.jobs[k].nick ? [...log.jobs[k].ids, log.jobs[k].nick] : log.jobs[k].ids) by.has(i) ? by.get(i).add(k) : by.set(i, new Set([k]));
    if (by.size) for (const q of quotes || list) { const k = job(q), b = state.get(k); state.set(k, b === 'open' || q.bucket === 'open' ? 'open' : q.bucket); }
    /* Who bought, from the file or from the owner's own mark, and which job it was. */
    const bought = new Map(), T = q => low(q.title); for (const q of quotes || list) { const e = log.jobs[job(q)]; if (q.bucket === 'won' || e && e.res === 'won') ids(q).forEach(i => bought.has(i) ? bought.get(i).push(q) : bought.set(i, [q])); }
    const people = Object.keys(log.jobs).filter(k => log.jobs[k].sent && log.jobs[k].last === today);
    const held = new Set(); for (const q of quotes || list) if (q.hold) { ids(q).forEach(i => held.add(i)); if (nick(q)) held.add(nick(q)); }
    const beside = [], aside = (q, I) => { if (!I.some(i => seen.has(i))) g.marked.push(Object.assign({}, q, { res: 'stop' })); I.forEach(i => seen.add(i)); };
    /* A day the owner promised comes first, and nothing about the same person's other quotes moves it. STOP still wins. */
    const promised = q => { const e = log.jobs[job(q)]; return !!(e && e.res === 'later' && e.named && e.until <= today); }, vow = list.filter(promised);
    for (const q0 of vow.length ? [...vow, ...list.filter(q => !promised(q))] : list) {
      const kept = vow.includes(q0), I = ids(q0), k = job(q0), e = log.jobs[k], q = Object.assign({}, q0, { k, n: 0, res: e ? e.res : '', back: !!(e && e.back), sent0: e ? e.sent : 0, again: e ? e.again || 0 : 0 });
      if (halt(q0).some(i => log.stop[i])) { g.stop.push(q); /* The one who asked is named, not a colleague on the same office number. */ if (own(q0).some(i => log.stop[i]) || lone(q0)) aside(q, I); else beside.push([q, I]); continue; }
      if (I.some(i => held.has(i)) || held.has(bare(q0))) { g.held.push(q); continue; }
      if (office.size) I.splice(0, I.length, ...own(q0));
      if (q.sold) { g.sold.push(q); continue; }
      if (e && e.seen && blind) { q.saw = e.seen; g.sold.push(q); continue; }
      if (q.res === 'won' || q.res === 'lost') { g.marked.push(q); continue; }
      if (q.res === 'later' && e.until > today) { q.due = Math.round((e.until - today) / DAY); g.later.push(q); continue; }
      if (q.res === 'later') { q.res = ''; q.back = true; }
      if (q.res === 'replied') { g.talk.push(q); continue; }
      const wins = I.flatMap(i => bought.get(i) || []).filter(w => job(w) !== k && Math.max(w.sent ?? Infinity, (log.jobs[job(w)] || {}).res === 'won' ? log.jobs[job(w)].at : 0) >= (q.sent ?? -Infinity)); q.bought = wins.length > 0;
      if (wins.some(w => (log.jobs[job(w)] || {}).res === 'won' && T(q) && T(w) === T(q))) q.same = true; /* left out of the daily list, but the owner can still pick it */
      const keys = new Set(); [...I, bare(q0)].forEach(i => (by.get(i) || []).forEach(x => keys.add(x)));
      /* What happened after this quote was sent counts against it. Older history does not hide a new quote. */
      let last = -Infinity, count = 0, pause = 0, no = 0;
      for (const x of keys) {
        /* Just asked for a review: no quote message on top of it. */
        if (log.jobs[x].rev > 1) pause = Math.max(pause, GAP[0] - Math.round((today - log.jobs[x].rev) / DAY));
        const j = log.jobs[x], after = x === k || q.sent === null || q.sent === undefined || Math.max(j.last, j.at || 0) >= q.sent;
        /* The customer named this day, so an earlier message does not push it back. */
        if ((j.n || j.sent) && !(x === k && j.res === 'later')) last = Math.max(last, j.sent ? j.last : -Infinity);
        if (after) count += j.n;
        const open = state.get(x) === 'open';
        if (x !== k && after && j.res === 'replied' && open) pause = Math.max(pause, PAUSE - Math.round((today - j.at) / DAY));
        if (x !== k && after && j.res === 'later' && j.until > today) pause = Math.max(pause, Math.round((j.until - today) / DAY));
        if (x !== k && after && j.res === 'lost') no = Math.max(no, OLD - Math.round((today - j.at) / DAY));
      }
      if (kept) { last = -Infinity; count = pause = no = 0; q.same = false; q.vow = true; }
      q.n = Math.min(count, MAX - 1); q.own = e ? Math.min(e.n, q.n) : 0; if (q.own && q.n === 2) q.own = 2;
      if (e && e.n && !(kept && q.again === 1)) g.talk.push(q);
      if (count >= MAX) { g.done.push(q); continue; }
      const left = Math.max(count === 0 && !q.back && q.age !== null ? GAP[0] - q.age : 0, last > -Infinity ? GAP[Math.max(1, count)] - Math.round((today - last) / DAY) : 0, pause, no);
      q.no = no > 0;
      if (left > 0) { q.due = left; g.wait.push(q); continue; }
      const first = I.map(i => used.get(i)).find(Boolean);
      if (first) { first.others++; I.forEach(i => used.set(i, first)); continue; }
      q.others = 0;
      if (q.same || q.age !== null && q.age > OLD && !q.back) { g.old.push(q); continue; }
      I.forEach(i => used.set(i, q)); g.due.push(q);
    }
    beside.forEach(x => aside(...x));
    /* People he can write to come before a name with no number or email. */
    g.due = [...g.due.filter(q => phone(q.phone) || email(q.email)), ...g.due.filter(q => !phone(q.phone) && !email(q.email))];
    if (vow.length) g.due = [...g.due.filter(q => q.vow), ...g.due.filter(q => !q.vow)];
    g.sentToday = people.length;
    g.today = g.due.slice(0, Math.max(0, DAILY - g.sentToday));
    return g;
  }
  const sig = e => e ? [e.n, e.sent, e.res, e.until, e.rev || 0].join() : '';
  /* Apply one mark. Returns what is needed to put it back. */
  function mark(log, a, q, today, days) {
    const k = job(q), I = ids(q), old = log.jobs[k];
    if (a === 'stop') { const add = asks(q).filter(i => !log.stop[i]); add.forEach(i => log.stop[i] = today); return { ids: add }; }
    const e = Object.assign({ n: 0, last: 0, res: '', at: 0, until: 0, back: 0, sent: 0, ans: 0, was: 0, a0: 0, l0: 0, seen: '', seenSum: 0, total: q.total }, old, { total: q.total, ids: [...new Set([...(old ? old.ids : []), ...own(q)])] }, nick(q) ? { nick: nick(q) } : null);
    if (a === 'sent') { if (e.res === 'later' && e.again === 1) e.again = 2; else if (e.res === 'later') { e.n = 0; e.back = 1; } e.l0 = e.sent ? e.last : 0; e.n++; e.sent++; e.last = today; e.res = ''; e.why = ''; }
    /* One check-back a month after the last of the three. The owner asks for it, and it is never offered twice. */
    else if (a === 'again') { e.res = 'later'; e.at = today; e.named = 1; e.again = 1; e.was = 0; e.until = Math.max(today + DAY, e.last + LATER * DAY); }
    else { if (a === 'later') e.again = 0; e.a0 = e.ans; e.why = ''; /* Which message got the answer. The first answer counts. */ e.on0 = e.on || 0; if (e.n && !e.on && a !== 'lost') e.on = Math.min(e.n, MAX); e.res = a; e.at = today; if (a === 'replied' || a === 'later') e.ans = 1; if (a === 'later') { /* The day the customer named, or a month. */ const own = Number.isInteger(days) && days > 0 && days <= FAR; e.named = own ? 1 : 0; e.until = today + (own ? days : LATER) * DAY; e.was = e.n; e.n = 0; e.back = 1; } }
    log.jobs[k] = e; return { k, old, now: sig(e) };
  }
  /* Why the customer said no, as the owner heard it. */
  const WHY = ['price', 'timing', 'other'];
  function because(log, k, w) { const e = log.jobs[k]; if (!e || e.res !== 'lost' || !WHY.includes(w)) return false; log.jobs[k] = Object.assign({}, e, { why: w }); return true; }
  /* What this owner's own marks say so far. */
  function learn(log) {
    const r = { on: [0, 0, 0], won: [0, 0, 0], why: { price: 0, timing: 0, other: 0 } };
    for (const k in log.jobs) { const e = log.jobs[k]; if (e.on > 0 && e.on <= MAX && e.sent) r.on[e.on - 1]++; /* How many messages had gone out when the job was won. It came after them; it may not be because of them. */ if (e.sent && (e.seen ? e.seen === 'won' : e.res === 'won')) r.won[Math.min(e.sent, MAX) - 1]++; if (e.res === 'lost' && WHY.includes(e.why)) r.why[e.why]++; }
    return r;
  }
  /* Won jobs whose customer can be asked for a review: once per person, never someone who said STOP, and never on a day they already got a message. */
  function reviews(quotes, log, today) {
    const asked = new Set(), busy = new Set(), held = new Set(), best = new Map(), out = [], all = e => { const l = e.ids.filter(i => !office.has(i)); return l.length ? l : e.ids; };
    for (const k in log.jobs) { const e = log.jobs[k]; if (e.rev) all(e).forEach(i => asked.add(i)); if (e.sent && e.last === today) all(e).forEach(i => busy.add(i)); }
    for (const q of quotes) { if (q.hold) { ids(q).forEach(i => held.add(i)); if (nick(q)) held.add(nick(q)); } const k = job(q), e = log.jobs[k]; /* Won by the owner's mark, or by a newer file after a message. */ if (e && (e.res === 'won' || e.sent && q.bucket === 'won') && !e.rev && q.bucket !== 'lost' && (!best.has(k) || q.total === e.total)) best.set(k, q); }
    for (const [k, q] of [...best].sort((a, b) => Math.max(log.jobs[a[0]].at, log.jobs[a[0]].last) - Math.max(log.jobs[b[0]].at, log.jobs[b[0]].last))) {
      const I = own(q); if (stopped(q, log) || held.has(bare(q)) || ids(q).some(i => held.has(i)) || I.some(i => asked.has(i))) continue;
      I.forEach(i => asked.add(i)); out.push(Object.assign({}, q, { k, wait: I.some(i => busy.has(i)) }));
    }
    return out;
  }
  /* day = asked today, 1 = the owner does not want to ask. */
  function review(log, k, day) { const old = log.jobs[k]; if (!old || old.rev) return null; log.jobs[k] = Object.assign({}, old, { rev: day }); return { k, old, now: sig(log.jobs[k]) }; }
  const site = v => { let s = String(v ?? '').trim(); if (s && !/^[a-z][a-z\d+.-]*:/i.test(s)) s = 'https://' + s; return s.length <= 2000 && /^https:\/\/(?:[a-z\d-]+\.)+[a-z]{2,}(?:[\/?#][^\s<>"'\\]*)?$/i.test(s) ? s : ''; };
  /* The owner corrected a quote. Its history moves with it. */
  function move(log, a, b) {
    const k = job(a), n = job(b), e = log.jobs[k], add = stopped(a, log) ? asks(b).filter(i => !log.stop[i]) : [], go = e && k !== n && !log.jobs[n];
    add.forEach(i => log.stop[i] = Math.max(...halt(a).map(x => log.stop[x] || 0)) || 1);
    if (go) { log.jobs[n] = Object.assign({}, e, { total: b.total, ids: [...new Set([...e.ids, ...ids(b)])] }, nick(b) ? { nick: nick(b) } : null); delete log.jobs[k]; }
    return () => { add.forEach(i => delete log.stop[i]); if (go) { log.jobs[k] = e; delete log.jobs[n]; } };
  }
  /* False when the entry was changed since, for example in another tab. Then nothing is touched. */
  function undo(log, u) {
    if (u.ids) { u.ids.forEach(i => delete log.stop[i]); return true; }
    if (sig(log.jobs[u.k]) !== u.now) return false;
    if (u.old) log.jobs[u.k] = u.old; else delete log.jobs[u.k];
    return true;
  }
  /* "I sent it" was a mistake: take one message off. */
  function unsend(log, q) {
    const k = job(q), o = log.jobs[k]; if (!o || !o.sent) return;
    if (o.sent === 1 && !o.back) { delete log.jobs[k]; return; }
    log.jobs[k] = Object.assign({}, o, { n: Math.max(0, o.n - 1), sent: o.sent - 1, last: o.l0 || o.last, l0: 0 });
  }
  /* Put a marked customer back without touching anything else. */
  function putBack(log, q) {
    if (stopped(q, log)) return halt(q).forEach(i => delete log.stop[i]);
    const k = job(q), o = log.jobs[k]; if (!o) return;
    if (!o.sent) { delete log.jobs[k]; return; }
    const e = log.jobs[k] = Object.assign({}, o, { res: '', until: 0, ans: o.again === 1 ? o.ans : o.a0, on: o.again === 1 ? o.on || 0 : o.on0 || 0, why: '', again: o.again === 1 ? 0 : o.again || 0 });
    if (o.res === 'later' && o.was) { e.n = o.was; e.back = 0; }
  }
  /* Jobs the owner messaged about that are now won, by the file or by their own mark. One job counts once. */
  function results(quotes, log, blind, cur) {
    /* A win from an older file in another currency is counted but never added to this file's money. */
    const r = { sent: 0, people: 0, replied: 0, won: 0, sum: 0 }, file = new Map(), who = new Map();
    for (const q of quotes) { const k = job(q); file.has(k) ? file.get(k).push(q) : file.set(k, [q]); }
    for (const k in log.jobs) {
      const e = log.jobs[k]; if (!e.sent) continue;
      const f = blind ? [] : file.get(k) || [], hit = f.find(q => q.bucket === 'won'), won = hit ? true : f.length && f.every(q => q.bucket === 'lost') ? false : f.some(q => q.bucket === 'open') || !e.seen ? e.res === 'won' : e.seen === 'won';
      r.sent += e.sent; if (won && !hit && !f[0] && cur && e.cur && e.cur !== cur) { r.won++; r.apart = (r.apart || 0) + 1; } else if (won) { r.won++; r.sum += hit ? hit.total : f[0] ? (f.find(q => q.total === e.total) || f[0]).total : e.seenSum || e.total; }
      const l = e.ids.filter(i => !office.has(i)), I = l.length ? l : e.ids, p = I.map(i => who.get(i)).find(Boolean) || { back: false };
      p.back = p.back || won || !!e.ans; I.forEach(i => who.set(i, p));
    }
    const P = new Set(who.values()); r.people = P.size; r.replied = [...P].filter(p => p.back).length;
    return r;
  }
  /* Names like "Miller - 12 Oak St" and "KAREN SCHULTZ" are tidied. A first name is used only when the file makes it certain. */
  const ODD = /[!?$#]|\b(slow|payer|pays?|cheap|vip|difficult|angry|rude|owes?|credit|haggl\w*|never|always|bad|hates?|problem|trouble|warning|avoid|refus\w*|careful|beware|use|pita|idiot|jerk|asshole|moron|nightmare|notes?|cod|only|pay|deposit|nuts|crazy|husband|wife|call|text|email)\b/i;
  /* Safe by default: a name is used only when it looks like one. Anything else gets a plain "Hi". */
  function hello(q) {
    const cap = v => v.toLowerCase().replace(/(^|[\s-]|['’](?!s(?![\p{L}])))\p{L}/gu, c => c.toUpperCase());
    const tidy = v => { v = base(v); return v === v.toLowerCase() || (v.length > 3 && v === v.toUpperCase() && /\p{L} \p{L}|, /u.test(v) && !/\b(HOA|LLC|INC|LTD|HVAC|USA)\b/.test(v)) ? cap(v) : v; };
    const fine = v => {
      const w = v.split(/\s+/), firm = TRADE.test(w[w.length - 1].replace(/\.$/, ''));
      return !!v && v.length <= 45 && !BLANK.test(v) && !ODD.test(v) && w.length <= (firm ? 6 : 5) && /\p{L}{2}/u.test(v) &&
        w.every(x => /^(\p{Lu}[\p{L}'’.-]*,?|&|and|of|the|de|del|la|van|von|der|den|di|da|du|le|bin|al)$/u.test(x)) ? v : '';
    };
    if (q.first) { const f = fine(tidy(q.first)); if (f) return f; if (!BLANK.test(q.first)) return ''; }
    let c = tidy(String(q.client || '')); if (/^(cash|(the )?(estate|office) of)\b/i.test(c)) return ''; if (c.length > 2 && c === c.toUpperCase() && FIRST.has(c.toLowerCase())) c = cap(c);
    const m = lastFirst(c); if (!m) return fine(c);
    return fine(/^(\p{Lu}{2,3}|\p{Lu}\.?)$/u.test(m[1]) ? m[0] : m[1].replace(/( \p{Lu}\.?)+$/u, ''));
  }
  /* "Hi Bob Ray" reads like a mail merge. Use the first name alone only when it is a common first name and the rest is not a place or a firm. */
  const FIRST = new Set('aaron abby abdul abigail adam adrian ahmed aidan aisha alan albert alex alexander alexandra alexis alfred ali alice alicia alison allan allen allison alyssa amanda amber amelia amir amy ana andrea andrew andy angela angie anita anton ann anna anne annie anthony antonio april arthur ashley audrey barbara barry becky ben benjamin bernard beth betty beverly bill billy bob bobby bonnie brad bradley brandon brenda brendan brett brian bridget bruce bryan caitlin callum cameron carl carla carlos carol caroline carolyn catherine cathy chad charles charlie charlotte cheryl chris christian christina christine christopher cindy claire clare clive colin colleen connie connor corey courtney craig crystal curtis cynthia daisy dale damien dan dana daniel danielle danny darren dave david dawn dean deborah debbie debra declan denis denise dennis derek diana diane diego dominic don donald donna doris dorothy doug douglas duncan dylan ed eddie edward eileen elaine eleanor elena elizabeth ella ellen emily emma eric erica erin ethan eugene evan eve evelyn fatima felicity fiona frances francis frank fred gail gareth gary gavin geoff geoffrey george georgia gerald gerard gillian gina glen glenn gloria gordon grace graeme graham greg gregory guy hannah harold harry hassan hayley heather hector helen henry holly howard hugh ian imran irene isaac isabel isabella ivan jack jackie jacob jacqueline jake james jamie jan jane janet janice jared jasmine jason jay jean jeff jeffrey jen jenna jennifer jenny jeremy jerry jesse jessica jill jim jimmy jo joan joanna joanne jodie joe joel john johnny jon jonathan jordan jorge jose joseph josh joshua joy joyce juan judith judy julia julian julie june justin karen karl kate katherine kathleen kathryn kathy katie kay keith kelly ken kenneth kerry kevin kieran kim kirsty kristen kristin kyle lara larry laura lauren laurie lawrence leah lee len leo leon leonard leslie lewis liam linda lindsay lisa liz logan lorraine louis louise lucas lucy luis luke lynn madison malcolm marcus margaret maria marie marilyn mario marion mark martha martin marty mary mason mathew matt matthew maureen maurice max megan mei melanie melissa mia michael michelle miguel mike mitchell mohamed mohammed moira molly monica morgan nancy naomi natalie natasha nathan neil nicholas nick nicola nicole nigel noah noel nora norma norman oliver olivia omar oscar owen pablo pam pamela pat patricia patrick paul paula pauline pedro peggy penny pete peter phil philip phillip phyllis priya rachel ralph randy raymond rebecca reggie renee rhys ricardo richard rick ricky rita rob robert roberta robin rodney roger roland ron ronald rory rosa rose rosemary ross roy russell ruth ryan sally sam samantha samir samuel sandra sara sarah scott sean sebastian sergio shane shannon sharon shaun shawn sheila shelley shirley sid simon sofia sonia sophia sophie stacey stan stanley stella stephanie stephen steve steven stewart stuart sue susan suzanne sylvia tamara tania tanya tara ted teresa terry theresa thomas tim timothy tina todd tom tommy toni tony tracey tracy travis trevor trina troy tyler valerie vanessa vera vernon veronica vic vicki victor victoria vince vincent virginia vivian wade walter warren wayne wendy wes wesley will william yolanda yvonne zac zachary zoe'.split(' ')), PLACE = /^(church|chapel|school|college|motel|hotel|inn|park|parks|street|st|road|rd|avenue|ave|heights|hills?|house|homes?|lodge|court|farms?|gym|fitness|dental|medical|clinic|vets?|cafe|coffee|bakery|bar|grill|pub|foods?|kitchen|pizza|salon|spa|studios?|motors?|auto|tyres|tires|builders?|building|construction|properties|property|realty|estates?|apartments?|towers?|centre|center|group|bros|brothers|sons|holdings|partners|trust|council|club|hall|station|beach|bay|lake|creek|valley|county|city|town|village|office|warehouse|storage|print|legal|law|design|care|nursery|childcare|kindy|store|shop|market|trading|supplies|supply)$/i, settings = { first: true };
  /* "Sue Park" is a person, "Albert Park" is a suburb. */
  const SURNAME = /^(parks?|hills?|hall|church|lake|bay|law)$/i, SUBURB = /^(albert|alexandra|alexander|victoria|charlotte|georgia|george|james|mary|elizabeth|william|austin|sydney|florence|adelaide|arthur|alfred|edward|edwin|henry|logan|douglas|lincoln|jordan|norman|stanley|ashley|beverl(e)?y|warren|helen|margaret|catherine|heath|grant|harris|kelvin|regina|john|paul|peter|martin|thomas|michael|andrew|rose|eve|kent|lee|dale|glen|heather|holly|ivy|hazel|april|june|spring|chelsea|dallas|carol|patricia|louise|marie|anne|ann|alice)$/i;
  const casual = h => { const w = h.split(' '), t = h.match(/^(mr|mrs|ms|miss|dr)\.? (?:\p{Lu}\.? )+(\p{L}[\p{L}'’-]+(?: \p{L}[\p{L}'’-]+)?)$/iu); if (t) return t[1] + ' ' + t[2]; return settings.first && w.length > 1 && w.length < 4 && !/&|\band\b/i.test(h) && w[0].toLowerCase().split('-').every(x => FIRST.has(x)) && !w.slice(1).some(x => PLACE.test(x) && !(w.length === 2 && SURNAME.test(x) && !SUBURB.test(w[0])) || TRADE.test(x.replace(/\.$/, ''))) ? w[0] : h; };
  /* The owner's own words, kept with gaps where the name, job and business go. */
  const fill = (t, q, biz) => { const h = casual(hello(q)), j = subject(q).replace(/^ \(|\)$/g, ''); return t.replace(/ ?\{name\}/g, m => h ? (m[0] === ' ' ? ' ' : '') + h : '').replace(/ ?\(\{job\}\)/g, () => j ? ' (' + j + ')' : '').replace(/\{job\}/g, () => j && !/^no\. /.test(j) ? j : 'job').replace(/\{business\}(\.?)/g, (m, d) => { const b = String(biz || '').trim() || '[your business name]'; return b + (/[.!?]$/.test(b) ? '' : d); }); };
  /* Turn words written for one person into words for everyone. Returns '' when something about that person is left in them. */
  const gaps = (t, q, biz) => { const h = casual(hello(q)), full = hello(q), one = full.split(' ')[0], j = subject(q).replace(/^ \(|\)$/g, ''), rx = v => v.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), L0 = '(^|[^\\p{L}\\p{N}])', R0 = '(?![\\p{L}\\p{N}])', /* No lookbehind, also not in a built regex: iPhones before 16.4 refuse it. */ cut = (s, a, b, f = 'gu', pre = L0) => a ? s.replace(new RegExp(pre + rx(a) + R0, f), (m, p) => p + b) : s;
    let s = cut(String(t), String(biz || '').trim(), '{business}'); if (/[.!?]$/.test(String(biz || '').trim())) s = s.replace(/\{business\}(?= \p{Lu}|\s*$)/gu, '{business}.'); s = cut(s, full, '{name}');
    /* A first name is a gap only where it is used as a name, so "Will you" stays as it is. */
    for (const n of new Set([h, one])) s = cut(s, n, '{name}', 'gu', '(^\\s*|(?:hi|hello|hey|dear|morning|afternoon|evening|thanks|g[\'’]day)(?: there)? )').replace(new RegExp(L0 + rx(n || '\0') + '(?=\\s*[,.!?])', 'gu'), (m, p) => p + '{name}');
    if (/^will$/i.test(one)) s = s.replace(/^\{name\}(?= (you|we|it|this|that|the)\b)/, one);
    s = cut(s, j, '{job}', 'giu', /\s/.test(j) ? L0 : '((?:your|the|this|that) |\\( ?)');
    /* A nickname, a suburb, "3k", "the 14th" or "Tues" also belongs to one person, though the file does not hold it. */
    if (/^\s*(?:[Hh]i|[Hh]ey|[Hh]ello|[Dd]ear|[Gg]['’]day|(?:[Gg]ood )?(?:[Mm]orning|[Aa]fternoon|[Ee]vening))(?: there)?,? (?!(?:There|Mate|All|Team|Folks|It|Just|This|We|I|Is|Are|Do|Any|Hope|Still)(?![\p{L}]))\p{Lu}\p{L}*/u.test(s) || /(?:[Yy]our|[Tt]he) (?:\p{Ll}+ ){1,3}(?:in|at|on|near) (?!Christmas|Easter|New Year)\p{Lu}\p{Ll}{2,}/u.test(s) || /\b\d+(\.\d+)?\s?(k|grand)\b|\b(one|two|three|four|five|six|seven|eight|nine|ten|twelve|fifteen|twenty) (grand|thousand|hundred)\b|\bthe \d{1,2}(st|nd|rd|th)\b|\b(mon|tues?|weds?|thu|thurs?|fri)\b/i.test(s)) return '';
    /* The owner's own number may stay. Only this customer's number is refused. */
    const tail = v => String(v || '').replace(/\D/g, '').slice(-8), body = s.replace(/\+?\(?\d[\d ().-]{7,}\d/g, m => { const n = m.replace(/\D/g, '').length; return n > 8 && n < 16 && tail(m) !== tail(q.phone) ? '' : m; });
    const bare = body.replace(/\bwill(?= (you|we|it|this|that|be|the|i)\b)/gi, '').toLowerCase(), words = v => String(v || '').split(/[^\p{L}\p{N}]+/u),
      own = [...words(q.client).filter(w => !/^(the|and|for|air|test)$/i.test(w)), ...words(q.title).filter(w => !/^(the|and|for|with|new|job|work|quote|estimate|air|unit|system|install\w*|repair\w*|replac\w*|service|clean|check|home|house)$/i.test(w)), ...String(q.phone || '').split(/\s+/), String(q.num || '')].filter(w => w.length > 2);
    return own.some(w => new RegExp(L0 + rx(w.toLowerCase()) + R0, 'u').test(bare)) || /[$€£]\s?\d|\d{3}|\d,\d|\b\d{1,2}[\/.-]\d{1,2}\b(?!\s*(hours|days))|\b\d{1,2}(st|nd|rd|th)?( of)? (jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)|\b(jan|feb|mar|apr|jun|jul|aug|sep|oct|nov|dec)[a-z]* \d|\b(mon|tues|wednes|thurs|fri|satur|sun)day\b|\b\d+[a-z]? [a-z]+ (st|street|rd|road|ave|avenue|dr|drive|ct|court|lane|ln|way|cres|crescent|pl|place)\b/i.test(body.replace(/\b24\/7\b/g, '')) ? '' : s.slice(0, 700); };
  /* A job title can hold a private note. Keep only a short, plain part of it, or use the number. */
  const PRIVATE = /[!?$#*]|\b(customer|client|slow|payer|pay|cheap|vip|discount|price|margin|difficult|angry|rude|lead|competitor|deposit|owes?|cash|note|call|asap|urgent|do not|don't)\b/i;
  /* A title is used only when it names ordinary trade work. "Bad credit" does not, so the quote number is used. */
  const WORK = /(?:^|[^\p{L}])(a\/?c|air|hvac|heat\w*|cool\w*|furnace|boiler|duct\w*|mini.?split|split|thermostat|condens\w+|compressor|coil|evaporator|refriger\w+|freezer|chiller|vent\w*|fan|filter|humidifier|zon\w+|units?|systems?|pumps?|water|gas|tank|drain|pipes?|piping|plumb\w*|leak|toilet|shower|bath\w*|kitchen|sink|tap|faucet|electric\w*|wiring|rewire|panel|switch\w*|lights?|lighting|charger|solar|battery|roof\w*|gutters?|siding|window\w*|doors?|floor\w*|paint\w*|fenc\w+|deck\w*|concrete|tiles?|tiling|landscap\w*|install\w*|replac\w*|repair\w*|seal\w*|service|tune.?up|maintenance|inspection|upgrade|remodel|renovation|changeout|swap|clean(ing|out)?)(?![\p{L}])/iu;
  const EXTRA = /^(\d{1,3}(\.\d+)?(x\d+)?|\d{1,3}(ton|gal|kw|amp|ft|in|sq|seer|k|x)|[x&+]|and|or|for|of|the|with|to|a|in|on|at|new|old|tons?|seer2?|btu|gal|gallons?|kw|amps?|ft|feet|inch|stage|speed|single|dual|two|three|four|multi|full|whole|complete|central|ducted|ductless|wall|ceiling|floor|cassette|packaged?|high|low|efficiency|variable|annual|yearly|seasonal|spring|summer|fall|winter|home|house|homes|office|shop|store|building|room|rooms|bedrooms?|garage|attic|basement|upstairs|downstairs|rooftop|commercial|residential|smart|natural|plan|walk.?in|line|set|lines|control|controls|kit|job|project|work|good|better|best|main|hot|mini|tune|up|tankless|dryer|blower|motors?|capacitors?|insulation|rtu|emergency|preventive|preventative|no|add|added|move|reline)$/;
  function subject(q) {
    let t = String(q.title || '').trim().replace(/^(quote|estimate|proposal|bid)\b\s*(for\b)?\s*[:#-]*\s*/i, '');
    const whole = t; t = t.split(/\s[-–—]\s|[(|;:\n]/)[0].trim();
    if (t && t.length <= 32 && WORK.test(t) && t.toLowerCase().split(/[^\p{L}\p{N}.\/]+/u).filter(Boolean).every(w => WORK.test(w) || EXTRA.test(w)) && !BLANK.test(t) && !/^\d*$/.test(t) && !PRIVATE.test(t) && !(PRIVATE.test(whole) && !/\s[-–—(|]/.test(whole))) return ' (' + t + ')';
    const n = String(q.num || '').trim().replace(/^(quote|estimate|proposal|bid)?\.?\s*(no\.?|number)?\s*#?\s*/i, '');
    return /^[a-z]{0,4}[-#. ]?\d[\d-]{0,11}([-. ]?[a-z]{1,3}\d{0,2})?$/i.test(n) ? ' (no. ' + n + ')' : '';
  }
  /* After a question where yes means yes, "If not" is clear. After "is anything wrong?" it would mean the opposite. */
  const STOP = 'If not, reply STOP and I won\'t message again.', LEAVE = 'If you don\'t want it any more, reply STOP and I won\'t message again.';
  /* One useful line the owner adds, ended like a sentence. */
  const detail = t => { const s = String(t || '').replace(/\s+/g, ' ').trim().replace(/[\s,;:\u2013\u2014-]+$/, ''); return s ? s[0].toUpperCase() + s.slice(1) + (/[.!?\u2026]$/.test(s) ? ' ' : '. ') : ''; };
  function message(q, biz, word, extra) {
    const hey = casual(hello(q)), n = q.own ?? q.n, b = String(biz || '').trim(), w = word || 'quote', x = subject(q), change = /\bchange|negotiat/i.test(q.key || '');
    const hi = 'Hi' + (hey ? ' ' + hey : '') + ', it\'s ' + (b || '[your business name]') + (/[.!?]$/.test(b) ? ' ' : '. ');
    if (q.again === 1) return hi + `I ${w === 'estimate' ? 'estimated' : 'quoted'} a job for you a while ago${x}. Is it still on your mind? If yes, I'll check the price is current. ${STOP}`;
    if (q.back && !n) return hi + `${q.sent0 === 0 ? 'As agreed, I\'m checking back' : 'You asked me to check back'} about your ${w}${x}. Is now a good time to go ahead? ${LEAVE}`;
    if (n >= 2) return hi + `Should I close your ${w}${x}, or do you still want to go ahead? ${LEAVE}`;
    if (n === 1) return hi + detail(extra) + (change ? `Do you still want that change to your ${w}${x}? Tell me what you need and I'll update it. ${LEAVE}` : `Is anything stopping you going ahead with your ${w}${x}, like price or timing? ${LEAVE}`);
    if (change) return hi + `About the change to your ${w}${x}: what would you like different? I'll update it for you. ${LEAVE}`;
    if (q.age === null || q.age > 30) return hi + `Do you still want the work we ${w === 'estimate' ? 'estimated' : 'quoted'}${x}? If yes, I'll check the price is current. ${STOP}`;
    return hi + `Any questions about the ${w} we sent you${x}? If you'd like to go ahead, let me know and I'll suggest a start date. ${LEAVE}`;
  }
  /* After the job. Everyone gets the same words, happy or not. */
  function praise(q, biz, link) {
    const hey = casual(hello(q)), b = String(biz || '').trim(), x = subject(q);
    return 'Hi' + (hey ? ' ' + hey : '') + ', it\'s ' + (b || '[your business name]') + (/[.!?]$/.test(b) ? ' ' : '. ') + `Thank you for choosing us for your job${x}. Would you leave us a short, honest review${link ? ' here:\n' + link + '\n' : ' online? '}If you don't want messages from me, reply STOP.`;
  }
  /* Saved data can be old, edited or broken: keep only well-formed entries. */
  function safe(x) {
    const o = empty(), ok = k => /^[a-z0-9]{14}$/.test(k), obj = v => v && typeof v === 'object' && !Array.isArray(v), num = v => Number.isFinite(v) && v >= 0 ? v : 0;
    if (!obj(x)) return o;
    if (obj(x.stop)) for (const k of Object.keys(x.stop)) if (ok(k)) o.stop[k] = num(x.stop[k]) || 1;
    if (obj(x.jobs)) for (const k of Object.keys(x.jobs)) {
      const e = x.jobs[k]; if (!ok(k) || !obj(e) || !Number.isInteger(e.n) || e.n < 0 || !Number.isFinite(e.last) || !Array.isArray(e.ids)) continue;
      const i = e.ids.filter(v => typeof v === 'string' && ok(v)); if (!i.length) continue;
      const res = ['replied', 'later', 'won', 'lost'].includes(e.res) ? e.res : '';
      o.jobs[k] = { n: e.n, last: e.last, res, at: num(e.at) || e.last, until: num(e.until), named: e.named ? 1 : 0, again: e.again === 1 || e.again === 2 ? e.again : 0, back: e.back ? 1 : 0, was: Number.isInteger(e.was) && e.was > 0 ? e.was : 0, sent: Math.max(num(e.sent), e.n), ans: e.ans || res === 'replied' || res === 'later' ? 1 : 0, a0: e.a0 ? 1 : 0, l0: num(e.l0), seen: ['won', 'lost'].includes(e.seen) ? e.seen : '', seenSum: num(e.seenSum), on: Number.isInteger(e.on) && e.on > 0 && e.on <= MAX ? e.on : 0, on0: Number.isInteger(e.on0) && e.on0 > 0 && e.on0 <= MAX ? e.on0 : 0, why: res === 'lost' && WHY.includes(e.why) ? e.why : '', total: num(e.total), rev: num(e.rev), ids: i };
      if (typeof e.nick === 'string' && ok(e.nick)) o.jobs[k].nick = e.nick;
      if (typeof e.cur === 'string' && /^[A-Z$€£₹.]{1,4}$/i.test(e.cur)) o.jobs[k].cur = e.cur;
    }
    return o;
  }
  const api = { fill, gaps, settings, job, ids, own, common, name, hello, stopped, plan, mark, because, learn, detail, reviews, review, praise, site, move, adopt, undo, unsend, remember, putBack, results, message, subject, phone, email, safe, empty, MAX, LATER, FAR, GAP, DAILY };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.WonBackPlan = api;
})(typeof self !== 'undefined' ? self : this);
