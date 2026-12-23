# Orime: build plan

Version 2, 23 December 2026. The butterfly has changed from version 1. All 18 screens are built, with arrows, drag, sound and a butterfly that flies. [What changed and why](#what-changed-from-version-1) is at the end.

## Identity

- Promise: "Pick up a sheet. Make something."
- Feel: calm, tactile, quietly playful
- Core idea: the paper is the interface
- Signature moment: the finished model comes alive

## Design rules

- One sheet, one caption, one action per screen. A matching pair of folds counts as one action and moves together.
- Each screen waits. A dashed line shows where the fold will be, an arrow shows where the paper goes, and a corner or edge glows. They step aside once the paper moves.
- Drag a glowing corner or edge to fold. It snaps near the end, finishes by itself if let go past halfway, and springs back if let go sooner.
- While a screen waits, the paper lifts a little a few times to show which part moves
- Captions give each shape a picture to remember: a blanket, a book, cupboard doors, a wrapped sweet
- Progress is a row of small crease marks, not a progress bar
- Paper has a coloured front and pale back, and each model has its own colour
- Plain background, soft shadow, subtle paper grain, one clean sans font
- Soft fold sound, with mute. Nothing sounds before the first touch.
- Avoid cherry blossoms, brush fonts, badges, streaks and pop-ups
- Always include Back, Next and Replay buttons, and support reduced motion

## Milestone 1: butterfly only

Stack: Vite, TypeScript, Three.js, and Capacitor for the iPhone app. Mobile first. No backend or login.

Flow: blank sheet, guided folds, butterfly flutters, tap it to make it fly, fold again

The model is the traditional butterfly. The sheet runs from (0,0) to (1,1) and starts pale side up. Lines are always read on the model as it lies on the table, in the same coordinates.

| # | Step | Type | Line |
|---|---|---|---|
| 1 | Bottom edge to top, open | crease | y = 0.5 |
| 2 | Left edge to right, open | crease | x = 0.5 |
| 3 | Bottom left corner to top right, open | crease | (0,1) to (1,0) |
| 4 | Bottom right corner to top left, open | crease | (0,0) to (1,1) |
| 5 | Turn over | turn | |
| 6 | Four corners to the middle, open | crease | between the midpoints of neighbouring edges |
| 7 | Turn back | turn | |
| 8 | Left and right edges to the middle, open | crease | x = 0.25 and x = 0.75 |
| 9 | Top and bottom edges to the middle, open | crease | y = 0.25 and y = 0.75 |
| 10 | Press the four sides in together | **collapse** | nine parts, all at once |
| 11 | Two lower points down | fold | (0.5,0.5) to (0.25,0.25) and to (0.75,0.25) |
| 12 | Top half behind | fold | y = 0.5 |
| 13 | Narrow the lower wings | fold | (0.25,0.5) to (0.375,0.125), and its mirror |
| 14 | In half, left to right | fold | x = 0.5 |
| 15 | Front wing back | fold | (0.5,0.25) to about (0.59,0.5) |
| 16 | Turn over | turn | |
| 17 | Other wing back, to match | fold | (0.5,0.25) to about (0.41,0.5) |
| 18 | Open the wings | pose | 40 degrees above flat |

Step 15 has no exact landmark, in this version or in the published ones. The caption should say that a little more or less is fine.

## Technical rules

- Store the model as JSON steps, separate from the viewer
- Every step has a type and a caption. The rest depends on its type:
  - **crease**: a line, the side that moves, valley or mountain. It folds and opens again.
  - **fold**: the same, plus which named layers can move. It stays folded.
  - **collapse**: the parts, the crease each one hangs from, and how far it runs ahead of the others
  - **turn**: the line the model turns over. An open sheet curls over like a page, so both sides stay in view. A folded model turns in one piece.
  - **pose**: the last shaping, where the model stops being flat, and how far each wing can beat
- Arrows, fold lines and drag paths are worked out from the fold, never stored
- Allow a future "photo" step type for user designs
- Split paper at creases and rotate each part around its fold line
- Offset layers slightly to prevent flicker. The gap is 0.0004 of the sheet's width, with a small round bend bridging each fold.
- Paper must never stretch. Tests check this, along with tears, parts passing through each other, and layer order.

## Done when

- All steps work by drag and by button, forward and back
- The model can be rotated and holds 60 frames a second on a named mid-range phone
- Three beginners can fold a real butterfly without help

## Not yet

Library, user designs, 3D editor, accounts, payments, app stores

## Work order

1. ~~Show one simple fold and the collapse~~ Done.
2. ~~Complete the butterfly~~ Done.
3. ~~Add arrows, drag, sound and flutter~~ Done, ahead of the paper test.
4. Try the 18 captions on real paper with a beginner, and fix the ones that confuse. Still open.
5. ~~Test on a phone~~ It drags smoothly on an iPhone in the browser.
6. Put it on an iPhone as an app, with Capacitor. The project is ready and has not been built on a Mac yet.

## What changed from version 1

| Change | Why |
|---|---|
| Traditional butterfly in place of the five folds | The five folds work, but computing them gives a kite with no gap between the wings |
| 18 screens in place of 5 | Nine of them only prepare the sheet, by creasing or turning it. They give every later fold a landmark |
| New step types: crease, collapse, turn, pose | One line and one angle can't describe the collapse |
| The first review includes the collapse | It is the hardest fold to build, so it is the real test |
| Diagonals creased before turning over | It matches the way those creases bend in the collapse |
| The four sides collapse together | Published instructions do the top, then the bottom. Together is one smooth motion in which the paper stays rigid. Check on real paper that beginners can do it |
| A frame rate for "smooth" | So that it can be passed or failed |
| Arrows and fold lines on every screen | The caption alone doesn't show which part moves |
| A paper test, still to do | A confusing step is cheapest to find on paper |

Sources for the model: [origami.me](https://origami.me/butterfly) and [the City of San Diego](https://www.sandiego.gov/sites/default/files/fold_an_origami_butterfly.pdf) both call it traditional. Their drawings, photos and wording are theirs, so Orime uses its own.
