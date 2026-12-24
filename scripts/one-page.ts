import { readFileSync, readdirSync, writeFileSync } from 'node:fs';

/** Pack the web build into orime.html, one file that needs nothing beside it. Run it with `npm run page`. */
const file = (path: string) => readFileSync(`dist/${path}`);
const data = (path: string, type: string) => `data:${type};base64,${file(path).toString('base64')}`;

let script = '';
let page = file('index.html').toString()
  .replace(/<link rel="stylesheet"[^>]*href="\.\/([^"]+)">/, (_, css: string) =>
    `<style>${file(css).toString().replace(/url\(\.?\/?([^)]+\.woff2)\)/g, (_, font: string) => `url(${data(`assets/${font.split('/').pop()}`, 'font/woff2')})`)}</style>`)
  .replace(/(<link rel="icon"[^>]*href=")\.\/([^"]+)"/, (_, start: string, icon: string) => `${start}${data(icon, 'image/svg+xml')}"`)
  .replace(/(<img [^>]*src=")\.\/([^"]+\.svg)"/, (_, start: string, logo: string) => `${start}${data(logo, 'image/svg+xml')}"`)
  .replace(/\s*<script type="module"[^>]*src="\.\/([^"]+)"><\/script>/, (_, js: string) => {
    script = file(js).toString().replaceAll('</script', '<\\/script');
    return '';
  });
page = page.replace('</body>', () => `<script type="module">${script}</script>\n  </body>`);

const left = page.replace(script, '').match(/(?:src|href)="\.?\/[^"]*"|url\((?!data:)[^)]*\)/);
// Capacitor keeps its web haptics apart. The page never asks for them.
const extra = readdirSync('dist/assets').filter((name) => name.endsWith('.js') && !name.startsWith('web-')).length - 1;
if (extra) throw new Error('The build is in more than one script, and the page can only hold one. Import it without import().');
if (left || !script) throw new Error(`Something is still outside the page: ${left?.[0] ?? 'the script'}`);
writeFileSync('orime.html', page);
console.log(`orime.html, ${Math.round(page.length / 1024)} KB`);
