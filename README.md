# Orime

Pick up a sheet. Make something.

A calm web app that teaches origami by folding a 3D sheet of paper. The home page folds a flat sheet into a butterfly as you scroll. The butterfly flies off into a small paper world, where fifteen sheets wait. Pick one, then drag the glowing corner or edge, or press Next. The finished model comes alive and moves into the world, and it is still there when you come back. The full plan is in [docs/plan.md](docs/plan.md).

![The home page on the way down: a flat sheet, half way, the butterfly, and the paper world](docs/pictures/home.png)

![The paper world with everyone at home](docs/pictures/world.png)

| Model | Level | Steps | When you tap it |
|---|---|---|---|
| [Paper plane](docs/pictures/plane.png) | Easy | 8 | It flies off the screen and comes back |
| [Fortune teller](docs/pictures/fortune.png) | Easy | 8 | It opens one way, then the other |
| [Fox](docs/pictures/fox.png) | Easy | 8 | It wags its tail and hops |
| [Swan](docs/pictures/swan.png) | Easy | 10 | It swims once around |
| [Boat](docs/pictures/boat.png) | Easy | 14 | It rocks on the water |
| [Ninja star](docs/pictures/star.png) | Medium | 11, from two sheets | It spins away and comes back |
| [Dove](docs/pictures/dove.png) | Medium | 11 | It flies once around |
| [Duck](docs/pictures/duck.png) | Medium | 12 | It waddles once around |
| [Jumping frog](docs/pictures/frog.png) | Medium | 16 | It jumps away, and comes home |
| [Turtle](docs/pictures/turtle.png) | Medium | 12 | It walks a slow round |
| [Rabbit](docs/pictures/rabbit.png) | Medium | 13 | It wiggles its ears and hops |
| [Butterfly](docs/pictures/butterfly.png) | Medium | 18 | It flies |
| [Crane](docs/pictures/crane.png) | Hard | 21 | It beats its wings |
| [Lily](docs/pictures/lily.png) | Hard | 24 | It closes to a bud and blooms again |
| [Dragon](docs/pictures/dragon.png) | Hard | 27 | It takes off and sweeps once around |

The dragon is our own design. The others are traditional, and [the plan](docs/plan.md) says which of them need another look before the app is sold.

![The fifteen finished models](docs/pictures/models.png)

One more model, the water bomb, is finished but hidden for now. `src/models/index.ts` says how to bring it back.

## Run it

You need Node 24 or later.

```bash
npm install
npm run dev
```

To open it on a phone on the same Wi-Fi, use `npm run dev -- --host` and visit the network address it prints.

```bash
npm test        # checks the paper (no stretching, tearing or passing through itself), the arrows and the drag
npm run build   # type-checks, then builds into dist/
npm run models  # works out every model but the butterfly again, after a change in scripts/models/
npm run page    # packs the build into one file, orime.html, to try out. It has a button that fills the world
```

## Put it on an iPhone

You need a Mac with Apple silicon, macOS 26.6 or later, [Xcode 27](https://developer.apple.com/xcode/system-requirements/) from the Mac App Store, and an iPhone on iOS 17 or later. A free Apple Account is enough. With one, [each install lasts 7 days](https://developer.apple.com/support/compare-memberships), and then you press Run again.

```bash
npm install
npm run ios     # builds the app and opens it in Xcode
```

The first time, in Xcode:

1. Sign in under Xcode > Settings > Apple Accounts.
2. Click **App** at the top of the left column, then **Signing & Capabilities**, and choose your name as the **Team**.
3. Plug in the iPhone, and choose it at the top of the window. If it asks for Developer Mode, turn that on in the phone's Settings > Privacy & Security.
4. Press Run. If the phone won't open the app, trust yourself in Settings > General > VPN & Device Management.

The app works offline. It has no accounts and sends nothing anywhere. Which models are finished, and the step where each was left, stay in the browser on that device.

To change it:

- **Name or identifier:** edit `capacitor.config.json`. The web page and the iPhone app both read it.
- **Logo:** replace the butterfly symbols in `brand/svg/` and run `npm run icons`. That draws the app icon, its dark and tinted versions, and the opening screen. The web page's tab icon uses the symbol as it is.

## How it fits together

- `brand/` holds the logos, and [says which is for what](brand/README.md).
- `src/models/` holds each model as JSON. Nothing in it knows about the screen.
- `scripts/models/` works out the JSON for every model but the butterfly, because their angles depend on each other and can't be typed by hand.
- `src/fold/` follows a model step by step. It works out where the paper is cut into flat pieces, how they stack, and where each one is at any moment.
  `guide.ts` works out from the fold itself what to hold and where it goes, so an arrow can't disagree with the paper.
- `src/viewer/` draws the paper and the arrows with Three.js, and turns a drag on the screen into a point in the fold.
- `src/world/` is the paper world. `homes.ts` says where each model lives, `scenery.ts` folds the mountains, trees and pond, `dweller.ts` moves one model, `world.ts` draws them all, and `screen.ts` adds the words and a button over every home. A new model needs one line in `homes.ts`.
- `src/world/opening.ts` folds the sheet on the home page and tells the camera where to look, and `story.ts` shows its words and follows the scrolling. Both only need to know how far down the page someone is.
- `src/saved.ts` remembers what is finished, on this device only.
- `src/picker.ts` is the list of all the models. It draws each finished model from the same data.
- `src/player.ts` keeps the place: next, back, replay, and a fold held in the hand.
- `src/phone.ts` is the only code that knows about the phone. It gives a soft tap when paper meets paper.
- `ios/` is the iPhone app: [Capacitor](https://capacitorjs.com) around the same web build.
