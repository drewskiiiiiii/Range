/* Real exercise photos (start/end) from free-exercise-db, public domain (Unlicense). Bundled in img/ for offline use.
 * Exercises without a photo keep the built-in animated figure. */
const PHOTOS = new Set(["ankle_cars", "butterfly", "calf_wall", "cat_cow", "childs_pose", "cross_body", "dead_bug", "doorway_chest", "fig4_supine", "foam_calf", "foam_foot", "foam_glute", "foam_hams", "foam_lat", "foam_quad", "glute_bridge", "ham_supine", "hipflex_hk", "inchworm", "knees_chest", "leg_swing_f", "neck_side", "pelvic_tilt", "quad_stand", "side_abd", "soleus_wall", "wgs"]);
(() => {
  const svg0 = Fig.svg, anim0 = Fig.animate;
  const src = (id, t) => `img/${id}-${t ? 1 : 0}.jpg`;
  Fig.svg = (ex, t, o) => PHOTOS.has(ex.id) ? `<img class="ph" src="${src(ex.id, t)}" alt="${esc(ex.n)} ${t ? 'end' : 'start'} position" loading="lazy" decoding="async">` : svg0(ex, t, o);
  Fig.animate = (el, ex, o) => {
    if (!PHOTOS.has(ex.id)) return anim0(el, ex, o);
    el.innerHTML = `<img class="ph" src="${src(ex.id, 0)}" alt="${esc(ex.n)} demonstration"><img class="ph" src="${src(ex.id, 1)}" alt="" aria-hidden="true" style="opacity:0">`;
    const [a, b] = el.children; let on = false;
    const iv = setInterval(() => { on = !on; b.style.opacity = on ? 1 : 0; }, 1400);
    return () => clearInterval(iv);
  };
})();
