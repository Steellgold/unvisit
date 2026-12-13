// The real popup with a fake browser API, for the store screenshots.
import { readFileSync } from 'node:fs';
import { firefoxMessages } from './firefox.mjs';
import { frame } from './popup-frame.mjs';

const read = (file) => readFileSync(`extension/${file}`, 'utf8');
export const messages = (lang) => JSON.parse(read(`_locales/${lang}/messages.json`));

export function popup(lang, firefox = false) {
  const sources = { html: read('popup.html'), css: read('popup.css'), shared: read('shared.js'), script: read('popup.js') };
  return frame(sources, firefox ? firefoxMessages(lang, messages(lang)) : messages(lang), lang);
}
