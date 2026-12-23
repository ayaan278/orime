import { readFileSync, writeFileSync } from 'node:fs';

/** Give Xcode the app's name and identifier from capacitor.config.json, the one place they are written down. */
const { appName, appId } = JSON.parse(readFileSync('capacitor.config.json', 'utf8')) as { appName: string; appId: string };
writeFileSync('ios/App/Name.xcconfig', `// Made by scripts/name-ios.ts. Change capacitor.config.json instead.
APP_DISPLAY_NAME = ${appName}
PRODUCT_BUNDLE_IDENTIFIER = ${appId}
`);
