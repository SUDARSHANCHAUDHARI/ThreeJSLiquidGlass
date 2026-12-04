// Known-answer check for two things in index.html: the pull direction must never collapse when the
// pointer crosses the blob's centre, and the blob's subdivision must not be finer than the screen can
// resolve.
//
//  1. Reproduces the old defect, which is NOT the one first reported. The claim was that the bulge
//     "snaps for a frame" because a lerp between opposite unit vectors reaches zero and the shader's
//     epsilon guard then pointed it at the (1,1,1) diagonal. Measured, that cannot happen: the easing
//     is 1 - exp(-dt * 10), about 0.154 a frame, so even an instant flip leaves |uPull| at 1 - 2a =
//     0.692, and a gradual crossing bottoms out at 0.380. The guard never fired.
//     The real defect is the turn RATE. A lerp cuts the chord, so the vector shortens mid-turn, and
//     because the shader normalizes it that shortening becomes extra angular speed: the direction swings
//     about 37% further in the frame at the crossing than the same easing moves it anywhere else. This
//     walks a pointer across the centre and measures both the length and the worst one-frame turn.
//  2. The same walk with the page's real update -- a quaternion turn -- must keep the vector unit length
//     and must turn no faster at the crossing than the easing turns it elsewhere.
//  3. The page's own blobDetail must never exceed the approved 64, must stay above the Nyquist floor of
//     the finest displacement feature the shader asks for -- read off the shader, not typed here -- and
//     must give every screen a silhouette error no worse than the reference screen's. It also pins which
//     of those two criteria binds: the silhouette does not, and a comment that says it does is wrong.
//
// Both halves use the page's own code: `blobDetail` comes from the maths block, and the frame update is
// mirrored here because it is three.js-dependent and cannot be cut out -- so the check pins the exact
// lines it mirrors, and fails if the page's update changes without this being updated too.
//
// Usage, from checks/: node pull-check.mjs [../index.html] [--control]
// --control drives the fixed page with the old lerp and must fail.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from './vendor/three.module.js';

const pageArg = process.argv.slice(2).find((a) => !a.startsWith('--'));
const page = pageArg ? pageArg : new URL('../index.html', import.meta.url);
const src = readFileSync(page, 'utf8');
const control = process.argv.includes('--control');

// The lines this check mirrors. If the page's pull update changes, these fail first.
const mirrored = [
  'pullTo.setFromUnitVectors(uniforms.uPull.value, local);',
  'pullStep.identity().slerp(pullTo, still ? 1 : 1 - Math.exp(-dt * 10));',
  'uniforms.uPull.value.applyQuaternion(pullStep).normalize();',
  'vec3 pd = normalize(uPull);',
];
for (const line of mirrored) {
  assert.ok(src.includes(line), `the page no longer contains the line this check mirrors: ${line}`);
}
/* Strip comments first: the comment that replaced the epsilon guard describes it, so matching the raw
   file finds its own explanation and reports the fault it documents. */
const code = src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^[ \t]*\/\/.*$/gm, '');
assert.ok(!/normalize\(uPull \+/.test(code), 'the shader guards uPull with an epsilon again; it biases every frame and guards against a zero that cannot happen');
console.log(`pull update ok: all ${mirrored.length} mirrored lines still match the page`);

/* ---------- 1 and 2: walk the pointer across the centre ---------- */
// The pull direction with the page's own rule, and with the old lerp, over the same pointer path.
// The path crosses the blob's centre exactly: x goes from +1 to -1 through 0, which is the worst case.
const DT = 1 / 60;
const pullTo = new THREE.Quaternion(), pullStep = new THREE.Quaternion();
function walk(mode) {
  const dir = new THREE.Vector3(1, 0, 0);
  const local = new THREE.Vector3();
  let shortest = Infinity, biggestTurn = 0;
  for (let i = 0; i <= 120; i++) {
    const x = 1 - (i / 60);                       // +1 .. -1
    if (Math.abs(x) < 1e-12) continue;            // the pointer dead on centre is handled by the lengthSq guard
    local.set(x, 0.02, 0).normalize();
    const before = dir.clone();
    const a = 1 - Math.exp(-DT * 10);
    if (mode === 'lerp') {
      dir.lerp(local, a);                         // the old line
    } else {
      pullTo.setFromUnitVectors(dir, local);
      pullStep.identity().slerp(pullTo, a);
      dir.applyQuaternion(pullStep).normalize();
    }
    shortest = Math.min(shortest, dir.length());
    // How far the direction the shader actually uses moved this frame.
    const used = dir.clone();
    if (used.lengthSq() < 1e-20) used.set(1, 1, 1);          // what GLSL normalize of ~0 degenerates to
    biggestTurn = Math.max(biggestTurn, before.normalize().angleTo(used.normalize()));
  }
  return { shortest, biggestTurn };
}

const old = walk('lerp');
const now = walk(control ? 'lerp' : 'quat');
console.log(`old lerp:  shortest |uPull| ${old.shortest.toExponential(3)}, biggest one-frame turn ${(old.biggestTurn * 180 / Math.PI).toFixed(1)} deg`);
console.log(`the page:  shortest |uPull| ${now.shortest.toFixed(6)}, biggest one-frame turn ${(now.biggestTurn * 180 / Math.PI).toFixed(1)} deg`);

// 1: the defect must be real, or there is nothing to fix -- and it is the rate, not a collapse.
assert.ok(old.shortest > 0.3 && old.shortest < 0.5, `the old lerp bottomed out at |uPull| ${old.shortest.toFixed(3)}; the measured figure was 0.380, so something about this walk has changed`);
assert.ok(
  old.biggestTurn > now.biggestTurn * 1.25,
  `the old lerp's worst frame turned ${(old.biggestTurn * 180 / Math.PI).toFixed(1)} deg against the page's ${(now.biggestTurn * 180 / Math.PI).toFixed(1)} deg, which is not the uneven rate this check was written for`,
);
// 2: the page must hold a unit vector throughout, so the shader's normalize cannot change the rate.
assert.ok(Math.abs(now.shortest - 1) < 1e-9, `|uPull| fell to ${now.shortest}; the pull direction is no longer turned as a rotation`);
// ...and must turn at the easing's own rate: no frame faster than the easing's share of a 180 deg turn.
const EASE = 1 - Math.exp(-DT * 10);
assert.ok(
  now.biggestTurn <= Math.PI * EASE + 1e-9,
  `the page turns the bulge ${(now.biggestTurn * 180 / Math.PI).toFixed(1)} deg in one frame, more than the easing's ${(180 * EASE).toFixed(1)} deg share of a half turn`,
);
console.log(`crossing ok: unit length throughout, and the worst frame turns ${(now.biggestTurn * 180 / Math.PI).toFixed(1)} deg against the old ${(old.biggestTurn * 180 / Math.PI).toFixed(1)} deg`);

/* ---------- 3: the subdivision rule ---------- */
/* The `new Function` below runs the page's own maths block, which is the point: a check that retyped
   blobDetail would drift from the page. The only input is this repository's own index.html, read from
   disk, which is the same mechanism maths-check.mjs already uses. */
const maths = src.slice(src.indexOf('/* maths:start'), src.indexOf('/* maths:end */'));
assert.ok(maths.includes('function blobDetail'), 'blobDetail is not in the maths block, so it cannot be tested on its own');
const { blobDetail, ICOSA_EDGE, DETAIL_MAX, DETAIL_MIN, DETAIL_REF_PX } =
  new Function(`${maths}; return { blobDetail, ICOSA_EDGE, DETAIL_MAX, DETAIL_MIN, DETAIL_REF_PX };`)();

// The silhouette error of one facet, in pixels, for a blob whose radius is 0.24 of the short side.
const sagPx = (shortSidePx, detail) => {
  const radiusPx = 0.24 * shortSidePx;
  const a = ICOSA_EDGE / detail;
  return radiusPx * (1 - Math.cos(a / 2));
};
const refSag = sagPx(DETAIL_REF_PX, DETAIL_MAX);

/* The finest feature the mesh has to reconstruct, read off the shader rather than typed here, so a
   change to the displacement's frequencies fails this check instead of passing unnoticed.
   snoise(n * f) has features about 1/f rad of arc wide, since n is a unit vector so arc length and
   noise-input distance are the same. sin(ang * w) has period 2*pi/w rad. */
/* Read from the body of liquid() only, never from the whole page: the comments in index.html and the
   ones here both spell out "snoise(n * 2.6)", and a scan over the whole file would find its own
   explanation and call that a shader term. */
const liquidStart = src.indexOf('vec3 liquid(vec3 p) {');
assert.ok(liquidStart > 0, 'the shader no longer declares `vec3 liquid(vec3 p)`, which this check reads');
const liquidBody = src.slice(liquidStart, src.indexOf('\n  }', liquidStart))
  .split('\n').filter((l) => !l.trim().startsWith('//')).join('\n');
const noiseFreqs = [...liquidBody.matchAll(/snoise\(n \* ([\d.]+)/g)].map((m) => Number(m[1]));
assert.equal(noiseFreqs.length, 2, `expected liquid()'s two snoise(n * f) terms, found ${noiseFreqs.length}`);
const ripple = liquidBody.match(/sin\(ang \* ([\d.]+)/);
assert.ok(ripple, "the shader's click ripple sin(ang * w) is not where this check reads its frequency");
const periods = [...noiseFreqs.map((f) => 1 / f), (2 * Math.PI) / Number(ripple[1])];
const finestPeriod = Math.min(...periods);
const samplesPerPeriod = (detail) => (detail * finestPeriod) / ICOSA_EDGE;

console.log(`\nfinest displacement feature: ${finestPeriod.toFixed(4)} rad`
  + ` (snoise frequencies ${noiseFreqs.join(', ')}; ripple sin(ang * ${ripple[1]}))`);
console.log(`reference: ${DETAIL_REF_PX}px short side at detail ${DETAIL_MAX} -> facet error ${refSag.toFixed(4)} px,`
  + ` ${samplesPerPeriod(DETAIL_MAX).toFixed(1)} samples per feature`);
/* Which of the two criteria actually binds, stated rather than assumed -- because it was assumed once.
   The reference screen's facet error is 0.019 px, 26x finer than the half-pixel threshold that would
   normally be called "enough". Scaling the ladder by silhouette alone would therefore license a detail
   of about 13 on every screen, below DETAIL_MIN. The silhouette is not what bounds the look: the blob's
   shape is a noise displacement, and the vertex normal is a finite difference at a FIXED 0.01 offset
   (see the beginnormal_vertex hook), so it does not get coarser with detail either. What detail really
   buys is samples per noise feature, and that is what DETAIL_MIN encodes. */
const refHalfPixelDetail = (() => {
  for (let d = 2; d <= DETAIL_MAX; d++) if (sagPx(DETAIL_REF_PX, d) < 0.5) return d;
  return DETAIL_MAX;
})();
assert.ok(
  refHalfPixelDetail < DETAIL_MIN,
  `a half-pixel silhouette on the reference screen now needs detail ${refHalfPixelDetail}, at or above the`
  + ` floor ${DETAIL_MIN} -- the silhouette has become the binding criterion and the comments that say`
  + ' otherwise need rewriting',
);
console.log(`silhouette is not the binding criterion: half a pixel on the reference screen needs only detail`
  + ` ${refHalfPixelDetail}, below the floor ${DETAIL_MIN}; the floor is set by samples per noise feature`
  + ` (${samplesPerPeriod(DETAIL_MIN).toFixed(1)} at the floor, against Nyquist's 2)`);

const screens = [
  ['small phone 360x640 dpr 2', 720],
  ['iPhone 390x844 dpr 3', 1170],
  ['tablet 834x1112 dpr 2', 1668],
  ['1080p desktop dpr 1', 1080],
  ['1080p desktop dpr 2', 2160],
  ['1440p desktop dpr 2', 2880],
  ['5K desktop dpr 2', 5120],
];
for (const [name, px] of screens) {
  const d = blobDetail(px);
  const tris = 20 * d * d;
  const s = sagPx(px, d);
  assert.ok(d <= DETAIL_MAX, `${name}: detail ${d} is finer than the approved ${DETAIL_MAX}`);
  assert.ok(d >= DETAIL_MIN, `${name}: detail ${d} is below the floor ${DETAIL_MIN}`);
  // Nyquist on the finest feature the shader actually asks for, read above from the shader itself.
  const spp = samplesPerPeriod(d);
  assert.ok(spp >= 2, `${name}: detail ${d} gives ${spp.toFixed(2)} samples per ${finestPeriod.toFixed(4)} rad feature, below Nyquist`);
  // No screen may be worse than the reference, except where the cap already holds it there.
  if (d < DETAIL_MAX) {
    assert.ok(s <= refSag + 1e-9, `${name}: facet error ${s.toFixed(4)} px is worse than the reference's ${refSag.toFixed(4)} px`);
  }
  console.log(`  ${name.padEnd(26)} detail ${String(d).padStart(2)}  ${String(tris).padStart(6)} triangles`
    + `  facet error ${s.toFixed(4)} px  ${spp.toFixed(1)} samples/feature`);
}
const before = 20 * DETAIL_MAX * DETAIL_MAX;
const after = 20 * blobDetail(1170) ** 2;
console.log(`\ndetail ok: an iPhone drops from ${before} to ${after} triangles (${(100 - (after / before) * 100).toFixed(0)}% fewer) with a finer silhouette than a 1080p retina desktop has today`);
console.log('liquidglass pull-check: all passed');
