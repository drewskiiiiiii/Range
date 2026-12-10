/* ===== Views A: shared bits, Home, Assess (body map, symptoms, tests, history), onboarding ===== */
const th = (id, t = 1) => `<div class="th" data-fig="${id}" data-t="${t}" data-arrows="0"></div>`;
const segText = it => it.segs.length === 1 && it.segs[0].side === 'B' ? `${it.segs[0].sec}s` : it.segs.map(g => `${g.side === 'B' ? '' : g.side + ' '}${g.sec}s`).join(' · ');
const medDisclaimer = 'This app offers general mobility education, not medical advice. It does not diagnose or treat any condition.';

function routineList(r, o = {}) {
  return `<div class="stack s">${r.items.map((it, i) => { const ex = EXMAP[it.ex]; return `<div class="li" style="cursor:default;align-items:flex-start">
    <div data-act="ex" data-id="${ex.id}" style="cursor:pointer">${th(ex.id)}</div>
    <div class="grow"><div class="row sb"><h3>${esc(ex.n)}</h3><span class="tag tnum">${segText(it)}</span></div>
      <div class="sub">${CATS[ex.c]} · ${ex.t.map(t => RMAP[t].n).join(', ')}${it.caution ? ' · <span style="color:var(--warn)">gentle</span>' : ''}</div>
      ${o.why !== false ? `<details class="xs mute" style="margin-top:6px"><summary style="cursor:pointer">Why this exercise</summary><ul class="list-plain" style="margin-top:6px">${it.why.map(w => `<li>${esc(w)}</li>`).join('')}${it.note ? `<li>${esc(it.note)}</li>` : ''}</ul></details>` : ''}</div>
    ${o.edit ? `<div class="row" style="gap:6px;flex-direction:column"><button class="icon-btn" data-act="d-swap" data-i="${i}" title="Substitute exercise" aria-label="Substitute ${esc(ex.n)}">${ic('swap')}</button><button class="icon-btn" data-act="d-del" data-i="${i}" title="Remove" aria-label="Remove ${esc(ex.n)}">${ic('x')}</button></div>` : ''}</div>`; }).join('')}</div>`;
}
const urgentBanner = sf => !sf.urgent.length ? '' : `<div class="alert bad" role="alert">${ic('warn')}<div><b>${sf.urgent.some(u => u.emergency) ? 'Please seek urgent medical care' : 'Please get this checked by a healthcare professional'}</b>
  <p class="sm" style="margin-top:4px">You reported symptoms that should not be managed with stretching alone: <b>${sf.urgent.map(u => RMAP[u.y.region].n.toLowerCase()).join(', ')}</b>. ${sf.urgent.some(u => u.emergency) ? 'If you have loss of bladder/bowel control, saddle numbness, chest pain, sudden severe headache, signs of stroke, or a serious injury, call your local emergency number now.' : 'Contact a doctor or physiotherapist soon.'} Routines are paused until this is reviewed.</p>
  <div class="row w" style="margin-top:10px"><a class="btn sm" href="#/assess/symptoms">Review symptoms</a></div></div></div>`;

/* ---------------- HOME ---------------- */
App.views.home = () => {
  const S = Store.s, sf = Safety.compute(), needs = Needs.compute(), rank = Needs.ranked(needs).slice(0, 4);
  const r = Engine.generate({ kind: 'auto' }); App.today = r.blocked ? null : r;
  const wk = Prog.days7(), tot = Prog.totals(), due = Prog.retestDue();
  const hr = new Date().getHours(), greet = hr < 12 ? 'Good morning' : hr < 18 ? 'Good afternoon' : 'Good evening';
  const note = Store.notice();
  const quick = [['auto', 5, 'Top priority', 'Your biggest need right now'], ['posture', 5, 'Desk reset', 'Open up chest, neck & hips'], ['recovery', 5, 'Easy recovery', 'Gentle, low-intensity'], [S.profile.goals.includes('squat') ? 'squat' : 'hip', 10, S.profile.goals.includes('squat') ? 'Squat depth' : 'Hip mobility', 'Focused 10-minute block']];
  const trends = Prog.tests().flatMap(x => x.sides.filter(s => s.tr && s.tr.real && s.tr.change > 0).map(s => ({ x, s }))).slice(0, 3);
  return `<div class="page-h"><div><h1>${greet}</h1><p>${new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })}</p></div></div>
  <div class="stack l">
   ${note ? `<div class="alert info">${ic('info')}<div>${esc(note)}</div></div>` : ''}
   ${S.active ? `<div class="alert warn">${ic('pause')}<div class="grow"><b>Routine in progress</b><p class="sm mute">You have an unfinished routine: ${esc(S.active.name)}.</p><div class="row w" style="margin-top:10px"><button class="btn primary sm" data-act="resume">Resume</button><button class="btn sm" data-act="discard-active">Discard</button></div></div></div>` : ''}
   ${urgentBanner(sf)}
   <section class="card hero">
     <div class="row sb w"><div><div class="label">TODAY'S RECOMMENDED ROUTINE</div><h2 style="font-size:20px">${r.blocked ? 'Routine paused' : esc(r.name)}</h2>
       ${r.blocked ? '' : `<p class="mute sm">${r.items.length} exercises · about ${fmtMin(r.sec)}${r.hadData ? '' : ' · general starter routine'}</p>`}</div>
       ${r.blocked ? '' : `<div class="row"><button class="icon-btn" data-act="shuffle" title="Show a different routine" aria-label="Different routine">${ic('refresh')}</button><button class="btn primary" data-act="start-today">${ic('play')}Start</button></div>`}</div>
     ${r.blocked ? '<p class="mute sm" style="margin-top:12px">Review your symptom report above. Once you have been evaluated or the issue is resolved, routines will resume.</p>' :
      `<div class="stack s" style="margin-top:14px">${r.items.slice(0, 4).map(it => { const ex = EXMAP[it.ex]; return `<div class="li" data-act="ex" data-id="${ex.id}">${th(ex.id)}<div class="grow"><h3>${esc(ex.n)}</h3><div class="sub">${segText(it)} · ${esc(it.why[0].split(' — ')[0])}</div></div></div>`; }).join('')}
       ${r.items.length > 4 ? `<p class="xs mute" style="padding:2px 4px">+ ${r.items.length - 4} more</p>` : ''}</div>
       <div class="row w" style="margin-top:14px"><a class="btn sm" href="#/routines/generate">Customise</a><a class="btn sm ghost" href="#/routines">See why these exercises</a></div>
       ${!r.hadData ? `<div class="alert info" style="margin-top:14px">${ic('info')}<div class="sm">This starter routine isn't personalised yet. <a href="#/assess/body">Mark problem areas</a> or <a href="#/assess/tests">take a mobility test</a> and it will adapt to you.</div></div>` : ''}`}
   </section>
   <div class="grid gl2">
    <section class="card"><div class="row sb" style="margin-bottom:12px"><h3>Mobility priorities</h3><a class="xs" href="#/profile">Profile</a></div>
     ${rank.length ? `<div class="stack s">${rank.map(x => `<div class="need"><span class="nm">${esc(KEYS[x.k])}</span><div class="bar"><i style="width:${Math.round(x.v * 100)}%"></i></div></div>`).join('')}</div><p class="xs mute" style="margin-top:12px">Ranked from your body map, tests, goals and progress. Improving areas drop in priority over time.</p>` : `<div class="empty">No priorities yet.<br><a href="#/assess/body">Mark areas</a> or <a href="#/assess/tests">take a test</a> to get started.</div>`}</section>
    <section class="card"><div class="row sb" style="margin-bottom:12px"><h3>This week</h3><span class="tag acc">${tot.week} session${tot.week === 1 ? '' : 's'} · ${fmtMin(tot.weekSec)}</span></div>
     <div class="dots" role="img" aria-label="Sessions in the last 7 days">${wk.map(d => `<div style="text-align:center"><div class="dot ${d.n ? 'on' : ''} ${d.today ? 'today' : ''}" title="${d.n} session(s)">${d.n || ''}</div><div class="xs dim" style="margin-top:4px">${d.l}</div></div>`).join('')}</div>
     <p class="xs mute" style="margin-top:12px">${tot.n ? `${tot.n} total session${tot.n === 1 ? '' : 's'} · ${fmtMin(tot.sec)} of mobility work` : 'Your first session will appear here.'}</p></section>
   </div>
   <section><h3 style="margin-bottom:10px">Quick start</h3><div class="grid g4">${quick.map(q => `<button class="card flat" style="text-align:left;cursor:pointer" data-act="quick" data-kind="${q[0]}" data-min="${q[1]}"><b style="font-size:20px" class="tnum">${q[1]}<span class="xs mute"> min</span></b><div style="margin-top:4px;font-weight:550">${q[2]}</div><div class="xs mute">${q[3]}</div></button>`).join('')}</div></section>
   <section class="card"><h3 style="margin-bottom:10px">Recent progress</h3>
     ${trends.length ? `<div class="stack s">${trends.map(({ x, s }) => `<div class="row sb"><span>${esc(x.t.n)}${x.t.sided ? ' · ' + sideName(s.s) : ''}</span><span class="tag ok">${s.tr.change > 0 ? '+' : ''}${s.tr.change.toFixed(x.t.kind === 'cm' ? 1 : 0)} ${x.t.unit || 'pts'}</span></div>`).join('')}</div><p class="xs mute" style="margin-top:10px">Only changes larger than normal measurement variation are shown.</p>` : `<p class="mute sm">No clear measured improvements yet. Retest every 2–4 weeks — small self-tests move slowly, and that is normal.</p>`}
     ${due ? `<div class="alert info" style="margin-top:12px">${ic('info')}<div class="sm"><b>Retest due</b> — your last assessment was ${due} days ago. <a href="#/assess/tests">Repeat your mobility tests</a> to see how you're moving.</div></div>` : ''}
   </section>
   <p class="xs dim" style="text-align:center">${medDisclaimer}</p>
  </div>`;
};

/* ---------------- ASSESS ---------------- */
const aTabs = (cur) => `<div class="tabs">${[['body', 'Body map'], ['symptoms', 'Symptoms'], ['tests', 'Mobility tests'], ['history', 'History']].map(([k, n]) => `<a href="#/assess/${k}" class="${cur === k ? 'on' : ''}">${n}</a>`).join('')}</div>`;
App.views.assess = (sub = 'body') => {
  const S = Store.s;
  const head = `<div class="page-h"><div><h1>Assessments</h1><p>Everything here is optional — add what you know, skip the rest.</p></div></div>${aTabs(sub)}`;
  if (sub === 'symptoms') {
    const act = S.symptoms.filter(y => !y.resolved), res = S.symptoms.filter(y => y.resolved);
    return head + `<div class="stack l"><div class="alert info">${ic('info')}<div class="sm"><b>Pain is not the same as tightness.</b> Use this to record discomfort accurately. Areas with sharp, worsening or persistent pain are excluded or kept gentle in routines, and this app never diagnoses. ${medDisclaimer}</div></div>
     <div class="row sb"><h2>Reported symptoms</h2><button class="btn primary sm" data-act="sym-new">${ic('plus')}Add symptom</button></div>
     ${act.length ? `<div class="stack s">${act.map(symCard).join('')}</div>` : `<div class="card"><div class="empty">No active symptoms recorded. That's fine — add one if something is bothering you.</div></div>`}
     ${res.length ? `<details><summary class="mute sm" style="cursor:pointer">${res.length} resolved</summary><div class="stack s" style="margin-top:10px">${res.map(symCard).join('')}</div></details>` : ''}
     <section class="card"><h3>When to get professional evaluation</h3><ul class="list-plain" style="margin-top:10px"><li>Sharp, severe, or worsening pain, or pain after a fall, impact or injury</li><li>Pain that persists beyond a few weeks, wakes you at night, or is present at rest</li><li>Numbness, tingling or new weakness in an arm or leg</li><li>Joint swelling, locking, giving way, or visible deformity</li><li>Pain together with fever, unexplained weight loss or feeling unwell</li></ul>
      <p style="margin-top:12px" class="sm"><b>Seek emergency care immediately</b> for loss of bladder or bowel control, numbness in the groin/saddle area, chest pain or shortness of breath, sudden severe headache or face/speech/vision changes, or calf swelling with warmth and redness.</p><p class="xs mute" style="margin-top:10px">Never push through pain. Stretching should feel like a strong-but-comfortable sensation.</p></section></div>`;
  }
  if (sub === 'tests') {
    const due = Prog.retestDue();
    return head + `<div class="stack l">${due ? `<div class="alert info">${ic('info')}<div class="sm"><b>Time to retest</b> (${due} days since your last test). Repeating the same tests every 2–4 weeks shows real change.</div></div>` : ''}
     <div class="row sb w"><div><h2>Mobility tests</h2><p class="mute sm">Optional, ~1–2 minutes each. There are no pass/fail thresholds — your results are compared with your own sides and your own history.</p></div><div class="row"><button class="btn primary sm" data-act="series" data-g="all">Run all</button><button class="btn sm" data-act="series" data-g="lower">Lower</button><button class="btn sm" data-act="series" data-g="upper">Upper</button></div></div>
     ${['lower', 'upper'].map(g => `<h3 class="mute sm" style="margin-top:6px">${g === 'lower' ? 'LOWER BODY' : 'UPPER BODY'}</h3><div class="stack s">${TESTS.filter(t => t.g === g).map(t => { const r = Tests.latest(t.id); return `<div class="li" data-act="test" data-id="${t.id}"><div class="th" data-fig="test:${t.id}" data-arrows="0"></div><div class="grow"><h3>${esc(t.n)}</h3><div class="sub">${r ? 'Last tested ' + fmtDate(r.ts) + ' · ' + Tests.sides(t).map(s => (s === 'B' ? '' : s + ' ') + (Tests.num(r, s) ?? '–')).join(' / ') : 'Not tested yet'}</div></div>${r ? '<span class="tag ok">Done</span>' : '<span class="tag">New</span>'}</div>`; }).join('')}</div>`).join('')}</div>`;
  }
  if (sub === 'history') {
    const ts = Prog.tests();
    return head + `<div class="stack l">${!ts.length ? `<div class="card"><div class="empty">No test results yet.<br><a href="#/assess/tests">Take a mobility test</a> to start your history.</div></div>` : ts.map(({ t, h, sides }) => `
      <section class="card"><div class="row sb w"><div><h3>${esc(t.n)}</h3><p class="xs mute">${h.length} result${h.length > 1 ? 's' : ''} · first ${fmtDate(h[0].ts)}</p></div><button class="btn sm" data-act="test" data-id="${t.id}">Retest</button></div>
      ${t.kind !== 'rate' || true ? Chart.line(sides.map((s, i) => ({ name: s.s === 'B' ? t.n : sideName(s.s), color: i ? '#6fb3d6' : '#78d4bd', pts: h.filter(r => Tests.num(r, s.s) != null).map(r => [r.ts, Tests.num(r, s.s)]) })).filter(s => s.pts.length), { h: 150, label: t.n + ' over time' }) : ''}
      <div class="stack s" style="margin-top:8px">${sides.map(s => s.tr ? `<div class="row sb sm"><span class="mute">${s.s === 'B' ? 'Overall' : sideName(s.s)}: ${s.first} → ${s.last} ${t.unit || ''}</span><span class="tag ${!s.tr.real ? '' : s.tr.change > 0 ? 'ok' : 'warn'}">${!s.tr.real ? 'within normal variation' : s.tr.change > 0 ? 'improved' : 'reduced'}</span></div>` : '').join('')}</div>
      <details style="margin-top:8px"><summary class="xs mute" style="cursor:pointer">All results</summary><table class="table"><tbody>${h.slice().reverse().map(r => `<tr><td>${fmtDate(r.ts)}</td><td>${Tests.sides(t).map(s => (s === 'B' ? '' : s + ': ') + (Tests.num(r, s) ?? '–') + (r.pc && r.pc[s] != null ? ' (' + PERCEIVED[r.pc[s]].toLowerCase() + ')' : '')).join(' · ')}</td><td style="text-align:right"><button class="btn ghost sm" data-act="del-test" data-id="${r.id}" aria-label="Delete result">${ic('trash')}</button></td></tr>`).join('')}</tbody></table></details></section>`).join('')}</div>`;
  }
  // body map
  const sorted = S.body.slice().sort((a, b) => b.sev - a.sev);
  return head + `<div class="stack l"><div class="grid gl2" style="align-items:start">
    <section class="card"><div class="row sb" style="margin-bottom:6px"><h2>Body map</h2></div><p class="mute sm" style="margin-bottom:10px">Tap an area to describe it. Left and right are the <b>person's own sides</b>. Select as many areas as you like.</p>${BodyMap.html(S.body)}</section>
    <div class="stack"><section class="card"><h3 style="margin-bottom:10px">Or choose from the list</h3><div class="chips">${REGIONS.map(r => `<button class="chip ${S.body.some(e => e.region === r.id) ? 'on' : ''}" data-act="region" data-r="${r.id}" data-s="${r.paired ? '' : 'B'}">${r.n}</button>`).join('')}</div></section>
    <section class="card"><h3 style="margin-bottom:10px">Your areas</h3>${sorted.length ? `<div class="stack s">${sorted.map(e => `<div class="li" data-act="region" data-r="${e.region}" data-s="${e.side}"><div class="grow"><h3>${e.side !== 'B' ? sideName(e.side) + ' ' : ''}${esc(RMAP[e.region].n)}</h3><div class="sub">${e.types.map(t => ISSUE_TYPES.find(x => x.id === t).n).join(' · ')}</div></div><span class="tag ${e.types.includes('pain') ? 'bad' : 'acc'}">${e.sev}/10</span></div>`).join('')}</div>` : '<div class="empty">Nothing marked yet. Tap the body to begin.</div>'}
    <div class="row w" style="margin-top:12px"><button class="btn sm" data-act="sym-new">Describe pain or discomfort in detail</button></div></section></div></div></div>`;
};
const symCard = y => { const k = SYMPTOM_KINDS.find(x => x.id === y.kind); const lv = Safety.compute({ ...Store.s, body: [], symptoms: [y] }).lv[y.region]; const worst = lv ? Math.max(lv.L, lv.R) : 0;
  return `<div class="card flat"><div class="row sb w"><div><h3>${y.side !== 'B' ? sideName(y.side) + ' ' : ''}${esc(RMAP[y.region].n)} <span class="tag ${worst >= 3 ? 'bad' : worst === 2 ? 'warn' : ''}">${esc(k.n)}</span></h3><p class="xs mute">${fmtDate(y.ts)} · began ${esc(ONSETS[y.onset] || '')}${y.atRest ? ' · ' + ({ rest: 'at rest', move: 'only with movement', both: 'rest & movement' })[y.atRest] : ''}</p></div>
  <div class="row"><button class="btn sm" data-act="sym-res" data-id="${y.id}">${y.resolved ? 'Reopen' : 'Mark resolved'}</button><button class="btn ghost sm" data-act="sym-del" data-id="${y.id}" aria-label="Delete">${ic('trash')}</button></div></div>
  ${worst >= 2 ? `<p class="sm" style="margin-top:8px;color:${worst >= 3 ? 'var(--danger)' : 'var(--warn)'}">${worst >= 3 ? 'Excluded: exercises that stretch or load this area are removed from routines.' : 'Caution: only gentle options are used for this area.'}</p>` : ''}${y.flags && y.flags.length ? `<p class="sm" style="margin-top:6px;color:var(--danger)">Red flags reported: ${y.flags.map(f => RED_FLAGS.find(r => r.id === f).n.toLowerCase()).join('; ')}</p>` : ''}</div>`; };

/* ---- region editor ---- */
function regionEditor(rid, side) {
  const S = Store.s, r = RMAP[rid]; side = r.paired ? (side && side !== 'B' ? side : 'B') : 'B';
  const ex = S.body.find(e => e.region === rid && e.side === side) || (r.paired && side === 'B' ? null : null);
  const e = ex || { types: [], sev: 4, dur: 'weeks', pattern: 'intermittent', aggr: [], limits: 'no', notes: '' };
  const chips = (name, items, on, cls = '') => `<div class="chips" data-multi="${name}">${items.map(([v, n]) => `<button type="button" class="chip ${cls} ${on.includes(v) ? 'on' : ''}" data-v="${v}">${esc(n)}</button>`).join('')}</div>`;
  const seg = (name, items, v) => `<div class="seg" data-seg="${name}">${items.map(([k, n]) => `<button type="button" data-v="${k}" class="${v === k ? 'on' : ''}">${n}</button>`).join('')}</div>`;
  App.modal(`<div class="hd"><div><h2>${esc(r.n)}</h2><p class="mute sm">Describe how this area feels. All fields are optional except the type.</p></div><button class="icon-btn" data-act="close" aria-label="Close">${ic('x')}</button></div>
  <form class="stack" id="rf" data-r="${rid}">
   ${r.paired ? `<div class="field"><div class="label">SIDE</div>${seg('side', [['L', 'Left'], ['R', 'Right'], ['B', 'Both']], side)}</div>` : ''}
   <div class="field"><div class="label">WHAT DOES IT FEEL LIKE? (SELECT ALL THAT APPLY)</div>${chips('types', ISSUE_TYPES.map(t => [t.id, t.n]), e.types)}</div>
   <div class="field"><div class="row sb"><div class="label">SEVERITY</div><b id="sevv" class="tnum">${e.sev}/10</b></div><input type="range" min="1" max="10" value="${e.sev}" name="sev" aria-label="Severity out of 10" oninput="$('#sevv').textContent=this.value+'/10'"><div class="row sb xs dim"><span>Mild</span><span>Severe</span></div></div>
   <div class="grid g2"><div class="field"><div class="label">HOW LONG?</div><select name="dur">${DURATIONS.map(([k, n]) => `<option value="${k}" ${e.dur === k ? 'selected' : ''}>${n}</option>`).join('')}</select></div>
     <div class="field"><div class="label">PATTERN</div>${seg('pattern', [['constant', 'Constant'], ['intermittent', 'Comes and goes']], e.pattern)}</div></div>
   <div class="field"><div class="label">MOVEMENTS THAT AGGRAVATE IT</div>${chips('aggr', AGGRAVATORS.map(a => [a, a]), e.aggr)}</div>
   <div class="field"><div class="label">DOES IT LIMIT YOUR EXERCISE?</div>${seg('limits', [['no', 'No'], ['some', 'A little'], ['yes', 'Yes']], e.limits)}</div>
   <div class="field"><div class="label">NOTES (OPTIONAL)</div><textarea name="notes" maxlength="500">${esc(e.notes)}</textarea></div>
   <div class="alert warn" id="painnote" style="display:none">${ic('warn')}<div class="sm">Pain is never treated as simple tightness. Areas with notable pain are kept gentle or excluded from stretching. For sharp, worsening or lingering pain, use the <a href="#/assess/symptoms" data-act="close">symptom assessment</a> and consider a professional evaluation.</div></div>
   <div class="row sb"><div>${ex ? `<button type="button" class="btn danger" data-act="region-del" data-r="${rid}" data-s="${side}">Remove</button>` : ''}</div><div class="row"><button type="button" class="btn" data-act="close">Cancel</button><button class="btn primary" type="submit" autofocus>Save</button></div></div>
  </form>`, { label: r.n });
  const pn = () => { const on = $$('[data-multi=types] .chip.on').some(c => c.dataset.v === 'pain'); $('#painnote').style.display = on ? 'flex' : 'none'; };
  pn(); $('#rf').addEventListener('click', ev => { if (ev.target.closest('[data-multi=types]')) setTimeout(pn); });
}
function saveRegion(form) {
  const S = Store.s, rid = form.dataset.r, r = RMAP[rid];
  const types = $$('[data-multi=types] .chip.on', form).map(c => c.dataset.v);
  if (!types.length) { App.toast('Choose at least one type'); return; }
  const side = r.paired ? ($('[data-seg=side] .on', form) || {}).dataset?.v || 'B' : 'B';
  const e = { id: uid(), region: rid, side, types, sev: +form.sev.value, dur: form.dur.value, pattern: ($('[data-seg=pattern] .on', form) || {}).dataset?.v, aggr: $$('[data-multi=aggr] .chip.on', form).map(c => c.dataset.v), limits: ($('[data-seg=limits] .on', form) || {}).dataset?.v, notes: form.notes.value.trim(), ts: Date.now() };
  const i = S.body.findIndex(x => x.region === rid && x.side === side);
  if (i >= 0) { e.id = S.body[i].id; S.body[i] = e; } else S.body.push(e);
  // 'Both' replaces any single-side entries for the same region so they are not double counted
  if (side === 'B') S.body = S.body.filter(x => !(x.region === rid && x.side !== 'B'));
  S.bodyHist.push({ ts: e.ts, region: rid, side, sev: e.sev, types });
  Store.save(); App.closeModal(); App.render(true); if ($('#onb').classList.contains('on')) Onb.draw(); App.toast(types.includes('pain') && e.sev >= 4 ? 'Saved. Painful areas are kept gentle or excluded from routines.' : 'Saved');
}

/* ---- symptom editor ---- */
function symptomEditor(rid) {
  const chips = (name, items) => `<div class="chips" data-multi="${name}">${items.map(([v, n]) => `<button type="button" class="chip" data-v="${v}">${esc(n)}</button>`).join('')}</div>`;
  const seg = (name, items, v) => `<div class="seg" data-seg="${name}">${items.map(([k, n]) => `<button type="button" data-v="${k}" class="${v === k ? 'on' : ''}">${n}</button>`).join('')}</div>`;
  App.modal(`<div class="hd"><div><h2>Symptom assessment</h2><p class="mute sm">This helps screen exercises for safety. It is not a diagnosis.</p></div><button class="icon-btn" data-act="close" aria-label="Close">${ic('x')}</button></div>
  <form class="stack" id="sf">
   <div class="grid g2"><div class="field"><div class="label">WHERE EXACTLY?</div><select name="region">${REGIONS.map(r => `<option value="${r.id}" ${r.id === rid ? 'selected' : ''}>${r.n}</option>`).join('')}</select></div>
   <div class="field"><div class="label">WHICH SIDE?</div>${seg('side', [['L', 'Left'], ['R', 'Right'], ['B', 'Both']], 'B')}</div></div>
   <div class="field"><div class="label">WHAT IS IT MOST LIKE?</div><div class="stack s" data-seg="kind">${SYMPTOM_KINDS.map(k => `<button type="button" class="opt" data-v="${k.id}"><span class="ck"></span><div><b>${k.n}</b><span>${k.d}</span></div></button>`).join('')}</div></div>
   <div class="grid g2"><div class="field"><div class="label">WHEN DID IT BEGIN?</div><select name="onset">${ONSETS.map((o, i) => `<option value="${i}">${o}</option>`).join('')}</select></div>
   <div class="field"><div class="label">OCCURS</div>${seg('atRest', [['rest', 'At rest'], ['move', 'Only moving'], ['both', 'Both']], 'move')}</div></div>
   <div class="field"><div class="label">WHICH MOVEMENTS AGGRAVATE IT?</div>${chips('aggr', AGGRAVATORS.map(a => [a, a]))}</div>
   <div class="grid g2"><div class="field"><div class="label">DOES MOVEMENT IMPROVE IT?</div>${seg('improves', [['yes', 'Yes'], ['sometimes', 'Sometimes'], ['no', 'No']], 'sometimes')}</div>
   <div class="field"><div class="label">GETTING WORSE?</div>${seg('worsening', [['no', 'No'], ['unsure', 'Not sure'], ['yes', 'Yes']], 'no')}</div></div>
   <div class="field"><div class="label">INTERFERES WITH DAILY ACTIVITIES?</div>${seg('interferes', [['none', 'Not at all'], ['little', 'A little'], ['lot', 'A lot']], 'none')}</div>
   <div class="field"><div class="label">ANY OF THESE? (TICK ALL THAT APPLY)</div><div class="stack s" data-multi="flags">${RED_FLAGS.map(f => `<button type="button" class="opt" data-v="${f.id}"><span class="ck"></span><div><b style="font-weight:450">${f.n}</b></div></button>`).join('')}</div></div>
   <div class="field"><div class="label">NOTES (OPTIONAL)</div><textarea name="notes" maxlength="500"></textarea></div>
   <div class="row" style="justify-content:flex-end"><button type="button" class="btn" data-act="close">Cancel</button><button class="btn primary" type="submit">Assess &amp; save</button></div>
  </form>`, { label: 'Symptom assessment', wide: false });
  $('#sf').addEventListener('click', e => { const o = e.target.closest('.opt'); if (!o) return; if (o.parentElement.dataset.seg === 'kind') { $$('.opt', o.parentElement).forEach(x => x.classList.remove('on')); o.classList.add('on'); } else o.classList.toggle('on'); });
}
function saveSymptom(form) {
  const S = Store.s; const kind = ($('[data-seg=kind] .on', form) || {}).dataset?.v;
  if (!kind) { App.toast('Choose what it is most like'); return; }
  const g = n => ($(`[data-seg=${n}] .on`, form) || {}).dataset?.v;
  const y = { id: uid(), ts: Date.now(), region: form.region.value, side: g('side') || 'B', kind, onset: +form.onset.value, atRest: g('atRest'), aggr: $$('[data-multi=aggr] .chip.on', form).map(c => c.dataset.v), improves: g('improves'), worsening: g('worsening'), interferes: g('interferes'), flags: $$('[data-multi=flags] .opt.on', form).map(c => c.dataset.v), notes: form.notes.value.trim() };
  S.symptoms.push(y); Store.save();
  const sf = Safety.compute(S), lv = Safety.level(sf, y.region, y.side), emerg = y.flags.some(f => RED_FLAGS.find(r => r.id === f).urgent);
  const msgs = [];
  if (emerg) msgs.push(['bad', 'Seek urgent medical care', 'Based on what you ticked, please get urgent medical attention — contact your local emergency number or go to an emergency department. Do not stretch this area.']);
  else if (y.flags.length) msgs.push(['bad', 'See a healthcare professional soon', 'The symptoms you ticked should be evaluated by a doctor or physiotherapist before you continue stretching this area.']);
  if (y.kind === 'sharp' || y.worsening === 'yes') msgs.push(['warn', 'Avoid stretching this area for now', 'Sharp, acute or worsening pain should not be stretched or pushed through. Exercises that load this area are excluded. If it does not settle quickly, or follows an injury, have it assessed.']);
  else if (y.kind === 'persist') msgs.push(['warn', 'Kept gentle', 'Persistent discomfort is not assumed to be tightness. Only gentle options are used nearby. If it has lasted more than a few weeks or interferes with daily life, consider a professional evaluation.']);
  else if (y.kind === 'doms') msgs.push(['info', 'Normal soreness', 'Exercise-related soreness usually eases within a few days. Gentle movement is fine; avoid aggressive stretching or deep foam rolling on sore areas for now.']);
  else msgs.push(['info', 'Looks like ordinary tightness or stiffness', 'Routines will include appropriate mobility work. Stop any exercise that causes sharp pain, pinching, numbness or tingling, and mark it as uncomfortable.']);
  App.modal(`<div class="hd"><h2>What we'll do</h2><button class="icon-btn" data-act="close" aria-label="Close">${ic('x')}</button></div><div class="stack">${msgs.map(m => `<div class="alert ${m[0]}">${ic(m[0] === 'info' ? 'info' : 'warn')}<div><b>${m[1]}</b><p class="sm mute" style="margin-top:4px">${m[2]}</p></div></div>`).join('')}<p class="xs mute">${medDisclaimer}</p><button class="btn primary" data-act="close">Got it</button></div>`);
  App.render(true);
}

/* ---- mobility test runner ---- */
const Series = { ids: [], i: 0 };
function testRunner(id) {
  const t = TMAP[id], S = Store.s, prev = Tests.latest(id);
  const seg = (name, items, v) => `<div class="seg" data-seg="${name}">${items.map(([k, n]) => `<button type="button" data-v="${k}" class="${v === k ? 'on' : ''}">${n}</button>`).join('')}</div>`;
  const sides = Tests.sides(t);
  const sideBlock = s => `<div class="card flat stack s" data-side="${s}"><h3>${s === 'B' ? 'Your result' : sideName(s) + ' side'}</h3>
    ${t.kind === 'rate' ? `<div class="field"><div class="label">${esc(t.label).toUpperCase()}</div><div class="stack s" data-seg="val">${t.rate.map((r, i) => `<button type="button" class="opt ${prev && Tests.num(prev, s) === i + 1 ? '' : ''}" data-v="${i + 1}"><span class="ck"></span><div><b>${i + 1}</b><span>${esc(r)}</span></div></button>`).join('')}</div></div>`
      : `<div class="field"><div class="label">${esc(t.label).toUpperCase()}</div><div class="row"><input type="number" step="any" inputmode="decimal" name="val" placeholder="Optional" ${prev && Tests.num(prev, s) != null ? `value=""` : ''} aria-label="Measured value ${s}">${t.stopwatch ? `<button type="button" class="btn sm" data-act="stopwatch">Start</button>` : ''}<span class="mute">${esc(t.unit || '')}</span></div>${prev && Tests.num(prev, s) != null ? `<span class="xs mute">Last time: ${Tests.num(prev, s)} ${t.unit || ''}</span>` : ''}</div>`}
    <div class="field"><div class="label">HOW LIMITED DID IT FEEL?</div>${seg('pc', PERCEIVED.map((p, i) => [i, p]), null)}</div></div>`;
  App.modal(`<div class="hd"><div><h2>${esc(t.n)}</h2><p class="mute sm">${esc(t.what)}</p></div><button class="icon-btn" data-act="close" aria-label="Close">${ic('x')}</button></div>
  <div class="stack"><div class="stage" data-anim="test:${t.id}"><span class="cap">DEMONSTRATION</span></div>
  <div><div class="label">HOW TO DO IT</div><ol class="steps">${t.steps.map(s => `<li>${esc(s)}</li>`).join('')}</ol><p class="sm mute" style="margin-top:8px">${esc(t.tips)}</p></div>
  <p class="xs mute">${esc(t.ref)}</p>
  <form id="tf" data-id="${t.id}" class="stack">${sides.map(sideBlock).join('')}
   ${t.comps ? `<div class="field"><div class="label">COMPENSATIONS YOU NOTICED</div><div class="chips" data-multi="comp">${SQUAT_COMPS.map(c => `<button type="button" class="chip" data-v="${c.id}">${c.n}</button>`).join('')}</div></div>` : ''}
   <div class="field"><div class="label">NOTES (OPTIONAL)</div><input type="text" name="note" maxlength="300"></div>
   <div class="alert warn">${ic('warn')}<div class="sm">Stop if the test causes sharp pain, pinching, numbness or tingling. Do not record a result you had to push through pain to achieve.</div></div>
   <div class="row" style="justify-content:flex-end">${Series.ids.length ? `<button type="button" class="btn" data-act="series-skip">Skip</button>` : '<button type="button" class="btn" data-act="close">Cancel</button>'}<button class="btn primary" type="submit">Save result</button></div></form></div>`, { label: t.n, wide: true });
  $('#tf').addEventListener('click', e => { const o = e.target.closest('.opt,.seg button,.chip'); if (!o) return; if (o.classList.contains('chip')) o.classList.toggle('on'); else { $$(':scope > *', o.parentElement).forEach(x => x.classList.remove('on')); o.classList.add('on'); } });
}
function saveTest(form) {
  const t = TMAP[form.dataset.id], S = Store.s, val = {}, pc = {};
  for (const el of $$('[data-side]', form)) {
    const s = el.dataset.side;
    if (t.kind === 'rate') { const v = $('[data-seg=val] .on', el); if (v) val[s] = +v.dataset.v; }
    else { const raw = $('input[name=val]', el).value; if (raw !== '' && !isNaN(raw)) val[s] = +raw; }
    const p = $('[data-seg=pc] .on', el); if (p) pc[s] = +p.dataset.v;
  }
  if (!Object.keys(val).length && !Object.keys(pc).length) { App.toast('Enter a result or rate how limited it felt'); return; }
  if (t.id === 'balance') for (const k in val) val[k] = clamp(val[k], 0, 60);
  const prev = Tests.latest(t.id);
  const rec = { id: uid(), testId: t.id, ts: Date.now(), val, pc, comp: $$('[data-multi=comp] .chip.on', form).map(c => c.dataset.v), note: form.note.value.trim() };
  S.tests.push(rec); Store.save();
  const lines = Tests.interpret(t, rec, prev);
  const more = Series.ids.length && Series.i < Series.ids.length - 1;
  App.modal(`<div class="hd"><h2>Result saved</h2><button class="icon-btn" data-act="close" aria-label="Close">${ic('x')}</button></div><div class="stack"><div class="stack s">${lines.map((l, i) => `<p class="${i === lines.length - 1 ? 'xs mute' : ''}">${esc(l)}</p>`).join('')}</div>
   <div class="row" style="justify-content:flex-end">${more ? `<button class="btn primary" data-act="series-next">Next test</button>` : `<button class="btn primary" data-act="close">Done</button>`}</div></div>`, { label: 'Result' });
  App.render(true);
}
