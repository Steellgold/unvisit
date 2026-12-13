// Runs popup.js against a fake browser: only the target site is wiped, and only after confirmation.
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const calls = { deleted: [] };
const inputs = ['cookies', 'storage', 'cache', 'history'].map((name) => ({ name, checked: true }));
const listeners = {};
const sent = [];
const elements = {
  form: { querySelectorAll: () => inputs, addEventListener: (type, fn) => { listeners[type] = fn; } },
  clear: { classList: { toggle() {} } }, status: {}, site: {}, count: {},
};
const chrome = {
  i18n: { getMessage: (key) => key, getUILanguage: () => 'en' },
  tabs: { query: async () => [{ id: 1, url: 'https://www.example.com/a' }] },
  storage: { local: { get: async () => ({}), set: async () => {} } },
  runtime: { sendMessage: async (message) => { sent.push(message); return {}; } },
  history: {
    search: async () => [
      'https://www.example.com/a', 'https://app.example.com:8443/b',
      'https://notexample.com/', 'https://google.com/?q=example.com',
    ].map((url) => ({ url })),
    deleteUrl: async ({ url }) => calls.deleted.push(url),
  },
  scripting: { executeScript: async () => {} },
  browsingData: { remove: async ({ origins }, types) => Object.assign(calls, { origins, types }) },
};

const window = {};
window.top = window;
const context = vm.createContext({
  chrome, URL, window,
  document: { documentElement: {}, querySelectorAll: () => [], getElementById: (id) => elements[id] },
});
for (const file of ['shared.js', 'popup.js']) {
  vm.runInContext(fs.readFileSync(path.join(__dirname, '../extension', file), 'utf8'), context);
}

const submit = () => listeners.submit({ preventDefault() {} });

setImmediate(async () => {
  assert.strictEqual(elements.site.textContent, 'example.com');
  await submit();
  assert.strictEqual(calls.origins, undefined, 'first click must not delete');
  await submit();
  assert.deepStrictEqual([...calls.deleted], ['https://www.example.com/a', 'https://app.example.com:8443/b']);
  assert.strictEqual(JSON.stringify(sent), JSON.stringify([{ type: 'finish', tabId: 1, domain: 'example.com', history: true, bypassCache: true, framed: false }]));
  assert(calls.origins.includes('https://app.example.com:8443'));
  assert(!calls.origins.some((o) => o.includes('notexample') || o.includes('google')));
  assert(calls.types.cookies && calls.types.cache && calls.types.indexedDB);
  assert.strictEqual(elements.status.className, '', elements.status.textContent);
  console.log('OK');
});
