// What differs in the Firefox build. Firefox cannot delete the HTTP cache of a single site.
import translations from './firefox-messages.json' with { type: 'json' };

export const overrides: Record<string, Record<string, string>> = translations;
// The languages of the store screenshots.
export type Lang = 'en' | 'fr';

export function firefoxMessages(lang: string, messages: Record<string, { message: string }>) {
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
