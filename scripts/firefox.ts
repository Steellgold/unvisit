// What differs in the Firefox build. Firefox cannot delete the HTTP cache of a single site.
export const overrides = {
  en: {
    description: 'Wipe the cookies, site data and history of a single site, in two clicks.',
    cookiesHint: 'Signs you out of this site',
    storageHint: 'Of the open page. Other subdomains may keep theirs',
    cacheHint: 'Reloads the page without it (Firefox cannot delete it per site)',
  },
  fr: {
    description: 'Efface les cookies, les données et l’historique d’un seul site, en deux clics.',
    cookiesHint: 'Vous déconnecte de ce site',
    storageHint: 'De la page ouverte. D’autres sous-domaines peuvent garder les leurs',
    cacheHint: 'Recharge la page sans lui (Firefox ne peut pas le supprimer par site)',
  },
};

export type Lang = keyof typeof overrides;

export function firefoxMessages(lang: Lang, messages: Record<string, { message: string }>) {
  for (const [key, message] of Object.entries(overrides[lang])) messages[key] = { message };
  return messages;
}

export function firefoxManifest(manifest: Record<string, any>) {
  // Firefox popups already have rounded corners, and a framed extension page only gets storage and runtime there:
  // the regular popup replaces the in-page panel.
  const { minimum_chrome_version, web_accessible_resources, ...rest } = manifest;
  return {
    ...rest,
    action: { ...rest.action, default_popup: 'popup.html' },
    background: { scripts: ['shared.js', 'background.js'] },
    browser_specific_settings: {
      // The id is permanent once the add-on is submitted.
      gecko: { id: 'unvisit@unvisit.addon', strict_min_version: '140.0', data_collection_permissions: { required: ['none'] } },
    },
  };
}
