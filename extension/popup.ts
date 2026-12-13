const form = document.getElementById('form') as HTMLFormElement;
const button = document.getElementById('clear') as HTMLButtonElement;
const statusLine = document.getElementById('status')!;
const inputs = [...form.querySelectorAll('input')] as HTMLInputElement[];
const t = (key: string, ...args: unknown[]) => chrome.i18n.getMessage(key, args.map(String));
let tab: chrome.tabs.Tab, domain: string, armed = false;
// Framed in the page as a rounded panel, or opened as a regular popup.
const framed = window !== window.top;

// Deletion cannot be undone: the first click arms the button, the second one deletes.
const arm = (value: boolean) => {
  armed = value;
  button.classList.toggle('confirm', value);
  button.textContent = t(value ? 'confirm' : 'clear');
};

async function clear(wanted: Record<string, boolean>) {
  // History is read first: it is also the list of subdomains and ports to wipe.
  const pages = await findPages(domain);
  const isIp = /^[\d.]+$|^\[/.test(domain);
  const hosts = isIp ? [domain] : [domain, 'www.' + domain];
  const origins = [...new Set([
    new URL(tab.url!).origin,
    ...hosts.flatMap((host) => ['https://' + host, 'http://' + host]),
    ...pages.map((page) => new URL(page.url!).origin),
  ])];

  // sessionStorage lives in the tab, browsingData cannot reach it.
  if (wanted.storage) {
    await chrome.scripting.executeScript({
      target: { tabId: tab.id! },
      func: async (firefox: boolean) => {
        sessionStorage.clear();
        // The open page holds its localStorage in memory: Firefox does not drop it through browsingData.
        localStorage.clear();
        if (!firefox) return;
        // Firefox: browsingData has no Cache Storage and misses the IndexedDB of the open page.
        // Plain http pages have no usable Cache Storage: that must not stop the rest.
        await (async () => Promise.all((await caches.keys()).map((key) => caches.delete(key))))().catch(() => {});
        for (const { name } of await indexedDB.databases()) {
          await new Promise((resolve) => {
            const request = indexedDB.deleteDatabase(name!);
            request.onsuccess = request.onerror = request.onblocked = resolve;
          });
        }
      },
      args: [isFirefox],
    }).catch(() => {}); // error pages refuse injection
  }

  const storage = { localStorage: true, indexedDB: true, serviceWorkers: true };
  // Firefox filters by hostname, has no per-site cache (the tab is reloaded without it instead) and rejects unknown types.
  const types = {
    ...(wanted.cookies && { cookies: true }),
    ...(wanted.storage && storage),
    ...(wanted.storage && !isFirefox && { cacheStorage: true, fileSystems: true, webSQL: true }),
    ...(wanted.cache && !isFirefox && { cache: true }),
  };
  const filter = isFirefox ? { hostnames: [...new Set(origins.map((origin) => new URL(origin).hostname))] } : { origins };
  if (Object.keys(types).length) await chrome.browsingData.remove(filter as chrome.browsingData.RemovalOptions, types);

  if (wanted.history) await deletePages(pages);
}

form.addEventListener('change', () => {
  chrome.storage.local.set({ unchecked: inputs.filter((i) => !i.checked).map((i) => i.name) });
  arm(false);
  button.disabled = !domain || !inputs.some((i) => i.checked);
});

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (!armed) return arm(true);

  const wanted = Object.fromEntries(inputs.map((i) => [i.name, i.checked]));
  arm(false);
  button.disabled = true;
  statusLine.className = '';
  statusLine.textContent = t('working');
  try {
    await clear(wanted);
    const reply = await chrome.runtime.sendMessage({ type: 'finish', tabId: tab.id, domain, history: wanted.history, bypassCache: wanted.cache, framed });
    if (reply.error) throw new Error(reply.error);
    statusLine.textContent = t('done');
    if (wanted.history) document.getElementById('count')!.textContent = t('historyHint', 0);
  } catch (error) {
    statusLine.className = 'error';
    statusLine.textContent = t('failed', (error as Error).message);
  }
  button.disabled = false;
});

async function init() {
  let done = false;
  if (framed) {
    const panel = await chrome.runtime.sendMessage({ type: 'check', key: location.hash.slice(1) });
    // Not opened by the extension: a website is framing this page, show nothing.
    if (!panel?.ok) return document.body.replaceChildren();
    done = panel.done;
    new ResizeObserver(() => parent.postMessage({ height: document.body.offsetHeight }, '*')).observe(document.body);
    addEventListener('keydown', (event) => event.key === 'Escape' && parent.postMessage({ close: true }, '*'));
  }

  document.documentElement.lang = chrome.i18n.getUILanguage();
  for (const element of document.querySelectorAll<HTMLElement>('[data-i18n]')) element.textContent = t(element.dataset.i18n!);
  if (done) statusLine.textContent = t('done');

  const { unchecked = [] } = await chrome.storage.local.get<{ unchecked?: string[] }>('unchecked');
  for (const input of inputs) input.checked = !unchecked.includes(input.name);

  const [active] = await chrome.tabs.query({ active: true, currentWindow: true });
  tab = active;
  const url = tab?.url ? new URL(tab.url) : null;
  if (!url || !/^https?:$/.test(url.protocol)) {
    document.getElementById('site')!.textContent = t('noSite');
    return;
  }
  domain = url.hostname.replace(/^www\./, '');
  document.getElementById('site')!.textContent = domain;
  button.disabled = !inputs.some((i) => i.checked);
  document.getElementById('count')!.textContent = t('historyHint', (await findPages(domain)).length);
}

init();
