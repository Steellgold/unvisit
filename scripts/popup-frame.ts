// Turns the popup sources into one standalone page fed by a fake browser API. No Node API: the website uses it too.
export type Sources = { html: string; css: string; shared: string; script: string };
export type Messages = Record<string, { message: string }>;

export function frame({ html, css, shared, script }: Sources, messages: Messages, lang: string): string {
  // What the real chrome.i18n also gives: the text direction, and a dash in the language code.
  const code = lang.replace('_', '-');
  const m = { ...messages, '@@bidi_dir': { message: /^(ar|fa|he)\b/.test(code) ? 'rtl' : 'ltr' } };
  const stub = `<style>body { min-height: 100vh; }</style>
  <script>
    const m = ${JSON.stringify(m)};
    let pages = Array.from({ length: 42 }, (_, i) => ({ url: 'https://example.com/' + i }));
    window.chrome = {
      i18n: { getMessage: (k, a = []) => (m[k]?.message ?? '').replace('$1', a[0]), getUILanguage: () => '${code}' },
      tabs: { query: async () => [{ id: 1, url: 'https://www.example.com/' }] },
      storage: { local: { get: async () => ({}), set: async () => {} } },
      runtime: {
        sendMessage: async ({ type }) => {
          if (type === 'check') return { ok: true };
          await new Promise((resolve) => setTimeout(resolve, 700));
          return {};
        },
      },
      history: {
        search: async () => pages,
        deleteUrl: async ({ url }) => { pages = pages.filter((p) => p.url !== url); },
      },
      scripting: { executeScript: async () => {} },
      permissions: { contains: async () => true },
      cookies: { getAll: async () => Array(12) },
      browsingData: { remove: async () => {} },
    };
  </script>`;
  return html
    .replace('popup.css">', () => `popup.css"><style>${css}</style>`)
    .replace('<link rel="stylesheet" href="popup.css">', '')
    .replace('<script src="shared.js"></script>', () => `${stub}<script>${shared}</script>`)
    .replace('<script src="popup.js"></script>', () => `<script>${script}</script>`);
}
