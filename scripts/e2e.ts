// Loads the real extension in Chromium and checks that only the visited site gets wiped.
import assert from 'node:assert';
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium } from './browser.ts';
import { buildChrome } from './build.ts';

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
async function until<T>(check: () => T | Promise<T>, what: string): Promise<NonNullable<T>> {
  for (let i = 0; i < 100; i++) {
    const value = await check();
    if (value) return value;
    await sleep(100);
  }
  throw new Error('Timed out: ' + what);
}

const tmp = mkdtempSync(join(tmpdir(), 'unvisit-e2e-'));
const extension = buildChrome(join(tmp, 'extension'));
// Test-only additions: a test cannot click the toolbar icon, which is what grants activeTab.
const manifest = JSON.parse(readFileSync(join(extension, 'manifest.json'), 'utf8'));
manifest.permissions.push('tabs');
manifest.host_permissions = ['<all_urls>'];
writeFileSync(join(extension, 'manifest.json'), JSON.stringify(manifest));

const server = createServer((_, res) => res.end('<title>site</title>ok')).listen(0);
const { port } = server.address() as AddressInfo;
const target = `http://localhost:${port}/`;
const other = `http://127.0.0.1:${port}/`;

const profile = join(tmp, 'profile');
const browser = spawn(chromium(), [
  '--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`,
  `--load-extension=${extension}`, `--disable-extensions-except=${extension}`, '--no-first-run', 'about:blank',
], { stdio: 'ignore' });

let socket: WebSocket | undefined;
try {
  const portFile = join(profile, 'DevToolsActivePort');
  await until(() => existsSync(portFile) && readFileSync(portFile, 'utf8').includes('\n'), 'browser start');
  const [debugPort, path] = readFileSync(portFile, 'utf8').split('\n');
  socket = new WebSocket(`ws://127.0.0.1:${debugPort}${path}`);
  await new Promise((r) => (socket!.onopen = r));

  let id = 0;
  const pending = new Map<number, (message: any) => void>();
  socket!.onmessage = ({ data }) => {
    const message = JSON.parse(data);
    pending.get(message.id)?.(message);
  };
  const send = (method: string, params?: object, sessionId?: string) => new Promise<any>((resolve, reject) => {
    pending.set(++id, (m) => (m.error ? reject(new Error(m.error.message)) : resolve(m.result)));
    socket!.send(JSON.stringify({ id, method, params, sessionId }));
  });
  const open = async (url: string, background = false) => {
    const { targetId } = await send('Target.createTarget', { url, background });
    const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
    const evaluate = async (expression: string): Promise<any> => {
      const { result, exceptionDetails } = await send('Runtime.evaluate',
        { expression, awaitPromise: true, returnByValue: true }, sessionId);
      if (exceptionDetails) throw new Error(exceptionDetails.exception?.description);
      return result.value;
    };
    await until(() => evaluate(`location.href === ${JSON.stringify(url)} && document.readyState === 'complete'`), url);
    return { targetId, evaluate };
  };

  type Target = { targetId: string; type: string; url: string };
  const targets = async (): Promise<Target[]> => (await send('Target.getTargets')).targetInfos;
  const worker = await until(async () => (await targets())
    .find((t) => t.url.endsWith('/background.js')), 'extension load');
  const fill = `(async () => {
    document.cookie = 'k=1; max-age=999';
    localStorage.k = 1;
    sessionStorage.k = 1;
    await (await caches.open('c')).put('/x', new Response('x'));
  })()`;
  const read = `(async () => [document.cookie, localStorage.k ?? '', sessionStorage.k ?? '', (await caches.keys()).join()])()`;

  const control = await open(other);
  await control.evaluate(fill);
  const site = await open(target);
  await site.evaluate(fill);
  await send('Target.activateTarget', { targetId: site.targetId });

  const attach = async (targetId: string) => {
    const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
    return async (expression: string): Promise<any> => {
      const { result, exceptionDetails } = await send('Runtime.evaluate',
        { expression, awaitPromise: true, returnByValue: true }, sessionId);
      if (exceptionDetails) throw new Error(exceptionDetails.exception?.description);
      return result.value;
    };
  };
  const background = await attach(worker.targetId);
  const extensionUrl = worker.url.replace('background.js', '');
  const frames = async () => (await targets())
    .filter((t) => t.type === 'iframe' && t.url.startsWith(extensionUrl + 'popup.html#'));
  const panelFrame = async (not?: string) => {
    const frame = await until(async () => (await frames()).find((f) => f.targetId !== not), 'panel');
    const evaluate = await attach(frame.targetId);
    await until(() => evaluate(`document.getElementById('clear')?.disabled === false`), 'panel ready');
    return { ...frame, evaluate };
  };

  // What a click on the toolbar icon does.
  await background(`chrome.tabs.query({ url: '${target.replace(/:\d+/, '')}*' }).then(([tab]) => openPanel(tab))`);
  const popup = await panelFrame();
  assert.strictEqual(await popup.evaluate(`document.getElementById('site').textContent`), 'localhost');
  await until(() => popup.evaluate(`document.getElementById('cookieCount').textContent === '1'`), 'cookie count');

  await popup.evaluate(`document.getElementById('clear').click()`);
  assert.strictEqual((await site.evaluate(read))[0], 'k=1', 'first click must not delete');
  await popup.evaluate(`document.getElementById('clear').click()`).catch(() => {});

  // The right-click menu exists (a test cannot click it).
  await background(`new Promise((done, fail) => chrome.contextMenus.update('clear', {}, () => chrome.runtime.lastError ? fail(new Error(chrome.runtime.lastError.message)) : done(true)))`);

  // The reload removes the panel, a new one comes back to confirm.
  const after = await panelFrame(popup.targetId);
  await until(() => after.evaluate(`document.getElementById('status').textContent !== ''`), 'done message');
  assert.strictEqual(await after.evaluate(`document.getElementById('status').className`), '');

  assert.strictEqual(await site.evaluate(`performance.getEntriesByType('navigation')[0].type`), 'reload', 'tab not reloaded');
  assert.deepStrictEqual(await site.evaluate(read), ['', '', '', ''], 'site not wiped');
  assert.deepStrictEqual(await control.evaluate(read), ['k=1', '1', '1', 'c'], 'other site touched');
  const left = await background(`chrome.history.search({ text: '', startTime: 0 }).then((p) => p.map((i) => i.url))`);
  assert(!left.includes(target), 'history kept');
  assert(left.includes(other), 'other history removed');
  // A website framing the page on its own gets nothing.
  await control.evaluate(`document.body.append(Object.assign(document.createElement('iframe'), { src: '${extensionUrl}popup.html#guess' }))`);
  const stolen = await until(async () => (await frames()).find((f) => f.url.endsWith('#guess')), 'foreign frame');
  const foreign = await attach(stolen.targetId);
  await until(() => foreign(`document.body !== null && document.body.childElementCount === 0`), 'foreign frame emptied');
  console.log('E2E OK');
} finally {
  socket?.close();
  const exited = new Promise((r) => browser.once('exit', r));
  browser.kill();
  await exited;
  server.close();
  rmSync(tmp, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
}
