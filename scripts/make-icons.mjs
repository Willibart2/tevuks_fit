// Renders the SVG app icon into the PNG sizes the manifest needs.
// Run with: npm run icons (uses the pre-installed Playwright Chromium).
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
import { readFileSync } from 'node:fs';

const svg = readFileSync(new URL('../public/favicon.svg', import.meta.url), 'utf8');
const out = (name) => new URL(`../public/${name}`, import.meta.url).pathname;

const browser = await chromium.launch();
const page = await browser.newPage();

async function render(size, file, { padding = 0, bg = 'transparent', squareBg = false } = {}) {
  await page.setViewportSize({ width: size, height: size });
  const inner = size - padding * 2;
  const svgMarkup = squareBg ? svg.replace(/rx="112"/, 'rx="0"') : svg;
  await page.setContent(
    `<html><body style="margin:0;background:${bg};width:${size}px;height:${size}px;display:flex;align-items:center;justify-content:center">
      <div style="width:${inner}px;height:${inner}px">${svgMarkup.replace('<svg ', '<svg width="100%" height="100%" ')}</div>
    </body></html>`,
  );
  await page.screenshot({ path: out(file), omitBackground: bg === 'transparent' });
}

await render(192, 'icon-192.png');
await render(512, 'icon-512.png');
await render(180, 'apple-touch-icon.png', { squareBg: true });
// Maskable: content inside the safe zone (80 %), full-bleed background
await render(512, 'icon-maskable-512.png', { padding: 52, bg: '#C8642B', squareBg: true });
await browser.close();
console.log('icons written');
