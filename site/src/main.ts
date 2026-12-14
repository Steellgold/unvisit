import './style.css';
import { STORE, text, type Lang } from './content';
import { demo, messages } from './demo';

// The saved choice first, then the browser language.
const saved = localStorage.getItem('lang');
const lang: Lang = saved === 'en' || saved === 'fr' ? saved : navigator.language.startsWith('fr') ? 'fr' : 'en';
const t = text[lang];

const svg = (path: string, name = '') =>
  `<svg class="${name}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${path}"/></svg>`;
const chevron = svg('m6 9 6 6 6-6', 'chevron');
const check = svg('M20 6 9 17l-5-5');

// The install buttons wear the icon of the visitor's browser.
const logo = (name: string) => `<img src="/${name}.png" alt="">`;
const current = navigator.userAgent.includes('Firefox') ? 'firefox' : 'chrome';

const getMenu = (style = '') => `<details class="menu">
  <summary class="button ${style}"><span class="browser">${logo(current)}</span>${t.get}${chevron}</summary>
  <div class="items">
    <a href="${STORE.chrome}">${logo('chrome')}Chrome</a>
    <span aria-disabled="true">${logo('firefox')}Firefox<small>${t.soon}</small></span>
  </div>
</details>`;

const brand = `<a class="brand" href="/"><img src="/icon.png" alt="">Unvisit</a>`;

function landing(): string {
  const m = messages[lang];
  const row = (name: string, on = true) => `<div class="row"><i class="${on ? 'on' : ''}">${on ? check : ''}</i>${name}</div>`;
  const visuals = [
    `<div class="toolbar"><span class="address">example.com</span><img src="/icon.png" alt=""></div><p class="keys"><kbd>Alt</kbd><kbd>Shift</kbd><kbd>E</kbd></p>`,
    `<div class="card">${row(m.cookies.message, false)}${row(m.storage.message)}${row(m.cache.message)}${row(m.history.message)}</div>`,
    `<div class="mock">${`<div class="row"><i class="on">${check}</i><span><s></s><s></s></span></div>`.repeat(3)}<div class="fake">${m.confirm.message}</div><p>${check}${m.done.message}</p></div>`,
  ];
  return `<section class="hero wrap">
    <p class="tagline">${t.tagline}</p>
    <h1>${t.h1}</h1>
    <p class="lead">${t.lead}</p>
    <div class="actions"><a class="button" href="#how">${t.more}</a>${getMenu('primary')}</div>
  </section>
  <section class="wrap">
    <div class="stage">
      <div class="window">
        <div class="bar"><b></b><b></b><b></b><span class="address">example.com</span><img src="/icon.png" alt=""></div>
        <div class="screen">
          <div class="skeleton" aria-hidden="true"><s></s><s></s><s></s><s></s></div>
          <iframe title="${m.title.message}"></iframe>
        </div>
      </div>
    </div>
    <p class="caption">${t.try}</p>
  </section>
  <div id="how">${t.steps.map(([title, body], i) => `<section class="step wrap">
    <div><p class="label">${t.step} ${i + 1}</p><h2>${title}</h2><p class="lead">${body}</p></div>
    <div class="visual${i === 2 ? ' hanging' : ''}" aria-hidden="true">${visuals[i]}</div>
  </section>`).join('')}</div>
  <section class="faq wrap" id="faq">
    <div><p class="label">FAQ</p><h2>${t.faqTitle}</h2></div>
    <div>${t.faq.map(([q, a]) => `<details><summary>${q}${chevron}</summary><p>${a}</p></details>`).join('')}</div>
  </section>
  <section class="end">
    <h2>${t.endTitle}</h2>
    <p class="lead">${t.endLead}</p>
    <div class="actions">${getMenu('primary')}</div>
  </section>`;
}

function privacy(): string {
  const [title, ...paragraphs] = t.policy;
  const updated = paragraphs.pop();
  return `<article class="wrap"><h1>${title}</h1><p class="tagline">${updated}</p>${paragraphs.map((p) => `<p>${p}</p>`).join('')}</article>`;
}

const isPrivacy = document.body.dataset.page === 'privacy';
document.documentElement.lang = lang;
document.title = isPrivacy ? `Unvisit: ${t.policy[0]}` : t.title;
document.querySelector('meta[name="description"]')?.setAttribute('content', t.lead);

document.body.innerHTML = `<header><div class="wrap">${brand}${getMenu()}</div></header>
<main>${isPrivacy ? privacy() : landing()}</main>
<footer><div class="wrap">
  <div class="columns">
    <div>
      ${brand}
      <p class="label">${t.language}</p>
      <details class="menu language up">
        <summary class="button">${t.name}${chevron}</summary>
        <div class="items">${(Object.keys(text) as Lang[]).map((l) =>
          `<a href="" data-lang="${l}" lang="${l}"${l === lang ? ' aria-current="true"' : ''}>${text[l].name}${l === lang ? check : ''}</a>`).join('')}</div>
      </details>
    </div>
    <nav><p class="label">${t.product}</p><a href="/#how">${t.more}</a><a href="/#faq">FAQ</a></nav>
    <nav><p class="label">${t.legal}</p><a href="/privacy">${t.privacy}</a></nav>
  </div>
  <p class="wordmark" aria-hidden="true">Unvisit</p>
</div></footer>`;

const frameElement = document.querySelector('iframe');
if (frameElement) frameElement.srcdoc = demo(lang);

// The content did not exist when the browser first looked for the anchor.
if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView();

// Menus close on outside click and Escape.
const menus = document.querySelectorAll<HTMLDetailsElement>('details.menu');
const close = (except?: Element | null) => menus.forEach((menu) => { if (menu !== except) menu.open = false; });
document.addEventListener('click', (event) => close((event.target as Element).closest('details.menu')));
document.addEventListener('keydown', (event) => { if (event.key === 'Escape') close(); });

// An explicit language choice wins over the browser language. The empty href reloads the page.
for (const link of document.querySelectorAll<HTMLAnchorElement>('[data-lang]')) {
  link.addEventListener('click', () => localStorage.setItem('lang', link.dataset.lang!));
}
