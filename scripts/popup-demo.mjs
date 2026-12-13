// The real popup, fed by a fake browser API: used by the website demo and the store screenshots.
import { readFileSync } from 'node:fs';
import { firefoxMessages } from './firefox.mjs';

const read = (file) => readFileSync(file, 'utf8');
export const messages = (lang) => JSON.parse(read(`extension/_locales/${lang}/messages.json`));

export function popup(lang, firefox = false) {
  const stub = `<style>body { min-height: 100vh; }</style>
  <script>
    const m = ${JSON.stringify(firefox ? firefoxMessages(lang, messages(lang)) : messages(lang))};
    let pages = Array.from({ length: 42 }, (_, i) => ({ url: 'https://example.com/' + i }));
    window.chrome = {
      i18n: { getMessage: (k, a = []) => m[k].message.replace('$1', a[0]), getUILanguage: () => '${lang}' },
      tabs: { query: async () => [{ id: 1, url: 'https://www.example.com/' }] },
      storage: { local: { get: async () => ({}), set: async () => {} } },
      runtime: {
        sendMessage: async ({ type }) => {
          if (type === 'check') return { ok: true };
          await new Promise((resolve) => setTimeout(resolve, 700));
          return {};
        },
      },
      history: {
        search: async () => pages,
        deleteUrl: async ({ url }) => { pages = pages.filter((p) => p.url !== url); },
      },
      scripting: { executeScript: async () => {} },
      browsingData: { remove: async () => {} },
    };
  </script>`;
  return read('extension/popup.html')
    .replace('popup.css">', () => `popup.css"><style>${read('extension/popup.css')}</style>`)
    .replace('<link rel="stylesheet" href="popup.css">', '')
    .replace('<script src="shared.js"></script>', () => `${stub}<script>${read('extension/shared.js')}</script>`)
    .replace('<script src="popup.js"></script>', () => `<script>${read('extension/popup.js')}</script>`);
}
