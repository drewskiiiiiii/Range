/* ===== Recommendation engine: deterministic, rule-based, fully transparent ===== */
const Feedback = {
  stats(S = Store.s) {
    const m = {};
    for (const se of S.sessions) for (const it of se.items || []) {
      const o = m[it.ex] = m[it.ex] || { eff: 0, easy: 0, hard: 0, unc: 0, agg: 0, n: 0, last: 0 };
      o.n++; o.last = Math.max(o.last, se.ts);
      if (it.fb === 'effective') o.eff++; else if (it.fb === 'easy') o.easy++; else if (it.fb === 'hard') o.hard++;
      else if (it.fb === 'unc') o.unc++; else if (it.fb === 'agg') o.agg++;
    }
    return m;
  },
  /* record feedback + apply exclusion rules. Returns message or '' */
  apply(exId, fb) {
    const S = Store.s; let msg = '';
    if (fb === 'agg') { S.exclusions[exId] = { reason: 'Increased discomfort', ts: Date.now(), auto: true }; msg = 'Excluded from future routines. You can re-enable it in Profile → Excluded exercises.'; }
    else if (fb === 'unc') {
      const st = this.stats(S)[exId]; // already includes this session once it is saved; count pending as +1
      if (((st && st.unc) || 0) + 1 >= 2) { S.exclusions[exId] = { reason: 'Repeatedly uncomfortable', ts: Date.now(), auto: true }; msg = 'Marked uncomfortable twice — excluded from future routines (re-enable in Profile).'; }
      else msg = 'Noted. It will be used less; if it happens again it will be excluded.';
    }
    Store.save(); return msg;
  }
};

const ROUTINES = {
  auto: { n: 'Personalised (auto)', d: 'Chosen from your biggest priorities today.', mask: null },
  full: { n: 'Full-body mobility', d: 'Balanced head-to-toe session guided by your priorities.', mask: null },
  upper: { n: 'Upper-body mobility', d: 'Shoulders, upper back, chest and neck.', mask: { sh_flex: 1, sh_er: 1, btb: 1, t_rot: 1, t_ext: 1, overhead: 1, neck: 1, traps: 1, chest: 1, posture: 1 } },
  lower: { n: 'Lower-body mobility', d: 'Ankles, hips, hamstrings, quads and calves.', mask: { ankle: 1, hip_ir: 1, hip_er: 1, hip_flex: 1, hams: 1, add: 1, squat: .8, balance: .6, quad: 1, calf: 1, foot: .7, glute: .8, knee: .5 } },
  hip: { n: 'Hip mobility', d: 'Rotation, flexor length and inner-thigh mobility.', mask: { hip_ir: 1, hip_er: 1, hip_flex: 1, add: 1, glute: .8, hams: .4, squat: .5 } },
  ankle: { n: 'Ankle mobility', d: 'Dorsiflexion, calves and foot control.', mask: { ankle: 1, calf: 1, foot: .8, balance: .5 } },
  shoulder: { n: 'Shoulder mobility', d: 'Overhead reach, rotation and chest openness.', mask: { sh_flex: 1, sh_er: 1, btb: 1, overhead: 1, chest: .8, traps: .5, posture: .5, t_ext: .4 } },
  thoracic: { n: 'Thoracic mobility', d: 'Upper-back extension and rotation.', mask: { t_ext: 1, t_rot: 1, posture: .6, overhead: .5, chest: .4 } },
  squat: { n: 'Squat-depth improvement', d: 'Ankle, hip, adductor and trunk work for a deeper, stronger squat.', mask: { squat: 1, ankle: 1, hip_flex: .8, add: .9, hip_er: .6, hip_ir: .5, t_ext: .7, glute: .7, hams: .4, core: .4, overhead: .3 } },
  posture: { n: 'Posture & movement quality', d: 'Upper-back position, chest, neck and trunk control.', mask: { posture: 1, t_ext: 1, chest: 1, neck: .8, traps: .6, hip_flex: .6, core: .6, glute: .5, lowback: .4 } },
  flex: { n: 'General flexibility', d: 'Lengthening the major muscle groups.', mask: { hams: 1, add: 1, hip_flex: 1, quad: 1, calf: .8, sh_flex: .6, chest: .6, lowback: .3 } },
  recovery: { n: 'Recovery & gentle mobility', d: 'Easy, low-intensity movement for tired or sore days.', mask: null, gentle: true }
};

const Needs = {
  compute(S = Store.s) {
    const N = {};
    const get = k => N[k] || (N[k] = { L: 0, R: 0, why: [], src: [] });
    const add = (k, side, v, why, src) => {
      v = clamp(v, 0, 1); if (v <= 0) return; const n = get(k);
      for (const sd of side === 'B' ? ['L', 'R'] : [side]) n[sd] = 1 - (1 - n[sd]) * (1 - v);
      if (why) n.why.push(why); if (src) n.src.push(src);
    };
    // 1) mobility tests (latest result, damped by improvement trend)
    for (const t of TESTS) {
      const rec = Tests.latest(t.id); if (!rec) continue;
      const w = Tests.weaker(t, rec), h = Tests.hist(t.id);
      for (const sd of Tests.sides(t)) {
        const pc = rec.pc && rec.pc[sd], v = Tests.num(rec, sd);
        let base = pc != null ? [.05, .35, .65, .95][pc] : (v != null ? .3 : null);
        if (base == null) continue;
        let note = '';
        if (w && !w.noisy && w.side === sd) { base = Math.min(1, Math.max(base, .3) + Math.min(.25, w.rel * .8)); note = ' (more restricted than the other side)'; }
        const tr = Tests.trend(t, sd);
        if (tr && tr.days >= 14 && tr.real) {
          const f = clamp(Math.abs(tr.change) / t.scale, 0, 1);
          if (tr.change > 0) { base *= 1 - .5 * f; note += ' — improving, so priority is reduced'; } else { base = Math.min(1, base * (1 + .2 * f)); note += ' — has dropped since baseline'; }
        }
        const pcs = h.map(r => r.pc && r.pc[sd]).filter(x => x != null);
        if (pcs.length >= 2 && (h[h.length - 1].ts - h[0].ts) / DAY >= 14 && pcs[pcs.length - 1] < pcs[0]) base *= 1 - .15 * (pcs[0] - pcs[pcs.length - 1]);
        const lab = (t.sided ? sideName(sd) + ' ' : '') + t.n.toLowerCase().replace(/ \(.*\)/, '') + (pc != null ? ': ' + PERCEIVED[pc].toLowerCase() : '');
        add(t.id, sd, base, lab + note, { t: 'test', id: t.id });
        if (t.id === 'ankle') add('calf', sd, base * .35, null);
      }
      if (t.id === 'squat' && rec.comp) for (const c of rec.comp) { const cc = SQUAT_COMPS.find(x => x.id === c); if (cc) for (const k in cc.fix) add(k, 'B', cc.fix[k] * .7, `Squat test: ${cc.n.toLowerCase()}`, { t: 'comp' }); }
    }
    // 2) body map entries
    for (const e of S.body) {
      const km = REGION_KEYS[e.region]; if (!km) continue;
      for (const ty of e.types) {
        const mult = (ISSUE_TYPES.find(x => x.id === ty) || { mult: .5 }).mult;
        const lim = e.limits === 'yes' ? 1.15 : e.limits === 'some' ? 1.05 : 1;
        for (const k in km) add(k, e.side, (e.sev || 5) / 10 * mult * km[k] * lim, k === Object.keys(km)[0] ? `${sideName(e.side)} ${RMAP[e.region].n.toLowerCase()}: ${ISSUE_TYPES.find(x => x.id === ty).n.toLowerCase()} ${e.sev}/10` : null, { t: 'body', id: e.region });
      }
    }
    // 3) mobility-type symptoms
    for (const y of S.symptoms) if (!y.resolved && ['tight', 'stiff', 'rom'].includes(y.kind)) for (const k in REGION_KEYS[y.region] || {}) add(k, y.side, .35 * REGION_KEYS[y.region][k], null, { t: 'sym' });
    // 4) goals
    for (const gid of S.profile.goals) { const g = GOALS.find(x => x.id === gid); if (g) for (const k in g.fix) add(k, 'B', .3 * g.fix[k], `Goal: ${g.n.toLowerCase()}`, { t: 'goal' }); }
    // 5) sustained effectiveness lowers priority gradually (never raises intensity)
    const cut = Date.now() - 28 * DAY, eff = {};
    const fbBad = new Set();
    for (const se of S.sessions) if (se.ts >= cut) for (const it of se.items || []) { const ex = EXMAP[it.ex]; if (!ex) continue; if (it.fb === 'effective') for (const k in ex.fix) if (ex.fix[k] >= .5) eff[k] = (eff[k] || 0) + ex.fix[k]; if (it.fb === 'unc' || it.fb === 'agg') for (const k in ex.fix) fbBad.add(k); }
    for (const k in eff) if (N[k] && !fbBad.has(k)) { const f = eff[k] >= 6 ? .8 : eff[k] >= 3 ? .9 : 1; if (f < 1) { N[k].L *= f; N[k].R *= f; N[k].why.push('Exercises for this have felt effective — priority gently reduced'); } }
    return N;
  },
  eff(n) { return n ? .6 * Math.max(n.L, n.R) + .4 * (n.L + n.R) / 2 : 0; },
  ranked(N) { return Object.keys(N).map(k => ({ k, v: this.eff(N[k]), n: N[k] })).filter(x => x.v > .05).sort((a, b) => b.v - a.v); }
};

const Engine = {
  equipOK(ex, S = Store.s) { return ex.eq.every(e => S.profile.equipment[e]); },
  posOf(ex) { const b = Fig.build(ex); return -b.A.hip[1] < 38 ? 'floor' : 'stand'; },
  /* candidate pool after hard filters */
  pool(S, sf, o = {}) {
    const P = S.profile.prefs, out = [];
    for (const ex of EX) {
      if (!this.equipOK(ex, S)) continue;
      if (P.noFR && ex.c === 'FR') continue; if (P.noPNF && ex.c === 'PNF') continue;
      if ((o.gentle || P.gentle) && (ex.d > 1 || ex.c === 'PNF')) continue;
      if (o.exclude && o.exclude.has(ex.id)) continue;
      const sc = Safety.screen(ex, sf, S); if (!sc.sides.length) continue;
      out.push({ ex, sides: sc.sides, caution: sc.caution });
    }
    return out;
  },
  sideSplit(ex, sides, needs) {
    if (!ex.uni) return [{ side: 'B', f: 1 }];
    if (sides.length === 1) return [{ side: sides[0], f: 1 }];
    let a = 0; for (const k in ex.fix) { const n = needs[k]; if (n) a += ex.fix[k] * (n.L - n.R); }
    const tot = Object.keys(ex.fix).reduce((s, k) => s + ex.fix[k], 0) || 1; a /= tot;
    if (Math.abs(a) < .08) return [{ side: 'L', f: 1 }, { side: 'R', f: 1 }];
    const tight = a > 0 ? 'L' : 'R', other = tight === 'L' ? 'R' : 'L';
    return [{ side: tight, f: 1.25, tighter: true }, { side: other, f: .9 }]; // tighter side goes first and gets a little longer
  },
  est(ex, segs, tr) { return segs.reduce((s, g) => s + g.sec, 0) + (segs.length - 1) * 3 + tr; },
  generate(o = {}) {
    const S = Store.s, P = S.profile.prefs, kind = o.kind || 'auto', R = ROUTINES[kind] || ROUTINES.auto;
    const minutes = o.minutes || S.profile.defaultMin, T = minutes * 60, tr = P.transition ?? 5;
    const sf = Safety.compute(S);
    const blockers = sf.urgent.filter(u => u.emergency);
    if (blockers.length) return { blocked: true, reason: 'urgent', urgent: sf.urgent };
    const needs = Needs.compute(S), rnd = rng((o.seed ?? (dkey() + ':' + S.seed)) + kind + minutes);
    // category mask (or user-selected regions)
    let mask = R.mask;
    if (o.regions && o.regions.length) { mask = {}; for (const r of o.regions) for (const k in REGION_KEYS[r] || {}) mask[k] = Math.max(mask[k] || 0, REGION_KEYS[r][k]); }
    // baseline so that targeted sessions still work for users with no assessments
    const N = {}; const keys = new Set([...Object.keys(needs), ...(mask ? Object.keys(mask) : [])]);
    for (const k of keys) { const n = needs[k] || { L: 0, R: 0, why: [], src: [] }; const m = mask ? (mask[k] || 0) : 1; const base = mask ? .3 * m : (Object.keys(needs).length ? 0 : .25); N[k] = { L: Math.max(n.L, base), R: Math.max(n.R, base), why: n.why, src: n.src, base: n.L === 0 && n.R === 0 }; }
    const pool = this.pool(S, sf, { gentle: R.gentle, exclude: o.exclude });
    const st = Feedback.stats(S);
    const recent = S.sessions.slice(-3).reverse();
    const used = {}; // recency penalty
    recent.forEach((se, i) => { for (const it of se.items || []) used[it.ex] = Math.max(used[it.ex] || 0, [.3, .2, .1][i]); });
    const covered = {}; const chosen = [];
    const mw = k => mask ? (mask[k] || 0) : 1;
    const relevance = (c, remaining) => {
      let rel = 0, total = 0;
      for (const k in c.ex.fix) { const n = N[k]; if (!n) continue; const need = Needs.eff(n) * (1 - (covered[k] || 0)); rel += c.ex.fix[k] * need * mw(k); }
      if (o.regions && o.regions.length) { let hit = 0; for (const r of o.regions) if (c.ex.t.includes(r)) hit += 1; else if (c.ex.t2.includes(r)) hit += .4; rel += hit * .35; }
      let s = rel;
      const f = st[c.ex.id] || {};
      if (S.favorites.includes(c.ex.id)) s += .1;
      s += Math.min(.2, (f.eff || 0) * .05); s -= Math.min(.4, (f.hard || 0) * .12); s -= Math.min(.6, (f.unc || 0) * .3); s -= Math.min(.15, (f.easy || 0) * .04);
      s -= used[c.ex.id] || 0; if (c.caution) s -= .15;
      if (mask) { let mm = 0; for (const k in c.ex.fix) mm += c.ex.fix[k] * mw(k); if (mm < .45) s -= 1; } // keep category focused
      for (const ch of chosen) { if (ch.ex.t[0] === c.ex.t[0]) s -= .12; if (ch.ex.c === c.ex.c) s -= .03; }
      return s + rnd() * .05;
    };
    const dur = (ex, caut) => Math.round(ex.dur * (caut ? .7 : 1) * (P.gentle || R.gentle ? .85 : 1) / 5) * 5;
    const build = c => {
      const split = this.sideSplit(c.ex, c.sides, N);
      const segs = split.map(sp => ({ side: sp.side, sec: Math.max(15, Math.round(dur(c.ex, c.caution) * sp.f / 5) * 5) }));
      return { ...c, segs, sec: this.est(c.ex, segs, tr) };
    };
    let remaining = T, taken = new Set();
    const take = (c, slot) => { const b = build(c); b.slot = slot; chosen.push(b); taken.add(c.ex.id); remaining -= b.sec; for (const k in c.ex.fix) covered[k] = Math.min(.85, 1 - (1 - (covered[k] || 0)) * (1 - .55 * c.ex.fix[k])); };
    const best = (filter, minScore) => {
      let bc = null, bs = -1e9;
      for (const c of pool) { if (taken.has(c.ex.id) || !filter(c)) continue; const b = build(c); if (b.sec > remaining + 12) continue; const s = relevance(c, remaining); if (s > bs) { bs = s; bc = c; } }
      return bc && bs >= minScore ? { c: bc, s: bs } : null;
    };
    const scores = {};
    if (T >= 480 && kind !== 'recovery' && !(o.noPrep)) { const p = best(c => ['FR', 'CAR', 'DS'].includes(c.ex.c), .12); if (p) { take(p.c, 'prep'); scores[p.c.ex.id] = p.s; } }
    let finalReserve = 0;
    if (T >= 600) { const f = best(c => ['ACT', 'MC'].includes(c.ex.c), .18); if (f) { finalReserve = build(f.c).sec; scores[f.c.ex.id] = f.s; chosen._fin = f.c; taken.add(f.c.ex.id); } }
    remaining -= finalReserve;
    for (let guard = 0; guard < 30 && remaining > 25; guard++) {
      const b = best(c => c.ex.c !== 'FR' || chosen.filter(x => x.ex.c === 'FR').length < 2, .06);
      if (!b) break; take(b.c, 'main'); scores[b.c.ex.id] = b.s;
    }
    if (chosen._fin) { remaining += finalReserve; take(chosen._fin, 'final'); }
    // never return an empty routine: fall back to the gentlest generally useful exercises
    if (!chosen.length) { for (const c of pool.filter(c => c.ex.d === 1).slice(0, 4)) if (remaining > 40) take(c, 'main'); }
    // fit: drop lowest scored main items if > 12% over, then scale durations gently
    let total = () => chosen.reduce((s, c) => s + c.sec, 0);
    while (chosen.length > 1 && total() > T * 1.12) { let wi = -1, ws = 1e9; chosen.forEach((c, i) => { if (c.slot === 'main' && (scores[c.ex.id] ?? 0) < ws) { ws = scores[c.ex.id] ?? 0; wi = i; } }); if (wi < 0) break; chosen.splice(wi, 1); }
    const work = chosen.reduce((s, c) => s + c.segs.reduce((q, g) => q + g.sec, 0), 0), over = chosen.reduce((s, c) => s + (c.segs.length - 1) * 3 + tr, 0);
    const k = clamp((T - over) / (work || 1), .8, 1.25);
    for (const c of chosen) { for (const g of c.segs) g.sec = Math.max(20, Math.round(g.sec * k / 5) * 5); c.sec = this.est(c.ex, c.segs, tr); }
    // order: foam rolling → CARs/dynamic → active → static/PNF → activation/control; group by body position
    chosen.sort((a, b) => (PHASE[a.ex.c] - PHASE[b.ex.c]));
    let lastPos = null;
    for (let i = 0; i < chosen.length;) { let j = i; while (j < chosen.length && Math.floor(PHASE[chosen[j].ex.c]) === Math.floor(PHASE[chosen[i].ex.c]) ) j++; const grp = chosen.slice(i, j); const first = lastPos; grp.sort((a, b) => ((this.posOf(a.ex) === first) ? 0 : 1) - ((this.posOf(b.ex) === first) ? 0 : 1) || this.posOf(a.ex).localeCompare(this.posOf(b.ex))); chosen.splice(i, grp.length, ...grp); lastPos = this.posOf(grp[grp.length - 1].ex); i = j; }
    const items = chosen.map(c => ({ ex: c.ex.id, segs: c.segs, caution: c.caution, why: this.why(c, N, needs, scores[c.ex.id], R), note: c.caution ? 'Shortened and kept gentle because of reported discomfort nearby.' : '' }));
    return { id: uid(), kind, name: R.n, minutes, sec: items.reduce((s, it) => s + this.est(EXMAP[it.ex], it.segs, tr), 0), items, ts: Date.now(), seed: o.seed, regions: o.regions || null,
      priorities: Needs.ranked(needs).slice(0, 4).map(x => x.k), hadData: Object.keys(needs).length > 0 };
  },
  why(c, N, needs, score, R) {
    const w = [];
    const contrib = Object.keys(c.ex.fix).map(k => ({ k, v: c.ex.fix[k] * Needs.eff(N[k]) })).filter(x => x.v > .08).sort((a, b) => b.v - a.v).slice(0, 2);
    for (const x of contrib) { const n = N[x.k]; const why = (needs[x.k] && needs[x.k].why[0]) || (n && n.base ? 'Included to cover this area in this session type' : ''); w.push(`${KEYS[x.k]}${why ? ' — ' + why : ''}`); }
    if (!w.length) w.push(R && R.gentle ? 'Gentle, low-intensity movement for recovery' : 'General mobility variety');
    if (c.segs.length > 1 && c.segs[0].tighter) w.push(`More time on the ${sideName(c.segs[0].side).toLowerCase()} side — it looked more restricted`);
    if (c.segs.length === 1 && c.ex.uni && c.segs[0].side !== 'B') w.push(`${sideName(c.segs[0].side)} side only — the other side is currently screened out for comfort`);
    return w;
  },
  /* ranked substitutes for an item, excluding exercises already in the routine */
  subs(itemExId, inRoutine = [], tried = []) {
    const S = Store.s, ex = EXMAP[itemExId], sf = Safety.compute(S), needs = Needs.compute(S);
    const pool = this.pool(S, sf, {}); const skip = new Set([...inRoutine, ...tried]);
    const out = [];
    for (const c of pool) {
      if (skip.has(c.ex.id) || c.ex.id === itemExId) continue;
      let ov = 0; for (const k in ex.fix) ov += (c.ex.fix[k] || 0) * ex.fix[k];
      const listed = ex.subs.includes(c.ex.id) || (c.ex.subs || []).includes(ex.id);
      const shared = c.ex.t.filter(t => ex.t.includes(t)).length;
      const s = ov + (listed ? 1 : 0) + shared * .3 + (c.ex.c === ex.c ? .1 : 0) - (c.caution ? .2 : 0) - Math.max(0, c.ex.d - ex.d) * .1;
      if (s > .3) out.push({ ...c, s });
    }
    return out.sort((a, b) => b.s - a.s || a.ex.id.localeCompare(b.ex.id));
  }
,
  /* replace routine item k with its best substitute; returns the new exercise or null */
  swapItem(r, k, tried) {
    const item = r.items[k], cand = this.subs(item.ex, r.items.map(x => x.ex), tried)[0]; if (!cand) return null;
    tried.push(cand.ex.id);
    const old = EXMAP[item.ex], f = (item.segs.reduce((a, g) => a + g.sec, 0) / item.segs.length) / old.dur;
    const split = this.sideSplit(cand.ex, cand.sides, Needs.compute());
    item.segs = split.map(sp => ({ side: sp.side, sec: Math.max(15, Math.round(cand.ex.dur * f * sp.f / 5) * 5) }));
    item.ex = cand.ex.id; item.why = [`Substituted for ${old.n}`]; item.caution = cand.caution; item.note = '';
    const tr = Store.s.profile.prefs.transition ?? 5; r.sec = r.items.reduce((a, it) => a + this.est(EXMAP[it.ex], it.segs, tr), 0);
    return cand.ex;
  }
};
