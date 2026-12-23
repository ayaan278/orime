# Orime

Pick up a sheet. Make something.

A calm web app that teaches origami by folding a 3D sheet of paper. This preview folds the whole traditional butterfly in 18 short steps. Drag the glowing corner or edge, or press Next. At the end, tap the butterfly to make it fly. The full plan is in [docs/plan.md](docs/plan.md).

## Run it

You need Node 24 or later.

```bash
npm install
npm run dev
```

To open it on a phone on the same Wi-Fi, use `npm run dev -- --host` and visit the network address it prints.

```bash
npm test        # checks the paper (no stretching, tearing or passing through itself), the arrows, the drag and the sounds
npm run build   # type-checks, then builds into dist/
npm run page    # packs the build into one file, orime.html, to send or host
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

The app works offline. It has no accounts and sends nothing anywhere.

To change it:

- **Name or identifier:** edit `capacitor.config.json`. The web page and the iPhone app both read it.
- **Logo:** replace the butterfly symbols in `brand/svg/` and run `npm run icons`. That draws the app icon, its dark and tinted versions, and the opening screen. The web page's tab icon uses the symbol as it is.

## How it fits together

- `brand/` holds the logos, and [says which is for what](brand/README.md).
- `src/models/` holds each model as JSON. Nothing in it knows about the screen.
- `src/fold/` follows a model step by step. It works out where the paper is cut into flat pieces, how they stack, and where each one is at any moment.
  `guide.ts` works out from the fold itself what to hold and where it goes, so an arrow can't disagree with the paper.
- `src/viewer/` draws the paper and the arrows with Three.js, and turns a drag on the screen into a point in the fold.
- `src/player.ts` keeps the place: next, back, replay, and a fold held in the hand.
- `src/phone.ts` is the only code that knows about the phone. It gives a soft tap when paper meets paper.
- `ios/` is the iPhone app: [Capacitor](https://capacitorjs.com) around the same web build.
- `src/sound/` makes the paper sounds from shaped noise. There are no sound files.
