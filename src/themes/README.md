# Themes

Each theme ("look") is one self-contained folder. `index.js` here is the registry that lists them.

```
themes/
  index.js          registry: LOOKS (order), findLook, Randomize weights, Featured / More groups
  fonts.js          Latin + Khmer font loading for themes
  shared/
    base.css        rules every theme shares (glass panels, accent buttons) - loads before the themes
    overrides.css   shared rules that must win over theme shapes (chat panel layouts, heading font)
    cursor-kit.js   cursor drawing helpers (arrow, ring, pixel art, gear)
    scene/
      kit.js        3D building blocks (decor container, particles, model loader, occluder)
      geometry.js   ridges + round trees used by several scenes
      sky.js        horizon glow, sun / moon, clouds, flower sprites (Japan, Desert)
      wire-car.js   neon wireframe car (Futuristic, Retro)
      ambient.js    one shared scene for themes without their own (bokeh, shapes, blocks, orbits, bars, code, embers)
  <id>/
    index.js        metadata: name, Khmer name, fonts, kmFonts, swatches, scene settings, loadScene, music, cursor
    theme.css       palette (dark + [data-theme="light"]) and signature card / button shapes, scoped to :root[data-look="<id>"]
    scene.js        its own 3D background (optional; otherwise `scene.ambient` picks a shared one)
    cursor.js       its mouse cursors (optional)
    music.m4a       its background track
    models/         its 3D models (optional, see MODEL-CREDITS.md)
```

## Adding a theme

1. Copy a similar theme's folder to `themes/<new-id>/` and edit `index.js` (keep `id` = folder name).
2. Edit `theme.css` (palette + shapes) and drop in `music.m4a`. Optionally add `scene.js` / `cursor.js`.
3. Import it in `themes/index.js` and add it to `LOOKS`. Add it to `FEATURED` there to put it in the top group.
4. If its headings should use `--look-display`, add it to the heading-font list in `shared/overrides.css`.
   Also set its phone chat-sheet corner `--sheet-r` in its `theme.css`.

The portrait in the About section has its own frame per theme: `components/common/portraitFrames.js` (a theme without one
gets the Monochrome card).

## Scenes that fly with the page

`scene.bare: true` (the five Living Worlds: Angkor, Japan, Interstellar, Deep Ocean, Cyberpunk) hides the wireframe grid and props and hands the scene the page's camera
(`ctx.camera`): it moves with the scroll and must put the camera back in `onDispose`. Shared parts: `shared/scene/journey.js` (scroll track,
camera path, labels) and `stage.js` (sky, water, models).

- **Interstellar**: `scene.js` holds the stops of the flight (`STOPS`), `missions.js` the facts on the labels (dated; update
  them when a mission ends), `satellites.txt` a CelesTrak snapshot (refresh it now and then: low orbits go stale in weeks).
  Near Earth, `cesium-earth.js` draws the globe with CesiumJS; its workers are copied to `/cesium/` by `vite.config.js`.
- **Deep Ocean**: `scene.js` is the cliff, plants and light; `life.js` the animals.
- **Angkor**: `scene.js` is the walk, `khmer.js` builds the temples stone by stone, `plants.js` grows the trees, and
  `history.js` has the names on the labels (English and Khmer).
- People who walk (some on their own, some as you scroll): `shared/scene/crowd.js`.
- **Japan**: `scene.js` is the journey (Fuji, Chureito, Inari, Himeji, Kinkaku-ji, Gion, the Shinkansen, Shibuya, Tokyo
  Tower, fireworks), `build.js` builds every building, tree and train in code, `history.js` has the labels.
- The mouse in every Living World: a real light under the cursor and a few things to touch, `shared/scene/touch.js`
  (a scene hands them over with `ctx.touch.add(object, { kind, lift, pull })` and picks its lamp with `ctx.touch.light`).
- Switched off for now, the worlds are always 3D (`worlds3d` in `src/core/prefs.js` says how to bring it back).
  Settings → Living Worlds → Video shows a film instead of the 3D: the world's whole journey,
  filmed scrolling top to bottom, drawn back and forth with the scroll (and played slowly in the screensaver). About
  2600 frames, placed by how much the picture moves: up to five times denser where the camera flies; the `.json` beside
  each film says which step of the journey each frame is. One per world and mode in `public/videos/worlds`, portrait
  (780×1688) and `-wide` (1920×1080): H.264 with no B-frames and a keyframe every 12 frames, and a `.webp` poster of the
  opening frame. `filmPlayer.js` streams the .mp4, decodes it with WebCodecs and draws it through WebGL (a `<video>`
  can't follow a scroll smoothly, and iOS loads none of it until it has played); flicked past faster than the device
  decodes, it shows keyframes only. `Background.vue` says which step.
  After changing a world, film it again with `scripts/films/record.mjs` and `scripts/films/encode.sh`.
- **Cyberpunk**: `scene.js` is the whole city; its signs are one sheet, `textures/signs.webp`. In dark mode on a computer it
  draws its own neon bloom (`render` on the decor, see `Background.vue`).

`scene.tour` (index.js) lists the shots of the showcase, the screensaver that starts after 15 quiet seconds or with S:
`[from, to, seconds, pan, tilt]` along the journey (`core/showcase.js`, `core/tour.js`).

Sources: Earth imagery NASA EOSDIS GIBS (credited on screen) and the three.js example textures (MIT); satellite orbits
CelesTrak; spacecraft distances NASA/JPL Horizons; CesiumJS (Apache 2.0); satellite.js (MIT). Models and map data:
`MODEL-CREDITS.md`.

Monochrome (`id: ''`) is the site default: its palette lives in `styles/global.css`, so it has no `theme.css` and no 3D decor.
