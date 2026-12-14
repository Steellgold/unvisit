// Every string of the website. One page per topic, the language is picked in the browser.

// Firefox shows as "soon" in the menu until its listing is published.
export const STORE = { chrome: 'https://chromewebstore.google.com/detail/unvisit-clear-one-site%E2%80%99s/lfgolfkfpiggehoopcaohdjcacgndgcm' };

export const text = {
  en: {
    name: 'English', title: 'Unvisit: forget one site',
    get: 'Get extension', soon: 'Soon', more: 'Learn more', tagline: 'No tracking. No account. Free forever.',
    h1: 'Forget one site. Keep the rest.', lead: 'Unvisit wipes the cookies, cache, storage and history of the site you are on, and leaves everything else alone.',
    try: 'Try it: this is the real popup, on a pretend site.',
    step: 'Step', steps: [
      ['Open the site, then Unvisit.', 'Click the icon in your toolbar, or press Alt+Shift+E. The site of the current tab is already selected.'],
      ['Choose what goes.', 'Cookies, site data, cache, history. Untick what you want to keep: your choice is remembered for that site.'],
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
      'The extension reads the address of the current tab and your browsing history, only to delete the data of that site. This happens inside your browser. Your checkbox choices for each site, and when and how often you cleared it (without its address in readable form), are saved on your device. If you ask for the cookie count of a site, you grant access to that site and its cookies are counted on your device.',
      'The popup and this website load their font from Google Fonts. Google receives your IP address and browser details with that request, never the site you are clearing.',
      'Unvisit’s use of information received from Chrome APIs adheres to the Chrome Web Store User Data Policy, including the Limited Use requirements. Your browsing history is never transmitted, sold or shared.',
      'This website keeps your language choice in your browser.', 'Last updated: December 14, 2026'],
  },
  fr: {
    name: 'Français', title: 'Unvisit : oubliez un site',
    get: 'Installer l’extension', soon: 'Bientôt', more: 'En savoir plus', tagline: 'Sans suivi. Sans compte. Gratuit pour toujours.',
    h1: 'Oubliez un site. Gardez le reste.', lead: 'Unvisit efface les cookies, le cache, le stockage et l’historique du site où vous êtes, et ne touche à rien d’autre.',
    try: 'Essayez : c’est la vraie popup, sur un site fictif.',
    step: 'Étape', steps: [
      ['Ouvrez le site, puis Unvisit.', 'Cliquez sur l’icône dans la barre d’outils, ou faites Alt+Shift+E. Le site de l’onglet actif est déjà sélectionné.'],
      ['Choisissez quoi effacer.', 'Cookies, données du site, cache, historique. Décochez ce que vous gardez : le choix est mémorisé pour ce site.'],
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
      'L’extension lit l’adresse de l’onglet actif et votre historique, uniquement pour supprimer les données de ce site. Tout se passe dans votre navigateur. Vos cases cochées pour chaque site, ainsi que la date et le nombre de ses effacements (sans son adresse en clair), sont mémorisés sur votre appareil. Si vous demandez le nombre de cookies d’un site, vous autorisez l’accès à ce site et ses cookies sont comptés sur votre appareil.',
      'La popup et ce site chargent leur police depuis Google Fonts. Google reçoit alors votre adresse IP et des informations sur le navigateur, jamais le site que vous effacez.',
      'L’utilisation par Unvisit des informations reçues des API Chrome respecte le règlement du Chrome Web Store sur les données utilisateur, y compris les exigences d’utilisation limitée. Votre historique n’est jamais transmis, vendu ni partagé.',
      'Ce site garde votre choix de langue dans votre navigateur.', 'Dernière mise à jour : 14 décembre 2026'],
  },
};

export type Lang = keyof typeof text;
