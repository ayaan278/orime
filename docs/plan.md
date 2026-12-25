# Orime: build plan

Version 9, 25 December 2026. There are now fifteen models, one more that is hidden, a home page that folds itself, and a paper world where the finished ones live. Every step has arrows and drag, and every finished model comes alive. [What changed and why](#what-changed-from-version-1) is at the end.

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
- Progress is a row of dots, one for each step, not a progress bar
- Paper has a coloured front and pale back, and each model has its own colour
- Plain background while folding, soft shadow, subtle paper grain, one clean sans font. Only the paper world has scenery, and all of it looks cut or folded from paper.
- No sound. Several folding sounds were tried and none was good enough, so every sound is out.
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

## Milestone 2: four more models

Only models that end up in 3D. All are traditional, with no named living designer.

| Model | Level | Steps | Sheet | Hardest step | Comes alive |
|---|---|---|---|---|---|
| Boat | Easy | 14 | A4 or Letter, coloured side up | 13, pull the two points apart | Rocks on calm water |
| Duck | Medium | 12 | Square, corner towards you | 7, 9 and 11, push a point up inside | Waddles once around |
| Jumping frog | Medium | 16 | Square, folded double first | 5 and 10, several creases at once | Jumps away, turns and comes home |
| Butterfly | Medium | 18 | Square | 10, four sides at once | Flies |
| Crane | Hard | 21 | Square, corner towards you | 8 and 11, lift a corner while the sides fold in | Beats its wings |

What the levels mean:

- **Easy:** each step moves one part, or opens a pocket and flattens it.
- **Medium:** some steps move several creases at once, or push a point inside.
- **Hard:** many of those, more than 20 steps, and thin layers to work with.

The first screen shows every finished model, easiest first, with its level and number of steps in quiet words. Back from the blank sheet returns to it, and so does the button with four squares. Each model remembers the step it was left on until the app closes.

Where the screen and real paper differ:

- **Boat:** its hull can't open along its own folds alone. Real paper curves there. On screen each side bends along two soft lines instead.
- **Duck and crane:** to push a neck, tail or head inside, the app opens that part all the way, like a book, and closes it again. Real paper only needs opening a little.
- **Duck:** its wings bow along soft lines to open. It stands on the front corners of the wings and the fold under its body.
- **Frog:** the crease that lets the two loose flaps lift in step 7 runs down their middle. Real paper can also slip the sides in under them.
- **Crane:** the body stays flat, and the wings fold out along one straight line. In real paper, pulling the wings gently also puffs up the body.

Sources: the boat from [d.origami](https://webspace.science.uu.nl/~bodla101/d.origami/traditional/boat.html) and [origami.guide](https://origami.guide/origami-vehicles/origami-boats/traditional-origami-boat/), the frog from [origami.me](https://origami.me/jumping-frog/) and [Kids Web Japan](https://web-japan.org/kidsweb/virtual/origami/exploring02i.html), the duck from [origami.me](https://origami.me/duck), and the crane from [origami.me](https://origami.me/crane/). Orime uses its own words, drawings and proportions.

## Milestone 3: ninja star, swan, fox and dove

Ayaan asked for these four on 23 December. The star is the one model that finishes flat, because he named it.

| Model | Level | Steps | Sheet | Hardest step | Comes alive |
|---|---|---|---|---|---|
| Fox | Easy | 8 | Square, coloured side down | 7, open the middle flap for the face | Wags its tail and hops |
| Swan | Easy | 10 | Square, white side down | 8, pull the neck up | Swims once around |
| Ninja star | Medium | 11 | Two squares, best in two colours | 9 and 11, slide the tips under | Spins away and comes back |
| Dove | Medium | 11 | Square, white side down | 6 and 8, push a point down inside | Flies once around |

Where they differ from the published ones, or from real paper:

- **Swan:** the neck and head are pulled up from folds that already exist, so the fold itself moves. The duck pushes its neck and head up inside instead. The swan also has a long neck, a shorter body and a tail that points up.
- **Fox:** the common flat fox face was left out because it is 2D. This one sits up. Most sources call it traditional. Origami.me credits Mitsuo Okuda with a version of it, so check this before the app is sold.
- **Dove:** the head and tail are pushed in before the wings go up. The published order is wings first, which would make the wings bump into each other on screen. The result is the same.
- **Ninja star:** the two units are mirror images, so both sheets fold side by side. In step 9 the pocket edges lift, and each tip is eased in, rests where it gets tight, and is pressed home. In step 11 the edges are held at both ends, so they only bow a little and the tips go in almost flat. The pile sinks onto its own paper as it closes. The middle is drawn 48 layers deep where real paper has 32, because flat pieces can't sag into the gaps, so each layer is drawn a little thinner to make up for it.

Sources: the star from [origami.me](https://origami.me/ninja-star/), the swan from [origami.me](https://origami.me/swan/), the fox from [make-origami.com](https://make-origami.com/traditional-origami-fox) and [origami.me](https://origami.me/fox/), and the dove from [make-origami.com](https://make-origami.com/origami-dove/). The [Gilad Origami database](https://giladorigami.com/origami-database/Fox+Traditional) lists a traditional fox in many books. Only the order of folds comes from them. Their drawings, photos and wording are theirs, so Orime uses its own.

## Milestone 4: paper plane, fortune teller and water bomb

Ayaan asked for these three on 24 December, as the famous ones that were still missing. Later that day he asked to hide the water bomb for now. Its code, steps and tests are all still here, and `src/models/index.ts` says how to bring it back.

| Model | Level | Steps | Sheet | Hardest step | Comes alive |
|---|---|---|---|---|---|
| Paper plane | Easy | 8 | Printer paper, coloured side down | 5 and 7, the wings | Flies off the far side of the screen, and comes back in from behind you |
| Fortune teller | Easy | 8 | Square, coloured side down | 8, fingers under the four squares | Opens one way, then the other |
| Water bomb | Medium | 15 | Square, coloured side down | 11 and 14, tuck the tips into the pockets | Gets tossed up, tumbles and bounces |

Where they differ from the published ones, or from real paper:

- **Paper plane:** this is the classic dart. It stands on its keel, where a real one would tip onto a wing.
- **Fortune teller:** all its moving parts stay flat, as they do in real paper, so every position is worked out exactly.
- **Water bomb:** many books finish one side and then the other. Here all four sides are folded before the first lock, so the packet is small and the lock is easy to see. The edge of each pocket bows up a little to let the tip in. When you blow, the front, the back and both ends stay flat, and the two sides buckle and unfold in small triangles. Real paper crumples there in its own way and ends a little rounder. The paper stretches or shrinks slightly on the way, by a few millimetres at most on a 10 cm cube, and that is shared out as small gaps.

None of the three has a known designer. The [Public Paperfolding History Project](https://origamiheaven.com/) finds the first clear mention of the [paper dart](https://origamiheaven.com/historyofthepaperdart.htm) in 1786, of the [salt cellar](https://origamiheaven.com/historyofthesaltcellar.htm), which is the same fold as the fortune teller, in 1836, and of the [water bomb](https://www.origamiheaven.com/historyofthewaterbomb.htm) in 1863. The order of folds for the water bomb was checked against [origami.me](https://origami.me/waterbomb/). The words, drawings and proportions are Orime's own.

## Milestone 5: turtle and rabbit

Ayaan asked for these two on 24 December. Both had to finish in 3D, like the others.

| Model | Level | Steps | Sheet | Hardest step | Comes alive |
|---|---|---|---|---|---|
| Turtle | Medium | 12 | Square, coloured side up | 10, open the layers beside the head to make a neck | Walks a slow round, leaning on one front foot and then the other |
| Rabbit | Medium | 13 | Square, coloured side down | 8, tuck the tips into the pockets | Wiggles its ears, looks around and hops |

Where they differ from the published ones, or from real paper:

- **Turtle:** the published one makes the tail pleat to one side and rounds the corners at the end. Here the pleat is pinched under the middle, and the corners are rounded early, while everything lies flat. The shell is exact: with square corners in front of the pleat, the angle of the dome follows from the size of the pinch. The head stays in line with the shell, and doesn't look up. Its legs are stiff, so it walks as you would walk it by hand: it swings round on one front foot while the others come up, and that foot never slides.
- **Rabbit:** it starts as the water bomb, with one lock instead of two, and gets its ears on the other side. Its full shape was matched to photos of folded ones on 24 December, after Ayaan found the first version not accurate: seen from the side it has a round back, a steep front and a small tail, and the ears stand side by side against the face. Blowing it up, the belly, the back and the face stay flat, a web of paper ties each ear to the back, and the sides buckle and come out in long triangles. Those triangles can't bend as real paper does. So they part by up to 2 mm on a 10 cm sheet on the way, and one small tucked piece on each side flips through its neighbours in about a sixtieth of a second.

Neither has a known designer. The [Public Paperfolding History Project](https://origamiheaven.com/historyoftheblowupbunny.htm) finds the first record of the blow-up rabbit in a Chinese book from 1917. The turtle is listed as traditional by [origami.me](https://origami.me/turtle/), but no early source for it has turned up, so look once more before the app is sold. Many other turtles have a named designer, and those were left alone. The order of folds for the rabbit was checked against [make-origami.com](https://make-origami.com/origami-blow-up-bunny/), and its shape against the photos there and on [Epic Origami](https://epicorigami.blogspot.com/2013/05/the-inflatable-bunny.html). The words, drawings and proportions are Orime's own.

## Milestone 6: lily and dragon

Ayaan asked for two or three hard ones on 24 December, and then for just a lily and a dragon.

| Model | Level | Steps | Sheet | Hardest step | Comes alive |
|---|---|---|---|---|---|
| Lily | Hard | 24 | Square, corner towards you | 13, the petal fold | Closes to a bud, and blooms again |
| Dragon | Hard | 27 | Square, corner towards you | 18, wrap the neck around the outside | Climbs with slow beats, sweeps once around and settles |

Where they differ from the published ones, or from real paper:

- **Lily:** the traditional one, from the frog base. Folds that repeat are shown on their own the first time, and then front and back at once. There is less room around the neck than the four petals are wide. Real paper crumples a little there. Here each petal has a small pleat on both sides, tucked in behind it. The petals only curl once they are flat, so on the way to a bud the tips straighten first.
- **Dragon:** our own, worked out from the traditional bird base with standard folds. The chest, the crest, the head and both parts of the tail are inside reverse folds. The neck is an outside one, which gives it its curve. The wings are pleated like a fan from their front corner, and half open at the end. As with the crane, the body stays flat. The head is one point with a crest behind it, not two horns. Nobody has folded it from real paper yet, so try that first: the four folds in the neck come close together, and the paper gets thick there.

The lily has no known designer. The [Public Paperfolding History Project](https://www.origamiheaven.com/historyofthelily.htm) finds it in Japan in 1878. Its order of folds and its finished shape were checked against [origami.me](https://origami.me/lily/). The words and proportions are Orime's own.

There is no traditional dragon. The well-known simple one, also from the bird base, was [designed by Paul Hanson](https://origamiexpressions.com/a-traditional-origami-dragon), so it was left alone. Ours was worked out without their diagrams. It still shares its base, and the usual way to push up a neck, a head and a tail, with that one and with others such as [the one on Gathered](https://www.gathered.how/papercraft/origami/easy-origami-dragon-tutorial), which names no designer. The wrapped neck and the pleated wings are what set ours apart. Have a last look at how close they are before the app is sold. An old crab was left out because it needs cuts, and the uncut one is easy.

## Milestone 7: the paper world

On 24 December Ayaan put the iPhone install on hold to work on the website first, and asked for something about origami with more fun in it. This is the first of three ideas he said yes to. The other two are a home page where one sheet folds itself as you scroll, which is milestone 8, and choosing your own paper, which is still to come.

It is a small world made of paper. Fifteen flat sheets wait in it, and a corner of each lifts now and then. Tapping a sheet says what it is, and a second tap or the button starts folding it. When it is finished, "Take it home" brings it into the world, where it floats down to its place. It is still there on the next visit. Tapping it wakes it.

| Where | Who | What they do |
|---|---|---|
| In the air | Paper plane, butterfly, dove, crane, dragon | Fly slow rounds, each with its own wing beat |
| On the pond | Swan, boat | The swan swims rounds, the boat drifts and rocks |
| On land | Fox, rabbit, duck, frog, turtle, lily | Rest, and now and then do what they do when tapped on the folding table |
| Not animals | Fortune teller, ninja star | The fortune teller opens and closes by the water. The star turns on a stick, like a pinwheel |

Decisions:

- A tall screen gets its own places, closer together and deeper, so nobody is off the side of a phone. `tests/world.test.ts` checks that everyone stays on screen and nobody on the ground stands in another.
- A model's paper is only worked out again when it bends. The rest of the time the whole model just moves. A waiting sheet needs only its first step, so an empty world opens quickly.
- A phone that can't keep up gets fewer pixels, not fewer models.
- Everything finished is remembered in the browser, on that device. Clearing the browser's data empties the world. Accounts and Firebase come later, if at all.
- Every home has a real button over it, so the world works with keys and a screen reader. With reduced motion, nothing moves.
- Each place has its own address, such as `#crane`, so the browser's Back button and reloading work.
- Room for choosing paper: `src/saved.ts` keeps an entry for each finished model, and the paper's colours are already separate from its shape.

Left from the review of the site, biggest first:

1. Nothing says which paper to get, or how big, and there is no view for folding along in real paper.
2. All fifteen models are downloaded at the start, about 280 KB in all. Loading each one when it is needed would cut that by more than a quarter.
3. There is no picture or text for when someone shares a link. That needs the site's address first.

Worth measuring once there is something to measure with: how many visitors start a first fold, how many finish it, the step where they stop, and how many come back to a world with someone in it.

## Technical rules

- Store the model as JSON steps, separate from the viewer
- Every step has a type and a caption. The rest depends on its type:
  - **crease**: a line, the side that moves, valley or mountain. It folds and opens again.
  - **fold**: the same, plus which named layers can move. It stays folded.
  - **collapse**: the parts, the crease each one hangs from, and how far it runs ahead of the others
  - **turn**: the line the model turns over. An open sheet curls over like a page, so both sides stay in view. A folded model turns in one piece.
  - **form**: several folds at once on a model that is already folded. It splits into bodies that hang from each other, and each turns by its own list of angles. It may leave the model standing. `bends` are soft lines that leave no mark.
  - **place**: pick up one of two sheets, turn it on the table, and lay it on the other
  - **pose**: the last shaping, where the model stops being flat, and how far each wing can beat
- Arrows, fold lines and drag paths are worked out from the fold, never stored
- Allow a future "photo" step type for user designs
- Split paper at creases and rotate each part around its fold line
- Offset layers slightly to prevent flicker. The gap is 0.0004 of the sheet's width, with a small round bend bridging each fold.
- Paper must never stretch. Tests check this, along with tears, parts passing through each other, and layer order.

## Milestone 8: the home page

Ayaan asked for it on 25 December. One flat sheet lies on the grass. Scrolling folds it through all 18 steps of the butterfly. Then it wakes up and flies off over the pond, the camera backs away after it, and the page ends as the paper world, with every sheet ready to pick. Scrolling back up unfolds it again. It is one picture from start to end, with no cut.

Decisions:

- New visitors see the home page. Anyone who has folded here before goes straight to their own world. The logo leads one step up, from folding to the world and from the world to the home page, so it is always near.
- The world at the end is the real one. Its sheets and button work there, and nothing changes when someone picks one.
- "Start folding" plays the whole way down in about five seconds, for people who don't want to scroll.
- The butterfly flies away, and its own sheet still waits in the world. Nobody is given a model that they haven't folded.
- It uses the same step data as the lesson. Creases go by quickly and the big fold gets the most room.
- With reduced motion, the paper goes from one still to the next, and nothing glides.
- `tests/opening.test.ts` checks four screen sizes: the paper stays on the screen and clear of the words, nothing jumps, and the way up shows the same as the way down.

## Done when

- All steps work by drag and by button, forward and back
- The model can be rotated and holds 60 frames a second on a named mid-range phone
- Three beginners can fold a real butterfly without help

## Not yet

Search and collections, user designs, 3D editor, accounts, payments, app stores

## Work order

1. ~~Show one simple fold and the collapse~~ Done.
2. ~~Complete the butterfly~~ Done.
3. ~~Add arrows, drag, sound and flutter~~ Done, ahead of the paper test.
4. Try the 18 captions on real paper with a beginner, and fix the ones that confuse. Still open.
5. ~~Test on a phone~~ It drags smoothly on an iPhone in the browser.
6. ~~Add a boat, a duck, a frog and a crane, with a screen to choose~~ Done, on screen only. None of their captions has been tried on real paper.
7. ~~Add a ninja star, a swan, a fox and a dove~~ Done, on screen only.
8. ~~Add a paper plane, a fortune teller and a water bomb~~ Done, on screen only. The water bomb is hidden for now.
9. ~~Add a turtle and a rabbit~~ Done, on screen only.
10. ~~Add a lily and a dragon~~ Done, on screen only.
11. ~~Build the paper world~~ Done. How smooth it is on a phone is still to be seen.
12. ~~Build a home page that folds itself~~ Done. Not yet seen on a phone.
13. Choose your own paper.
14. Put the site online, at its own address.
15. Put it on an iPhone as an app, with Capacitor. The project is ready and has not been built on a Mac yet. On hold while the website comes first.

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
