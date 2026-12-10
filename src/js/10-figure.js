/* ===== Figure: skeletal pose renderer for exercise demonstrations =====
 * Angles are degrees measured from "straight down", positive toward the facing side (right):
 * direction = (sin a, cos a) in screen coordinates. Torso uses the same convention measured from
 * "straight up". N = near-side limb (bright), F = far-side limb (dim). */
const Fig = (() => {
  const L = { tor: 62, neck: 9, ua: 30, fa: 27, th: 44, sh: 41, ft: 17 };
  const DEF = { lt: 1, ls: 1, lu: 1, lf: 1, tor: 0, hd: 0, uaN: 0, faN: 0, uaF: 0, faF: 0, thN: 0, shN: 0, ftN: 90, thF: 0, shF: 0, ftF: 90 };
  const RAD = { cl: 0, tm: 0, hip: 9.5, sh: 9.5, top: 9.5, head: 10.5, el: 4, wr: 3.5, kn: 6.5, an: 5, to: 3.3 };
  const rad = d => d * Math.PI / 180;
  const dir = a => [Math.sin(rad(a)), Math.cos(rad(a))];
  const add = (p, a, len) => { const d = dir(a); return [p[0] + d[0] * len, p[1] + d[1] * len]; };

  /* Forward kinematics with hip at origin */
  function joints(p) {
    p = { ...DEF, ...p };
    const hip = [0, 0];
    const up = add(hip, 180 - p.tor, L.tor * 0.86);       // shoulder (torso direction measured from up)
    const sh = up;
    const top = add(hip, 180 - p.tor, L.tor);
    const head = add(top, 180 - p.tor - p.hd, L.neck + 11);
    const j = { hip, sh, top, head };
    for (const s of ['N', 'F']) {
      j['el' + s] = add(sh, p['ua' + s], L.ua * p.lu);
      j['wr' + s] = add(j['el' + s], p['fa' + s], L.fa * p.lf);
      j['kn' + s] = add(hip, p['th' + s], L.th * p.lt);
      j['an' + s] = add(j['kn' + s], p['sh' + s], L.sh * p.ls);
      j['cl' + s] = [(j['kn' + s][0] + j['an' + s][0]) / 2, (j['kn' + s][1] + j['an' + s][1]) / 2];
      j['tm' + s] = [j['kn' + s][0] / 2, j['kn' + s][1] / 2];
      j['to' + s] = add(j['an' + s], p['ft' + s], L.ft);
    }
    return j;
  }

  /* Resolve final positions: pin a joint's x, put lowest point (or roller-supported joint) on the floor */
  function place(ex, p) {
    const j = joints(p);
    let dx = 0, dy = 0;
    if (ex.pin) dx = -j[ex.pin][0];
    dx += (p.dx || 0);
    const r = ex.roller;
    if (r && !r.free) {
      dy = -j[r.j][1] - 16 - (r.off ?? 9.5);       // joint rests on top of a 16-unit roller sitting on the floor
    } else {
      let maxY = -1e9;
      for (const k in j) maxY = Math.max(maxY, j[k][1] + (RAD[k.replace(/[NF]$/, '')] ?? 6));
      dy = -maxY;
    }
    const out = {};
    for (const k in j) out[k] = [j[k][0] + dx, j[k][1] + dy];
    out._p = { ...DEF, ...p };
    return out;
  }

  const SEG = {
    tor: j => [j.hip, j.top], uaN: j => [j.sh, j.elN], faN: j => [j.elN, j.wrN], uaF: j => [j.sh, j.elF], faF: j => [j.elF, j.wrF],
    thN: j => [j.hip, j.knN], shN: j => [j.knN, j.anN], ftN: j => [j.anN, j.toN],
    thF: j => [j.hip, j.knF], shF: j => [j.knF, j.anF], ftF: j => [j.anF, j.toF], neck: j => [j.top, j.head]
  };
  const lerp = (a, b, t) => a + (b - a) * t;
  const f1 = n => Math.round(n * 10) / 10;
  const line = (a, b, w, cls, extra = '') => `<line x1="${f1(a[0])}" y1="${f1(a[1])}" x2="${f1(b[0])}" y2="${f1(b[1])}" stroke-width="${w}" class="${cls}" ${extra}/>`;

  function drawBody(j, front) {
    const N = 'fg-n', F = front ? 'fg-n' : 'fg-f';
    let s = '';
    // far limbs first
    s += line(j.sh, j.elF, 7, F) + line(j.elF, j.wrF, 6, F);
    s += line(j.hip, j.knF, 12, F) + line(j.knF, j.anF, 9, F) + line(j.anF, j.toF, 6, F);
    // torso + head
    s += line(j.hip, j.top, 19, 'fg-t');
    s += line(j.top, j.head, 6, 'fg-t');
    s += `<circle cx="${f1(j.head[0])}" cy="${f1(j.head[1])}" r="10.5" class="fg-h"/>`;
    // near limbs
    s += line(j.hip, j.knN, 13, N) + line(j.knN, j.anN, 10, N) + line(j.anN, j.toN, 6.5, N);
    s += line(j.sh, j.elN, 8, N) + line(j.elN, j.wrN, 7, N);
    return s;
  }

  function drawHL(j, hl, ringBase = '') {
    let s = '';
    for (const h of hl || []) {
      if (h.startsWith('o:')) { const q = j[h.slice(2)]; if (q) s += `<circle cx="${f1(q[0])}" cy="${f1(q[1])}" r="12" class="fg-ring"/>`; continue; }
      const [name, rng] = h.split(':');
      const seg = SEG[name]; if (!seg) continue;
      const [a, b] = seg(j);
      let t0 = 0, t1 = 1; if (rng) { const m = rng.split('-'); t0 = +m[0]; t1 = +m[1]; }
      const w = { tor: 26, thN: 19, thF: 19, shN: 15, shF: 15, uaN: 13, uaF: 13, faN: 12, faF: 12, ftN: 11, ftF: 11, neck: 11 }[name] || 14;
      const p0 = [lerp(a[0], b[0], t0), lerp(a[1], b[1], t0)], p1 = [lerp(a[0], b[0], t1), lerp(a[1], b[1], t1)];
      s += line(p0, p1, w, 'fg-hl');
    }
    return s;
  }

  function drawProps(ex, A, B, ctx) {
    let s = `<line x1="-400" y1="0" x2="400" y2="0" class="fg-floor"/>`;
    if (ex.wall) {
      const x = (ex.wall.p === 'B' ? B : A)[ex.wall.j][0] + (ex.wall.dx ?? 6);
      s += `<line x1="${f1(x)}" y1="-190" x2="${f1(x)}" y2="0" class="fg-wall"/>`;
      for (let y = -180; y < 0; y += 18) s += `<line x1="${f1(x)}" y1="${y}" x2="${f1(x + (ex.wall.dx < 0 ? -6 : 6))}" y2="${y + 8}" class="fg-wallh"/>`;
    }
    if (ex.roller) {
      const x = ctx.rollerX;
      s += `<circle cx="${f1(x)}" cy="-8" r="8" class="fg-roller"/><circle cx="${f1(x)}" cy="-8" r="3" class="fg-roller2"/>`;
    }
    if (ex.bench) {
      const q = A[ex.bench.j]; const h = Math.max(6, -q[1] - 4 - (ex.bench.dy || 0));
      const x = q[0] + (ex.bench.dx || 0);
      s += `<rect x="${f1(x - 15)}" y="${f1(-h)}" width="30" height="${f1(h)}" rx="3" class="fg-bench"/>`;
    }
    return s;
  }

  /* Build positioned poses for an exercise (cached) */
  function build(ex) {
    if (ex._b) return ex._b;
    const A = place(ex, ex.a), B = place(ex, ex.b || ex.a);
    let rollerX = 0;
    if (ex.roller) rollerX = A[ex.roller.j][0] + (ex.roller.dx || 0);
    // horizontal centering over both poses (+ props)
    let mn = 1e9, mx = -1e9, mnY = 1e9;
    for (const P of [A, B]) for (const k in P) { if (k === '_p') continue; mn = Math.min(mn, P[k][0] - 12); mx = Math.max(mx, P[k][0] + 12); mnY = Math.min(mnY, P[k][1] - 12); }
    if (ex.roller) { mn = Math.min(mn, rollerX - 10); mx = Math.max(mx, rollerX + 10); }
    if (ex.wall) { const x = (ex.wall.p === 'B' ? B : A)[ex.wall.j][0] + (ex.wall.dx ?? 6); mn = Math.min(mn, x - 4); mx = Math.max(mx, x + 4); }
    const w = mx - mn, h = -mnY + 8;
    const sc = Math.min(1, 262 / w, 168 / h);
    ex._b = { A, B, rollerX, cx: (mn + mx) / 2, sc, w, h };
    return ex._b;
  }

  function lerpPose(A, B, t) {
    const o = {};
    for (const k in A) { if (k === '_p') continue; o[k] = [lerp(A[k][0], B[k][0], t), lerp(A[k][1], B[k][1], t)]; }
    return o;
  }

  function arrow(A, B, name, sc) {
    const a = A[name], b = B[name]; if (!a || !b) return '';
    const dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy);
    if (d < 9) return '';
    // slight curve for a motion-path feel
    const mx = (a[0] + b[0]) / 2 - dy * 0.18, my = (a[1] + b[1]) / 2 + dx * 0.18;
    const ang = Math.atan2(b[1] - my, b[0] - mx);
    const hx = 6 / sc, ax = b[0] - Math.cos(ang) * 0, ay = b[1] - Math.sin(ang) * 0;
    const p1 = [ax - Math.cos(ang - 0.45) * hx * 1.4, ay - Math.sin(ang - 0.45) * hx * 1.4];
    const p2 = [ax - Math.cos(ang + 0.45) * hx * 1.4, ay - Math.sin(ang + 0.45) * hx * 1.4];
    return `<path d="M${f1(a[0])} ${f1(a[1])} Q${f1(mx)} ${f1(my)} ${f1(b[0])} ${f1(b[1])}" class="fg-arrow" fill="none" style="stroke-width:${1.6 / sc}"/>` +
      `<path d="M${f1(p1[0])} ${f1(p1[1])} L${f1(ax)} ${f1(ay)} L${f1(p2[0])} ${f1(p2[1])}" class="fg-arrow" fill="none" style="stroke-width:${1.6 / sc}"/>`;
  }

  /* t: 0..1 blend, ghost: also draw start pose faintly, arrows: movement arrows */
  function svg(ex, t = 1, o = {}) {
    const b = build(ex);
    const J = lerpPose(b.A, b.B, t);
    const ghost = o.ghost !== false && t > 0.02 && ex.b;
    let g = '';
    g += drawProps(ex, b.A, b.B, b);
    if (ghost) g += `<g class="fg-ghost">${drawBody(b.A, ex.front)}</g>`;
    g += drawBody(J, ex.front) + drawHL(J, ex.hl);
    if (o.arrows !== false) for (const a of ex.mv || []) g += arrow(b.A, b.B, a, b.sc);
    const H = 200, W = 300;
    return `<svg class="fig" viewBox="0 0 ${W} ${H}" role="img" aria-label="${(ex.name || '').replace(/"/g, '')} demonstration">` +
      `<g transform="translate(${W / 2} ${H - 18}) scale(${b.sc}) translate(${f1(-b.cx)} 0)">${g}</g></svg>`;
  }

  /* Animation: ping-pong with dwell at both ends. Returns stop(). */
  function animate(el, ex, o = {}) {
    if (!ex.b) { el.innerHTML = svg(ex, 0, { ghost: false }); return () => {}; }
    let raf = 0, stopped = false, t0 = performance.now(), last = 0;
    const cyc = [900, 1700, 1500, 1700]; // dwell start, move out, dwell end, move back
    const total = cyc.reduce((a, c) => a + c, 0) * (ex.sp || 1);
    const ease = x => 0.5 - 0.5 * Math.cos(Math.PI * x);
    const tick = now => {
      if (stopped) return;
      raf = requestAnimationFrame(tick);
      if (now - last < 33) return; last = now;
      if (matchMedia('(prefers-reduced-motion: reduce)').matches) { if (!el._rm) { el.innerHTML = svg(ex, 1); el._rm = 1; } return; }
      let m = ((now - t0) % total) / (ex.sp || 1);
      let v;
      if (m < cyc[0]) v = 0; else if (m < cyc[0] + cyc[1]) v = ease((m - cyc[0]) / cyc[1]);
      else if (m < cyc[0] + cyc[1] + cyc[2]) v = 1; else v = 1 - ease((m - cyc[0] - cyc[1] - cyc[2]) / cyc[3]);
      el.innerHTML = svg(ex, v, o);
    };
    raf = requestAnimationFrame(tick);
    return () => { stopped = true; cancelAnimationFrame(raf); };
  }

  const defs = `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>
    <filter id="glow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="3"/></filter></defs></svg>`;

  return { svg, animate, build, joints, defs };
})();
