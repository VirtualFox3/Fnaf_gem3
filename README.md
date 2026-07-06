# Five Nights at Freddy's — Voxel Edition

A voxel-style remake of FNAF 1 built with [Three.js](https://threejs.org/).
No build step, no external assets — every model is generated voxel-by-voxel in
code and every sound is synthesized with WebAudio.

## Play

Serve the folder with any static file server and open it in a browser:

```sh
# pick one
python3 -m http.server 8000
npx serve .
```

Then visit <http://localhost:8000>.

> Opening `index.html` directly from disk won't work — ES modules require http(s).

## How to survive

You are the night guard at Freddy Fazbear's Pizza, midnight to 6 AM.
Four animatronics wander the building. Don't let them reach you.

| Control | Action |
| --- | --- |
| Mouse | Look around the office |
| Click buttons (or **A** / **D**) | Close/open the left / right door |
| **Q** / **E** | Left / right door light |
| **Space** or the bar at the bottom | Raise/lower the camera monitor |
| Click the map | Switch cameras |

- Everything you switch on drains **power**. Power at 0% means doors open,
  lights out… and someone plays a little song.
- **Bonnie** works the west side, **Chica** the east. If a door light shows
  them standing there, shut the door.
- **Freddy** creeps along the east path in the shadows. He can't move while
  you're watching him on camera.
- **Foxy** hides in Pirate Cove. Check on him — but not too often — and if
  the curtain is empty, get the left door down fast.
- Survive until 6 AM. Each night is harder. Night ★6 awaits the confident.

Progress (unlocked nights) is saved in your browser.

## Project layout

```
index.html      UI shell: HUD, camera map, menus, CRT/static overlays
lib/            vendored three.module.js (r170)
src/voxel.js    voxel-model builder (merged geometry, face culling, glow voxels)
src/models.js   Freddy, Bonnie, Chica, Foxy + props, all built from voxels
src/world.js    the pizzeria: office + 11 camera rooms as isolated sets
src/game.js     night logic: FNAF-style AI, power drain, clock (pure state)
src/audio.js    all SFX/music synthesized with WebAudio (no audio files)
src/main.js     renderer, input, HUD wiring, jumpscares, game loop
```

Handy for tinkering: the running night is exposed as `window.game`
(e.g. `game.ai.foxy = 20`), scene handles as `window.__fnaf`.
