# ThreeJSLiquidGlass Repository Instructions

## Scope

ThreeJSLiquidGlass is a single static page, `index.html`, with no build step. Its runtime is three.js r170 (ES modules from jsDelivr through an import map, pinned to an exact version) and Google Fonts. Do not add a framework, bundler, backend or analytics unless the project owner explicitly asks.

## Behavior contracts

- The owner approved the current look on 2026-12-23. Change the look only when the project owner asks, one part at a time.
- Everything behind the glass stays opaque. three.js's transmission pass only sees opaque objects, so a transparent backdrop makes the glass look empty.
- The blob follows the pointer on a spring, bulges toward it, and ripples on click.
- The vertex shader hook replaces exactly `#include <beginnormal_vertex>` and `#include <begin_vertex>`. If three.js is upgraded, check both chunks still exist.
- Light comes from `textures/warm_restaurant_1k.hdr.b64.txt` (Poly Haven, CC0): the page fetches the base64 text, decodes it, loads it with `RGBELoader` from a blob URL, and sets it as `scene.environment` with `EquirectangularReflectionMapping`. Do not go back to `RoomEnvironment`.
- `ENV_TURN` (`scene.environmentRotation.y`) puts the photo's brightest window front-right of the camera. The `DirectionalLight` is placed at `envToWorld(WINDOW, ENV_TURN)`, so it stays on that window if the turn changes.
- The wall uses `textures/beige_wall_001_diff_2k.jpg` (sRGB), `textures/beige_wall_001_nor_gl_1k.jpg` and `textures/beige_wall_001_rough_1k.jpg` (both linear), repeated by `plasterRepeat()` so one tile is `PLASTER_TILE` units on every screen. `textures/` holds exactly these four files.
- Shadow softness comes from `PCFSoftShadowMap`'s own fixed one-texel kernel. Do not set `shadow.radius` on the key light: r170 ignores it under that filter. Widening the shadows means changing `shadowMap.type`, which changes every shadow edge in the scene.
- The block between `maths:start` and `maths:end` stays plain JavaScript with no three.js, so `checks/maths-check.mjs` can run it on its own.
- The pull direction (`uPull`) is turned by a quaternion, never lerped. A lerp between unit vectors shortens the vector mid-turn, and because the shader normalizes it that becomes extra angular speed just as the pointer crosses the blob's centre. The shader must normalize `uPull` with no epsilon added: it is always unit length, and the epsilon only biased it toward the (1,1,1) diagonal.
- The blob's subdivision comes from `blobDetail`, not a constant. `DETAIL_MAX` (64) is the approved look and the cap — nothing is ever made finer — and smaller screens get less, chosen so the facet silhouette error in pixels never exceeds what 1080p-at-dpr-2 already shows. A phone therefore drops from 81,920 to 46,080 triangles with a *finer* silhouette than that desktop has. The detail is fixed at load, because rebuilding the geometry on every resize costs more than it saves.
- **Do not argue the desktop down from `DETAIL_MAX` on a silhouette basis. Asked and settled 2026-12-04: the answer is no.** The facet error at detail 64 on the reference screen is 0.019 px, 26× finer than the half-pixel threshold normally called "enough", so a half-pixel rule would license detail 13 on *every* screen — below `DETAIL_MIN`, with the noise visibly flattened. The silhouette is the term that is easy to measure here, not the one that decides the look. What detail actually buys is samples per noise feature: the finest term is `snoise(n * 2.6)`, whose features are about 1/2.6 rad of arc wide, and `DETAIL_MIN` (16) is that sampling floor at 5.6 samples per feature against Nyquist's 2. Facet *shading* does not enter into it either, because the vertex normal is a finite difference at a fixed `0.01` offset and so does not coarsen with detail. `checks/pull-check.mjs` asserts that the silhouette is not the binding criterion and fails if that stops being true. A real cut would have to be judged on screen against the owner's approved look, and nothing here has been.
- `prefers-reduced-motion` stops the noise swell and the shape drift.
- When WebGL is unavailable, the page shows the `#nogl` message instead of a blank screen.
- This is one of six ThreeJS glass pieces. Keep its warm, bright look distinct from the others.

## Deployment and visit counter

The site is served by the shared `threejs-sites` Cloudflare Worker, deployed from the `stl-edge` repository. The Worker answers `/api/visits` and holds the D1 binding `DB` (database `sudarshantechlabs-visits`); this page counts in the row `liquidglass`. `functions/api/visits.js` is the older Cloudflare Pages version of the endpoint, kept but not deployed: changing it does not change the live site.

## Verification

Syntax-check the module script before committing:

```sh
awk '/<script type="module">/{f=1;next}/<\/script>/{f=0}f' index.html > /tmp/liquidglass-check.mjs && node --check /tmp/liquidglass-check.mjs
```

Fetch the check dependencies into `checks/vendor/` (ignored by Git), from the repository root:

```sh
mkdir -p checks/vendor && curl -sSfo checks/vendor/three.module.js https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js
curl -sSf https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/loaders/RGBELoader.js | sed "s|from 'three'|from './three.module.js'|" > checks/vendor/RGBELoader.js
curl -sSfo checks/vendor/warm_restaurant_1k.hdr https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/1k/warm_restaurant_1k.hdr
```

Then run each check and its control from `checks/`:

```sh
cd checks
node hdr-check.mjs ../textures/warm_restaurant_1k.hdr.b64.txt vendor/warm_restaurant_1k.hdr   # exit 0: byte-identical, window at 0.9883, 0.0628, 0.1388
node hdr-check.mjs ../textures/warm_restaurant_1k.hdr.b64.txt ../textures/warm_restaurant_1k.hdr.b64.txt   # control, exit 1: wrong original
node maths-check.mjs ../index.html             # exit 0
node maths-check.mjs ../index.html --control   # control, exit 1: room turned the wrong way
node pull-check.mjs             # exit 0: the pull direction stays unit length and turns at the easing's rate across the centre; the detail rule beats the reference screen on every size, clears Nyquist on the shader's own finest frequency, and the silhouette is shown not to be the binding criterion
node pull-check.mjs --control   # control, exit 1: the old lerp, whose worst frame turns 23.6 deg against 17.2
```

`pull-check.mjs` mirrors the three lines of the frame loop that turn `uPull`, because they need three.js and cannot be cut out of the page; it pins those exact lines and fails if they change. It runs the page's own `blobDetail` from the maths block.

A shader compile error does not show up in these checks. It only appears in the browser console, so serve the folder (`python3 -m http.server -b 127.0.0.1`) and ask the owner to confirm the render. The bind address is not optional: `http.server` listens on every interface by default and serves dot-directories, so without it anyone on the same network can read the whole repository folder, generated local state and caches included. Do not use browser automation, screenshots, recordings or traces unless the project owner explicitly authorizes that exact action in the current request.

## Repository safety

- Use `SUDARSHANCHAUDHARI <sunny.sudarshan@gmail.com>` for Git operations.
- Stage files explicitly; do not use `git add .`.
- Never commit `.env*`, credentials, private keys, host-local state, or generated caches.
- This repository is **public**: the project owner approved public visibility on 2026-12-04. Everything committed here is world-readable, so never add anything that should not be.
- Do not add GitHub Actions workflows.

## Open code-review findings (2026-11-12)

Found by reading the code on 2026-11-12. The struck-through items were fixed on 2026-12-04 and their fixes were confirmed still present in the code on 2026-12-23; no item is open. Nothing here has been confirmed on screen by the owner. Fix only what he confirms on screen. "Verified" means checked in the code and r170 source; the rest are reviewer findings or suspicions not yet seen in a browser.

- No flicker found.
- ~~Low: the bulge can snap for a frame when the pointer crosses its centre; `IcosahedronGeometry(1, 64)` (~84k triangles) is heavy on phones.~~ **Both fixed 2026-12-04, and the first finding's mechanism was wrong.** There was no snap to a diagonal: the claim was that the lerp reaches zero and the shader's epsilon guard then points the bulge at (1,1,1), but the easing is `1 - exp(-dt * 10)` ≈ 0.154 a frame, so even an instant flip leaves `|uPull|` at `1 - 2a` = 0.692 and a gradual crossing bottoms out at 0.380 — the guard could never fire. The real defect was the turn **rate**: a lerp cuts the chord, so the vector shortens mid-turn, and since the shader normalizes it that shortening becomes angular speed — 23.6° in the frame at the crossing against 17.2° for the same easing elsewhere, a 37% whip. The pull direction is now turned by a quaternion, so the rate is the easing's throughout and the vector stays unit length; the epsilon is gone. Covered by `checks/pull-check.mjs`, with `--control`.
- ~~Low (verified): `shadow.radius` does nothing with `PCFSoftShadowMap` in r170; the soft branch never reads `shadowRadius`.~~ **Fixed 2026-12-04.** Confirmed in the r170 shader: `getShadow`'s `SHADOWMAP_TYPE_PCF_SOFT` branch uses a bare `texelSize` and never reads `shadowRadius`, which appears only in the `SHADOWMAP_TYPE_PCF` branch. The dead line was deleted and a comment left in its place.
- ~~Low: `RGBELoader().load` has no onError, so a failed HDR shows no message and the blob URL is never revoked.~~ **Fixed 2026-12-04.** The fetch's own `.catch` cannot see a loader failure, so a bad decode was silent and the blob URL leaked. The handler revokes the URL and says the glass will not refract the room.
