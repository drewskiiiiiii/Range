/* ===== Views B: Routines, Library, Progress, Profile, Onboarding ===== */
const rTabs = cur => `<div class="tabs">${[['', 'For you'], ['generate', 'Generator'], ['saved', 'Saved'], ['history', 'History']].map(([k, n]) => `<a href="#/routines/${k}" class="${(cur || '') === k ? 'on' : ''}">${n}</a>`).join('')}</div>`;
const DURS = [5, 10, 15, 20];
App.views.routines = (sub = '') => {
  const S = Store.s, head = `<div class="page-h"><div><h1>Routines</h1><p>Deterministic and transparent — every exercise shows why it was chosen.</p></div></div>${rTabs(sub)}`;
  if (sub === 'saved') return head + `<div class="stack">${S.saved.length ? S.saved.map(r => `<div class="card flat"><div class="row sb w"><div><h3>${esc(r.name)}</h3><p class="xs mute">${r.items.length} exercises · about ${fmtMin(r.sec || 0)} · saved ${fmtDate(r.ts)}</p></div><div class="row"><button class="btn primary sm" data-act="start-saved" data-id="${r.id}">${ic('play')}Start</button><button class="btn sm" data-act="rename-saved" data-id="${r.id}">Rename</button><button class="btn ghost sm" data-act="del-saved" data-id="${r.id}" aria-label="Delete">${ic('trash')}</button></div></div>
      <div class="chips" style="margin-top:10px">${r.items.map(it => `<span class="tag">${esc(EXMAP[it.ex] ? EXMAP[it.ex].n : it.ex)}</span>`).join('')}</div></div>`).join('') : '<div class="card"><div class="empty">No saved routines yet. Generate one and tap “Save”.</div></div>'}</div>`;
  if (sub === 'history') return head + `<div class="stack s">${S.sessions.length ? S.sessions.slice().reverse().slice(0, 60).map(se => `<details class="card flat"><summary style="cursor:pointer;list-style:none"><div class="row sb"><div><h3>${esc(se.name)}</h3><p class="xs mute">${new Date(se.ts).toLocaleString(undefined, { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })} · ${fmtMin(se.sec)} · ${se.items.length} exercises${se.partial ? ' · ended early' : ''}</p></div>${ic('chev')}</div></summary>
      <div class="stack s" style="margin-top:12px">${se.items.map(it => `<div class="row sb sm"><span>${esc(EXMAP[it.ex] ? EXMAP[it.ex].n : it.ex)}</span><span class="mute">${fmtDur(it.sec || 0)}${it.fb ? ' · ' + FB.find(f => f.id === it.fb).n.toLowerCase() : ''}</span></div>`).join('')}<div class="row" style="margin-top:6px"><button class="btn sm" data-act="repeat" data-id="${se.id}">Repeat this routine</button></div></div></details>`).join('') : '<div class="card"><div class="empty">Completed routines will appear here.</div></div>'}</div>`;
  if (sub === 'generate') {
    const g = App.gen = App.gen || { kind: 'auto', min: S.profile.defaultMin, regions: [] };
    const d = App.draft;
    return head + `<div class="stack l"><div class="grid gl2" style="align-items:start"><section class="card stack">
      <div class="field"><div class="label">ROUTINE TYPE</div><div class="chips" id="g-kind">${Object.entries(ROUTINES).map(([k, r]) => `<button class="chip ${g.kind === k ? 'on' : ''}" data-act="g-kind" data-k="${k}">${r.n.replace(' (auto)', '')}</button>`).join('')}</div><p class="xs mute">${esc(ROUTINES[g.kind].d)}</p></div>
      <div class="field"><div class="label">DURATION</div><div class="row w"><div class="chips">${DURS.map(m => `<button class="chip ${g.min === m ? 'on' : ''}" data-act="g-min" data-m="${m}">${m} min</button>`).join('')}</div><div class="row" style="gap:6px"><input type="number" id="g-custom" min="3" max="60" placeholder="Custom" style="width:96px" value="${DURS.includes(g.min) ? '' : g.min}"><span class="mute sm">min</span></div></div></div>
      <div class="field"><div class="label">TARGET SPECIFIC AREAS (OPTIONAL)</div><div class="chips">${REGIONS.map(r => `<button class="chip ${g.regions.includes(r.id) ? 'on' : ''}" data-act="g-reg" data-r="${r.id}">${r.n}</button>`).join('')}</div></div>
      <button class="btn primary block" data-act="g-go">Generate routine</button></section>
     <section>${d && App.draftSrc === 'gen' ? draftView(d) : '<div class="card"><div class="empty">Choose a type and duration, then generate.<br>You can swap or remove any exercise before starting.</div></div>'}</section></div></div>`;
  }
  // for you
  const sf = Safety.compute(), cats = ['auto', 'squat', 'hip', 'ankle', 'shoulder', 'thoracic', 'posture', 'recovery'];
  const picks = Needs.ranked(Needs.compute()).slice(0, 3).map(x => x.k);
  return head + `<div class="stack l">${urgentBanner(sf)}
   <section><div class="row sb" style="margin-bottom:10px"><h2>Suggested for today</h2><div class="chips">${[5, 10, 15, 20].map(m => `<button class="chip ${(App.forMin || S.profile.defaultMin) === m ? 'on' : ''}" data-act="for-min" data-m="${m}">${m} min</button>`).join('')}</div></div>
   ${(() => { const r = Engine.generate({ kind: 'auto', minutes: App.forMin || S.profile.defaultMin, seed: dkey() + ':' + S.seed }); App.draft = r.blocked ? null : r; App.draftSrc = 'for'; return r.blocked ? '<div class="card"><div class="empty">Routines are paused while a red-flag symptom is unresolved.</div></div>' : draftView(r, true); })()}</section>
   <section><h2 style="margin-bottom:10px">Focused sessions</h2><div class="grid g4">${cats.slice(1).map(k => `<button class="card flat" style="text-align:left;cursor:pointer" data-act="cat" data-k="${k}"><b>${ROUTINES[k].n}</b><div class="xs mute" style="margin-top:4px">${ROUTINES[k].d}</div></button>`).join('')}</div>
   ${picks.length ? `<p class="xs mute" style="margin-top:10px">Your current top priorities: ${picks.map(k => KEYS[k]).join(', ')}.</p>` : ''}</section></div>`;
};
function draftView(r, plain) {
  return `<div class="card hero stack"><div class="row sb w"><div><h2>${esc(r.name)}</h2><p class="mute sm">${r.items.length} exercises · about ${fmtMin(r.sec)}${r.regions ? ' · ' + r.regions.map(x => RMAP[x].n).join(', ') : ''}</p></div>
   <div class="row"><button class="icon-btn" data-act="shuffle-draft" title="Different routine" aria-label="Different routine">${ic('refresh')}</button><button class="btn" data-act="save-draft">Save</button><button class="btn primary" data-act="start-draft">${ic('play')}Start</button></div></div>
   ${r.items.length ? routineList(r, { edit: true }) : '<div class="empty">No suitable exercises were found with your current equipment and safety settings. Try a different type or check Profile → Equipment.</div>'}
   ${!r.hadData ? `<p class="xs mute">Not personalised yet — <a href="#/assess/body">add body-map areas</a> or <a href="#/assess/tests">take a test</a>.</p>` : ''}</div>`;
}

/* ---------------- LIBRARY ---------------- */
App.lib = { q: '', cat: '', reg: '', eq: '', fav: false, d: 0 };
App.views.library = (id) => {
  const S = Store.s, f = App.lib;
  if (id && EXMAP[id]) { setTimeout(() => { history.replaceState(null, '', '#/library'); exDetail(id); }, 0); }
  const list = EX.filter(e => (!f.q || (e.n + ' ' + e.t.map(t => RMAP[t].n).join(' ') + ' ' + e.t2.map(t => RMAP[t].n).join(' ') + ' ' + CATS[e.c]).toLowerCase().includes(f.q.toLowerCase())) && (!f.cat || e.c === f.cat) && (!f.reg || e.t.includes(f.reg) || e.t2.includes(f.reg)) && (!f.eq || (f.eq === 'none' ? e.eq.length === 0 : e.eq.includes(f.eq))) && (!f.fav || S.favorites.includes(e.id)) && (!f.d || e.d === f.d));
  return `<div class="page-h"><div><h1>Exercise library</h1><p>${EX.length} exercises with animated demonstrations — all stored locally, so they work offline.</p></div></div>
  <div class="stack"><div class="row"><div class="grow" style="position:relative"><input type="search" id="lib-q" placeholder="Search exercises, muscles, categories…" value="${esc(f.q)}" aria-label="Search exercises"></div></div>
  <div class="scroll-x"><button class="chip ${!f.cat ? 'on' : ''}" data-act="lib" data-k="cat" data-v="">All</button>${Object.entries(CATS).map(([k, n]) => `<button class="chip ${f.cat === k ? 'on' : ''}" data-act="lib" data-k="cat" data-v="${k}">${n}</button>`).join('')}</div>
  <div class="row w"><select id="lib-reg" style="width:auto;min-width:150px" aria-label="Target area"><option value="">All target areas</option>${REGIONS.map(r => `<option value="${r.id}" ${f.reg === r.id ? 'selected' : ''}>${r.n}</option>`).join('')}</select>
   <select id="lib-eq" style="width:auto" aria-label="Equipment"><option value="">Any equipment</option><option value="none" ${f.eq === 'none' ? 'selected' : ''}>Bodyweight only</option><option value="roller" ${f.eq === 'roller' ? 'selected' : ''}>Foam roller</option><option value="wall" ${f.eq === 'wall' ? 'selected' : ''}>Wall</option><option value="bench" ${f.eq === 'bench' ? 'selected' : ''}>Bench / chair</option></select>
   <select id="lib-d" style="width:auto" aria-label="Difficulty"><option value="0">Any level</option>${['Beginner', 'Intermediate', 'Advanced'].map((n, i) => `<option value="${i + 1}" ${f.d === i + 1 ? 'selected' : ''}>${n}</option>`).join('')}</select>
   <button class="chip ${f.fav ? 'on' : ''}" data-act="lib-fav">${ic('star')} Favourites</button></div>
  <p class="xs mute">${list.length} exercise${list.length === 1 ? '' : 's'}</p>
  <div class="grid gl2" id="lib-list">${list.map(libCard).join('') || '<div class="card"><div class="empty">No matches. Try clearing a filter.</div></div>'}</div></div>`;
};
const libCard = e => { const S = Store.s; const ex = S.exclusions[e.id]; return `<div class="li" data-act="ex" data-id="${e.id}">${th(e.id)}<div class="grow"><h3>${esc(e.n)}</h3><div class="sub">${CATS[e.c]} · ${['Beginner', 'Intermediate', 'Advanced'][e.d - 1]}</div><div class="sub">${e.t.map(t => RMAP[t].n).join(', ')}${e.eq.length ? ' · ' + e.eq.join(', ') : ''}</div></div>${ex ? '<span class="tag bad">Excluded</span>' : ''}<span class="fav ${S.favorites.includes(e.id) ? 'on' : ''}" aria-hidden="true">${ic('star')}</span></div>`; };
function exDetail(id) {
  const e = EXMAP[id], S = Store.s, st = Feedback.stats(S)[id] || {}, exc = S.exclusions[id], fav = S.favorites.includes(id);
  const sf = Safety.compute(S), sc = Safety.screen(e, sf, S);
  App.modal(`<div class="hd"><div><h2>${esc(e.n)}</h2><div class="chips" style="margin-top:6px"><span class="tag acc">${CATS[e.c]}</span><span class="tag">${['Beginner', 'Intermediate', 'Advanced'][e.d - 1]}</span>${e.eq.length ? e.eq.map(q => `<span class="tag">${q}</span>`).join('') : '<span class="tag">Bodyweight</span>'}</div></div><div class="row"><button class="icon-btn ${fav ? '' : ''}" data-act="fav" data-id="${id}" aria-label="${fav ? 'Remove from' : 'Add to'} favourites" style="${fav ? 'color:var(--warn)' : ''}">${ic('star')}</button><button class="icon-btn" data-act="close" aria-label="Close">${ic('x')}</button></div></div>
  <div class="stack">
   <div class="stage" data-anim="${id}"><span class="cap">ANIMATED DEMONSTRATION — highlighted = target · dashed = movement</span></div>
   <div class="frames"><div><div class="label">START</div><div class="stage sm" data-fig="${id}" data-t="0" data-arrows="0"></div></div><div><div class="label">END</div><div class="stage sm" data-fig="${id}" data-t="1"></div></div></div>
   ${exc ? `<div class="alert bad">${ic('warn')}<div class="sm"><b>Excluded from your routines</b> — ${esc(exc.reason)}. <button class="btn sm" style="margin-left:8px" data-act="reenable" data-id="${id}">Re-enable</button></div></div>` : (!sc.sides.length ? `<div class="alert warn">${ic('warn')}<div class="sm">Currently screened out for you: ${esc(sc.reasons.join('; ') || 'equipment')}.</div></div>` : '')}
   <div class="grid g2"><div class="card flat"><div class="label">PRIMARY TARGETS</div>${e.t.map(t => `<span class="tag acc">${RMAP[t].n}</span>`).join(' ')}</div><div class="card flat"><div class="label">SECONDARY</div>${e.t2.length ? e.t2.map(t => `<span class="tag">${RMAP[t].n}</span>`).join(' ') : '<span class="mute sm">—</span>'}</div></div>
   <div class="card flat"><div class="label">RECOMMENDED</div><b>${e.dur}s${e.uni ? ' per side' : ''}</b> <span class="mute">· ${esc(e.reps)}</span><div class="xs mute" style="margin-top:6px">Improves: ${Object.entries(e.fix).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([k]) => KEYS[k]).join(', ')}</div></div>
   <div><div class="label">HOW TO DO IT</div><ol class="steps">${e.steps.map(s => `<li>${esc(s)}</li>`).join('')}</ol></div>
   <div class="grid g2"><div><div class="label">COMMON MISTAKES</div><ul class="list-plain">${e.mist.map(s => `<li>${esc(s)}</li>`).join('')}</ul></div><div><div class="label">BREATHING</div><p class="sm mute">Breathe slowly through the nose: about ${e.br[0]} seconds in, ${e.br[1]} seconds out. Never hold your breath. Exhale into the stretch.</p></div></div>
   <div class="alert warn">${ic('warn')}<div><b class="sm">Safety</b><ul class="list-plain" style="margin-top:4px">${e.safe.map(s => `<li>${esc(s)}</li>`).join('')}${e.st.length ? `<li>Stresses: ${e.st.map(t => RMAP[t] ? RMAP[t].n.toLowerCase() : t).join(', ')} — avoid or reduce if these areas are painful.</li>` : ''}</ul></div></div>
   <div><div class="label">SUBSTITUTIONS</div><div class="chips">${e.subs.filter(s => EXMAP[s]).map(s => `<button class="chip" data-act="ex" data-id="${s}">${esc(EXMAP[s].n)}</button>`).join('')}</div></div>
   ${st.n ? `<div class="card flat"><div class="label">YOUR HISTORY WITH THIS</div><p class="sm">Done ${st.n}× · ${st.eff} effective · ${st.easy} too easy · ${st.hard} too difficult · ${st.unc + st.agg} uncomfortable</p></div>` : ''}
   <div class="row w"><button class="btn ${exc ? '' : 'danger'}" data-act="${exc ? 'reenable' : 'exclude'}" data-id="${id}">${exc ? 'Re-enable in routines' : 'Mark as uncomfortable / exclude'}</button></div>
  </div>`, { label: e.n, wide: true });
}

/* ---------------- PROGRESS ---------------- */
App.views.progress = () => {
  const S = Store.s, tot = Prog.totals(), ws = Prog.weeks(8), areas = Prog.areas().slice(0, 6), ts = Prog.tests(), st = Feedback.stats(S);
  const sel = App.progReg || '';
  const tn = Prog.tightness(sel);
  const exRows = Object.entries(st).filter(([id]) => EXMAP[id]).sort((a, b) => b[1].n - a[1].n).slice(0, 12);
  const mx = Math.max(1, ...areas.map(a => a.v));
  const lr = ts.filter(x => x.t.sided && x.t.kind !== 'rate').map(x => ({ x, l: x.sides.find(s => s.s === 'L'), r: x.sides.find(s => s.s === 'R') })).filter(o => o.l.last != null && o.r.last != null);
  return `<div class="page-h"><div><h1>Progress</h1><p>Self-assessments are approximate — changes smaller than normal measurement variation aren't counted as improvement.</p></div></div>
  <div class="stack l">
   <div class="grid g4"><div class="card stat"><b>${tot.n}</b><span>Total sessions</span></div><div class="card stat"><b>${tot.week}</b><span>This week</span></div><div class="card stat"><b>${fmtMin(tot.sec)}</b><span>Total mobility time</span></div><div class="card stat"><b>${tot.streak}<span class="mute" style="font-size:14px"> wk</span></b><span>Weekly streak</span></div></div>
   <div class="grid gl2">
    <section class="card"><h3 style="margin-bottom:12px">Weekly consistency</h3>${Chart.bars(ws.map(w => ({ l: w.l, v: w.count, cur: w.cur, title: `${w.count} session(s), ${fmtMin(w.sec)}` })), { label: 'Sessions per week, last 8 weeks' })}<p class="xs mute" style="margin-top:10px">Average over the last 4 weeks: ${tot.avgWeek.toFixed(1)} sessions/week. Short, regular sessions beat occasional long ones.</p></section>
    <section class="card"><h3 style="margin-bottom:12px">Most-targeted areas</h3>${areas.length ? `<div class="stack s">${areas.map(a => `<div class="need"><span class="nm">${RMAP[a.r].n}</span><div class="bar"><i style="width:${a.v / mx * 100}%"></i></div></div>`).join('')}</div>` : '<div class="empty">Complete a routine to see this.</div>'}</section></div>
   <section class="card"><div class="row sb w" style="margin-bottom:8px"><h3>Mobility test improvements</h3><a class="btn sm" href="#/assess/tests">Retest</a></div>
    ${ts.length ? `<div class="scrollbox"><table class="table"><thead><tr><th>Test</th><th>Baseline → latest</th><th>Change</th></tr></thead><tbody>${ts.flatMap(({ t, sides }) => sides.map(s => `<tr><td>${esc(t.n.replace(/ \(.*\)/, ''))}${t.sided ? ' · ' + sideName(s.s) : ''}</td><td class="tnum">${s.first ?? '–'} → ${s.last ?? '–'} ${t.unit || ''}</td><td>${!s.tr ? '<span class="tag">need 2+ tests</span>' : !s.tr.real ? '<span class="tag">within variation</span>' : `<span class="tag ${s.tr.change > 0 ? 'ok' : 'warn'}">${s.tr.change > 0 ? '+' : '−'}${Math.abs(s.tr.change).toFixed(t.kind === 'cm' ? 1 : 0)}</span>`}</td></tr>`)).join('')}</tbody></table></div>` : '<div class="empty">No tests yet. <a href="#/assess/tests">Take one</a> to set your baseline.</div>'}</section>
   ${lr.length ? `<section class="card"><h3 style="margin-bottom:12px">Left / right differences (latest)</h3><div class="stack s">${lr.map(({ x, l, r }) => { const t = x.t, d = Math.abs(l.last - r.last), rel = d / Math.max(Math.abs(l.last), Math.abs(r.last), 1e-6), weak = (t.dir === 'higher' ? l.last < r.last : l.last > r.last) ? 'Left' : 'Right'; return `<div class="row sb sm"><span>${esc(t.n.replace(/ \(.*\)/, ''))}</span><span class="tnum mute">L ${l.last} · R ${r.last} ${t.unit || ''}</span><span class="tag ${d <= (t.noise || 0) ? '' : rel > .25 ? 'warn' : 'acc'}">${d <= (t.noise || 0) ? 'even' : weak + ' more limited'}</span></div>`; }).join('')}</div><p class="xs mute" style="margin-top:10px">Some difference between sides is normal. Routines give extra time to the more restricted side.</p></section>` : ''}
   ${ts.length ? `<section class="card"><div class="row sb w" style="margin-bottom:8px"><h3>Test history</h3><select id="prog-test" style="width:auto" aria-label="Choose test">${ts.map(x => `<option value="${x.t.id}" ${(App.progTest || ts[0].t.id) === x.t.id ? 'selected' : ''}>${esc(x.t.n)}</option>`).join('')}</select></div>${(() => { const x = ts.find(y => y.t.id === (App.progTest || ts[0].t.id)) || ts[0]; return Chart.line(x.sides.map((s, i) => ({ name: s.s === 'B' ? x.t.n : sideName(s.s), color: i ? '#6fb3d6' : '#78d4bd', pts: x.h.filter(r => Tests.num(r, s.s) != null).map(r => [r.ts, Tests.num(r, s.s)]) })).filter(s => s.pts.length), { label: x.t.n + ' history' }); })()}</section>` : ''}
   <section class="card"><div class="row sb w" style="margin-bottom:8px"><h3>Reported tightness trend</h3><select id="prog-reg" style="width:auto" aria-label="Region"><option value="">All areas (average)</option>${REGIONS.map(r => `<option value="${r.id}" ${sel === r.id ? 'selected' : ''}>${r.n}</option>`).join('')}</select></div>
    ${tn.length >= 2 ? Chart.line([{ name: 'Average severity', color: '#78d4bd', pts: tn }], { min: 0, max: 10, label: 'Reported severity over time' }) : `<div class="empty">Update your body map every couple of weeks to see how tightness changes.<br><a href="#/assess/body">Update body map</a></div>`}</section>
   <section class="card"><h3 style="margin-bottom:10px">Exercise feedback</h3>${exRows.length ? `<div class="scrollbox"><table class="table"><thead><tr><th>Exercise</th><th>Done</th><th>Effective</th><th>Too hard</th><th>Discomfort</th></tr></thead><tbody>${exRows.map(([id, o]) => `<tr><td><a href="#/library/${id}">${esc(EXMAP[id].n)}</a></td><td>${o.n}</td><td>${o.eff}</td><td>${o.hard}</td><td>${o.unc + o.agg ? `<span class="tag bad">${o.unc + o.agg}</span>` : '0'}</td></tr>`).join('')}</tbody></table></div>` : '<div class="empty">Rate exercises at the end of each one and they show up here.</div>'}</section>
  </div>`;
};

/* ---------------- PROFILE ---------------- */
App.views.profile = () => {
  const S = Store.s, P = S.profile, pr = P.prefs, needs = Needs.compute(), rank = Needs.ranked(needs);
  const prim = rank.filter(x => x.v >= .5), sec = rank.filter(x => x.v < .5 && x.v >= .2);
  const improving = Prog.tests().flatMap(x => x.sides.filter(s => s.tr && s.tr.real && s.tr.change > 0).map(s => (s.s === 'B' ? '' : sideName(s.s) + ' ') + x.t.n.replace(/ \(.*\)/, '')));
  const asym = Prog.tests().flatMap(x => { const r = x.h[x.h.length - 1]; const w = Tests.weaker(x.t, r); return w && !w.noisy && w.rel > .15 ? [`${x.t.n.replace(/ \(.*\)/, '')} — ${sideName(w.side)} more limited`] : []; });
  const sw = (id, lab, sub, on) => `<label class="switch"><div><div>${lab}</div>${sub ? `<div class="xs mute">${sub}</div>` : ''}</div><input type="checkbox" data-pref="${id}" ${on ? 'checked' : ''}></label>`;
  const ex = Object.entries(S.exclusions).filter(([id]) => EXMAP[id]);
  return `<div class="page-h"><div><h1>Profile</h1><p>Your personal mobility profile, preferences and data.</p></div></div>
  <div class="stack l">
   <section class="card"><h2 style="margin-bottom:12px">Mobility profile</h2>
    <div class="grid gl2"><div><div class="label">PRIMARY PROBLEM AREAS</div>${prim.length ? prim.map(x => `<div class="need" style="margin:6px 0"><span class="nm">${esc(KEYS[x.k])}</span><div class="bar"><i style="width:${x.v * 100}%"></i></div></div>`).join('') : '<p class="mute sm">None yet.</p>'}</div>
    <div><div class="label">SECONDARY AREAS</div>${sec.length ? sec.map(x => `<div class="need" style="margin:6px 0"><span class="nm">${esc(KEYS[x.k])}</span><div class="bar"><i style="width:${x.v * 100}%"></i></div></div>`).join('') : '<p class="mute sm">None yet.</p>'}</div></div>
    <div class="grid gl2" style="margin-top:14px"><div><div class="label">IMPROVING</div>${improving.length ? improving.map(a => `<span class="tag ok" style="margin:2px">${esc(a)}</span>`).join('') : '<p class="mute sm">Shows once tests show real change.</p>'}</div><div><div class="label">LEFT / RIGHT DIFFERENCES</div>${asym.length ? asym.map(a => `<div class="sm">${esc(a)}</div>`).join('') : '<p class="mute sm">No notable differences recorded.</p>'}</div></div>
    <div class="row w" style="margin-top:14px"><a class="btn sm" href="#/assess/body">Edit body map</a><a class="btn sm" href="#/assess/tests">Mobility tests</a><button class="btn sm" data-act="onboard">Redo setup</button></div></section>
   <section class="card"><h2 style="margin-bottom:12px">Goals</h2><div class="stack s">${GOALS.map(g => `<button class="opt ${P.goals.includes(g.id) ? 'on' : ''}" data-act="goal" data-id="${g.id}"><span class="ck"></span><div><b>${g.n}</b></div></button>`).join('')}</div></section>
   <section class="card"><h2 style="margin-bottom:6px">Equipment</h2><p class="mute sm">Routines only include exercises you can do. Bodyweight exercises are always available.</p>
    ${sw('eq:roller', 'Foam roller', '', P.equipment.roller)}${sw('eq:wall', 'Wall or sturdy doorframe', '', P.equipment.wall)}${sw('eq:bench', 'Bench, chair or step', '', P.equipment.bench)}</section>
   <section class="card"><h2 style="margin-bottom:6px">Routine preferences</h2>
    <div class="field" style="margin:8px 0"><div class="label">DEFAULT LENGTH</div><div class="chips">${[5, 10, 15, 20].map(m => `<button class="chip ${P.defaultMin === m ? 'on' : ''}" data-act="defmin" data-m="${m}">${m} min</button>`).join('')}</div></div>
    ${sw('p:gentle', 'Gentle mode', 'Beginner-level exercises only, shorter holds', pr.gentle)}${sw('p:noFR', 'Skip foam rolling', '', pr.noFR)}${sw('p:noPNF', 'Skip PNF (contract–relax) stretches', '', pr.noPNF)}
    <div class="field" style="margin:8px 0"><div class="row sb"><div class="label">TRANSITION TIME BETWEEN EXERCISES</div><b class="tnum" id="trv">${pr.transition}s</b></div><input type="range" min="3" max="15" value="${pr.transition}" data-pref-range="transition" oninput="$('#trv').textContent=this.value+'s'"></div>
    ${sw('p:wake', 'Keep screen awake during routines', '', pr.wake)}</section>
   <section class="card"><h2 style="margin-bottom:6px">Audio cues</h2>
    ${sw('p:audio', 'Enable audio', 'Master switch for all cues', pr.audio)}${sw('p:beeps', 'Tones', 'Start, halfway, end and transition sounds', pr.beeps)}${sw('p:voice', 'Spoken cues', 'Uses your device’s built-in speech — works offline on most devices', pr.voice)}
    <div class="field" style="margin:8px 0"><div class="label">VOLUME</div><input type="range" min="0" max="100" value="${Math.round(pr.vol * 100)}" data-pref-range="vol"></div><button class="btn sm" data-act="test-audio">Test sound</button></section>
   <section class="card"><h2 style="margin-bottom:6px">Excluded exercises</h2><p class="mute sm" style="margin-bottom:8px">Excluded exercises never appear in routines unless you re-enable them.</p>${ex.length ? `<div class="stack s">${ex.map(([id, o]) => `<div class="li" style="cursor:default"><div class="grow"><h3>${esc(EXMAP[id].n)}</h3><div class="sub">${esc(o.reason)} · ${fmtDate(o.ts)}</div></div><button class="btn sm" data-act="reenable" data-id="${id}">Re-enable</button></div>`).join('')}</div>` : '<p class="mute sm">None.</p>'}</section>
   <section class="card"><h2 style="margin-bottom:6px">Data &amp; backup</h2><p class="mute sm" style="margin-bottom:12px">Everything is stored on this device only. Export a backup regularly — clearing browser data deletes it.</p>
    <div class="row w"><button class="btn" data-act="export">${ic('down')}Export backup (JSON)</button><label class="btn" style="cursor:pointer">${ic('up')}Import backup<input type="file" id="imp" accept=".json,application/json" hidden></label><button class="btn danger" data-act="reset">Reset app</button></div>
    <p class="xs dim" style="margin-top:12px" id="storinfo"></p></section>
   <section class="card"><h2 style="margin-bottom:8px">About &amp; safety</h2><p class="sm mute">${medDisclaimer} Stretch to a strong-but-comfortable sensation, never into sharp pain. Stop and seek advice for numbness, tingling, new weakness, or pain that is sharp, worsening or lingering. This app prioritises safe movement over flexibility.</p>
    <p class="xs dim" style="margin-top:10px">Demonstrations are schematic pose illustrations: highlighted segments show the target, dashed arrows show movement. Install this app from your browser menu (“Install” / “Add to Home Screen”) for full-screen offline use.</p></section>
  </div>`;
};

/* ---------------- ONBOARDING ---------------- */
const Onb = {
  step: 0, goals: new Set(), eq: { roller: true, wall: true, bench: false }, min: 10,
  steps: ['welcome', 'goals', 'body', 'safety', 'tests'],
  open() { this.step = 0; const P = Store.s.profile; this.goals = new Set(P.goals); this.eq = { ...P.equipment }; this.min = P.defaultMin; $('#onb').classList.add('on'); this.draw(); },
  close() { $('#onb').classList.remove('on'); $('#onb').innerHTML = ''; const P = Store.s.profile; P.onboarded = true; Store.save(); App.render(); },
  draw() {
    const s = this.steps[this.step], S = Store.s; let body = '';
    const prog = `<div class="prog">${this.steps.map((_, i) => `<i class="${i <= this.step ? 'on' : ''}"></i>`).join('')}</div>`;
    if (s === 'welcome') body = `<div class="stack"><span class="logo" style="width:44px;height:44px;border-radius:13px"></span><h1 style="font-size:28px">Your personal mobility coach</h1><p class="mute">Range builds stretching and mobility routines around <i>your</i> body — your tight spots, movement limits, goals and feedback. Everything runs on your device and works offline.</p>
      <div class="alert warn">${ic('warn')}<div class="sm"><b>Safety first.</b> ${medDisclaimer} Never push through pain. Stop and seek professional advice for sharp or worsening pain, numbness, tingling, new weakness, or loss of bladder/bowel control.</div></div>
      <button class="opt ${S.profile.ack ? 'on' : ''}" id="ack"><span class="ck"></span><div><b>I understand</b><span>I'll stretch within comfortable limits and seek medical advice when appropriate.</span></div></button></div>`;
    if (s === 'goals') body = `<div class="stack"><h1>What are you working toward?</h1><p class="mute">Choose any that apply — you can change these later.</p><div class="stack s">${GOALS.map(g => `<button class="opt ${this.goals.has(g.id) ? 'on' : ''}" data-g="${g.id}"><span class="ck"></span><div><b>${g.n}</b></div></button>`).join('')}</div>
      <div class="field"><div class="label">EQUIPMENT YOU HAVE</div><div class="chips">${[['roller', 'Foam roller'], ['wall', 'Wall / doorframe'], ['bench', 'Bench / chair']].map(([k, n]) => `<button class="chip ${this.eq[k] ? 'on' : ''}" data-e="${k}">${n}</button>`).join('')}</div></div>
      <div class="field"><div class="label">USUAL SESSION LENGTH</div><div class="chips">${[5, 10, 15, 20].map(m => `<button class="chip ${this.min === m ? 'on' : ''}" data-m="${m}">${m} min</button>`).join('')}</div></div></div>`;
    if (s === 'body') body = `<div class="stack"><h1>Where do you feel tight or limited?</h1><p class="mute">Tap areas on the body, or skip this and add them later. Mark pain or discomfort too — it is handled carefully.</p>${BodyMap.html(S.body)}<p class="xs mute" style="text-align:center">${S.body.length} area${S.body.length === 1 ? '' : 's'} marked</p></div>`;
    if (s === 'safety') body = `<div class="stack"><h1>Anything sharp, worsening or concerning?</h1><p class="mute">Describe any current pain that is more than ordinary tightness so exercises can be screened for you. Skip if none.</p><button class="btn" id="onb-sym">${ic('plus')}Describe pain or discomfort</button>
      ${S.symptoms.length ? `<p class="sm">${S.symptoms.length} symptom${S.symptoms.length > 1 ? 's' : ''} recorded.</p>` : ''}<div class="alert info">${ic('info')}<div class="sm">Seek urgent care for loss of bladder/bowel control, saddle numbness, chest pain, sudden severe headache, or serious injury.</div></div></div>`;
    if (s === 'tests') body = `<div class="stack"><h1>Baseline mobility tests</h1><p class="mute">Optional. Short self-tests (about 1–2 minutes each) give the coach a starting point to personalise and track change. You can do them any time from Assess → Mobility tests.</p>
      <div class="card flat"><div class="grid g2">${['ankle', 'squat', 'hip_flex', 'overhead'].map(id => `<div class="stack s"><div class="stage sm" data-fig="test:${id}" data-t="1" data-arrows="0"></div><span class="sm">${TMAP[id].n}</span></div>`).join('')}</div></div><button class="btn" id="onb-tests">Take tests now</button></div>`;
    const last = this.step === this.steps.length - 1;
    $('#onb').innerHTML = `<div class="onb-in">${prog}<div class="row sb"><span class="xs mute">Step ${this.step + 1} of ${this.steps.length}</span><button class="btn ghost sm" id="onb-skip">Skip setup</button></div><div class="grow">${body}</div>
      <div class="row sb">${this.step ? '<button class="btn" id="onb-back">Back</button>' : '<span></span>'}<div class="row">${s !== 'welcome' && !last ? '<button class="btn ghost" id="onb-next2">Skip this step</button>' : ''}<button class="btn primary" id="onb-next" ${s === 'welcome' && !S.profile.ack ? 'disabled' : ''}>${last ? 'Finish' : 'Continue'}</button></div></div></div>`;
    App.hydrateFigs($('#onb'));
  },
  commit() { const P = Store.s.profile; P.goals = [...this.goals]; P.equipment = { ...this.eq }; P.defaultMin = this.min; Store.save(); }
};
