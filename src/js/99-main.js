/* ===== Main: event wiring, actions, boot ===== */
const promptName = (def = '') => new Promise(res => {
  const ov = App.modal(`<h2>Name this routine</h2><form id="nf" class="stack" style="margin-top:12px"><input type="text" name="n" maxlength="60" value="${esc(def)}" autofocus aria-label="Routine name"><div class="row" style="justify-content:flex-end"><button type="button" class="btn" data-r="">Cancel</button><button class="btn primary">Save</button></div></form>`, { lock: true });
  ov.onclick = e => { const b = e.target.closest('[data-r]'); if (b) { ov.onclick = null; App.closeModal(); res(null); } };
  $('#nf').onsubmit = e => { e.preventDefault(); ov.onclick = null; const v = e.target.n.value.trim(); App.closeModal(); res(v || def || 'My routine'); };
});
async function startRoutine(r) {
  if (!r || !r.items || !r.items.length) return App.toast('That routine has no exercises.');
  if (Store.s.active && !(await App.confirm('You have an unfinished routine. Starting a new one will discard it.', 'Start new', { title: 'Replace unfinished routine?' }))) return;
  Session.start(r);
}
function download(name, text, type = 'application/json') { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500); }
const reGen = () => { const S = Store.s, g = App.gen; App.draft = Engine.generate({ kind: g.kind, minutes: g.min, regions: g.regions, seed: `${dkey()}:${S.seed}:g${App.genN || 0}` }); App.draftSrc = 'gen'; };
const draftBlocked = () => { if (App.draft && App.draft.blocked) { App.toast('Routines are paused while a red-flag symptom is unresolved.'); App.draft = null; return true; } return false; };

const Actions = {
  close() { Series.ids = []; App.closeModal(); },
  ex(b) { exDetail(b.dataset.id); },
  fav(b) { const S = Store.s, id = b.dataset.id, i = S.favorites.indexOf(id); if (i >= 0) S.favorites.splice(i, 1); else S.favorites.push(id); Store.save(); exDetail(id); if (App.route.p === 'library') App.render(true); },
  async exclude(b) { const id = b.dataset.id; Store.s.exclusions[id] = { reason: 'Marked uncomfortable', ts: Date.now(), auto: false }; Store.save(); exDetail(id); App.toast('Excluded from routines. Re-enable any time.'); App.render(true); },
  reenable(b) { delete Store.s.exclusions[b.dataset.id]; Store.save(); App.toast('Re-enabled'); if ($('#overlay').classList.contains('on')) exDetail(b.dataset.id); App.render(true); },
  region(b) { regionEditor(b.dataset.r, b.dataset.s); },
  async 'region-del'(b) { const S = Store.s, r = b.dataset.r, s = b.dataset.s; App.closeModal(); if (!(await App.confirm(`Remove ${esc(RMAP[r].n.toLowerCase())} from your body map?`, 'Remove', { danger: true }))) return; S.body = S.body.filter(e => !(e.region === r && e.side === s)); S.bodyHist.push({ ts: Date.now(), region: r, side: s, sev: 0, types: ['tight'] }); Store.save(); App.render(true); if ($('#onb').classList.contains('on')) Onb.draw(); },
  'sym-new'(b) { App.closeModal(); symptomEditor(b && b.dataset.r); },
  'sym-res'(b) { const y = Store.s.symptoms.find(x => x.id === b.dataset.id); if (y) { y.resolved = !y.resolved; if (y.resolved) y.resolvedAt = Date.now(); Store.save(); App.render(true); } },
  async 'sym-del'(b) { if (await App.confirm('Delete this symptom record?', 'Delete', { danger: true })) { const S = Store.s; S.symptoms = S.symptoms.filter(x => x.id !== b.dataset.id); Store.save(); App.render(true); } },
  test(b) { Series.ids = []; testRunner(b.dataset.id); },
  series(b) { const g = b.dataset.g; Series.ids = TESTS.filter(t => g === 'all' || t.g === g).map(t => t.id); Series.i = 0; testRunner(Series.ids[0]); },
  'series-next'() { Series.i++; testRunner(Series.ids[Series.i]); },
  'series-skip'() { if (Series.i < Series.ids.length - 1) { Series.i++; testRunner(Series.ids[Series.i]); } else { Series.ids = []; App.closeModal(); } },
  async 'del-test'(b) { if (await App.confirm('Delete this test result? History is otherwise preserved.', 'Delete', { danger: true })) { const S = Store.s; S.tests = S.tests.filter(x => x.id !== b.dataset.id); Store.save(); App.render(true); } },
  stopwatch(b) {
    if (b._t) { clearInterval(b._t); const sec = Math.min(60, (Date.now() - b._s) / 1000); const inp = $('input[name=val]', b.closest('[data-side]')); inp.value = sec.toFixed(1); b.textContent = 'Restart'; b._t = 0; return; }
    b._s = Date.now(); b.textContent = '0.0 s — stop'; b._t = setInterval(() => { const s = (Date.now() - b._s) / 1000; b.textContent = s.toFixed(1) + ' s — stop'; if (s >= 60) Actions.stopwatch(b); }, 100);
  },
  shuffle() { Store.s.seed++; Store.save(); App.render(true); },
  'start-today'() { if (App.today) startRoutine(App.today); },
  resume() { Session.resume(); },
  async 'discard-active'() { if (await App.confirm('Discard your unfinished routine? Progress in it will be lost.', 'Discard', { danger: true })) { Store.s.active = null; Store.flush(); App.render(true); } },
  quick(b) { const r = Engine.generate({ kind: b.dataset.kind, minutes: +b.dataset.min }); if (r.blocked) return App.toast('Routines are paused while a red-flag symptom is unresolved.'); startRoutine(r); },
  'for-min'(b) { App.forMin = +b.dataset.m; App.render(true); },
  cat(b) { App.gen = { kind: b.dataset.k, min: Store.s.profile.defaultMin, regions: [] }; reGen(); if (draftBlocked()) return; App.go('#/routines/generate'); },
  'g-kind'(b) { App.gen.kind = b.dataset.k; App.render(true); },
  'g-min'(b) { App.gen.min = +b.dataset.m; App.render(true); },
  'g-reg'(b) { const a = App.gen.regions, r = b.dataset.r, i = a.indexOf(r); if (i >= 0) a.splice(i, 1); else a.push(r); App.render(true); },
  'g-go'() { const c = $('#g-custom'); if (c && c.value) App.gen.min = clamp(+c.value || 10, 3, 60); App.genN = (App.genN || 0); reGen(); if (draftBlocked()) return; App.render(true); },
  'shuffle-draft'() { if (App.draftSrc === 'gen') { App.genN = (App.genN || 0) + 1; reGen(); } else Store.s.seed++, Store.save(); App.render(true); },
  async 'save-draft'() { const r = App.draft; if (!r) return; const n = await promptName(r.name); if (!n) return; Store.s.saved.push({ id: uid(), name: n, ts: Date.now(), sec: r.sec, kind: r.kind, items: r.items.map(it => ({ ex: it.ex, segs: it.segs, why: it.why, caution: it.caution })) }); Store.save(); App.toast('Saved to Routines → Saved'); },
  'start-draft'() { startRoutine(App.draft); },
  'd-swap'(b) { const r = App.draft; r._tried = r._tried || {}; const k = +b.dataset.i, t = r._tried[k] = r._tried[k] || []; const ex = Engine.swapItem(r, k, t); if (!ex) App.toast('No other suitable exercise available.'); else { App.toast(`Swapped to ${ex.n}`); } App.render(true); },
  'd-del'(b) { const r = App.draft; r.items.splice(+b.dataset.i, 1); const tr = Store.s.profile.prefs.transition ?? 5; r.sec = r.items.reduce((a, it) => a + Engine.est(EXMAP[it.ex], it.segs, tr), 0); App.render(true); },
  'start-saved'(b) {
    const sv = Store.s.saved.find(x => x.id === b.dataset.id); if (!sv) return; const sf = Safety.compute();
    const items = sv.items.filter(it => EXMAP[it.ex]).map(it => { const sc = Safety.screen(EXMAP[it.ex], sf); return sc.sides.length ? { ...it, why: it.why || [], segs: it.segs.filter(g => g.side === 'B' || sc.sides.includes(g.side)) } : null; }).filter(it => it && it.segs.length);
    if (items.length < sv.items.length) App.toast('Some exercises were skipped because they are excluded or currently unsafe for you.', 5000);
    const tr = Store.s.profile.prefs.transition ?? 5; startRoutine({ id: uid(), name: sv.name, kind: sv.kind, items, sec: items.reduce((a, it) => a + Engine.est(EXMAP[it.ex], it.segs, tr), 0) });
  },
  async 'rename-saved'(b) { const sv = Store.s.saved.find(x => x.id === b.dataset.id); const n = await promptName(sv.name); if (n) { sv.name = n; Store.save(); App.render(true); } },
  async 'del-saved'(b) { if (await App.confirm('Delete this saved routine?', 'Delete', { danger: true })) { const S = Store.s; S.saved = S.saved.filter(x => x.id !== b.dataset.id); Store.save(); App.render(true); } },
  repeat(b) { const se = Store.s.sessions.find(x => x.id === b.dataset.id); if (!se) return; const sf = Safety.compute(), tr = Store.s.profile.prefs.transition ?? 5; const items = se.items.filter(it => EXMAP[it.ex]).map(it => { const ex = EXMAP[it.ex], sc = Safety.screen(ex, sf); if (!sc.sides.length) return null; const per = Math.max(15, Math.round((it.sec / Math.max(1, it.sides.length)) / 5) * 5); return { ex: it.ex, caution: sc.caution, why: ['Repeated from a previous session'], segs: (ex.uni ? sc.sides : ['B']).map(side => ({ side, sec: per })) }; }).filter(Boolean); startRoutine({ id: uid(), name: se.name, kind: se.kind, items, sec: items.reduce((a, it) => a + Engine.est(EXMAP[it.ex], it.segs, tr), 0) }); },
  lib(b) { App.lib[b.dataset.k] = b.dataset.v; App.render(true); },
  'lib-fav'() { App.lib.fav = !App.lib.fav; App.render(true); },
  goal(b) { const P = Store.s.profile, i = P.goals.indexOf(b.dataset.id); if (i >= 0) P.goals.splice(i, 1); else P.goals.push(b.dataset.id); Store.save(); App.render(true); },
  defmin(b) { Store.s.profile.defaultMin = +b.dataset.m; Store.save(); App.render(true); },
  export() { download(`range-backup-${dkey()}.json`, Store.exportJSON()); Store.s.profile.lastExport = Date.now(); Store.save(); App.toast('Backup downloaded'); },
  async reset() { if (!(await App.confirm('This permanently deletes all assessments, history, routines and settings on this device. Export a backup first if you might want them back.', 'Delete everything', { danger: true, title: 'Reset the app?' }))) return; if (!(await App.confirm('Really delete everything? This cannot be undone.', 'Yes, reset', { danger: true, title: 'Last check' }))) return; Store.reset(); App.render(); Onb.open(); },
  onboard() { Onb.open(); },
  'test-audio'() { Sound.cue('start', 'Sound check. Breathe in, and out.'); }
};

document.addEventListener('click', e => {
  const sa = e.target.closest('[data-sa]'); if (sa && $('#sess').contains(sa)) { Session.act(sa.dataset.sa, sa); return; }
  const rg = e.target.closest('.rg'); if (rg) { const m = e.target.closest('#overlay'); regionEditor(rg.dataset.r, rg.dataset.s); return; }
  const a = e.target.closest('[data-act]'); if (!a) { // generic toggles inside editors
    const o = e.target.closest('.chip,.seg button,.opt'); if (o && e.target.closest('#rf,#sf')) { if (o.classList.contains('chip')) o.classList.toggle('on'); else if (o.parentElement.classList.contains('seg') || o.parentElement.dataset.seg) { $$(':scope > *', o.parentElement).forEach(x => x.classList.remove('on')); o.classList.add('on'); } }
    return; }
  const fn = Actions[a.dataset.act]; if (fn) { e.preventDefault && a.tagName === 'A' && e.preventDefault(); fn(a, e); }
});
addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.classList && e.target.classList.contains('rg')) { e.preventDefault(); e.target.dispatchEvent(new MouseEvent('click', { bubbles: true })); } });
document.addEventListener('submit', e => { const f = e.target; if (f.id === 'rf') { e.preventDefault(); saveRegion(f); } else if (f.id === 'sf') { e.preventDefault(); saveSymptom(f); } else if (f.id === 'tf') { e.preventDefault(); saveTest(f); } });
document.addEventListener('input', e => {
  const t = e.target;
  if (t.id === 'lib-q') { App.lib.q = t.value; const L = $('#lib-list'); const S = Store.s, f = App.lib; if (L) { App.render(true); const q = $('#lib-q'); q.focus(); q.setSelectionRange(q.value.length, q.value.length); } }
  if (t.dataset.prefRange) { const p = Store.s.profile.prefs; p[t.dataset.prefRange] = t.dataset.prefRange === 'vol' ? t.value / 100 : +t.value; Store.save(); }
});
document.addEventListener('change', e => {
  const t = e.target;
  if (t.id === 'lib-reg') { App.lib.reg = t.value; App.render(true); } else if (t.id === 'lib-eq') { App.lib.eq = t.value; App.render(true); } else if (t.id === 'lib-d') { App.lib.d = +t.value; App.render(true); }
  else if (t.id === 'prog-test') { App.progTest = t.value; App.render(true); } else if (t.id === 'prog-reg') { App.progReg = t.value; App.render(true); }
  else if (t.id === 'g-custom') { App.gen.min = clamp(+t.value || 10, 3, 60); }
  else if (t.dataset.pref) { const P = Store.s.profile, [g, k] = t.dataset.pref.split(':'); if (g === 'eq') P.equipment[k] = t.checked; else P.prefs[k] = t.checked; Store.save(); }
  else if (t.id === 'imp' && t.files[0]) importFile(t.files[0], t);
});
async function importFile(file, input) {
  try {
    const d = Store.importJSON(await file.text());
    if (!(await App.confirm(`This will replace everything currently on this device with the backup (${d.sessions.length} sessions, ${d.tests.length} test results, ${d.body.length} body-map areas).`, 'Replace my data', { title: 'Import backup?', danger: true }))) { input.value = ''; return; }
    Store.replace(d); App.toast('Backup restored'); App.render(); if (!Store.s.profile.onboarded) Onb.open();
  } catch (err) { console.error(err); App.toast('That file could not be imported: ' + err.message, 5000); }
  input.value = '';
}
/* onboarding events */
document.addEventListener('click', e => {
  const o = $('#onb'); if (!o.classList.contains('on') || !o.contains(e.target)) return;
  const t = e.target, S = Store.s;
  if (t.closest('#ack')) { S.profile.ack = S.profile.ack ? null : Date.now(); Store.save(); Onb.draw(); }
  else if (t.closest('[data-g]')) { const g = t.closest('[data-g]').dataset.g; Onb.goals.has(g) ? Onb.goals.delete(g) : Onb.goals.add(g); Onb.draw(); }
  else if (t.closest('[data-e]')) { const k = t.closest('[data-e]').dataset.e; Onb.eq[k] = !Onb.eq[k]; Onb.draw(); }
  else if (t.closest('[data-m]')) { Onb.min = +t.closest('[data-m]').dataset.m; Onb.draw(); }
  else if (t.closest('#onb-next')) { Onb.commit(); if (Onb.step >= Onb.steps.length - 1) Onb.close(); else { Onb.step++; Onb.draw(); } }
  else if (t.closest('#onb-next2')) { Onb.step++; Onb.draw(); }
  else if (t.closest('#onb-back')) { Onb.step--; Onb.draw(); }
  else if (t.closest('#onb-skip')) { Onb.commit(); Onb.close(); }
  else if (t.closest('#onb-sym')) symptomEditor();
  else if (t.closest('#onb-tests')) { Onb.commit(); Onb.close(); Series.ids = TESTS.filter(x => x.g === 'lower').map(x => x.id); Series.i = 0; App.go('#/assess/tests'); setTimeout(() => testRunner(Series.ids[0]), 50); }
});
/* resume banner is on Home; also warn about unsaved routines on close is handled in Session */
App.post = () => {
  if (App.route.p === 'profile' && navigator.storage && navigator.storage.estimate) navigator.storage.estimate().then(q => { const el = $('#storinfo'); if (el) el.textContent = `Storage used: ${(q.usage / 1024).toFixed(0)} KB${Store.s.profile.lastExport ? ' · last backup ' + fmtDate(Store.s.profile.lastExport) : ' · no backup exported yet'}`; }).catch(() => { });
};
/* boot */
(function boot() {
  Store.load();
  document.body.insertAdjacentHTML('afterbegin', Fig.defs);
  App.shell(); App.render();
  if (!Store.s.profile.onboarded) Onb.open();
  try { navigator.storage && navigator.storage.persist && navigator.storage.persist(); } catch { }
  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) navigator.serviceWorker.register('sw.js').catch(e => console.warn('SW registration failed', e));
  try { if ('speechSynthesis' in window) speechSynthesis.getVoices(); } catch { }
})();
