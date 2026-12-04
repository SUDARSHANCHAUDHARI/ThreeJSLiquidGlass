# ThreeJSLiquidGlass Repository Instructions

## Scope

ThreeJSLiquidGlass is a single static page, `index.html`, with no build step. Its runtime is three.js r170 (ES modules from jsDelivr through an import map, pinned to an exact version) and Google Fonts. Do not add a framework, bundler, backend or analytics unless the project owner explicitly asks.

## Behavior contracts

- Everything behind the glass stays opaque. three.js's transmission pass only sees opaque objects, so a transparent backdrop makes the glass look empty.
- The blob follows the pointer on a spring, bulges toward it, and ripples on click.
- The vertex shader hook replaces exactly `#include <beginnormal_vertex>` and `#include <begin_vertex>`. If three.js is upgraded, check both chunks still exist.
- Light comes from `textures/warm_restaurant_1k.hdr.b64.txt` (Poly Haven, CC0): the page fetches the base64 text, decodes it, loads it with `RGBELoader` from a blob URL, and sets it as `scene.environment` with `EquirectangularReflectionMapping`. Do not go back to `RoomEnvironment`.
- `ENV_TURN` (`scene.environmentRotation.y`) puts the photo's brightest window front-right of the camera. The `DirectionalLight` is placed at `envToWorld(WINDOW, ENV_TURN)`, so it stays on that window if the turn changes.
- The wall uses `textures/beige_wall_001_diff_2k.jpg` (sRGB), `textures/beige_wall_001_nor_gl_1k.jpg` and `textures/beige_wall_001_rough_1k.jpg` (both linear), repeated by `plasterRepeat()` so one tile is `PLASTER_TILE` units on every screen. `textures/` holds exactly these four files.
- Shadow softness comes from `PCFSoftShadowMap`'s own fixed one-texel kernel. Do not set `shadow.radius` on the key light: r170 ignores it under that filter. Widening the shadows means changing `shadowMap.type`, which changes every shadow edge in the scene.
- The block between `maths:start` and `maths:end` stays plain JavaScript with no three.js, so `checks/maths-check.mjs` can run it on its own.
- `prefers-reduced-motion` stops the noise swell and the shape drift.
- When WebGL is unavailable, the page shows the `#nogl` message instead of a blank screen.
- This is one of six ThreeJS glass pieces. Keep its warm, bright look distinct from the others.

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
```

A shader compile error does not show up in these checks. It only appears in the browser console, so serve the folder (`python3 -m http.server`) and ask the owner to confirm the render. Do not use browser automation, screenshots, recordings or traces unless the project owner explicitly authorizes that exact action in the current request.

## Repository safety

- Use `SUDARSHANCHAUDHARI <sunny.sudarshan@gmail.com>` for Git operations.
- Stage files explicitly; do not use `git add .`.
- Never commit `.env*`, credentials, private keys, host-local state, or generated caches.
- This repository is **public**: the project owner approved public visibility on 2026-12-04. Everything committed here is world-readable, so never add anything that should not be.
- Do not add GitHub Actions workflows.

## Open code-review findings (2026-11-12)

Found by reading the code on 2026-11-12; nothing has been fixed. Parked until the owner finishes his manual test. Fix only what he confirms on screen. "Verified" means checked in the code and r170 source; the rest are reviewer findings or suspicions not yet seen in a browser.

- No flicker found.
- Low: the bulge can snap for a frame when the pointer crosses its centre; `IcosahedronGeometry(1, 64)` (~84k triangles) is heavy on phones.
- ~~Low (verified): `shadow.radius` does nothing with `PCFSoftShadowMap` in r170; the soft branch never reads `shadowRadius`.~~ **Fixed 2026-12-04.** Confirmed in the r170 shader: `getShadow`'s `SHADOWMAP_TYPE_PCF_SOFT` branch uses a bare `texelSize` and never reads `shadowRadius`, which appears only in the `SHADOWMAP_TYPE_PCF` branch. The dead line was deleted and a comment left in its place.
- Low: `RGBELoader().load` has no onError, so a failed HDR shows no message and the blob URL is never revoked.
