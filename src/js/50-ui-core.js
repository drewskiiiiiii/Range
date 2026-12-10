/* ===== UI core: icons, app shell, modal/toast/confirm, charts, body map ===== */
const ICON = {
  home: '<path d="M4 11l8-7 8 7v8a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z"/>',
  assess: '<circle cx="12" cy="5" r="2"/><path d="M12 8v5m0 0l-3 7m3-7l3 7M6 10l6-2 6 2"/>',
  routines: '<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M8 9h8M8 13h8M8 17h4"/>',
  library: '<path d="M5 4h4v16H5zM11 4h4v16h-4zM17 6l3 .8-3.6 13-3-.8"/>',
  progress: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
  profile: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1-4 4-6 8-6s7 2 8 6"/>',
  play: '<path d="M7 4v16l13-8z"/>', pause: '<path d="M7 4h4v16H7zM13 4h4v16h-4z"/>',
  next: '<path d="M5 4l10 8-10 8zM18 4v16"/>', prev: '<path d="M19 4L9 12l10 8zM6 4v16"/>',
  swap: '<path d="M4 8h13l-3-3M20 16H7l3 3"/>', stop: '<rect x="6" y="6" width="12" height="12" rx="2"/>', plus: '<path d="M12 5v14M5 12h14"/>', minus: '<path d="M5 12h14"/>',
  star: '<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/>', warn: '<path d="M12 4l9 16H3zM12 10v4M12 17v.1"/>', info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8v.1"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>', check: '<path d="M5 12l5 5L20 7"/>', down: '<path d="M12 4v12m-5-5l5 5 5-5M5 20h14"/>', up: '<path d="M12 20V8m-5 5l5-5 5 5M5 4h14"/>',
  vol: '<path d="M4 9v6h4l5 4V5L8 9zM16 8a5 5 0 0 1 0 8"/>', search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>', trash: '<path d="M5 7h14M10 4h4M7 7l1 13h8l1-13"/>', chev: '<path d="M9 6l6 6-6 6"/>', refresh: '<path d="M20 11a8 8 0 1 0-2.3 5.7M20 5v6h-6"/>'
};
const ic = (n, c = '') => `<svg viewBox="0 0 24 24" class="${c}" aria-hidden="true">${ICON[n]}</svg>`;

const App = (() => {
  let route = { p: 'home', a: [] }, stopAnims = [], draft = null, curTab = {};
  const views = {};
  const NAV = [['home', 'Home'], ['assess', 'Assess'], ['routines', 'Routines'], ['library', 'Library'], ['progress', 'Progress'], ['profile', 'Profile']];
  function shell() {
    const links = NAV.map(([k, n]) => `<a href="#/${k}" data-nav="${k}">${ic(k)}<span>${n}</span></a>`).join('');
    $('#app').innerHTML = `<aside id="side"><div class="brand"><span class="logo"></span>Range</div>${links}</aside><main id="main" tabindex="-1"></main><nav id="nav" aria-label="Main">${links}</nav>`;
  }
  function parse() { const h = location.hash.replace(/^#\/?/, ''); const [p, ...a] = h.split('/').filter(Boolean); route = { p: views[p] ? p : 'home', a: a.map(decodeURIComponent) }; }
  function render(keepScroll) {
    parse(); stopAnims.forEach(f => f()); stopAnims = [];
    const m = $('#main'); const y = keepScroll ? scrollY : 0;
    $$('[data-nav]').forEach(a => a.classList.toggle('on', a.dataset.nav === route.p));
    try { m.innerHTML = views[route.p](...route.a) || ''; hydrateFigs(m); } catch (e) { console.error(e); m.innerHTML = `<div class="card"><h2>Something went wrong</h2><p class="mute sm">This screen failed to load. Your data is safe. <a href="#/home">Go home</a>.</p></div>`; }
    scrollTo(0, y); if (App.post) App.post();
  }
  const go = h => { if (location.hash === h) render(); else location.hash = h; };
  addEventListener('hashchange', () => { if (!Session.active()) render(); });
  function hydrateFigs(root) {
    $$('[data-anim]', root).forEach(el => { const ex = EXMAP[el.dataset.anim] || TMAP[el.dataset.anim.replace('test:', '')]; if (ex) stopAnims.push(Fig.animate(el, ex)); });
    $$('[data-fig]', root).forEach(el => { const ex = EXMAP[el.dataset.fig] || TMAP[el.dataset.fig.replace('test:', '')]; if (ex) el.innerHTML = Fig.svg(ex, +(el.dataset.t ?? 1), { arrows: el.dataset.arrows !== '0' }); });
  }
  let modalStops = [];
  function modal(html, o = {}) {
    const ov = $('#overlay'); modalStops.forEach(f => f()); modalStops = [];
    ov.innerHTML = `<div class="sheet ${o.wide ? 'wide' : ''}" role="dialog" aria-modal="true" aria-label="${esc(o.label || 'Dialog')}" tabindex="-1">${html}</div>`;
    ov.classList.add('on'); ov._lock = !!o.lock; document.body.style.overflow = 'hidden';
    $$('[data-anim]', ov).forEach(el => { const ex = EXMAP[el.dataset.anim] || TMAP[el.dataset.anim.replace('test:', '')]; if (ex) modalStops.push(Fig.animate(el, ex)); });
    $$('[data-fig]', ov).forEach(el => { const ex = EXMAP[el.dataset.fig] || TMAP[el.dataset.fig.replace('test:', '')]; if (ex) el.innerHTML = Fig.svg(ex, +(el.dataset.t ?? 1)); });
    const f = $('[autofocus]', ov) || $('.sheet', ov); f && f.focus && f.focus({ preventScroll: true });
    return ov;
  }
  function closeModal() { const ov = $('#overlay'); modalStops.forEach(f => f()); modalStops = []; ov.classList.remove('on'); ov.innerHTML = ''; ov.onclick = null; document.body.style.overflow = ''; }
  $('#overlay').addEventListener('mousedown', e => { if (e.target.id === 'overlay' && !$('#overlay')._lock) closeModal(); });
  addEventListener('keydown', e => { if (e.key === 'Escape' && $('#overlay').classList.contains('on') && !$('#overlay')._lock) closeModal(); });
  function toast(msg, ms = 3200) { const t = document.createElement('div'); t.className = 'toast'; t.textContent = msg; t.setAttribute('role', 'status'); $('#toasts').appendChild(t); setTimeout(() => t.remove(), ms); }
  function confirm(msg, ok = 'Confirm', o = {}) {
    return new Promise(res => {
      modal(`<h2>${esc(o.title || 'Are you sure?')}</h2><p class="mute" style="margin:8px 0 18px">${msg}</p>
      <div class="row" style="justify-content:flex-end"><button class="btn" data-r="0" autofocus>${esc(o.cancel || 'Cancel')}</button><button class="btn ${o.danger ? 'danger' : 'primary'}" data-r="1">${esc(ok)}</button></div>`, { label: 'Confirm', lock: true });
      $('#overlay').onclick = e => { const b = e.target.closest('[data-r]'); if (!b) return; $('#overlay').onclick = null; closeModal(); res(b.dataset.r === '1'); };
    });
  }
  return { views, shell, render, go, toast, modal, closeModal, confirm, hydrateFigs, get route() { return route; }, get draft() { return draft; }, set draft(d) { draft = d; }, tab: curTab };
})();

/* ---------- Charts (inline SVG, no deps) ---------- */
const Chart = {
  line(series, o = {}) {
    const W = 560, H = o.h || 190, pl = 34, pr = 12, pt = 12, pb = 24;
    const all = series.flatMap(s => s.pts); if (!all.length) return '<div class="empty">No data yet</div>';
    let x0 = Math.min(...all.map(p => p[0])), x1 = Math.max(...all.map(p => p[0])); if (x0 === x1) { x0 -= DAY * 3; x1 += DAY * 3; }
    let y0 = o.min ?? Math.min(...all.map(p => p[1])), y1 = o.max ?? Math.max(...all.map(p => p[1])); if (y0 === y1) { y0 -= 1; y1 += 1; }
    const padY = (y1 - y0) * .12; if (o.min == null) y0 -= padY; if (o.max == null) y1 += padY;
    const X = v => pl + (v - x0) / (x1 - x0) * (W - pl - pr), Y = v => pt + (1 - (v - y0) / (y1 - y0)) * (H - pt - pb);
    let g = ''; for (let i = 0; i <= 3; i++) { const v = y0 + (y1 - y0) * i / 3; g += `<line class="gl" x1="${pl}" x2="${W - pr}" y1="${Y(v)}" y2="${Y(v)}"/><text x="${pl - 6}" y="${Y(v) + 3}" text-anchor="end">${Math.abs(v) >= 10 ? Math.round(v) : v.toFixed(1)}</text>`; }
    const xs = [...new Set(all.map(p => p[0]))].sort((a, b) => a - b); const labs = xs.length <= 4 ? xs : [xs[0], xs[Math.floor(xs.length / 3)], xs[Math.floor(2 * xs.length / 3)], xs[xs.length - 1]];
    labs.forEach((v, i) => { g += `<text x="${X(v)}" y="${H - 6}" text-anchor="${i === 0 && labs.length > 1 ? 'start' : i === labs.length - 1 && labs.length > 1 ? 'end' : 'middle'}">${fmtDate(v)}</text>`; });
    for (const s of series) {
      const pts = s.pts.slice().sort((a, b) => a[0] - b[0]);
      g += `<path class="ln" stroke="${s.color}" d="${pts.map((p, i) => (i ? 'L' : 'M') + X(p[0]).toFixed(1) + ' ' + Y(p[1]).toFixed(1)).join('')}"/>` + pts.map(p => `<circle cx="${X(p[0]).toFixed(1)}" cy="${Y(p[1]).toFixed(1)}" r="3.2" fill="${s.color}"><title>${esc(s.name)}: ${p[1]} (${fmtDate(p[0])})</title></circle>`).join('');
    }
    const leg = series.length > 1 ? `<div class="row xs mute" style="gap:14px;margin-top:6px">${series.map(s => `<span><i style="display:inline-block;width:10px;height:3px;border-radius:2px;background:${s.color};margin-right:6px;vertical-align:middle"></i>${esc(s.name)}</span>`).join('')}</div>` : '';
    return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(o.label || 'Line chart')}" style="width:100%;height:auto">${g}</svg>${leg}`;
  },
  bars(items, o = {}) {
    const mx = Math.max(o.max || 0, ...items.map(i => i.v), 1);
    return `<div class="week" role="img" aria-label="${esc(o.label || 'Bar chart')}">${items.map(i => `<div title="${esc(i.title || i.l + ': ' + i.v)}"><i style="height:${Math.max(3, i.v / mx * 100)}%;${i.cur ? '' : 'opacity:.75'}"></i><span>${esc(i.l)}</span></div>`).join('')}</div>`;
  }
};

/* ---------- Body map ---------- */
const BodyMap = (() => {
  const FRONT = {
    neck: ['<rect x="91" y="54" width="18" height="20" rx="7"/>'], shoulders: ['<ellipse cx="62" cy="84" rx="13" ry="12"/>'], chest: ['<ellipse cx="85" cy="99" rx="15" ry="13"/>'],
    core: ['<rect x="80" y="118" width="40" height="56" rx="12"/>'], hipflex: ['<ellipse cx="84" cy="189" rx="12" ry="11"/>'], quads: ['<ellipse cx="75" cy="243" rx="13" ry="42"/>'],
    adductors: ['<ellipse cx="93" cy="238" rx="6" ry="32"/>'], knees: ['<ellipse cx="80" cy="298" rx="11" ry="10"/>'], ankles: ['<ellipse cx="80" cy="368" rx="8" ry="8"/>'], feet: ['<ellipse cx="80" cy="398" rx="11" ry="9"/>']
  };
  const BACK = {
    neck: ['<rect x="91" y="54" width="18" height="20" rx="7"/>'], traps: ['<ellipse cx="81" cy="74" rx="17" ry="8" transform="rotate(-18 81 74)"/>'], shoulders: ['<ellipse cx="62" cy="86" rx="13" ry="12"/>'],
    upperback: ['<ellipse cx="78" cy="106" rx="12" ry="15"/>'], thoracic: ['<rect x="94" y="88" width="12" height="50" rx="6"/>'], lowback: ['<rect x="84" y="142" width="32" height="30" rx="10"/>'],
    glutes: ['<ellipse cx="84" cy="193" rx="17" ry="15"/>'], hams: ['<ellipse cx="80" cy="244" rx="14" ry="40"/>'], knees: ['<ellipse cx="80" cy="298" rx="11" ry="10"/>'],
    calves: ['<ellipse cx="80" cy="334" rx="11" ry="28"/>'], ankles: ['<ellipse cx="80" cy="368" rx="8" ry="8"/>'], feet: ['<ellipse cx="80" cy="398" rx="11" ry="9"/>']
  };
  const limb = `<line x1="57" y1="86" x2="45" y2="152" stroke-width="17"/><line x1="45" y1="152" x2="39" y2="212" stroke-width="13"/><circle cx="38" cy="221" r="7"/><line x1="85" y1="186" x2="80" y2="296" stroke-width="31"/><line x1="80" y1="296" x2="80" y2="384" stroke-width="20"/><ellipse cx="80" cy="400" rx="12" ry="8"/>`;
  const sil = `<g class="sil"><circle cx="100" cy="34" r="19"/><line x1="100" y1="50" x2="100" y2="72" stroke-width="16"/>
    <path d="M62 80 Q100 70 138 80 L131 130 L127 180 L73 180 L69 130 Z" stroke-width="8" stroke-linejoin="round"/>
    <g>${limb}</g><g transform="translate(200 0) scale(-1 1)">${limb}</g></g>`;
  function svg(view, entries, sel) {
    const shapes = view === 'front' ? FRONT : BACK;
    const parts = Object.keys(shapes).map(id => {
      const r = RMAP[id];
      const one = (side, mirror) => {
        const es = entries.filter(e => e.region === id && (e.side === side || e.side === 'B'));
        const has = es.length > 0, sev = Math.max(0, ...es.map(e => e.sev || 0)) / 10, pain = es.some(e => e.types.includes('pain'));
        const nm = (r.paired ? sideName(side) + ' ' : '') + r.n.toLowerCase();
        return `<g class="rg ${has ? 'has' : ''} ${pain ? 'pain' : ''} ${sel && sel.r === id && (sel.s === side || !r.paired) ? 'sel' : ''}" style="--sev:${sev}" data-r="${id}" data-s="${r.paired ? side : 'B'}" tabindex="0" role="button" aria-label="${esc(nm)}${has ? ', ' + es.map(e => e.sev + ' out of 10').join(', ') : ''}"><g class="sh" ${mirror ? 'transform="translate(200 0) scale(-1 1)"' : ''}>${shapes[id].join('')}</g></g>`;
      };
      if (!r.paired) return one('B', false);
      const left = view === 'front' ? 'R' : 'L', right = left === 'R' ? 'L' : 'R'; // screen-left = person's right in front view
      return one(left, false) + one(right, true);
    }).join('');
    return `<svg viewBox="0 0 200 420" role="group" aria-label="${view} body diagram">${sil}${parts}<text class="maplab" x="100" y="416">${view === 'front' ? 'FRONT' : 'BACK'}</text></svg>`;
  }
  const html = (entries, sel) => `<div class="bodymap">${svg('front', entries, sel)}${svg('back', entries, sel)}</div>
    <div class="legend"><span><i style="background:rgba(120,212,189,.55)"></i>Selected area</span><span><i style="background:rgba(229,115,106,.6)"></i>Includes discomfort / pain</span><span>Darker = higher severity</span></div>`;
  return { html };
})();
