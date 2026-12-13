// Only Firefox has getBrowserInfo. Its `browser` namespace is the promise-based one.
const isFirefox = typeof (globalThis as any).browser?.runtime?.getBrowserInfo === 'function';
if (isFirefox) (globalThis as any).chrome = (globalThis as any).browser;

// Used by the panel and the service worker: history entries of a site and its subdomains.
const findPages = async (domain: string) =>
  (await chrome.history.search({ text: domain, startTime: 0, maxResults: 1000000 })).filter(({ url }) => {
    const { protocol, hostname } = new URL(url!);
    return /^https?:$/.test(protocol) && (hostname === domain || hostname.endsWith('.' + domain));
  });

const deletePages = (pages: chrome.history.HistoryItem[]) => Promise.all(pages.map((page) => chrome.history.deleteUrl({ url: page.url! })));
