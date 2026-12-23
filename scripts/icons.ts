import { readFileSync } from 'node:fs';
import sharp, { type Sharp } from 'sharp';

/** Draw every icon from the butterfly in brand/svg/. To change the logo, replace those and run `npm run icons`. */
const ASSETS = 'ios/App/App/Assets.xcassets';
const TABLE = '#c9d5cc';
/** How much of the icon the symbol's own square takes up. */
const ROOM = 0.74;

/** A symbol in the middle of a square. No rounded corners, because iOS cuts those itself. */
function draw(symbol: string, size: number, room: number, ground?: string): Sharp {
  const width = Math.round(size * room);
  const edge = Math.round((size - width) / 2);
  const inner = readFileSync(`brand/svg/1-butterfly-${symbol}.svg`, 'utf8').replace(/width="\d+" height="\d+"/, `x="${edge}" y="${edge}" width="${width}" height="${width}"`);
  const back = ground ? `<rect width="${size}" height="${size}" fill="${ground}"/>` : '';
  return sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}">${back}${inner}</svg>`));
}

// The main icon must have no transparency at all. The dark one leaves its ground to iOS, and the tinted one is all grey.
await draw('symbol', 1024, ROOM, TABLE).removeAlpha().png().toFile(`${ASSETS}/AppIcon.appiconset/icon.png`);
await draw('symbol-dark', 1024, ROOM).png().toFile(`${ASSETS}/AppIcon.appiconset/icon-dark.png`);
await draw('symbol-one-colour', 1024, ROOM, '#fff').removeAlpha().negate().toColourspace('b-w').png().toFile(`${ASSETS}/AppIcon.appiconset/icon-tinted.png`);
await draw('symbol', 396, 1).png().toFile(`${ASSETS}/Splash.imageset/splash.png`);
