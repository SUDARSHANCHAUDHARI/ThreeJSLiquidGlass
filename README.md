# ThreeJSLiquidGlass

**Live demo:** https://liquidglass.three.sudarshantechlabs.com

![License: MIT](https://img.shields.io/badge/license-MIT-green) ![three.js r170](https://img.shields.io/badge/three.js-r170-black) ![WebGL](https://img.shields.io/badge/platform-WebGL-blue)

> A wobbling blob of glass with a soap-bubble sheen that you pull around with your pointer, rendered live with three.js.

ThreeJSLiquidGlass is a single-page WebGL piece. A drop of clear, iridescent glass floats in a warm, bright room in front of soft coloured shapes. It leans after your pointer like water on a spring, bulges toward it, and ripples when you click.

## Screenshots

![ThreeJSLiquidGlass screenshot 1](screenshots/screenshot-1.jpg)
![ThreeJSLiquidGlass screenshot 2](screenshots/screenshot-2.jpg)
![ThreeJSLiquidGlass screenshot 3](screenshots/screenshot-3.jpg)

## Overview

Part of the ThreeJS series of glass studies (GlassGarden, TorusDrift, LiquidGlass, PrismSplit, IceStack, PaperLens). Each one shows a different kind of glass in a different world. LiquidGlass is the soft, bright one: physical glass with transmission, a water-like IOR of 1.33 and thin-film iridescence, on a surface that is reshaped every frame in the vertex shader.

## Features

- Clear glass with transmission, IOR 1.33, light dispersion, a clear coat and a soap-bubble iridescent sheen.
- A living surface: slow simplex-noise swell, a bulge toward the pointer, and a ripple on click.
- Spring motion: the blob leans after the pointer, and faster movement makes it wobble more.
- Lit by a real place: a 360° HDR photo of a warm restaurant, with daylight windows and a dark wooden ceiling that the glass reflects.
- A photographed beige plaster wall and six coloured shapes drifting behind the glass, so it always has something to bend. The shapes cast soft shadows on the wall from the photo's brightest window.
- Reduced-motion support: with `prefers-reduced-motion`, the swell and drift stop, but the blob still follows the pointer.
- A plain message instead of a blank screen when WebGL is not available.

## Usage

```sh
git clone https://github.com/SUDARSHANCHAUDHARI/ThreeJSLiquidGlass.git
cd ThreeJSLiquidGlass
python3 -m http.server 8080
# open http://localhost:8080
```

Requirements: a current browser with WebGL 2, an internet connection, and a static server such as the one above. The page fetches its HDR light from `textures/`, which browsers block for a file opened straight from disk. three.js and the font load from a CDN.

## How It Works

- **Shape.** A finely divided icosahedron. `onBeforeCompile` injects 3D simplex noise into three.js's own `MeshPhysicalMaterial` vertex shader, moves each vertex outward, and rebuilds the normal from two nearby displaced points, so lighting and refraction follow the new shape.
- **Glass.** `MeshPhysicalMaterial` with `transmission`, `thickness`, `ior`, `dispersion`, `iridescence` and `clearcoat`.
- **Light.** `textures/warm_restaurant_1k.hdr.b64.txt` is the Poly Haven "Warm Restaurant" HDR, stored as base64 text. The page decodes it, hands it to `RGBELoader` as a blob URL and sets it as `scene.environment`, turned with `scene.environmentRotation.y` so the brightest window sits front-right of the camera. A `DirectionalLight` from that window's direction casts the shadows. `NeutralToneMapping` at exposure 0.6.
- **Behind the glass.** The wall is a plane with Poly Haven "Beige Wall 001" colour, normal (OpenGL) and roughness maps from `textures/`, repeated so one 3 m tile keeps the same size on any screen. The wall and shapes are all opaque, because three.js's transmission pass only sees opaque objects.

## References

- three.js example: [physical transmission](https://threejs.org/examples/#webgl_materials_physical_transmission)
- three.js example: [glTF iridescence](https://threejs.org/examples/#webgl_loader_gltf_iridescence)
- Simplex noise: Ashima Arts / Stefan Gustavson (MIT)

## Tech Stack

- [three.js](https://threejs.org/) r170, loaded as ES modules from jsDelivr through an import map
- GLSL (WebGL 2)
- HTML and CSS, no framework and no build step
- Font: Figtree from Google Fonts
- HDRI and textures in `textures/`: [Warm Restaurant](https://polyhaven.com/a/warm_restaurant) and [Beige Wall 001](https://polyhaven.com/a/beige_wall_001) from [Poly Haven](https://polyhaven.com/) (CC0)
- Node checks in `checks/` run against three.js r170 (MIT), fetched into `checks/vendor/` and not committed

## Deployment

Served by the shared **threejs-sites** Cloudflare Worker at
**https://liquidglass.three.sudarshantechlabs.com**. A push to `main` does not deploy: after a change, redeploy from the `stl-edge` repo.

| Setting | Value |
| --- | --- |
| Production branch | `main` |
| Framework preset | None |
| Build command | (empty, there is no build) |
| Build output directory | `/` |

`_headers` adds the security headers. There is no `_redirects`: it is one page with no routes.

**Visit counter.** `functions/api/visits.js` is a Cloudflare Pages Function at `/api/visits` (GET reads, POST adds one). The page counts one visit per browser per day and shows the total in the bottom-right corner. The count is stored in the shared D1 database `sudarshantechlabs-visits`, bound to the Pages project as `DB`, in the row `liquidglass`; the table creates itself. Without the binding, or on a local server, the counter simply stays hidden.

## License

MIT © 2026 Sudarshan Kishor Chaudhari (SudarshanTechLabs) — see [LICENSE](LICENSE).

The HDRI and textures in `textures/` are from Poly Haven under CC0 (public domain). three.js is MIT-licensed © three.js authors.

---

## About

I'm Sudarshan Kishor Chaudhari, a Senior Quality Engineer, Test Automation specialist, and AI systems builder based in Bangkok, Thailand.

I have 13+ years of experience in software quality engineering, working across SaaS, fintech, gaming, web, mobile, cloud, and digital signage platforms. My background combines hands-on test automation with QA leadership, test strategy, CI/CD, release quality, production investigation, and cross-platform validation.

Alongside my professional QA career, I run [SudarshanTechLabs](https://sudarshantechlabs.com/), my independent engineering and product lab where I design, build, test, and ship software across Android, web, AI, cybersecurity, developer tooling, and cross-platform applications.

### What I work on

- ⚙️ **Quality Engineering & Test Automation** — Playwright, Selenium, Cypress, Appium, API testing, automation frameworks, end-to-end testing, CI/CD, release gates, GitHub Actions, risk-based testing, and production validation
- 🤖 **AI Systems & Automation** — AI agents, multi-agent orchestration, MCP servers, AI-assisted QA, prompt tooling, developer workflows, automation systems, and Claude Code plugins
- 📱 **Mobile & Cross-Platform Applications** — Android applications built with Kotlin and Jetpack Compose, Google Play releases, automated build and publishing pipelines, and cross-platform development spanning iOS, web, Windows, and macOS
- 🌐 **Web Applications & Platforms** — Full-stack applications using Next.js, TypeScript, Firebase, Cloudflare, REST APIs, and modern web infrastructure
- 🛠️ **Developer Tooling & CLI Engineering** — Rust, Python, TypeScript, CLI utilities, multi-repository tooling, build automation, release tooling, and engineering productivity systems
- 🛡️ **Cybersecurity & Observability** — Threat detection, log analysis, security auditing, vulnerability assessment, monitoring, and security-focused developer tools
- 📺 **Digital Signage & Device Platforms** — Content validation, playback testing, device compatibility, production investigation, monitoring, and QA across diverse hardware and operating-system environments

My work sits at the intersection of quality engineering, automation, AI, and software development. I approach products with a QA mindset from the beginning: understanding failure modes, designing for testability, automating repetitive work, and building release confidence into the engineering process.

Through SudarshanTechLabs, I also build products and tools from idea to production, covering architecture, development, testing, CI/CD, release automation, monitoring, and ongoing maintenance.

🌐 [sudarshantechlabs.com](https://sudarshantechlabs.com/) · 💼 [LinkedIn](https://linkedin.com/in/sudarshan-chaudhari) · 🐙 [GitHub](https://github.com/SUDARSHANCHAUDHARI) · ✉️ [sunny.sudarshan@gmail.com](mailto:sunny.sudarshan@gmail.com)
