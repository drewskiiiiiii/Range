/* ===== Progress tracking ===== */
const Prog = {
  wk(t) { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime() - ((d.getDay() + 6) % 7) * DAY; },
  weeks(n = 8) {
    const S = Store.s, cur = this.wk(Date.now()), out = [];
    for (let i = n - 1; i >= 0; i--) { const st = cur - i * 7 * DAY; out.push({ start: st, cur: i === 0, count: 0, sec: 0, l: i === 0 ? 'Now' : fmtDate(st).replace(/\s?\d+$/, '') + ' ' + new Date(st).getDate() }); }
    for (const se of S.sessions) { const w = out.find(x => se.ts >= x.start && se.ts < x.start + 7 * DAY); if (w) { w.count++; w.sec += se.sec || 0; } }
    return out;
  },
  days7() {
    const S = Store.s, out = [], today = new Date(); today.setHours(0, 0, 0, 0);
    for (let i = 6; i >= 0; i--) { const st = today.getTime() - i * DAY; const ss = S.sessions.filter(s => s.ts >= st && s.ts < st + DAY); out.push({ st, l: 'SMTWTFS'[new Date(st).getDay()], n: ss.length, sec: ss.reduce((a, s) => a + (s.sec || 0), 0), today: i === 0 }); }
    return out;
  },
  totals() {
    const S = Store.s, ws = this.weeks(52); let streak = 0;
    for (let i = ws.length - 1; i >= 0; i--) { if (ws[i].count >= 1) streak++; else if (!ws[i].cur) break; }
    return { n: S.sessions.length, sec: S.sessions.reduce((a, s) => a + (s.sec || 0), 0), week: ws[ws.length - 1].count, weekSec: ws[ws.length - 1].sec, streak, avgWeek: ws.slice(-4).reduce((a, w) => a + w.count, 0) / 4 };
  },
  areas() {
    const m = {};
    for (const se of Store.s.sessions) for (const it of se.items || []) { const ex = EXMAP[it.ex]; if (!ex) continue; const w = Math.max(1, (it.sec || 30)) / 60; for (const r of ex.t) m[r] = (m[r] || 0) + w; for (const r of ex.t2) m[r] = (m[r] || 0) + w * .35; }
    return Object.entries(m).map(([r, v]) => ({ r, v })).sort((a, b) => b.v - a.v);
  },
  tests() {
    const out = [];
    for (const t of TESTS) { const h = Tests.hist(t.id); if (!h.length) continue; out.push({ t, h, sides: Tests.sides(t).map(s => ({ s, tr: Tests.trend(t, s), last: Tests.num(h[h.length - 1], s), first: Tests.num(h[0], s) })) }); }
    return out;
  },
  retestDue() { const ts = Store.s.tests.map(r => r.ts); if (!ts.length) return null; const last = Math.max(...ts); const d = (Date.now() - last) / DAY; return d >= 14 ? Math.floor(d) : null; },
  tightness(region) {
    // average reported severity over time from check-ins (step function by date)
    const h = Store.s.bodyHist.filter(x => (!region || x.region === region) && x.types && x.types.some(t => ['tight', 'limited', 'pain'].includes(t)));
    if (!h.length) return [];
    const byDay = {}; const latest = {};
    for (const x of h.slice().sort((a, b) => a.ts - b.ts)) { latest[x.region + x.side] = x.sev; const vals = Object.values(latest).filter(v => v > 0); byDay[dkey(x.ts)] = [x.ts, vals.length ? +(vals.reduce((a, b) => a + b, 0) / vals.length).toFixed(1) : 0]; }
    return Object.values(byDay);
  }
};
