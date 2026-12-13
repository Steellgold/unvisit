// Writes the Firefox variant to build/firefox and zips both extensions for their stores.
import { execFileSync } from 'node:child_process';
import { cpSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { firefoxManifest, firefoxMessages, overrides } from './firefox.mjs';

const read = (file) => JSON.parse(readFileSync(file, 'utf8'));
const write = (file, value) => writeFileSync(file, JSON.stringify(value, null, 2) + '\n');

export function buildFirefox(target = 'build/firefox') {
  rmSync(target, { recursive: true, force: true });
  cpSync('extension', target, { recursive: true });
  write(join(target, 'manifest.json'), firefoxManifest(read('extension/manifest.json')));
  for (const lang of Object.keys(overrides)) {
    const file = join(target, `_locales/${lang}/messages.json`);
    write(file, firefoxMessages(lang, read(file)));
  }
  return target;
}

// Windows tar, not Compress-Archive: the latter writes backslashes, which Mozilla rejects.
function zip(folder, out) {
  mkdirSync(resolve(out, '..'), { recursive: true });
  rmSync(out, { force: true });
  const tar = join(process.env.SystemRoot, 'System32', 'tar.exe');
  execFileSync(tar, ['-a', '-cf', resolve(out), ...readdirSync(folder)], { cwd: folder });
  console.log(out);
}

if (process.argv[1].endsWith('build.mjs')) {
  const { version } = read('extension/manifest.json');
  zip('extension', `store/chrome/unvisit-chrome-${version}.zip`);
  zip(buildFirefox(), `store/firefox/unvisit-firefox-${version}.zip`);
}
