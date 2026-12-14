// Runs popup.js against a fake browser: only the target site is wiped, and only after confirmation.
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const calls: { deleted: string[]; origins?: string[]; types?: Record<string, boolean> } = { deleted: [] };
const inputs = ['cookies', 'storage', 'cache', 'history'].map((name) => ({ name, checked: true }));
const listeners: Record<string, (event: object) => unknown> = {};
const sent: object[] = [];
const stored: { choices?: Record<string, string[]>; clears?: Record<string, { at: number; count: number }> } = {};
const elements: Record<string, any> = {
  form: { querySelectorAll: () => inputs, addEventListener: (type: string, fn: (event: object) => unknown) => { listeners[type] = fn; } },
  clear: { classList: { toggle() {} } }, status: {}, site: {}, count: {}, last: {}, size: {}, cookieCount: {}, showCookies: { addEventListener() {} },
};
const chrome = {
  i18n: { getMessage: (key: string) => key, getUILanguage: () => 'en' },
  tabs: { query: async () => [{ id: 1, url: 'https://www.example.com/a' }] },
  storage: { local: { get: async () => ({ ...stored }), set: async (value: object) => void Object.assign(stored, value) } },
  runtime: { sendMessage: async (message: object) => { sent.push(message); return {}; } },
  history: {
    search: async () => [
      'https://www.example.com/a', 'https://app.example.com:8443/b',
      'https://notexample.com/', 'https://google.com/?q=example.com',
    ].map((url) => ({ url })),
    deleteUrl: async ({ url }: { url: string }) => calls.deleted.push(url),
  },
  permissions: { contains: async () => true },
  cookies: { getAll: async () => [{}, {}, {}] },
  scripting: { executeScript: async () => {} },
  browsingData: { remove: async ({ origins }: { origins: string[] }, types: Record<string, boolean>) => Object.assign(calls, { origins, types }) },
};

const window: { top?: object } = {};
window.top = window;
const context = vm.createContext({
  chrome, URL, window,
  document: { documentElement: {}, querySelectorAll: () => [], getElementById: (id: string) => elements[id] },
});
for (const file of ['shared.js', 'popup.js']) {
  vm.runInContext(fs.readFileSync(path.join(import.meta.dirname, '../build/chrome', file), 'utf8'), context);
}

const submit = () => listeners.submit({ preventDefault() {} });

setImmediate(async () => {
  assert.strictEqual(elements.site.textContent, 'example.com');
  await submit();
  assert.strictEqual(calls.origins, undefined, 'first click must not delete');
  await submit();
  assert.deepStrictEqual([...calls.deleted], ['https://www.example.com/a', 'https://app.example.com:8443/b']);
  assert.strictEqual(JSON.stringify(sent), JSON.stringify([{ type: 'finish', tabId: 1, domain: 'example.com', history: true, bypassCache: true, framed: false }]));
  assert(calls.origins!.includes('https://app.example.com:8443'));
  assert(!calls.origins!.some((o) => o.includes('notexample') || o.includes('google')));
  assert(calls.types!.cookies && calls.types!.cache && calls.types!.indexedDB);
  assert.strictEqual(elements.status.className, '', elements.status.textContent);
  const [record] = Object.entries(stored.clears!);
  assert.strictEqual(record[1].count, 1);
  assert(!record[0].includes('example'), 'domain stored in clear text');
  assert.strictEqual(elements.last.textContent, 'lastCleared');
  assert.strictEqual(elements.cookieCount.textContent, '3');
  // Unticking a box is remembered for this site only.
  inputs[0].checked = false;
  await listeners.change({});
  assert.deepStrictEqual(JSON.parse(JSON.stringify(Object.values(stored.choices!))), [['cookies']]);
  console.log('OK');
});
