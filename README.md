# Cloudlake Drift

Take a wooden boat out on a mountain lake at sunset. Steer between pine-covered islands, light eight floating lanterns, or let the boat drift while you watch the moon rise.

![Sunset over the lake from the bow of the boat](preview.png)

The game runs in a browser using Three.js and WebGL 2. The scenery, water, wood grain, and wildlife are generated in code. The interface is in Vietnamese, where the game is called **Hồ Mây**.

## Run locally

Install Node.js with npm and Python 3, then run these commands from the project directory:

```sh
npm ci
npm start
```

Open [http://127.0.0.1:5173](http://127.0.0.1:5173) in a browser with WebGL 2 enabled. No build step is required.

## On the lake

| Control | Action |
| --- | --- |
| W / S or ↑ / ↓ | Move forward or backward |
| A / D or ← / → | Turn the boat |
| Drag | Look around |
| Click or tap the water | Steer toward that spot |
| **Tự trôi** | Follow the lantern route automatically |
| R | Face forward |
| N | Switch between sunset and moonlight |
| P | Capture and download a photo without the interface |
| J | Open the photo journal |
| H | Hide or show the interface |

Look above the ridges for birds at sunset. Watch for ripples before a fish jumps, and visit the lanterns at night to find fireflies. The journal keeps the first photo of each subject in your browser's local storage. Open a photo to see it at a larger size.

## Project layout

- `index.html` — Game interface and controls.
- `game.js` — Boat movement, rendering, lighting, audio, and photo journal.
- `nature.js` — Procedural terrain, materials, and islands.
- `wildlife.js` — Animal movement and photo detection.
