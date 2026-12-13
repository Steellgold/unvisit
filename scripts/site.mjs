// Builds the website: one landing page and one privacy page per language, plus the live popup demo.
import { writeFileSync } from 'node:fs';
import { messages, popup } from './popup-demo.mjs';

// Fill these in once the extension is published.
const STORE = { chrome: '#', firefox: '#' };

const svg = (body, box = '0 0 24 24', attrs = 'fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"') =>
  `<svg viewBox="${box}" ${attrs} aria-hidden="true">${body}</svg>`;
const chevron = svg('<path d="m6 9 6 6 6-6"/>').replace('<svg', '<svg class="chevron"');
const check = svg('<path d="M20 6 9 17l-5-5"/>');

// Official logos, copied from the installed browsers.
const browsers = Object.fromEntries(['chrome', 'firefox'].map((name) =>
  [name, `<img src="${name}.png" alt="">`]));

const text = {
  en: {
    name: 'English', home: 'index.html', privacyPage: 'privacy.html', title: 'Unvisit: forget one site',
    get: 'Get extension', more: 'Learn more', tagline: 'No tracking. No account. Free forever.',
    h1: 'Forget one site. Keep the rest.', lead: 'Unvisit wipes the cookies, cache, storage and history of the site you are on, and leaves everything else alone.',
    try: 'Try it: this is the real popup, on a pretend site.',
    step: 'Step', steps: [
      ['Open the site, then Unvisit.', 'Click the icon in your toolbar, or press Alt+Shift+E. The site of the current tab is already selected.'],
      ['Choose what goes.', 'Cookies, site data, cache, history. Untick what you want to keep: your choice is remembered.'],
      ['Confirm. Done.', 'A second click deletes, then the tab reloads as if it was your first visit.'],
    ],
    faqTitle: 'Frequently asked questions.', faq: [
      ['Will I be signed out?', 'If you clear cookies, yes, from the whole domain. Clearing from mail.google.com signs you out of all of google.com. Untick Cookies to stay signed in.'],
      ['Can I undo it?', 'No. That is why the button asks you to confirm.'],
      ['Are downloads or saved passwords deleted?', 'No. Unvisit does not touch downloads, saved passwords or bookmarks.'],
      ['Is it the same on Firefox?', 'Almost. Firefox cannot delete the cache of a single site, so the page is reloaded without it, and other subdomains may keep their site data.'],
      ['Does it collect data?', 'No. Everything happens in your browser.'],
    ],
    endTitle: 'One site less to remember you.', endLead: 'Install Unvisit and clean a site in two clicks.',
    language: 'Language', product: 'Product', legal: 'Legal', privacy: 'Privacy',
    policy: ['Privacy policy', 'Unvisit does not collect, store on a server, sell or share any user data. It has no account, analytics or server.',
      'The extension reads the address of the current tab and your browsing history, only to delete the data of that site. This happens inside your browser. Your checkbox choices are saved on your device.',
      'The popup and this website load their font from Google Fonts. Google receives your IP address and browser details with that request, never the site you are clearing.',
      'Unvisit’s use of information received from Chrome APIs adheres to the Chrome Web Store User Data Policy, including the Limited Use requirements. Your browsing history is never transmitted, sold or shared.',
      'This website keeps your language choice in your browser.', 'Last updated: December 13, 2026'],
  },
  fr: {
    name: 'Français', home: 'fr.html', privacyPage: 'privacy-fr.html', title: 'Unvisit : oubliez un site',
    get: 'Installer l’extension', more: 'En savoir plus', tagline: 'Sans suivi. Sans compte. Gratuit pour toujours.',
    h1: 'Oubliez un site. Gardez le reste.', lead: 'Unvisit efface les cookies, le cache, le stockage et l’historique du site où vous êtes, et ne touche à rien d’autre.',
    try: 'Essayez : c’est la vraie popup, sur un site fictif.',
    step: 'Étape', steps: [
      ['Ouvrez le site, puis Unvisit.', 'Cliquez sur l’icône dans la barre d’outils, ou faites Alt+Shift+E. Le site de l’onglet actif est déjà sélectionné.'],
      ['Choisissez quoi effacer.', 'Cookies, données du site, cache, historique. Décochez ce que vous gardez : le choix est mémorisé.'],
      ['Confirmez. C’est fait.', 'Un second clic supprime, puis l’onglet se recharge comme à la première visite.'],
    ],
    faqTitle: 'Questions fréquentes.', faq: [
      ['Serai-je déconnecté ?', 'Si vous effacez les cookies, oui, de tout le domaine. Depuis mail.google.com, tout google.com est concerné. Décochez Cookies pour rester connecté.'],
      ['Puis-je annuler ?', 'Non. C’est pourquoi le bouton demande confirmation.'],
      ['Les téléchargements ou mots de passe sont-ils supprimés ?', 'Non. Unvisit ne touche ni aux téléchargements, ni aux mots de passe, ni aux favoris.'],
      ['Est-ce pareil sur Firefox ?', 'Presque. Firefox ne peut pas supprimer le cache d’un seul site : la page est donc rechargée sans lui, et d’autres sous-domaines peuvent garder leurs données.'],
      ['Des données sont-elles collectées ?', 'Non. Tout se passe dans votre navigateur.'],
    ],
    endTitle: 'Un site de moins qui se souvient de vous.', endLead: 'Installez Unvisit et nettoyez un site en deux clics.',
    language: 'Langue', product: 'Produit', legal: 'Légal', privacy: 'Confidentialité',
    policy: ['Politique de confidentialité', 'Unvisit ne collecte, ne stocke sur un serveur, ne vend et ne partage aucune donnée. Ni compte, ni statistiques, ni serveur.',
      'L’extension lit l’adresse de l’onglet actif et votre historique, uniquement pour supprimer les données de ce site. Tout se passe dans votre navigateur. Vos cases cochées sont mémorisées sur votre appareil.',
      'La popup et ce site chargent leur police depuis Google Fonts. Google reçoit alors votre adresse IP et des informations sur le navigateur, jamais le site que vous effacez.',
      'L’utilisation par Unvisit des informations reçues des API Chrome respecte le règlement du Chrome Web Store sur les données utilisateur, y compris les exigences d’utilisation limitée. Votre historique n’est jamais transmis, vendu ni partagé.',
      'Ce site garde votre choix de langue dans votre navigateur.', 'Dernière mise à jour : 13 décembre 2026'],
  },
};
const langs = Object.keys(text);

// Sends the visitor to their language: the saved choice first, then the browser language.
const redirect = (lang, pages) => `<script>
    const wanted = localStorage.getItem('lang') || (navigator.language.startsWith('fr') ? 'fr' : 'en');
    if (wanted !== '${lang}') location.replace(${JSON.stringify(pages)}[wanted] + location.hash);
  </script>`;

const getMenu = (t, style = '') => `<details class="menu">
      <summary class="button ${style}"><span class="browser">${browsers.chrome}</span>${t.get}${chevron}</summary>
      <div class="items">
        <a href="${STORE.chrome}">${browsers.chrome}Chrome</a>
        <a href="${STORE.firefox}">${browsers.firefox}Firefox</a>
      </div>
    </details>`;

function page(lang, key, title, main) {
  const t = text[lang];
  const pages = Object.fromEntries(langs.map((l) => [l, text[l][key]]));
  return `<!doctype html>
<html lang="${lang}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${title}</title>
  <meta name="description" content="${t.lead}">
  ${redirect(lang, pages)}
  <link rel="icon" href="icon.png">
  <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Google+Sans+Flex:wght@400;500&display=swap">
  <link rel="stylesheet" href="style.css">
</head>
<body>
  <header><div class="wrap">
    <a class="brand" href="${t.home}"><img src="icon.png" alt="">Unvisit</a>
    ${getMenu(t)}
  </div></header>
  <main>
${main}
  </main>
  <footer><div class="wrap">
    <div class="columns">
      <div>
        <a class="brand" href="${t.home}"><img src="icon.png" alt="">Unvisit</a>
        <p class="label">${t.language}</p>
        <details class="menu language up">
          <summary class="button">${t.name}${chevron}</summary>
          <div class="items">
            ${langs.map((l) => `<a href="${pages[l]}" data-lang="${l}" lang="${l}"${l === lang ? ' aria-current="true"' : ''}>${text[l].name}${l === lang ? check : ''}</a>`).join('\n            ')}
          </div>
        </details>
      </div>
      <nav><p class="label">${t.product}</p><a href="${t.home}#how">${t.more}</a><a href="${t.home}#faq">FAQ</a></nav>
      <nav><p class="label">${t.legal}</p><a href="${t.privacyPage}">${t.privacy}</a></nav>
    </div>
    <p class="wordmark" aria-hidden="true">Unvisit</p>
  </div></footer>
  <script src="site.js"></script>
</body>
</html>
`;
}

function landing(lang) {
  const t = text[lang];
  const m = Object.fromEntries(Object.entries(messages(lang)).map(([k, v]) => [k, v.message]));
  const row = (name, on = true) => `<div class="row"><i class="${on ? 'on' : ''}">${on ? check : ''}</i>${name}</div>`;
  const visuals = [
    `<div class="toolbar"><span class="address">example.com</span><img src="icon.png" alt=""></div><p class="keys"><kbd>Alt</kbd><kbd>Shift</kbd><kbd>E</kbd></p>`,
    `<div class="card">${row(m.cookies, false)}${row(m.storage)}${row(m.cache)}${row(m.history)}</div>`,
    `<div class="mock">${`<div class="row"><i class="on">${check}</i><span><s></s><s></s></span></div>`.repeat(3)}<div class="fake">${m.confirm}</div><p>${check}${m.done}</p></div>`,
  ];
  return page(lang, 'home', t.title, `    <section class="hero wrap">
      <p class="tagline">${t.tagline}</p>
      <h1>${t.h1}</h1>
      <p class="lead">${t.lead}</p>
      <div class="actions"><a class="button" href="#how">${t.more}</a>${getMenu(t, 'primary')}</div>
    </section>
    <section class="wrap">
      <div class="stage">
        <div class="window">
          <div class="bar"><b></b><b></b><b></b><span class="address">example.com</span><img src="icon.png" alt=""></div>
          <div class="screen">
            <div class="skeleton" aria-hidden="true"><s></s><s></s><s></s><s></s></div>
            <iframe src="demo-${lang}.html" title="${m.title}"></iframe>
          </div>
        </div>
      </div>
      <p class="caption">${t.try}</p>
    </section>
    <div id="how">
${t.steps.map(([title, body], i) => `      <section class="step wrap">
        <div><p class="label">${t.step} ${i + 1}</p><h2>${title}</h2><p class="lead">${body}</p></div>
        <div class="visual${i === 2 ? ' hanging' : ''}" aria-hidden="true">${visuals[i]}</div>
      </section>`).join('\n')}
    </div>
    <section class="faq wrap" id="faq">
      <div><p class="label">FAQ</p><h2>${t.faqTitle}</h2></div>
      <div>
${t.faq.map(([q, a]) => `        <details><summary>${q}${chevron}</summary><p>${a}</p></details>`).join('\n')}
      </div>
    </section>
    <section class="end">
      <h2>${t.endTitle}</h2>
      <p class="lead">${t.endLead}</p>
      <div class="actions">${getMenu(t, 'primary')}</div>
    </section>`);
}

function privacy(lang) {
  const [title, ...paragraphs] = text[lang].policy;
  const updated = paragraphs.pop();
  return page(lang, 'privacyPage', `Unvisit: ${title}`, `    <article class="wrap">
      <h1>${title}</h1>
      <p class="tagline">${updated}</p>
${paragraphs.map((p) => `      <p>${p}</p>`).join('\n')}
    </article>`);
}

for (const lang of langs) {
  writeFileSync(`site/${text[lang].home}`, landing(lang));
  writeFileSync(`site/${text[lang].privacyPage}`, privacy(lang));
  // The demo follows the page it sits in: transparent background, no font-size surprises.
  writeFileSync(`site/demo-${lang}.html`, popup(lang));
}
console.log('Site written.');
