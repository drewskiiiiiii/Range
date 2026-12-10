/* ===== Assessment logic: regions, symptoms/safety triage, mobility tests, need derivation ===== */
const REGIONS = [
  { id: 'neck', n: 'Neck', paired: false }, { id: 'traps', n: 'Upper traps', paired: true }, { id: 'shoulders', n: 'Shoulders', paired: true },
  { id: 'chest', n: 'Chest', paired: true }, { id: 'upperback', n: 'Upper back', paired: true }, { id: 'thoracic', n: 'Thoracic spine', paired: false },
  { id: 'lowback', n: 'Lower back', paired: false }, { id: 'core', n: 'Core', paired: false }, { id: 'hipflex', n: 'Hip flexors', paired: true },
  { id: 'glutes', n: 'Glutes', paired: true }, { id: 'hams', n: 'Hamstrings', paired: true }, { id: 'quads', n: 'Quadriceps', paired: true },
  { id: 'adductors', n: 'Adductors', paired: true }, { id: 'knees', n: 'Knees', paired: true }, { id: 'calves', n: 'Calves', paired: true },
  { id: 'ankles', n: 'Ankles', paired: true }, { id: 'feet', n: 'Feet', paired: true }
];
const RMAP = Object.fromEntries(REGIONS.map(r => [r.id, r]));
const ISSUE_TYPES = [
  { id: 'tight', n: 'Tightness', mult: .85 }, { id: 'limited', n: 'Limited mobility', mult: 1 }, { id: 'weak', n: 'Weakness / instability', mult: .9 },
  { id: 'pain', n: 'Discomfort or pain', mult: .3 }, { id: 'improve', n: 'General improvement', mult: .45 }
];
const AGGRAVATORS = ['Squatting', 'Bending forward', 'Reaching overhead', 'Rotating / twisting', 'Lifting', 'Running / jumping', 'Walking / stairs', 'Sitting for long', 'Standing for long', 'Lying down / sleeping', 'First thing in the morning'];
const DURATIONS = [['days', 'Days'], ['weeks', 'Weeks'], ['months', 'Months'], ['years', 'Years']];

/* limitation keys → label */
const KEYS = {
  ankle: 'Ankle dorsiflexion', hip_ir: 'Hip internal rotation', hip_er: 'Hip external rotation', hip_flex: 'Hip flexor length', hams: 'Hamstring flexibility',
  add: 'Adductor mobility', squat: 'Squat depth', balance: 'Single-leg balance', sh_flex: 'Shoulder flexion', sh_er: 'Shoulder external rotation', btb: 'Behind-the-back reach',
  t_rot: 'Thoracic rotation', t_ext: 'Thoracic extension', overhead: 'Overhead mobility', neck: 'Neck', traps: 'Upper traps', chest: 'Chest / pec length', lowback: 'Lower back comfort',
  core: 'Core control', glute: 'Glute activation', quad: 'Quadriceps length', calf: 'Calf length', foot: 'Foot & arch', knee: 'Knee comfort', posture: 'Posture / upper-back position'
};
/* body-map region → limitation keys it feeds */
const REGION_KEYS = {
  neck: { neck: 1 }, traps: { traps: 1, neck: .3 }, shoulders: { sh_flex: .8, sh_er: .7, btb: .5, overhead: .6 }, chest: { chest: 1, posture: .5, sh_er: .3 },
  upperback: { t_ext: .6, posture: .8, overhead: .3 }, thoracic: { t_ext: .9, t_rot: .9 }, lowback: { lowback: 1, hip_flex: .3, hams: .3 }, core: { core: 1, lowback: .3 },
  hipflex: { hip_flex: 1, quad: .3 }, glutes: { glute: 1, hip_er: .4 }, hams: { hams: 1 }, quads: { quad: 1, hip_flex: .3 }, adductors: { add: 1 },
  knees: { knee: 1, squat: .2 }, calves: { calf: 1, ankle: .6 }, ankles: { ankle: 1, balance: .3 }, feet: { foot: 1, ankle: .2 }
};
/* what each squat compensation implies */
const SQUAT_COMPS = [
  { id: 'heels', n: 'Heels lift', fix: { ankle: .9, calf: .4 } }, { id: 'valgus', n: 'Knees cave inward', fix: { glute: .8, hip_er: .4, balance: .2 } },
  { id: 'fold', n: 'Torso folds far forward', fix: { t_ext: .4, ankle: .5, hip_flex: .3, core: .3 } }, { id: 'round', n: 'Lower back rounds at the bottom', fix: { hams: .4, add: .5, hip_flex: .3, core: .3 } },
  { id: 'shift', n: 'Weight shifts to one side', fix: { hip_ir: .4, add: .4, ankle: .4 } }, { id: 'support', n: 'Needed arm support to hold', fix: { ankle: .4, add: .3, balance: .5 } }
];
const GOALS = [
  { id: 'squat', n: 'Squat depth & lifting mechanics', fix: { ankle: .8, hip_flex: .5, add: .6, t_ext: .6, glute: .4, squat: 1, overhead: .4, hip_er: .3 } },
  { id: 'athletic', n: 'Athletic performance', fix: { hip_flex: .6, hams: .5, ankle: .5, balance: .5, t_rot: .5, glute: .5, core: .3 } },
  { id: 'posture', n: 'Posture & movement quality', fix: { t_ext: .7, chest: .7, posture: 1, neck: .4, traps: .3, hip_flex: .5, core: .4 } },
  { id: 'flex', n: 'General flexibility', fix: { hams: .6, add: .6, hip_flex: .6, quad: .5, calf: .4, sh_flex: .4 } },
  { id: 'desk', n: 'Desk-day stiffness relief', fix: { hip_flex: .8, chest: .6, neck: .6, traps: .6, t_ext: .6, lowback: .3, posture: .6 } },
  { id: 'recover', n: 'Recovery & staying loose', fix: { hams: .3, quad: .3, calf: .3, glute: .3, lowback: .3 } }
];

/* ---------- Mobility tests ---------- */
const RATE5 = (a, b, c, d, e) => [a, b, c, d, e];
const TESTS = [
  { id: 'ankle', n: 'Knee-to-wall ankle test', g: 'lower', sided: true, kind: 'cm', unit: 'cm', dir: 'higher', scale: 3, noise: 1, label: 'Max distance from toe to wall (cm) where the knee still touches the wall with the heel down',
    what: 'Ankle dorsiflexion — how far the shin can travel forward over the foot. Affects squat depth, lunging and landing mechanics.',
    steps: ['Face a wall in a half-kneeling or lunge position, front foot flat, toes in line with the second toe pointing at the wall.', 'Keeping the heel on the floor, drive the knee forward to touch the wall.', 'Slide the foot back a little at a time. Record the largest distance (toe to wall) at which the knee still touches the wall with the heel flat.', 'Test both sides.'],
    tips: 'Keep the knee tracking over the second toe. A pinch at the front of the ankle can limit range — note it, do not push through it.',
    ref: 'Reference points vary widely between people (a common range is roughly 8–14 cm). Your own trend and left-right difference matter more than any single number.',
    a: { tor: 4, thN: 80, shN: -5, ftN: 90, thF: 0, shF: -90, ftF: -90, uaN: 25, faN: 85, uaF: 25, faF: 85 }, b: { tor: 8, thN: 75, shN: -34, ftN: 90, thF: 0, shF: -90, ftF: -90, uaN: 25, faN: 85, uaF: 25, faF: 85 }, pin: 'anN', wall: { j: 'knN', dx: 4, p: 'B' }, hl: ['shN:0.15-1', 'o:anN'], mv: ['knN'] },
  { id: 'hip_ir', n: 'Hip internal rotation (seated)', g: 'lower', sided: true, kind: 'deg', unit: '°', dir: 'higher', scale: 12, noise: 5, label: 'Estimated shin angle from vertical when the foot swings outward (°) — optional',
    what: 'Hip internal rotation — important for squat depth, lunging and pivoting. Often limited asymmetrically.',
    steps: ['Sit tall on a bench or chair with the knees bent to 90° and the thighs level.', 'Keeping the thigh still and the pelvis level, swing one foot outward (this rotates the hip inward) as far as you can without leaning.', 'Estimate the angle of the shin away from vertical, or ask a friend / use a photo.', 'Test both sides and compare.'],
    tips: 'Do not let the knee drift or the opposite hip lift off the seat. If you cannot measure degrees, use the “how limited it felt” rating below.',
    ref: 'Roughly 30–45° is common, but anatomy varies a lot. Compare left to right and track your own change.',
    front: true, a: { tor: 0, thN: 90, thF: 90, lt: .22, shN: 0, shF: 0, ftN: 90, ftF: 90 }, b: { tor: 0, thN: 90, thF: 90, lt: .22, shN: 38, shF: 0, ftN: 90, ftF: 90 }, bench: { j: 'hip', dy: 5 }, hl: ['shN', 'o:knN'], mv: ['anN'] },
  { id: 'hip_er', n: 'Hip external rotation (seated)', g: 'lower', sided: true, kind: 'deg', unit: '°', dir: 'higher', scale: 12, noise: 5, label: 'Estimated shin angle from vertical when the foot swings inward (°) — optional',
    what: 'Hip external rotation — contributes to squat width and depth, and to the “pry” out of the bottom of a squat.',
    steps: ['Sit tall on a bench with the knees bent 90° and the thighs level.', 'Keeping the thigh still, swing one foot inward across the midline (this rotates the hip outward) as far as comfortable.', 'Estimate the shin angle from vertical.', 'Test both sides.'],
    tips: 'Keep the pelvis level; do not lean away to “find” range.', ref: 'Roughly 35–50° is common; your left-right difference and trend matter most.',
    front: true, a: { tor: 0, thN: 90, thF: 90, lt: .22, shN: 0, shF: 0, ftN: 90, ftF: 90 }, b: { tor: 0, thN: 90, thF: 90, lt: .22, shN: -40, shF: 0, ftN: 90, ftF: 90 }, bench: { j: 'hip', dy: 5 }, hl: ['shN', 'o:knN'], mv: ['anN'] },
  { id: 'hip_flex', n: 'Hip flexor test (Thomas-style)', g: 'lower', sided: true, kind: 'deg', unit: '°', dir: 'lower', scale: 8, noise: 4, label: 'How high the resting thigh sits above the surface (°, 0 = flat) — optional',
    what: 'Length of the muscles at the front of the hip. Short hip flexors can tilt the pelvis and limit hip extension and squat comfort.',
    steps: ['Lie on your back on a firm bed or bench with your hips near the edge.', 'Hug one knee gently to your chest so the lower back is flat.', 'Relax the other leg and note how far the thigh rests above the surface (or whether the knee extends).', 'Estimate the angle (0° = thigh flat on the surface). Test both sides.'],
    tips: 'Do not pull the hugged knee so far that the back rounds off the surface.', ref: 'Resting flat is ideal for some, but many healthy people rest a few degrees above. Track your own change.',
    a: { ...SUP, thN: 90, shN: 90, thF: 150, shF: 20, ftF: 80, uaN: 90, faN: 90, uaF: 130, faF: 80 }, b: { ...SUP, thN: 106, shN: 130, ftN: 200, thF: 150, shF: 20, ftF: 80, uaN: 90, faN: 90, uaF: 130, faF: 80 }, hl: ['thN'], mv: ['knN'] },
  { id: 'hams', n: 'Active straight-leg raise', g: 'lower', sided: true, kind: 'deg', unit: '°', dir: 'higher', scale: 10, noise: 5, label: 'Estimated leg angle from the floor (°, 90 = vertical) — optional',
    what: 'Hamstring flexibility and hip control during a lift of the straight leg. Affects forward folding and hinging.',
    steps: ['Lie on your back with both legs straight and the lower back relaxed.', 'Keeping the knee straight and the other leg flat, actively raise one leg as high as comfortable.', 'Estimate the angle between the leg and the floor (a photo from the side helps).', 'Test both sides.'],
    tips: 'Active range (using your own muscles) is lower than passive range — that is expected.', ref: 'Roughly 70–85° is common. Many people differ side to side.',
    a: { ...SUP }, b: { ...SUP, thN: 148, shN: 148, ftN: 218 }, hl: ['thN'], mv: ['anN'] },
  { id: 'add', n: 'Wide-stance side shift (adductors)', g: 'lower', sided: true, kind: 'rate', dir: 'higher', scale: 2, noise: 0, label: 'Depth of side shift on this side',
    rate: RATE5('Barely shifts / strong stretch early', 'Shallow shift', 'Moderate depth, straight leg heel stays down', 'Deep, controlled', 'Very deep, no compensations'),
    what: 'Adductor (inner thigh) mobility and ability to load the hip in the frontal plane — relevant to squat width and lateral movement.',
    steps: ['Stand with a wide stance, toes slightly out.', 'Shift your weight toward one side, bending that knee and sitting back while the other leg stays straight with the foot flat.', 'Note how deep you can go with a tall chest.', 'Rate each side honestly; hold a wall for balance if needed.'],
    tips: 'Stop at the first sign of a pinch or sharp feeling in the hip or groin.', ref: 'This test is a 1–5 self-rating and compares you with yourself, not with others.',
    front: true, a: { tor: 0, thN: 35, shN: 0, thF: -35, shF: 0, uaN: 55, faN: 95, uaF: -55, faF: -95 }, b: { tor: 12, thN: 108, shN: -10, thF: -40, shF: -40, ftF: -120, uaN: 85, faN: 110, uaF: -85, faF: -110 }, hl: ['thN', 'thF'], mv: ['hip'] },
  { id: 'squat', n: 'Deep squat assessment', g: 'lower', sided: false, kind: 'rate', dir: 'higher', scale: 2, noise: 0, label: 'Squat depth quality', comps: true,
    rate: RATE5('Cannot reach parallel', 'Parallel with compensations', 'Parallel, heels down, tall chest', 'Below parallel, controlled', 'Full deep squat, held comfortably'),
    what: 'Combined ankle, hip, trunk and control demands of the bottom of a squat. Highlights which area is likely to limit you.',
    steps: ['Stand with feet about shoulder-width, toes slightly out, arms reaching forward.', 'Squat down as deep as you can while keeping heels on the floor.', 'Film yourself from the side/front if you can. Tick any compensations you notice.', 'Rate the quality — do not force depth.'],
    tips: 'Use a wall or post for safety if balance is a concern. Pain at the knee or hip means stop — do not record a “depth”.', ref: 'Depth varies with limb proportions and hip anatomy; ratings are for tracking your own change.',
    a: { tor: 4, thN: 4, shN: 0, thF: 4, shF: 0, uaN: 90, faN: 90, uaF: 90, faF: 90 }, b: { tor: 34, thN: 118, shN: -40, thF: 118, shF: -40, ftN: 90, ftF: 90, uaN: 90, faN: 90, uaF: 90, faF: 90 }, pin: 'anN', hl: ['thN', 'o:anN'], mv: ['hip'] },
  { id: 'balance', n: 'Single-leg balance', g: 'lower', sided: true, kind: 'sec', unit: 's', dir: 'higher', scale: 8, noise: 4, label: 'Hold time, eyes open (seconds, max 60)', stopwatch: true,
    what: 'Balance and stability of the standing hip, knee and ankle.', steps: ['Stand barefoot near a wall, hands on hips.', 'Lift one foot just off the floor and start the stopwatch.', 'Stop when the lifted foot touches down, you hop, or you grab for support (cap at 60 s).', 'Test both sides.'],
    tips: 'Keep a soft knee and look at a fixed point.', ref: 'Under 30 s is common for older adults; healthy younger adults often reach 45–60 s. Compare sides and your own trend.',
    a: { tor: 0, thN: 0, shN: 0, thF: 0, shF: 0, uaN: 20, faN: 40, uaF: 20, faF: 40 }, b: { tor: 0, thN: 0, shN: 0, thF: 82, shF: 8, ftF: 100, uaN: 20, faN: 40, uaF: 20, faF: 40 }, hl: ['thN', 'o:anN'], mv: ['knF'] },
  { id: 'sh_flex', n: 'Shoulder flexion (supine)', g: 'upper', sided: true, kind: 'cm', unit: 'cm', dir: 'lower', scale: 4, noise: 2, label: 'Gap between wrist and floor, ribs down (cm, 0 = touches)',
    what: 'How far the arm reaches overhead without the ribs flaring or the back arching. Matters for overhead lifts and hanging.',
    steps: ['Lie on your back, knees bent, lower back gently flat, ribs down.', 'Keeping the elbow straight, raise one arm overhead toward the floor.', 'Measure the gap between wrist and floor without letting the ribs flare or back arch.', 'Test both sides.'],
    tips: 'If you must arch to reach, record the gap before you arch.', ref: 'Many people have a small gap; compare sides and track change.',
    a: { ...HOOK, uaN: 90, faN: 90, uaF: 90, faF: 90 }, b: { ...HOOK, uaN: 255, faN: 255, uaF: 90, faF: 90 }, hl: ['uaN', 'o:sh'], mv: ['wrN'] },
  { id: 'sh_er', n: 'Shoulder external rotation', g: 'upper', sided: true, kind: 'deg', unit: '°', dir: 'higher', scale: 12, noise: 6, label: 'Estimated outward rotation from the starting position (°) — optional',
    what: 'External rotation range of the shoulder, linked to overhead position and pressing comfort.',
    steps: ['Stand or sit with the elbow bent 90° and tucked to your side (a small towel under the elbow helps).', 'Keep the elbow at the side and rotate the forearm outward as far as is comfortable.', 'Estimate the angle from the straight-ahead position.', 'Test both sides.'],
    tips: 'Do not let the elbow drift away from the body or the trunk twist.', ref: 'Roughly 60–90° is common. Focus on differences between sides and your own trend.',
    front: true, a: { tor: 0, uaN: 0, faN: 90, lf: .3, uaF: 0, faF: 0 }, b: { tor: 0, uaN: 0, faN: 80, lf: 1, uaF: 0, faF: 0 }, hl: ['faN', 'o:elN'], mv: ['wrN'] },
  { id: 'btb', n: 'Behind-the-back reach', g: 'upper', sided: true, kind: 'cm', unit: 'cm', dir: 'lower', scale: 4, noise: 2, label: 'Gap between fingertips (cm; negative if the hands overlap) with this arm over the shoulder',
    what: 'Combined shoulder internal/external rotation and reach, relevant for pressing positions and daily tasks.',
    steps: ['Stand tall. Reach one hand over the same shoulder and down your back.', 'Reach the other hand up the back from below.', 'Measure the gap between the fingertips (use negative numbers for overlap).', 'Swap which arm is on top.'],
    tips: 'Do not lean the trunk to the side. Stay comfortable.', ref: 'Differences of several cm between sides are very common. Compare with yourself over time.',
    a: { tor: 0, uaN: 0, faN: 0, uaF: 0, faF: 0 }, b: { tor: 0, uaN: 168, faN: -45, uaF: -50, faF: -165 }, hl: ['uaN', 'uaF'], mv: ['wrN', 'wrF'] },
  { id: 't_rot', n: 'Thoracic rotation (quadruped)', g: 'upper', sided: true, kind: 'rate', dir: 'higher', scale: 2, noise: 0, label: 'How far the elbow opens toward the ceiling',
    rate: RATE5('Barely rotates', 'Small rotation', 'Elbow about halfway to the ceiling', 'Chest mostly open', 'Chest fully open, hips still'),
    what: 'Rotation of the upper back, important for overhead and rotational sport movements.',
    steps: ['On hands and knees, place one hand behind the head.', 'Rotate the elbow down toward the opposite wrist, then up toward the ceiling as far as you can with the hips still.', 'Rate how far the elbow opened.', 'Test both sides.'],
    tips: 'Keep the hips square — if they shift, you are rotating from the lower back.', ref: 'Rated against your own sides and history.',
    a: { ...Q, tor: 66, uaF: 130, faF: -60, hd: 5 }, b: { ...Q, tor: 82, uaF: 165, faF: 160, hd: -8 }, hl: ['tor:0.4-1', 'uaF'], mv: ['elF'] },
  { id: 't_ext', n: 'Thoracic extension', g: 'upper', sided: false, kind: 'rate', dir: 'higher', scale: 2, noise: 0, label: 'Ability to extend the upper back',
    rate: RATE5('Stays flat or rounded', 'Slight extension, low back compensates', 'Moderate extension', 'Good extension over a roller', 'Full smooth extension, ribs down'),
    what: 'How well the mid-back extends — needed for overhead positions, bar position and upright posture.',
    steps: ['Lie back over a foam roller placed under your upper back (or lean over a chair back), hands supporting your head.', 'Without letting the lower back arch, gently extend over the roller.', 'Rate how much movement you could get in the upper back.', 'Do not force the neck backward.'],
    tips: 'Keep ribs down; the movement should come from the upper back.', ref: 'Rated against your own history.',
    a: { ...HOOK, tor: -80, uaN: 160, faN: 20, uaF: 160, faF: 20, hd: -5 }, b: { ...HOOK, tor: -102, uaN: 160, faN: 20, uaF: 160, faF: 20, hd: -25 }, roller: { j: 'sh', dx: 0, off: 9.5 }, hl: ['tor:0.55-1'], mv: ['head'] },
  { id: 'overhead', n: 'Overhead reach (wall test)', g: 'upper', sided: false, kind: 'rate', dir: 'higher', scale: 2, noise: 0, label: 'Overhead position quality',
    rate: RATE5('Cannot get arms vertical', 'Arms up but back arches a lot', 'Arms up with a slight arch', 'Arms by ears, ribs mostly down', 'Arms by ears, ribs down, easy'),
    what: 'Combined shoulder, upper-back and rib control needed for overhead pressing and hanging.',
    steps: ['Stand with your back and head against a wall, feet a short step out, ribs down.', 'Raise both arms overhead, trying to keep the backs of the hands near the wall.', 'Rate how well you could do this without arching the lower back.', 'Stop if the shoulder pinches.'],
    tips: 'A big arch usually signals limited shoulder or thoracic range.', ref: 'Rated against your own history.',
    a: { tor: 0, thN: 6, shN: 0, thF: 6, shF: 0, uaN: -30, faN: 190, uaF: -30, faF: 190 }, b: { tor: 0, thN: 6, shN: 0, thF: 6, shF: 0, uaN: -170, faN: -175, uaF: -170, faF: -175 }, wall: { j: 'hip', dx: -12 }, hl: ['uaN', 'tor:0.6-1'], mv: ['wrN'] }
];
const TMAP = Object.fromEntries(TESTS.map(t => [t.id, t]));
const PERCEIVED = ['Not limited', 'A little limited', 'Moderately limited', 'Very limited'];

/* test records: {id, testId, ts, val:{L,R}|{B}, pc:{L,R}|{B}, comp:[], note} */
const Tests = {
  hist(testId) { return Store.s.tests.filter(r => r.testId === testId).sort((a, b) => a.ts - b.ts); },
  latest(testId) { const h = this.hist(testId); return h[h.length - 1] || null; },
  sides(t) { return t.sided ? ['L', 'R'] : ['B']; },
  num(rec, side) { const v = rec && rec.val && rec.val[side]; return v === '' || v == null || isNaN(v) ? null : +v; },
  /* >0 = better, in units of the test; null when not comparable */
  change(t, a, b) { if (a == null || b == null) return null; return t.dir === 'higher' ? b - a : a - b; },
  /* the "limited" side = the one with the poorer value, or poorer perceived rating */
  weaker(t, rec) {
    if (!t.sided || !rec) return null;
    const l = this.num(rec, 'L'), r = this.num(rec, 'R');
    if (l != null && r != null && Math.abs(l - r) > 1e-9) { const diff = Math.abs(l - r); return { side: (t.dir === 'higher' ? l < r : l > r) ? 'L' : 'R', diff, rel: diff / Math.max(Math.abs(l), Math.abs(r), 1e-6), noisy: diff <= (t.noise || 0) }; }
    const pl = rec.pc && rec.pc.L, pr = rec.pc && rec.pc.R;
    if (pl != null && pr != null && pl !== pr) return { side: pl > pr ? 'L' : 'R', diff: Math.abs(pl - pr), rel: Math.abs(pl - pr) / 3, perceived: true, noisy: false };
    return null;
  },
  /* plain-language interpretation, never diagnostic */
  interpret(t, rec, prev) {
    const out = [];
    const sd = this.sides(t);
    const fmt = v => v == null ? '–' : (t.kind === 'rate' ? v + '/5' : (+v).toFixed(t.kind === 'deg' || t.kind === 'sec' ? 0 : 1) + (t.unit ? ' ' + t.unit : ''));
    const vals = sd.map(s => `${s === 'B' ? '' : sideName(s) + ' '}${fmt(this.num(rec, s))}`.trim()).join(' · ');
    if (sd.some(s => this.num(rec, s) != null)) out.push('Recorded: ' + vals + '.');
    const w = this.weaker(t, rec);
    if (w) out.push(w.noisy ? 'The two sides are within normal measurement variation of each other.' : `${sideName(w.side)} side looks ${w.perceived ? 'more limited' : 'more restricted'} than the other${w.rel > .25 ? ' by a noticeable margin' : ' slightly'}. Extra time is given to this side in routines — differences between sides are common and not necessarily a problem.`);
    const mp = sd.map(s => rec.pc && rec.pc[s]).filter(v => v != null);
    if (mp.length && Math.max(...mp) >= 2) out.push('You felt this movement was ' + PERCEIVED[Math.max(...mp)].toLowerCase() + ', so it is a priority in your routines.');
    else if (mp.length && Math.max(...mp) <= 0) out.push('You felt this movement was not limited, so it gets a low priority.');
    if (prev) for (const s of sd) {
      const c = this.change(t, this.num(prev, s), this.num(rec, s));
      if (c != null && Math.abs(c) > 1e-9) out.push(`${s === 'B' ? 'Change' : sideName(s) + ' change'} since the previous test: ${c > 0 ? '+' : '−'}${Math.abs(c).toFixed(t.kind === 'cm' ? 1 : 0)}${t.unit ? ' ' + t.unit : ' pt'} ${c > 0 ? '(better)' : '(less range)'}${Math.abs(c) <= (t.noise || 0) ? ' — within normal measurement variation, so not clearly a real change' : ''}.`);
    }
    if (t.id === 'squat' && rec.comp && rec.comp.length) out.push('Compensations noted: ' + rec.comp.map(c => (SQUAT_COMPS.find(x => x.id === c) || {}).n).filter(Boolean).join(', ').toLowerCase() + '. These point to the related areas that routines will address.');
    out.push('This is a self-test, not a diagnosis. Results depend on your anatomy and technique, and have no universal pass/fail line.');
    return out;
  },
  /* baseline vs latest improvement per side (only claims a change when beyond measurement noise) */
  trend(t, side) {
    const h = this.hist(t.id).filter(r => this.num(r, side) != null);
    if (h.length < 2) return null;
    const a = this.num(h[0], side), b = this.num(h[h.length - 1], side), c = this.change(t, a, b);
    return { first: a, last: b, change: c, days: (h[h.length - 1].ts - h[0].ts) / DAY, n: h.length, real: Math.abs(c) > (t.noise || 0) };
  }
};

/* ---------- Symptoms & safety triage ---------- */
const SYMPTOM_KINDS = [
  { id: 'tight', n: 'Normal muscle tightness', d: 'A stretchy, pulling or “tight” feeling that eases with movement or warming up.' },
  { id: 'stiff', n: 'General stiffness', d: 'Feeling stiff or creaky, often after sitting or in the morning.' },
  { id: 'rom', n: 'Limited range of motion', d: 'A joint or area that will not move as far as you would expect.' },
  { id: 'doms', n: 'Exercise-related soreness', d: 'Dull ache 1–3 days after training, easing within a few days.' },
  { id: 'persist', n: 'Persistent discomfort', d: 'An ache or discomfort that lingers for weeks or keeps returning.' },
  { id: 'sharp', n: 'Sharp or acute pain', d: 'Sudden, stabbing, pinching or severe pain — or pain after an injury.' }
];
const RED_FLAGS = [
  { id: 'neuro', n: 'New or spreading numbness, tingling or pins-and-needles', urgent: false },
  { id: 'weak', n: 'New weakness — an arm or leg giving way, dropping things, foot dragging', urgent: false },
  { id: 'bowel', n: 'Loss of bladder or bowel control, or numbness in the groin / saddle area', urgent: true },
  { id: 'trauma', n: 'Severe pain after a fall, impact or accident, or visible deformity', urgent: true },
  { id: 'systemic', n: 'Pain together with fever, unexplained weight loss or feeling generally unwell', urgent: false },
  { id: 'chest', n: 'Chest pain, shortness of breath, or pain spreading to the jaw or left arm', urgent: true },
  { id: 'head', n: 'Sudden severe headache, or neck pain with vision, speech or face changes', urgent: true },
  { id: 'clot', n: 'Calf swelling, warmth or redness (possible blood clot)', urgent: true },
  { id: 'night', n: 'Constant pain that is not eased by any position or that wakes you at night', urgent: false }
];
const ONSETS = ['Today', 'This week', '1–4 weeks ago', '1–3 months ago', 'More than 3 months ago'];
const Safety = {
  /* level 0 ok, 1 mild (note only), 2 caution, 3 block */
  compute(S = Store.s) {
    const lv = {}; const notes = []; let urgent = [];
    const set = (region, side, level, why) => { for (const sd of side === 'B' ? ['L', 'R'] : [side]) { lv[region] = lv[region] || { L: 0, R: 0, why: [] }; if (level > lv[region][sd]) lv[region][sd] = level; } if (why) lv[region].why.push(why); };
    for (const e of S.body) if (e.types.includes('pain')) { const sev = e.sev || 5; set(e.region, e.side, sev >= 7 ? 3 : sev >= 4 ? 2 : 1, `Reported ${sev}/10 discomfort on the body map`); }
    for (const y of S.symptoms) {
      if (y.resolved) continue;
      const rf = (y.flags || []).filter(f => RED_FLAGS.find(r => r.id === f));
      if (rf.length && !y.ack) urgent.push({ y, flags: rf, emergency: rf.some(f => RED_FLAGS.find(r => r.id === f).urgent) });
      if (rf.length) set(y.region, y.side, 3, 'Red-flag symptom reported');
      const age = (Date.now() - y.ts) / DAY;
      if (y.kind === 'sharp') set(y.region, y.side, 3, 'Sharp or acute pain reported');
      else if (y.worsening === 'yes') set(y.region, y.side, 3, 'Symptoms reported as worsening');
      else if (y.kind === 'persist') set(y.region, y.side, y.interferes === 'lot' || y.atRest === 'rest' ? 3 : 2, 'Persistent discomfort reported');
      else if (y.kind === 'doms') { if (age < 3) set(y.region, y.side, 2, 'Recent exercise soreness'); }
    }
    return { lv, urgent, any: Object.keys(lv).length > 0 };
  },
  level(sf, region, side) { const r = sf.lv[region]; if (!r) return 0; return side === 'B' ? Math.max(r.L, r.R) : r[side]; },
  /* sides on which an exercise may be performed; [] = excluded. Returns {sides, caution, reasons} */
  screen(ex, sf, S = Store.s) {
    if (S.exclusions[ex.id]) return { sides: [], reasons: ['You excluded this exercise'] };
    const regs = [...new Set([...(ex.st || []), ...ex.t])];
    const mk = sides => { let worst = 0; const why = []; for (const sd of sides) for (const rg of regs) { const l = this.level(sf, rg, sd); if (l > worst) worst = l; if (l >= 2 && sf.lv[rg]) why.push(...sf.lv[rg].why); } return { worst, why: [...new Set(why)] }; };
    const sides = ex.uni ? ['L', 'R'] : ['B'];
    const res = []; const reasons = []; let caution = false;
    for (const sd of sides) {
      const chk = ex.uni ? mk([sd]) : mk(['L', 'R']);
      let worst = chk.worst; reasons.push(...chk.why);
      // direct pressure or contract-relax on a painful area is excluded at caution level too
      if (worst === 2 && (ex.d >= 2 || ex.c === 'PNF' || (ex.c === 'FR' && regs.some(r => ex.t.includes(r) && this.level(sf, r, ex.uni ? sd : 'B') >= 2)))) worst = 3;
      if (worst < 3) { res.push(sd); if (worst === 2) caution = true; }
    }
    return { sides: res, caution, reasons: [...new Set(reasons)] };
  }
};
