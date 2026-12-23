# Orime

Pick up a sheet. Make something.

A calm web app that teaches origami by folding a 3D sheet of paper. This preview folds the whole traditional butterfly in 18 short steps. Drag the glowing corner or edge, or press Next. At the end, tap the butterfly to make it fly. The full plan is in [docs/plan.md](docs/plan.md).

## Run it

You need Node 22.18 or later.

```bash
npm install
npm run dev
```

To open it on a phone on the same Wi-Fi, use `npm run dev -- --host` and visit the network address it prints.

```bash
npm test        # checks the paper (no stretching, tearing or passing through itself), the arrows, the drag and the sounds
npm run build   # type-checks, then builds into dist/
```

## How it fits together

- `src/models/` holds each model as JSON. Nothing in it knows about the screen.
- `src/fold/` follows a model step by step. It works out where the paper is cut into flat pieces, how they stack, and where each one is at any moment.
  `guide.ts` works out from the fold itself what to hold and where it goes, so an arrow can't disagree with the paper.
- `src/viewer/` draws the paper and the arrows with Three.js, and turns a drag on the screen into a point in the fold.
- `src/player.ts` keeps the place: next, back, replay, and a fold held in the hand.
- `src/sound/` makes the paper sounds from shaped noise. There are no sound files.
