// Builds build/chrome and build/firefox; with --zip, also the store packages.
import { execFileSync } from 'node:child_process';
import { cpSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { firefoxManifest, firefoxMessages, overrides, type Lang } from './firefox.ts';

const read = (file: string) => JSON.parse(readFileSync(file, 'utf8'));
const write = (file: string, value: unknown) => writeFileSync(file, JSON.stringify(value, null, 2) + '\n');

// The static files are copied, the TypeScript is compiled next to them.
export function buildChrome(target = 'build/chrome') {
  rmSync(target, { recursive: true, force: true });
  cpSync('extension', target, { recursive: true, filter: (file) => !file.endsWith('.ts') && !file.endsWith('tsconfig.json') });
  execFileSync(process.execPath, ['node_modules/typescript/bin/tsc', '-p', 'extension', '--outDir', resolve(target)], { stdio: 'inherit' });
  return target;
}

export function buildFirefox(target = 'build/firefox') {
  buildChrome(target);
  write(join(target, 'manifest.json'), firefoxManifest(read('extension/manifest.json')));
  for (const lang of Object.keys(overrides) as Lang[]) {
    const file = join(target, `_locales/${lang}/messages.json`);
    write(file, firefoxMessages(lang, read(file)));
  }
  return target;
}

// Windows tar, not Compress-Archive: the latter writes backslashes, which Mozilla rejects.
function zip(folder: string, out: string) {
  mkdirSync(resolve(out, '..'), { recursive: true });
  rmSync(out, { force: true });
  const tar = join(process.env.SystemRoot!, 'System32', 'tar.exe');
  execFileSync(tar, ['-a', '-cf', resolve(out), ...readdirSync(folder)], { cwd: folder });
  console.log(out);
}

if (import.meta.main) {
  const chrome = buildChrome();
  const firefox = buildFirefox();
  if (process.argv.includes('--zip')) {
    const { version } = read('extension/manifest.json');
    zip(chrome, `store/chrome/unvisit-chrome-${version}.zip`);
    zip(firefox, `store/firefox/unvisit-firefox-${version}.zip`);
  }
}
