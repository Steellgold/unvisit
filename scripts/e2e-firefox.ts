// Loads the Firefox build in the installed Firefox (temporary profile) and checks that only the visited site gets wiped.
import assert from 'node:assert';
import { spawn } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync, appendFileSync } from 'node:fs';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { buildFirefox } from './build.ts';

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
async function until<T>(check: () => T | Promise<T>, what: string): Promise<NonNullable<T>> {
  for (let i = 0; i < 150; i++) {
    const value = await Promise.resolve(check()).catch(() => undefined);
    if (value) return value;
    await sleep(100);
  }
  throw new Error('Timed out: ' + what);
}

const tmp = mkdtempSync(join(tmpdir(), 'unvisit-ff-'));
const extension = buildFirefox(join(tmp, 'extension'));
// Test-only additions: a test cannot click the toolbar icon, so visiting #open does it.
const manifest = JSON.parse(readFileSync(join(extension, 'manifest.json'), 'utf8'));
manifest.permissions.push('tabs');
manifest.host_permissions = ['<all_urls>'];
// Firefox upgrades http requests from MV3 extension pages by default, which would break the report to the test server.
manifest.content_security_policy = { extension_pages: "script-src 'self'" };
writeFileSync(join(extension, 'manifest.json'), JSON.stringify(manifest));
appendFileSync(join(extension, 'background.js'), `
chrome.tabs.onUpdated.addListener((id, change, tab) => {
  if (change.status === 'complete' && tab.url.endsWith('#open') && !globalThis.opened) {
    globalThis.opened = true;
    // In the background, so the popup sees the site as the active tab.
    chrome.tabs.create({ url: 'popup.html', active: false });
  }
});
`);
// Clicks the button twice in the popup and reports what it saw to the test server.
appendFileSync(join(extension, 'popup.js'), `
const report = (value) => fetch('http://127.0.0.1:' + PORT + '/report', { method: 'POST', mode: 'no-cors', body: JSON.stringify(value) });
const wait = () => new Promise((r) => setTimeout(r, 100));
(async () => {
  for (let i = 0; i < 100 && button.disabled; i++) await wait();
  await report({ step: 'ready', site: document.getElementById('site').textContent, disabled: button.disabled });
  button.click();
  button.click();
  for (let i = 0; i < 150 && button.disabled; i++) await wait();
  await report({ step: 'done', text: statusLine.textContent, className: statusLine.className });
})();
`);

const reports: { step: string; site?: string; disabled?: boolean; text?: string; className?: string }[] = [];
const server = createServer((request, response) => {
  if (request.method !== 'POST') return response.end('<title>site</title>ok');
  let body = '';
  request.on('data', (chunk) => (body += chunk));
  request.on('end', () => { reports.push(JSON.parse(body)); response.end(); });
}).listen(0);
const { port } = server.address() as AddressInfo;
appendFileSync(join(extension, 'popup.js'), `var PORT = ${port};\n`);

const hosts = 'site.test,app.site.test,other.test';
const profile = mkdtempSync(join(tmp, 'profile-'));
writeFileSync(join(profile, 'user.js'), Object.entries({
  'network.dns.localDomains': hosts,
  'dom.securecontext.allowlist': hosts,
  'dom.security.https_first': false,
}).map(([key, value]) => `user_pref("${key}", ${JSON.stringify(value)});`).join('\n'));
const bidiPort = 9300 + Math.floor(Math.random() * 500);
const firefox = spawn(process.env.FIREFOX ?? 'C:/Program Files/Mozilla Firefox/firefox.exe',
  ['--headless', '--no-remote', '--profile', profile, `--remote-debugging-port=${bidiPort}`],
  { stdio: 'ignore' });

let socket: WebSocket | undefined;
try {
  socket = await until(() => new Promise<WebSocket>((done, fail) => {
    const ws = new WebSocket(`ws://127.0.0.1:${bidiPort}/session`);
    ws.onopen = () => done(ws);
    ws.onerror = fail;
  }), 'Firefox start');
  let id = 0;
  const pending = new Map<number, (message: any) => void>();
  socket!.onmessage = ({ data }) => {
    const message = JSON.parse(data);
    pending.get(message.id)?.(message);
  };
  const send = (method: string, params = {}) => new Promise<any>((done, fail) => {
    pending.set(++id, (m) => (m.type === 'error' ? fail(new Error(`${method}: ${m.message}`)) : done(m.result)));
    socket!.send(JSON.stringify({ id, method, params }));
  });
  await send('session.new', { capabilities: {} });
  await send('webExtension.install', { extensionData: { type: 'path', path: resolve(extension) } });

  let siteContext = '';
  const open = async (url: string) => {
    const { context } = await send('browsingContext.create', { type: 'tab' });
    await send('browsingContext.navigate', { context, url, wait: 'complete' });
    siteContext = context;
    return async (expression: string): Promise<any> => {
      const { result, type, exceptionDetails } = await send('script.evaluate',
        { expression, target: { context }, awaitPromise: true });
      if (type === 'exception') throw new Error(exceptionDetails.text);
      return result.value;
    };
  };
  const fill = `(async () => {
    document.cookie = 'k=1; max-age=999';
    localStorage.k = 1;
    sessionStorage.k = 1;
    try { await (await caches.open('c')).put('/x', new Response('x')); } catch {}
    await new Promise((r) => { indexedDB.open('d').onsuccess = (e) => { e.target.result.close(); r(); }; });
  })()`;
  const read = `(async () => JSON.stringify([document.cookie, localStorage.k ?? '', sessionStorage.k ?? '', await caches.keys().then((k) => k.join(), () => ''), (await indexedDB.databases()).map((d) => d.name).join()]))()`;

  const control = await open(`http://other.test:${port}/`);
  await control(fill);
  // A subdomain visited earlier, no longer open: only its history entry tells it exists.
  const sub = await open(`http://app.site.test:${port}/`);
  await sub(fill);
  await sleep(1500);
  await send('browsingContext.close', { context: siteContext! });
  await sleep(1500);
  const site = await open(`http://site.test:${port}/`);
  await site(fill);
  await send('browsingContext.activate', { context: siteContext });
  await site(`location.hash = 'open'`).catch(() => {});

  const ready = await until(async () => reports.find((r) => r.step === 'ready'), 'popup ready');
  assert.deepStrictEqual([ready.site, ready.disabled], ['site.test', false], JSON.stringify(ready));
  const done = await until(async () => reports.find((r) => r.step !== 'ready'), 'clearing');
  assert.deepStrictEqual([done.step, done.className], ['done', ''], JSON.stringify(done));

  const wiped = '["","","","",""]';
  assert.strictEqual(await site(read), wiped, 'site not wiped');
  const later = await open(`http://app.site.test:${port}/`);
  const sublater = JSON.parse(await later(read));
  // Firefox limit: browsingData leaves the localStorage and IndexedDB of closed origins, only their cookies go.
  assert.strictEqual(sublater[0], '', 'subdomain cookie kept: ' + JSON.stringify(sublater));
  console.log('subdomain after clearing [cookie, local, session, caches, indexedDB]:', JSON.stringify(sublater));
  assert.strictEqual(await control(read), '["k=1","1","1","","d"]', 'other site touched');
  console.log('E2E Firefox OK');
} catch (error) {
  console.log('reports:', JSON.stringify(reports));
  throw error;
} finally {
  socket?.close();
  const exited = new Promise((r) => firefox.once('exit', r));
  firefox.kill();
  await exited;
  server.close();
  await sleep(1000);
  rmSync(tmp, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 });
}
