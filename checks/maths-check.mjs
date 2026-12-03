// Known-answer check for index.html: runs the page's own maths block (between "maths:start" and
// "maths:end") and checks it against known answers and against three.js r170's own environment rotation.
// Run from checks/: node maths-check.mjs ../index.html            (must pass)
//                   node maths-check.mjs ../index.html --control  (turns the room the wrong way: must fail)
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from './vendor/three.module.js';

const [page] = process.argv.slice(2);
const html = readFileSync(page, 'utf8');
const m = html.match(/maths:start[^\n]*\n([\s\S]*?)\n\/\* maths:end/);
assert.ok(m, 'maths block not found in the page');
let src = m[1];
if (process.argv.includes('--control')) {
  assert.ok(src.includes('-d.x * s'), 'control: expected rotation term not found');
  src = src.replace('-d.x * s', 'd.x * s');
}
const { viewSize, plasterRepeat, envToWorld, PLASTER_TILE } =
  new Function(`${src}\nreturn { viewSize, plasterRepeat, envToWorld, PLASTER_TILE };`)();
const near = (a, b, eps = 1e-9) => Math.abs(a - b) < eps;

// 1. viewSize: a 90° camera sees 2 units tall at distance 1; width follows the aspect.
const v = viewSize(90, 2, 1);
assert.ok(near(v.h, 2) && near(v.w, 4), `viewSize(90, 2, 1) = ${v.w} x ${v.h}, expected 4 x 2`);

// 2. The page's wall (1.1 x the view at its distance) covers the whole screen at every aspect, from a
//    tall phone to an ultra-wide monitor, with the camera at z = 6 and the wall at z = -3.
const CAM_Z = Number(html.match(/const CAM_Z = ([\d.]+);/)[1]);
const WALL_Z = Number(html.match(/const WALL_Z = (-?[\d.]+);/)[1]);
const FOV = Number(html.match(/new THREE\.PerspectiveCamera\(([\d.]+),/)[1]);
for (const aspect of [0.4, 0.5625, 1, 1.5, 16 / 9, 2.4, 3.5]) {
  const back = viewSize(FOV, aspect, CAM_Z - WALL_Z);
  const wall = { w: back.w * 1.1, h: back.h * 1.1 };
  // Project the wall's corners to the screen with three.js itself: they must sit outside [-1, 1].
  const cam = new THREE.PerspectiveCamera(FOV, aspect, 0.1, 60);
  cam.position.set(0, 0, CAM_Z);
  cam.updateMatrixWorld();
  const p = new THREE.Vector3(wall.w / 2, wall.h / 2, WALL_Z).project(cam);
  assert.ok(p.x > 1 && p.y > 1, `wall does not cover the screen at aspect ${aspect}: corner at ${p.x.toFixed(3)}, ${p.y.toFixed(3)}`);
}

// 3. plasterRepeat keeps one 3 m tile = PLASTER_TILE units on every screen, and centres it.
assert.equal(PLASTER_TILE, 12);
for (const [w, h] of [[6, 10], [12, 12], [30, 7]]) {
  const r = plasterRepeat(w, h);
  assert.ok(near(w / r.rx, PLASTER_TILE) && near(h / r.ry, PLASTER_TILE), `tile size drifts at ${w} x ${h}`);
  assert.ok(near(r.ox + r.rx / 2, 0.5) && near(r.oy + r.ry / 2, 0.5), `wall photo not centred at ${w} x ${h}`);
}

// 4. envToWorld matches three.js r170: the renderer looks the environment up at the matrix it builds from
//    scene.environmentRotation (negated, for an equirect / PMREM map). So looking up envToWorld(d) must give d.
const WINDOW = { x: 0.9883, y: 0.0628, z: 0.1388 };   // brightest 0.05% of warm_restaurant_1k.hdr (hdr-check.mjs)
for (const turn of [0, -1.0, 0.7, 2.5]) {
  const e1 = new THREE.Euler(0, turn, 0);
  e1.x *= -1; e1.y *= -1; e1.z *= -1;   // as WebGLRenderer's refreshUniformsCommon does
  const lookup = new THREE.Matrix3().setFromMatrix4(new THREE.Matrix4().makeRotationFromEuler(e1));
  const w = envToWorld(WINDOW, turn);
  const back = new THREE.Vector3(w.x, w.y, w.z).applyMatrix3(lookup);
  assert.ok(near(back.x, WINDOW.x, 1e-6) && near(back.y, WINDOW.y, 1e-6) && near(back.z, WINDOW.z, 1e-6),
    `envToWorld disagrees with three.js at turn ${turn}: lookup gives ${back.x.toFixed(4)}, ${back.y.toFixed(4)}, ${back.z.toFixed(4)}`);
}
// The page's turn puts the window front-right of the camera, so the key light reaches the wall and the shapes'
// shadows fall just beside them.
const TURN = Number(html.match(/const ENV_TURN = (-?[\d.]+);/)[1]);
const key = envToWorld(WINDOW, TURN);
assert.ok(key.z > 0.8 && key.x > 0.2, `key light not front-right: ${key.x.toFixed(3)}, ${key.z.toFixed(3)}`);
const shadowShift = key.x / key.z;   // sideways shadow shift per unit between a shape and the wall
assert.ok(shadowShift < 0.8, `shadows fall too far from the shapes: ${shadowShift.toFixed(2)} per unit`);

console.log(`maths ok: wall covers aspects 0.4 to 3.5; plaster tile ${PLASTER_TILE} units; env rotation matches three.js; key light ${key.x.toFixed(3)}, ${key.y.toFixed(3)}, ${key.z.toFixed(3)}, shadow shift ${shadowShift.toFixed(2)} per unit`);
