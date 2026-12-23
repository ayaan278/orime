import { defineConfig } from 'vite';
import app from './capacitor.config.json' with { type: 'json' };

export default defineConfig({
  // Relative paths, so the build runs from any folder.
  base: './',
  plugins: [{ name: 'app-name', transformIndexHtml: (html) => html.replaceAll('%APP_NAME%', app.appName) }],
});
