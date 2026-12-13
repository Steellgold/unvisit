// Only Firefox has getBrowserInfo. Its `browser` namespace is the promise-based one.
const isFirefox = typeof globalThis.browser?.runtime?.getBrowserInfo === 'function';
if (isFirefox) globalThis.chrome = globalThis.browser;

// Used by the panel and the service worker: history entries of a site and its subdomains.
const findPages = async (domain) =>
  (await chrome.history.search({ text: domain, startTime: 0, maxResults: 1000000 })).filter(({ url }) => {
    const { protocol, hostname } = new URL(url);
    return /^https?:$/.test(protocol) && (hostname === domain || hostname.endsWith('.' + domain));
  });

const deletePages = (pages) => Promise.all(pages.map((page) => chrome.history.deleteUrl({ url: page.url })));
