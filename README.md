# Unvisit

Chrome extension that deletes the data of one website: cookies, cache, site storage and history.
Extension, scripts and website are written in TypeScript. The extension has no framework and no runtime dependency.

## Use it locally

`npm install`, `npm run build`, then `chrome://extensions`, enable Developer mode, "Load unpacked", pick `build/chrome/`.

## Commands

| Command | What it does |
|---|---|
| `npm test` | Type check, build and logic test against a fake browser API |
| `npm run build` | Compiles to `build/chrome/` and `build/firefox/` |
| `npm run test:e2e` | Loads the extension in Chromium and checks that only the target site is wiped |
| `npm run test:firefox` | Same in the installed Firefox |
| `npm run assets` | Regenerates icons and store images |
| `npm run site` | Runs the website locally (`npm install --prefix site` first) |
| `npm run package` | Builds `store/chrome/` and `store/firefox/` zips |

`assets` and `test:e2e` need the Playwright Chromium (or `CHROMIUM` set to a Chromium path).

## Layout

- `extension/` sources of the extension
- `test/`, `scripts/` tests and tooling
- `build/chrome/`, `build/firefox/` what ships (`scripts/firefox.ts` lists the Firefox differences)
- `site/` website (Vite, TypeScript), deployed on Vercel with `site` as root directory

## Release

1. Raise `version` in `extension/manifest.json` and `package.json`.
2. `npm test`, `npm run test:e2e`, `npm run test:firefox`, `npm run package`.
3. Put the store addresses in `STORE` (`site/src/content.ts`) and push: Vercel redeploys.
4. Upload the zip in the Chrome Web Store developer dashboard and fill it from `store/chrome/FICHE.md`; same for Firefox with `store/firefox/`.

## Panel

The icon opens `popup.html` as a rounded frame inside the page (`background.js`). Browser pages and error pages
refuse it, and get the regular square popup instead.

## Known limits

- Firefox cannot delete the HTTP cache of one site: the tab is reloaded bypassing it.
- Firefox leaves the localStorage and IndexedDB of subdomains that are not open in the tab.
- Chrome removes cookies for the whole registrable domain, not only the current subdomain.
- Data of a subdomain that is no longer in the history is not found, except its cookies.
- Downloads, saved passwords and bookmarks are left alone.
- sessionStorage is only emptied in the current tab.
