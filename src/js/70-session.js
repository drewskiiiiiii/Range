/* ===== Guided session: timer state machine, audio cues, feedback, persistence ===== */
const FB = [{ id: 'effective', n: 'Felt effective' }, { id: 'easy', n: 'Too easy' }, { id: 'hard', n: 'Too difficult' }, { id: 'unc', n: 'Uncomfortable' }, { id: 'agg', n: 'Increased discomfort' }];

const Sound = {
  ctx: null,
  P() { return Store.s.profile.prefs; },
  init() { try { if (!this.ctx) this.ctx = new (window.AudioContext || window.webkitAudioContext)(); if (this.ctx.state === 'suspended') this.ctx.resume(); } catch { } },
  tone(f, d = .14, at = 0, g = .22, type = 'sine') {
    const p = this.P(); if (!p.audio || !p.beeps || !this.ctx) return;
    const t = this.ctx.currentTime + at, o = this.ctx.createOscillator(), gn = this.ctx.createGain();
    o.type = type; o.frequency.value = f; gn.gain.setValueAtTime(0.0001, t); gn.gain.exponentialRampToValueAtTime(Math.max(.001, g * p.vol), t + .02); gn.gain.exponentialRampToValueAtTime(.0001, t + d);
    o.connect(gn).connect(this.ctx.destination); o.start(t); o.stop(t + d + .05);
  },
  say(text) {
    const p = this.P(); if (!p.audio || !p.voice || !('speechSynthesis' in window)) return;
    try {
      speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(text); u.volume = p.vol; u.rate = .95;
      const vs = speechSynthesis.getVoices(), lang = (navigator.language || 'en').slice(0, 2);
      const v = vs.find(v => v.localService && v.lang.startsWith(lang)) || vs.find(v => v.localService); if (v) u.voice = v;
      speechSynthesis.speak(u);
    } catch { }
  },
  cue(kind, text) {
    this.init();
    if (kind === 'start') { this.tone(587, .12); this.tone(784, .18, .13); }
    else if (kind === 'half') this.tone(494, .2, 0, .15);
    else if (kind === 'end') { this.tone(784, .14); this.tone(587, .22, .15); }
    else if (kind === 'next') this.tone(660, .16, 0, .15);
    else if (kind === 'tick') this.tone(440, .07, 0, .12);
    if (text) setTimeout(() => this.say(text), kind === 'tick' ? 0 : 250);
  }
};

const Session = (() => {
  let r = null, segs = [], i = 0, phase = 'ready', endAt = 0, rem = 0, total = 0, paused = false, timer = 0, last = 0, elapsed = 0, startedAt = 0;
  let fired = {}, work = [], fb = {}, wake = null, stopFig = null, ended = false, tried = {}, lastExDraw = -1;
  const el = () => $('#sess');
  const prefs = () => Store.s.profile.prefs;
  const flatten = () => { segs = []; r.items.forEach((it, k) => it.segs.forEach((g, j) => segs.push({ k, ex: it.ex, side: g.side, sec: g.sec, first: j === 0, last: j === it.segs.length - 1, j }))); };
  const prepLen = s => s.first ? (i === 0 ? 8 : prefs().transition) : 3;
  const cur = () => segs[i];
  const nowMs = () => Date.now();
  const leftMs = () => paused ? rem : Math.max(0, endAt - nowMs());

  function snapshot() {
    if (!r || ended) return;
    Store.s.active = { r, i, phase, rem: leftMs(), total, elapsed, startedAt, work, fb, tried, name: r.name };
    Store.flush();
  }
  function start(routine, resume) {
    if (!routine || !routine.items.length) { App.toast('Nothing to do in this routine.'); return; }
    r = JSON.parse(JSON.stringify(routine)); ended = false; flatten(); fired = {}; tried = {};
    if (resume) { i = resume.i; phase = resume.phase; rem = resume.rem; total = resume.total; elapsed = resume.elapsed || 0; startedAt = resume.startedAt; work = resume.work || []; fb = resume.fb || {}; tried = resume.tried || {}; paused = true; }
    else { i = 0; phase = 'ready'; rem = 0; total = 0; elapsed = 0; startedAt = nowMs(); work = []; fb = {}; paused = true; }
    el().classList.add('on'); document.body.style.overflow = 'hidden'; lastExDraw = -1; draw(); snapshot();
  }
  const active = () => !!r && !ended && el().classList.contains('on');
  function begin() { // user gesture: unlock audio, start
    Sound.init(); paused = false; startPhase('prep'); requestWake();
    if (!timer) timer = setInterval(tick, 200);
  }
  function startPhase(ph, secs) {
    phase = ph; fired = {};
    const s = cur();
    total = secs ?? (ph === 'prep' ? prepLen(s) : s.sec); rem = total * 1000; endAt = nowMs() + rem; last = nowMs(); paused = false;
    const ex = EXMAP[s.ex];
    if (ph === 'prep') { Sound.cue('next', s.first ? `${i === 0 ? 'First' : 'Next'}: ${ex.n}${s.side !== 'B' ? '. ' + sideName(s.side) + ' side' : ''}` : `Switch. ${sideName(s.side)} side`); }
    else { Sound.cue('start', 'Begin'); }
    draw(); snapshot();
  }
  function tick() {
    if (paused || phase === 'ready' || phase === 'done') return;
    const n = nowMs(); elapsed += (n - last) / 1000; last = n;
    const left = endAt - n;
    if (phase === 'work') {
      const done = total - Math.max(0, left) / 1000;
      if (!fired.half && total >= 20 && done >= total / 2) { fired.half = 1; Sound.cue('half', 'Halfway'); }
      const s = Math.ceil(left / 1000);
      if (s <= 3 && s >= 1 && !fired['t' + s]) { fired['t' + s] = 1; Sound.cue('tick'); }
    } else { const s = Math.ceil(left / 1000); if (s <= 3 && s >= 1 && !fired['t' + s]) { fired['t' + s] = 1; Sound.cue('tick'); } }
    if (left <= 0) return advance(); updateUI(Math.max(0, left));
  }
  function advance(skip) {
    if (phase === 'prep') return startPhase('work');
    // finishing a work segment
    const s = cur(); work[s.k] = (work[s.k] || 0) + (skip ? total - Math.max(0, endAt - nowMs()) / 1000 : total);
    if (i >= segs.length - 1) return finish();
    Sound.cue('end');
    i++; startPhase('prep');
  }
  function toggle() { if (phase === 'ready') return begin(); if (phase === 'done') return; if (paused) { paused = false; endAt = nowMs() + rem; last = nowMs(); requestWake(); if (!timer) timer = setInterval(tick, 200); } else { paused = true; rem = Math.max(0, endAt - nowMs()); } draw(); snapshot(); }
  function skip() { if (phase === 'ready') return; if (phase === 'work') { const s = cur(); work[s.k] = (work[s.k] || 0) + (total - leftMs() / 1000); }
    // skip moves to the next exercise (not just next side)
    const k = cur().k; let j = i; while (j < segs.length && segs[j].k === k) j++; if (j >= segs.length) return finish(); i = j; startPhase('prep'); }
  function prev() {
    if (phase === 'ready') return; const k = cur().k; let j = i; while (j > 0 && segs[j - 1].k === k) j--;
    const early = phase === 'prep' || (total - leftMs() / 1000) < 5;
    if (j === i && early && j > 0) { const pk = segs[j - 1].k; while (j > 0 && segs[j - 1].k === pk) j--; }
    i = j; startPhase('prep');
  }
  function adjust(d) { if (phase !== 'work' && phase !== 'prep') return; if (paused) { rem = Math.max(5000, rem + d * 1000); total = Math.max(5, total + d); } else { endAt = Math.max(nowMs() + 5000, endAt + d * 1000); total = Math.max(5, total + d); }
    if (phase === 'work') { const s = cur(); s.sec = Math.max(5, s.sec + d); } updateUI(paused ? rem : endAt - nowMs()); snapshot(); }
  function sub() {
    const s = cur(), t = tried[s.k] = tried[s.k] || [];
    const ex = Engine.swapItem(r, s.k, t);
    if (!ex) { App.toast('No other suitable exercise available.'); return; }
    flatten(); i = segs.findIndex(g => g.k === s.k); startPhase('prep', 3); App.toast(`Swapped to ${ex.n}`);
  }
  async function end() {
    if (phase === 'done') return finish(true);
    const was = paused; if (!paused) toggle();
    const ov = App.modal(`<h2>End this routine?</h2><p class="mute" style="margin:8px 0 16px">You've been going for ${fmtMin(elapsed)}.</p><div class="stack s"><button class="btn primary" data-r="save">Save progress &amp; finish</button><button class="btn danger" data-r="discard">Discard — don’t log it</button><button class="btn" data-r="keep" autofocus>Keep going</button></div>`, { label: 'End routine', lock: true });
    ov.onclick = e => { const b = e.target.closest('[data-r]'); if (!b) return; ov.onclick = null; App.closeModal(); const v = b.dataset.r;
      if (v === 'keep') { if (!was) toggle(); } else if (v === 'save') { if (phase === 'work') { const s = cur(); work[s.k] = (work[s.k] || 0) + (total - leftMs() / 1000); } finish(false, true); } else discard(); };
  }
  function discard() { teardown(); Store.s.active = null; Store.flush(); App.render(); }
  function teardown() { clearInterval(timer); timer = 0; ended = true; try { speechSynthesis.cancel(); } catch { } releaseWake(); stopFig && stopFig(); stopFig = null; el().classList.remove('on'); el().innerHTML = ''; document.body.style.overflow = ''; r = null; }
  function finish(fromDone, partial) {
    if (!fromDone) { phase = 'done'; clearInterval(timer); timer = 0; Sound.cue('end', 'Routine complete. Nice work.'); if (partial) return log(true); draw(); snapshot(); return; }
    log(false);
  }
  function log(partial) {
    const S = Store.s, used = r.items.map((it, k) => ({ ex: it.ex, sec: Math.round(work[k] || 0), fb: fb[k] || null, sides: it.segs.map(g => g.side) })).filter(x => x.sec >= 10);
    const secs = Math.round(elapsed);
    if (used.length && secs >= 20) { S.sessions.push({ id: uid(), ts: nowMs(), startedAt, name: r.name, kind: r.kind, planned: r.sec, sec: secs, partial: !!partial, items: used }); S.seed++; }
    else App.toast('Session too short to log.');
    S.active = null; teardown(); Store.flush(); App.go('#/home'); App.render(); if (used.length && secs >= 20) App.toast('Session saved');
  }
  function feedback(k, v) {
    if (fb[k] === v) return; fb[k] = v; const msg = Feedback.apply(r.items[k].ex, v); if (msg) App.toast(msg, 5000); draw(); snapshot();
  }
  function hurts() {
    const s = cur(); const was = paused; if (!paused) toggle();
    const ov = App.modal(`<h2>Stop if it hurts</h2><p class="mute" style="margin:8px 0 14px">Never push through pain. How would you describe it?</p><div class="stack s"><button class="btn" data-r="unc">Uncomfortable — skip this exercise</button><button class="btn danger" data-r="agg">It’s increasing my discomfort — skip &amp; exclude it</button><button class="btn" data-r="no" autofocus>Actually, I'm fine</button></div>`, { label: 'Discomfort', lock: true });
    ov.onclick = e => { const b = e.target.closest('[data-r]'); if (!b) return; ov.onclick = null; App.closeModal(); const v = b.dataset.r; if (v === 'no') { if (!was) toggle(); return; } fb[s.k] = v; const m = Feedback.apply(r.items[s.k].ex, v); if (m) App.toast(m, 5000); skip(); };
  }
  /* --- wake lock --- */
  async function requestWake() { try { if (prefs().wake && 'wakeLock' in navigator && !wake) { wake = await navigator.wakeLock.request('screen'); wake.addEventListener('release', () => { wake = null; }); } } catch { } }
  function releaseWake() { try { wake && wake.release(); } catch { } wake = null; }
  document.addEventListener('visibilitychange', () => { if (!document.hidden && active() && !paused) { requestWake(); tick(); } });

  /* --- UI --- */
  const CIRC = 2 * Math.PI * 54;
  function updateUI(leftMs) {
    const e = el(); if (!e || !r) return; const s = Math.ceil(leftMs / 1000);
    const t = $('#s-t'); if (t) t.firstChild.nodeValue = fmtDur(s);
    const ring = $('#s-ring'); if (ring) ring.style.strokeDashoffset = (CIRC * (1 - Math.max(0, Math.min(1, 1 - leftMs / 1000 / Math.max(1, total))))).toFixed(1);
    const sg = cur(); if (!sg) return;
    // progress bars per exercise
    $$('.s-prog i', e).forEach((b, k) => { let p = 0; const kk = sg.k; if (k < kk) p = 1; else if (k === kk) { const its = segs.filter(x => x.k === k), totalS = its.reduce((a, x) => a + x.sec, 0); let done = 0; for (const x of its) { const idx = segs.indexOf(x); if (idx < i) done += x.sec; else if (idx === i && phase === 'work') done += total - leftMs / 1000; } p = Math.min(1, done / totalS); } b.firstChild.style.setProperty('--p', p.toFixed(3)); b.firstChild.style.transform = `scaleX(${p})`; });
    // breathing
    const ex = EXMAP[sg.ex], orb = $('#s-orb'), bl = $('#s-breath');
    if (orb && bl) { if (phase === 'work') { const cyc = ex.br[0] + ex.br[1], el_ = (total - leftMs / 1000) % cyc, inh = el_ < ex.br[0]; bl.textContent = inh ? 'Breathe in…' : 'Breathe out…'; orb.style.transform = inh ? 'scale(1.35)' : 'scale(.75)'; orb.style.transitionDuration = (inh ? ex.br[0] : ex.br[1]) + 's'; } else { bl.textContent = 'Get into position'; orb.style.transform = 'scale(1)'; } }
    const ov = $('#s-over'); if (ov) ov.textContent = fmtMin(elapsed);
  }
  function draw() {
    const e = el(); if (!e || !r) return; const S = Store.s;
    if (phase === 'done') { stopFig && stopFig(); stopFig = null; return drawDone(); }
    const s = cur(), ex = EXMAP[s.ex], item = r.items[s.k], nxt = segs[i + 1], nex = nxt ? EXMAP[nxt.ex] : null;
    const prevK = s.k - 1, pendFb = phase !== 'work' && s.first && prevK >= 0 && !fb[prevK] ? prevK : (phase === 'work' && s.first && prevK >= 0 && !fb[prevK] && total - leftMs() / 1000 < 12 ? prevK : -1);
    const ready = phase === 'ready';
    const ctl = ready ? `<button class="btn primary" style="min-width:200px;min-height:56px;font-size:17px" data-sa="toggle">${ic('play')}Start routine</button>` :
      `<button class="icon-btn" data-sa="prev" aria-label="Previous exercise" title="Previous exercise">${ic('prev')}</button>
       <button class="big" data-sa="toggle" aria-label="${paused ? 'Resume' : 'Pause'}">${ic(paused ? 'play' : 'pause')}</button>
       <button class="icon-btn" data-sa="skip" aria-label="Skip exercise" title="Skip exercise">${ic('next')}</button>`;
    e.innerHTML = `<div class="s-in"><div class="s-top"><div class="s-prog" aria-label="Routine progress">${r.items.map(() => '<i><b></b></i>').join('')}</div><span class="xs mute tnum" id="s-over" title="Elapsed"></span><button class="btn sm danger" data-sa="end">${ready ? 'Close' : 'End'}</button></div>
     <div class="s-main"><div><div class="s-stage" id="s-fig"></div>${pendFb >= 0 ? `<div class="card flat" style="margin-top:12px"><div class="label">HOW WAS “${esc(EXMAP[r.items[pendFb].ex].n.toUpperCase())}”?</div><div class="fbrow">${FB.map(f => `<button class="chip ${f.id === 'unc' || f.id === 'agg' ? 'warn' : ''}" data-sa="fb" data-k="${pendFb}" data-v="${f.id}">${f.n}</button>`).join('')}</div></div>` : ''}</div>
      <div class="s-info"><div><div class="row w" style="gap:8px"><span class="tag acc">${ready ? 'READY' : paused ? 'PAUSED' : phase === 'prep' ? 'GET READY' : 'HOLD · ' + CATS[ex.c].toUpperCase()}</span>${s.side !== 'B' ? `<span class="tag">${sideName(s.side)} side</span>` : ''}<span class="tag tnum">${s.k + 1} / ${r.items.length}</span></div>
       <div class="s-name" style="margin-top:8px">${esc(ex.n)}</div><div class="chips" style="margin-top:8px">${ex.t.map(t => `<span class="tag acc">${RMAP[t].n}</span>`).join('')}${ex.t2.slice(0, 2).map(t => `<span class="tag">${RMAP[t].n}</span>`).join('')}</div></div>
       ${ready ? `<p class="mute sm">${r.items.length} exercises · about ${fmtMin(r.sec)}. Find a space, put your phone where you can see it, and start when ready. Never push into pain.</p>` : `<div class="timer"><svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="54" fill="none" stroke="rgba(255,255,255,.08)" stroke-width="5"/><circle id="s-ring" cx="60" cy="60" r="54" fill="none" stroke="url(#sg)" stroke-width="5" stroke-linecap="round" stroke-dasharray="${CIRC.toFixed(1)}" stroke-dashoffset="0"/><defs><linearGradient id="sg"><stop offset="0" stop-color="#7bd8c0"/><stop offset="1" stop-color="#6fb3d6"/></linearGradient></defs></svg><div class="t tnum"><div><span id="s-t">0:00</span><small>${phase === 'prep' ? 'STARTING' : 'REMAINING'}</small></div></div></div>
       <div class="row" style="justify-content:center;gap:8px"><button class="btn sm" data-sa="adj" data-d="-10" aria-label="Subtract 10 seconds">${ic('minus')}10s</button><button class="btn sm" data-sa="adj" data-d="10" aria-label="Add 10 seconds">${ic('plus')}10s</button></div>
       <div class="breath" style="justify-content:center"><div class="orb" id="s-orb"></div><span id="s-breath"></span></div>`}
       <div class="ctl">${ctl}</div>
       ${ready ? '' : `<div class="row" style="justify-content:center;gap:8px;flex-wrap:wrap"><button class="btn sm" data-sa="sub">${ic('swap')}Substitute</button><button class="btn sm" data-sa="hurts">Hurts?</button><button class="btn sm" data-sa="audio">${ic('vol')}${prefs().audio ? 'Sound on' : 'Muted'}</button></div>`}
       <details open class="card flat"><summary style="cursor:pointer" class="label">INSTRUCTIONS</summary><ol class="steps sm" style="margin-top:8px">${ex.steps.map(t => `<li>${esc(t)}</li>`).join('')}</ol><p class="xs mute" style="margin-top:8px">Breathing: ${ex.br[0]} s in, ${ex.br[1]} s out. ${esc(ex.reps)}.</p>${item.caution ? '<p class="xs" style="color:var(--warn);margin-top:6px">Kept gentle because of reported discomfort nearby.</p>' : ''}</details>
       ${nex ? `<div class="next"><span class="mute">Up next</span><b>${esc(nex.n)}</b>${nxt.side !== 'B' ? `<span class="tag">${sideName(nxt.side)}</span>` : ''}</div>` : '<div class="next"><span class="mute">Last exercise</span></div>'}</div></div></div>`;
    if (lastExDraw !== s.ex) { stopFig && stopFig(); }
    stopFig && stopFig(); stopFig = Fig.animate($('#s-fig'), ex); lastExDraw = s.ex;
    updateUI(ready ? 0 : paused ? rem : Math.max(0, endAt - nowMs()));
  }
  function drawDone() {
    const e = el();
    e.innerHTML = `<div class="s-in"><div class="s-top"><div class="s-prog">${r.items.map(() => '<i><b style="transform:scaleX(1)"></b></i>').join('')}</div></div><div class="stack" style="max-width:640px;margin:0 auto;width:100%"><div><h1 style="font-size:28px">Nice work</h1><p class="mute">${fmtMin(elapsed)} of mobility work · ${r.items.length} exercises. Rate them so future routines fit you better — it only takes a tap each.</p></div>
      ${r.items.map((it, k) => `<div class="card flat"><div class="row sb" style="margin-bottom:8px"><h3>${esc(EXMAP[it.ex].n)}</h3></div><div class="fbrow">${FB.map(f => `<button class="chip ${fb[k] === f.id ? 'on' : ''} ${f.id === 'unc' || f.id === 'agg' ? 'warn' : ''}" data-sa="fb" data-k="${k}" data-v="${f.id}">${f.n}</button>`).join('')}</div></div>`).join('')}
      <button class="btn primary block" data-sa="done">Save session</button></div></div>`;
  }
  function act(name, b) {
    if (name === 'toggle') toggle(); else if (name === 'skip') skip(); else if (name === 'prev') prev(); else if (name === 'end') { if (phase === 'ready') { teardown(); Store.s.active = null; Store.flush(); App.render(); } else end(); }
    else if (name === 'adj') adjust(+b.dataset.d); else if (name === 'sub') sub(); else if (name === 'hurts') hurts(); else if (name === 'done') finish(true);
    else if (name === 'fb') feedback(+b.dataset.k, b.dataset.v);
    else if (name === 'audio') { prefs().audio = !prefs().audio; Store.save(); if (!prefs().audio) try { speechSynthesis.cancel(); } catch { } draw(); }
  }
  addEventListener('beforeunload', e => { if (active() && phase !== 'ready') { snapshot(); e.preventDefault(); e.returnValue = ''; } });
  return { start, active, act, resume() { const a = Store.s.active; if (a) start(a.r, a); }, get ended() { return ended } };
})();
