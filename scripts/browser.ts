// Finds the Playwright Chromium: branded Chrome no longer accepts --load-extension.
import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

export function chromium(): string {
  if (process.env.CHROMIUM) return process.env.CHROMIUM;
  const root = join(process.env.LOCALAPPDATA ?? '', 'ms-playwright');
  for (const dir of existsSync(root) ? readdirSync(root).filter((d) => d.startsWith('chromium-')) : []) {
    const exe = join(root, dir, 'chrome-win64', 'chrome.exe');
    if (existsSync(exe)) return exe;
  }
  throw new Error('Chromium not found. Set the CHROMIUM environment variable to its path.');
}

// Screenshots use the headless shell: it exits once the image is written, the full browser may not.
export function headlessShell() {
  return chromium().replace(/chromium-(\d+)[\\/]chrome-win64[\\/]chrome\.exe$/,
    'chromium_headless_shell-$1/chrome-headless-shell-win64/chrome-headless-shell.exe');
}
