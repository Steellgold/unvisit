// The real popup with a fake browser API, for the store screenshots.
import { readFileSync } from 'node:fs';
import { firefoxMessages, type Lang } from './firefox.ts';
import { frame, type Messages } from './popup-frame.ts';

// The built extension: `npm run assets` builds it first.
const read = (file: string) => readFileSync(`build/chrome/${file}`, 'utf8');
export const messages = (lang: Lang): Messages => JSON.parse(read(`_locales/${lang}/messages.json`));

export function popup(lang: Lang, firefox = false) {
  const sources = { html: read('popup.html'), css: read('popup.css'), shared: read('shared.js'), script: read('popup.js') };
  return frame(sources, firefox ? firefoxMessages(lang, messages(lang)) : messages(lang), lang);
}
