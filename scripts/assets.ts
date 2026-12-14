// Renders the icons and the Chrome Web Store images from HTML, with headless Chromium.
import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { headlessShell } from './browser.ts';
import type { Lang } from './firefox.ts';
import { popup } from './popup-demo.ts';

type Copy = [title: string, subtitle: string];
type Shots = Record<Lang, Record<string, [copy: Copy, act: string]>>;

const tmp = mkdtempSync(join(tmpdir(), 'unvisit-'));
const icon = readFileSync('scripts/icon.svg', 'utf8');
const out = 'store/chrome/images';
// Screenshot titles of every language, kept with the other store texts.
const titles: Record<string, [Copy, Copy]> = JSON.parse(readFileSync('store/chrome/listing.json', 'utf8'));
const firefoxOut = 'store/firefox/images';
for (const folder of [`${out}/screenshots-global`, ...Object.keys(titles).map((code) => `store/chrome/localized/${code}`), `${firefoxOut}/screenshots-en`, `${firefoxOut}/screenshots-fr`]) {
  mkdirSync(folder, { recursive: true });
}

function shoot(html: string, width: number, height: number, file: string, scale = 1) {
  const page = join(tmp, 'page.html');
  writeFileSync(page, html);
  execFileSync(headlessShell(), [
    '--headless', '--hide-scrollbars', '--default-background-color=00000000', `--force-device-scale-factor=${scale}`,
    `--user-data-dir=${join(tmp, 'profile')}`, `--window-size=${width},${height}`,
    '--virtual-time-budget=4000', `--screenshot=${resolve(file)}`, pathToFileURL(page).href,
  ], { stdio: 'ignore', timeout: 60000 });
}

const bare = (size: number, padding = 0) =>
  `<style>*{margin:0}svg{display:block;width:${size - 2 * padding}px;height:${size - 2 * padding}px;padding:0;margin:${padding}px}</style>${icon}`;
for (const size of [16, 32, 48]) shoot(bare(size), size, size, `extension/icons/${size}.png`);
// Store guideline: 96px artwork inside 128px.
shoot(bare(128, 16), 128, 128, 'extension/icons/128.png');
shoot(bare(128), 128, 128, 'site/public/icon.png');
copyFileSync('extension/icons/128.png', `${out}/icon-128x128.png`);

const escape = (s: string) => s.replaceAll('&', '&amp;').replaceAll('"', '&quot;');
const base = (width: number, height: number, css: string, body: string) => `<!doctype html><meta charset="utf-8">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Google+Sans+Flex:wght@400;500&display=swap">
<style>
  * { margin: 0; box-sizing: border-box; }
  body { width: ${width}px; height: ${height}px; overflow: hidden; background: #fff; color: #0a0a0a; font-family: "Google Sans Flex", system-ui; }
  h1 { font-weight: 500; letter-spacing: -0.025em; line-height: 1.12; }
  p { color: #737373; }
  .stage { position: relative; overflow: hidden; border: 1px solid #e5e5e5; background: radial-gradient(120% 100% at 50% 100%, #bdf0d2, #e4f9ec 45%, #fff); }
  .window { position: absolute; border: 1px solid #e5e5e5; border-radius: 14px 14px 0 0; background: #fff; box-shadow: 0 24px 60px #0000001a; }
  .bar { display: flex; align-items: center; gap: 9px; height: 52px; padding: 0 16px; border-bottom: 1px solid #e5e5e5; }
  .bar b { width: 11px; height: 11px; border-radius: 50%; background: #e5e5e5; }
  .bar span { flex: 1; padding: 6px 14px; border-radius: 99px; background: #f5f5f5; color: #737373; font-size: 14px; }
  .bar svg { width: 30px; height: 30px; padding: 2px; border: 2px solid #1f9d63; border-radius: 8px; }
  .skeleton { display: grid; gap: 16px; padding: 30px; }
  .skeleton s { height: 14px; border-radius: 6px; background: #f5f5f5; }
  iframe { position: absolute; top: 58px; right: 10px; width: 322px; height: 490px; border: 1px solid #e5e5e5; border-radius: 14px; background: #fff; box-shadow: 0 16px 40px #00000026; }
  ${css}
</style>${body}`;

const fit = `document.body.style.minHeight = '0'; document.body.style.zoom = Math.min(1, 488 / document.body.offsetHeight); document.body.style.minHeight = ''`;

// A browser window with the real popup open in it. `act` drives the popup into the state to show.
const browser = (lang: string, act = '', style = '', firefox = false) => `<div class="window" style="${style}">
  <div class="bar"><b></b><b></b><b></b><span>example.com</span>${icon}</div>
  <div class="skeleton"><s style="width:42%;height:28px"></s><s style="width:52%"></s><s style="width:46%"></s><s style="width:50%;height:220px"></s></div>
  <iframe srcdoc="${escape(popup(lang, firefox) + `<script>setTimeout(() => { ${act}; ${fit} }, 300)</script>`)}"></iframe>
</div>`;

const screenshot = (lang: string, [title, subtitle]: Copy, act: string) => base(1280, 800, `
  header { padding: 0 48px; height: 208px; display: flex; flex-direction: column; justify-content: center; align-items: center; text-align: center; }
  h1 { font-size: 52px; }
  p { margin-top: 14px; font-size: 21px; }
  .stage { height: 592px; margin: 0 56px; border-bottom: 0; border-radius: 24px 24px 0 0; }`,
`<header lang="${lang.replace('_', '-')}" dir="${/^(ar|fa|he)$/.test(lang) ? 'rtl' : 'ltr'}"><h1>${title}</h1><p>${subtitle}</p></header>
<div class="stage">${browser(lang, act, 'left:90px;right:90px;top:40px;bottom:0')}</div>`);

const click = "document.getElementById('clear').click()";
// The two screenshots of each language.
for (const [code, [first, second]] of Object.entries(titles)) {
  shoot(screenshot(code, first, ''), 1280, 800, `store/chrome/localized/${code}/1.png`);
  shoot(screenshot(code, second, click), 1280, 800, `store/chrome/localized/${code}/2.png`);
}

// The global ones, shown whatever the language.
const global: Record<string, [copy: Copy, act: string]> = {
  '1-choose': [['Stay signed in if you like.', 'Untick what you want to keep. Your choice is remembered for each site.'], "document.querySelector('[name=cookies]').checked = false"],
  '2-done': [['Start fresh.', 'The tab reloads as if it was your first visit.'], `${click}; ${click}`],
};
for (const [file, [copy, act]] of Object.entries(global)) shoot(screenshot('en', copy, act), 1280, 800, `${out}/screenshots-global/${file}.png`);

shoot(base(440, 280, `
  body { display: flex; flex-direction: column; justify-content: center; align-items: center; text-align: center; background: linear-gradient(to top, #bdf0d2, #e4f9ec 40%, #fff); }
  svg { width: 72px; height: 72px; }
  h1 { margin-top: 14px; font-size: 40px; }
  p { margin-top: 6px; font-size: 18px; color: #3f4a44; }`,
`${icon}<h1>Unvisit</h1><p>Forget one site. Keep the rest.</p>`), 440, 280, `${out}/promo-small-440x280.png`);

shoot(base(1400, 560, `
  .stage { display: flex; align-items: center; width: 1400px; height: 560px; border: 0; }
  .copy { width: 640px; padding-left: 96px; }
  .brand { display: flex; align-items: center; gap: 14px; font-size: 28px; font-weight: 500; }
  .brand svg { width: 44px; height: 44px; }
  h1 { margin-top: 28px; font-size: 62px; }
  p { margin-top: 18px; font-size: 22px; }`,
`<div class="stage"><div class="copy"><div class="brand">${icon}Unvisit</div><h1>Forget one site.<br>Keep the rest.</h1><p>Two clicks. No account, no tracking.</p></div>
${browser('en', '', 'left:700px;right:72px;top:44px;bottom:0')}</div>`), 1400, 560, `${out}/promo-marquee-1400x560.png`);

// Mozilla: icons in three sizes, screenshots at 2400x1800 (a 1200x900 page at double density).
for (const size of [32, 64, 128]) shoot(bare(size), size, size, `${firefoxOut}/icon-${size}x${size}.png`);

const wide = (lang: Lang, [title, subtitle]: Copy, act: string) => base(1200, 900, `
  header { height: 230px; display: flex; flex-direction: column; justify-content: center; align-items: center; text-align: center; padding: 0 40px; }
  h1 { font-size: 50px; }
  p { margin-top: 14px; font-size: 21px; }
  .stage { height: 670px; margin: 0 48px; border-bottom: 0; border-radius: 24px 24px 0 0; }`,
`<header><h1>${title}</h1><p>${subtitle}</p></header>
<div class="stage">${browser(lang, act, 'left:70px;right:70px;top:56px;bottom:0', true)}</div>`);

const firefoxShots: Shots = {
  en: {
    '1-popup': [['Forget one site. Keep the rest.', 'Cookies, site data and history of the site you are on.'], ''],
    '2-confirm': [['Nothing is deleted by accident.', 'A second click confirms, and only this site is cleared.'], click],
    '3-choose': [['Stay signed in if you like.', 'Untick what you want to keep. Your choice is remembered.'], "document.querySelector('[name=cookies]').checked = false"],
    '4-done': [['Start fresh.', 'The tab reloads once everything is cleared.'], `${click}; ${click}`],
  },
  fr: {
    '1-popup': [['Oubliez un site. Gardez le reste.', 'Cookies, données et historique du site où vous êtes.'], ''],
    '2-confirmation': [['Rien n’est effacé par erreur.', 'Un second clic confirme, et seul ce site est effacé.'], click],
    '3-choix': [['Restez connecté si vous voulez.', 'Décochez ce que vous gardez. Le choix est mémorisé.'], "document.querySelector('[name=cookies]').checked = false"],
    '4-efface': [['Repartez à neuf.', 'L’onglet se recharge une fois tout effacé.'], `${click}; ${click}`],
  },
};
for (const [lang, set] of Object.entries(firefoxShots) as [Lang, Shots[Lang]][]) {
  for (const [file, [copy, act]] of Object.entries(set)) {
    shoot(wide(lang, copy, act), 1200, 900, `${firefoxOut}/screenshots-${lang}/${file}.png`, 2);
  }
}

// The store refuses an alpha channel on screenshots and promo tiles.
execFileSync('powershell', ['-NoProfile', '-File', 'scripts/flatten.ps1'], { stdio: 'inherit' });
console.log('Assets written.');
