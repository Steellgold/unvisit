// The live popup demo, built from the extension sources so it never drifts from them.
import { frame } from '../../scripts/popup-frame.mjs';
import html from '../../extension/popup.html?raw';
import css from '../../extension/popup.css?raw';
import shared from '../../extension/shared.js?raw';
import script from '../../extension/popup.js?raw';
import en from '../../extension/_locales/en/messages.json';
import fr from '../../extension/_locales/fr/messages.json';
import type { Lang } from './content';

export const messages = { en, fr };

export const demo = (lang: Lang): string => frame({ html, css, shared, script }, messages[lang], lang);
