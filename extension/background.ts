// Chrome draws action popups with its own square window. To get rounded corners the popup page is shown
// in a frame inside the visited page. The reload lives here because it destroys that frame.
declare function importScripts(url: string): void;
// Firefox loads shared.js from the manifest, a Chrome service worker has to import it.
if (typeof importScripts === 'function') importScripts('shared.js');

// One-time keys of the panels being opened, so a website cannot frame popup.html by itself.
const panels = new Map<string, { tabId: number; done: boolean }>();
type Panel = HTMLElement & { close(): void };

// Runs in the page. Calling it again closes the panel.
function togglePanel(src: string) {
  const existing = document.getElementById('unvisit-panel') as Panel | null;
  if (existing) return existing.close();

  const host = document.createElement('div') as unknown as Panel;
  host.id = 'unvisit-panel';
  host.style.cssText = 'all: initial; position: fixed; top: 10px; right: 10px; z-index: 2147483647;';
  const frame = document.createElement('iframe');
  frame.src = src;
  frame.style.cssText = 'display: block; width: 320px; height: 420px; max-height: calc(100vh - 20px); border: 0;'
    + 'border-radius: 20px; box-shadow: 0 0 0 1px rgb(0 0 0 / 0.1), 0 18px 50px rgb(0 0 0 / 0.25); color-scheme: light;';
  host.attachShadow({ mode: 'closed' }).append(frame);

  const onMessage = (event: MessageEvent) => {
    if (event.source !== frame.contentWindow) return;
    if (event.data?.height) frame.style.height = event.data.height + 'px';
    if (event.data?.close) host.close();
  };
  const onDown = (event: Event) => event.target !== host && host.close();
  const onKey = (event: KeyboardEvent) => event.key === 'Escape' && host.close();
  host.close = () => {
    removeEventListener('message', onMessage);
    removeEventListener('mousedown', onDown, true);
    removeEventListener('keydown', onKey, true);
    host.remove();
  };
  addEventListener('message', onMessage);
  addEventListener('mousedown', onDown, true);
  addEventListener('keydown', onKey, true);
  document.documentElement.append(host);
}

async function openPanel(tab: { id?: number }, done = false) {
  const key = crypto.randomUUID();
  panels.set(key, { tabId: tab.id!, done });
  await chrome.scripting.executeScript({
    target: { tabId: tab.id! },
    func: togglePanel,
    args: [chrome.runtime.getURL('popup.html') + '#' + key],
  });
}

const show = (tab: chrome.tabs.Tab) => openPanel(tab).catch(async () => {
  // Browser pages and error pages refuse injection: fall back to the regular popup for this tab.
  await chrome.action.setPopup({ tabId: tab.id, popup: 'popup.html' });
  await chrome.action.openPopup?.().catch(() => {});
});

chrome.action.onClicked.addListener(show);

chrome.runtime.onInstalled.addListener(() => chrome.contextMenus.removeAll(() => chrome.contextMenus.create({
  id: 'clear',
  title: chrome.i18n.getMessage('title'),
  contexts: ['page'],
  documentUrlPatterns: ['http://*/*', 'https://*/*'],
})));

// The menu only opens Unvisit: nothing is deleted without the two clicks in it.
chrome.contextMenus.onClicked.addListener((_, tab) => {
  // Firefox has no in-page panel: its regular popup opens instead.
  if (isFirefox) return void chrome.action.openPopup();
  if (tab) show(tab);
});

// Resolves once the tab has finished loading again, or after 10 s for a page that never does.
const reload = (tabId: number, bypassCache: boolean) => new Promise<void>((resolve, reject) => {
  const done = () => {
    chrome.tabs.onUpdated.removeListener(listener);
    clearTimeout(timer);
    resolve();
  };
  const listener = (id: number, change: { status?: string }) => id === tabId && change.status === 'complete' && done();
  const timer = setTimeout(done, 10000);
  chrome.tabs.onUpdated.addListener(listener);
  chrome.tabs.reload(tabId, { bypassCache }).catch(reject);
});

type Finish = { tabId: number; domain: string; history: boolean; bypassCache: boolean };
async function finish({ tabId, domain, history, bypassCache }: Finish, framed: boolean) {
  await reload(tabId, bypassCache);
  // The reload puts the page back in the history: delete it once more.
  if (history) await deletePages(await findPages(domain));
  if (!framed) return;
  // The frame went away with the old page: open it again to say it worked.
  await openPanel({ id: tabId }, true).catch(async () => {
    await chrome.action.setBadgeText({ tabId, text: '✓' });
  });
}

chrome.runtime.onMessage.addListener((message, sender, reply) => {
  if (message.type === 'check') {
    const panel = panels.get(message.key);
    panels.delete(message.key);
    reply({ ok: panel?.tabId === sender.tab?.id, done: panel?.done });
  } else if (message.type === 'finish') {
    finish(message, message.framed).then(() => reply({}), (error) => reply({ error: error.message }));
    return true;
  }
});
