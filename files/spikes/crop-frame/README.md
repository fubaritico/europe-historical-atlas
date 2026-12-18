# Spike — crop-frame

## Question

Can the map's frame be cut down to what the dev framed in two screenshots of the Cartographer (2026-12-17), without
fetching the relief again and without touching the years, whose outlines are in longitude and latitude?

## Approach

1. **Read the screenshots' edges on the land mask** — each screenshot's land and sea (the sea's colour, measured) are
   fitted to the mask (Mercator) by scale and offset; the best fit gives its edges in degrees. Both came out at the same
   scale (0.0788° a pixel): 97 % and 86 % agreement (the second has a panel over it). Together: 30.4° W – 58.6° E,
   17.4° N – 69.6° N. The fitting script was a scratch file, not kept.
2. **Cut, never recompute** — `cropFrame.ts` cuts the atlas's relief, the Cartographer's, the land mask and the rivers,
   and writes the new box into each description and into `years/index.json`. The box is snapped to the Cartographer's
   relief (even columns, whole rows), so the atlas's relief and the mask are cut on whole columns; the atlas's relief,
   whose rows are not a whole multiple of the Cartographer's, is read again at their latitudes, linearly.

```bash
node files/spikes/crop-frame/cropFrame.ts -30.40 17.41 58.56 69.62
```

## Findings (2026-12-17)

- Box written: W −30.498 / S 17.357 / E 58.641 / N 69.620.
- Relief 1920×1745 → 1383×1252, Cartographer's relief 1280×1164 → 922×835, mask 5120×4656 → 3688×3340, rivers 591 → 431
  pieces. 52 % of the surface.
- What did not follow by itself, made to: the mesh's segments (now from the relief's width), the tiles' net count and
  the camera's bounds (from the relief's frame), the seas' names (one whose arc leaves the frame is not laid).

## Status

**done** — run once; the originals are in git.
