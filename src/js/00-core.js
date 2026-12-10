/* ===== Core: utilities + persistent store ===== */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const DAY = 864e5;
const dkey = (t = Date.now()) => { const d = new Date(t); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const fmtDate = t => new Date(t).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
const fmtDur = s => { s = Math.max(0, Math.round(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
const fmtMin = s => { const m = Math.round(s / 60); return m < 60 ? m + ' min' : Math.floor(m / 60) + ' h ' + (m % 60) + ' min'; };
const sideName = s => ({ L: 'Left', R: 'Right', B: 'Both' }[s] || '');
/* seeded PRNG (mulberry32) for deterministic tie-breaks */
function rng(seed) { let a = typeof seed === 'string' ? [...seed].reduce((h, c) => (h * 31 + c.charCodeAt(0)) | 0, 7) : seed | 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

const Store = (() => {
  const KEY = 'range.mobility.v1', BAK = 'range.mobility.v1.bak';
  const defaults = () => ({
    v: 1, created: Date.now(), seed: 0,
    profile: { onboarded: false, ack: null, goals: [], equipment: { roller: true, wall: true, bench: false }, defaultMin: 10,
      prefs: { audio: true, beeps: true, voice: true, vol: .7, noFR: false, noPNF: false, gentle: false, transition: 5, wake: true } },
    body: [], bodyHist: [], symptoms: [], tests: [], sessions: [], exclusions: {}, favorites: [], saved: [], active: null, dismissed: {}
  });
  let state = null, notice = '', timer = 0;
  const merge = (d, s) => { for (const k in d) { if (s[k] === undefined) s[k] = d[k]; else if (d[k] && typeof d[k] === 'object' && !Array.isArray(d[k])) merge(d[k], s[k]); } return s; };
  function validate(s) {
    if (!s || typeof s !== 'object') throw new Error('not an object');
    for (const k of ['body', 'bodyHist', 'symptoms', 'tests', 'sessions', 'favorites', 'saved']) if (!Array.isArray(s[k])) s[k] = [];
    if (!s.exclusions || typeof s.exclusions !== 'object' || Array.isArray(s.exclusions)) s.exclusions = {};
    if (!s.profile || typeof s.profile !== 'object') s.profile = {};
    if (!s.dismissed || typeof s.dismissed !== 'object') s.dismissed = {};
    return merge(defaults(), s);
  }
  function load() {
    for (const k of [KEY, BAK]) {
      try { const raw = localStorage.getItem(k); if (!raw) continue; state = validate(JSON.parse(raw)); if (k === BAK) notice = 'Your data was restored from an automatic backup copy.'; return state; }
      catch (e) { console.warn('Storage read failed for', k, e); if (localStorage.getItem(k)) notice = 'Some saved data could not be read and was reset.'; }
    }
    return state = defaults();
  }
  function flush() {
    clearTimeout(timer);
    try { const j = JSON.stringify(state); const prev = localStorage.getItem(KEY); if (prev) localStorage.setItem(BAK, prev); localStorage.setItem(KEY, j); return true; }
    catch (e) { console.error(e); App.toast('Could not save — storage may be full. Export a backup.'); return false; }
  }
  const save = () => { clearTimeout(timer); timer = setTimeout(flush, 150); };
  addEventListener('pagehide', flush); addEventListener('visibilitychange', () => { if (document.hidden) flush(); });
  return {
    get s() { return state; }, load, save, flush, defaults, validate,
    notice() { const n = notice; notice = ''; return n; },
    replace(s) { state = validate(s); flush(); },
    reset() { state = defaults(); try { localStorage.removeItem(BAK); } catch { } flush(); },
    exportJSON() { return JSON.stringify({ app: 'range-mobility', exported: new Date().toISOString(), data: state }, null, 1); },
    importJSON(txt) {
      const o = JSON.parse(txt); const d = o && o.app === 'range-mobility' ? o.data : o;
      if (!d || typeof d !== 'object' || !('body' in d || 'sessions' in d || 'profile' in d)) throw new Error('This file is not a Range backup.');
      return validate(d);
    }
  };
})();
