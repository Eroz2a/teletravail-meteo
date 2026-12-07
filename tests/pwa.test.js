import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const root = fileURLToPath(new URL('..', import.meta.url));
const read = (p) => readFileSync(join(root, p), 'utf8');

test('manifest.json : champs requis', () => {
  const m = JSON.parse(read('manifest.json'));
  assert.equal(m.name, 'Télétravail Météo');
  assert.equal(m.short_name, 'TT Météo');
  assert.equal(m.start_url, './');
  assert.equal(m.display, 'standalone');
  assert.equal(m.lang, 'fr');
  assert.equal(m.icons.length, 2);
  const sizes = m.icons.map((i) => i.sizes).sort();
  assert.deepEqual(sizes, ['192x192', '512x512']);
  for (const icon of m.icons) {
    assert.equal(icon.type, 'image/png');
    assert.ok(existsSync(join(root, icon.src)), `icône manquante : ${icon.src}`);
  }
});

test('sw.js : CACHE_VERSION et jamais de cache open-meteo', () => {
  const sw = read('sw.js');
  assert.match(sw, /const CACHE_VERSION = /);
  assert.match(sw, /api\.open-meteo\.com/);
});

test('sw.js : chaque fichier de la liste app shell existe', () => {
  const sw = read('sw.js');
  const block = sw.match(/const APP_SHELL = \[([\s\S]*?)\]/);
  assert.ok(block, 'APP_SHELL introuvable');
  const files = [...block[1].matchAll(/'([^']+)'/g)].map((m) => m[1]);
  assert.ok(files.length >= 5);
  for (const f of files) {
    assert.ok(existsSync(join(root, f)), `fichier manquant : ${f}`);
  }
});

test('sw.js : l\'app shell couvre tous les js/*.js, le CSS, le manifest et les icônes', () => {
  const sw = read('sw.js');
  const expected = readdirSync(join(root, 'js')).filter((f) => f.endsWith('.js')).map((f) => `js/${f}`);
  expected.push('index.html', './', 'css/style.css', 'manifest.json', 'icons/icon-192.png', 'icons/icon-512.png');
  for (const f of expected) {
    assert.ok(sw.includes(`'${f}'`), `absent de APP_SHELL : ${f}`);
  }
});

test('index.html : manifest, theme-color, apple-touch-icon, service worker', () => {
  const html = read('index.html');
  assert.match(html, /<link rel="manifest" href="manifest\.json">/);
  assert.match(html, /<meta name="theme-color"/);
  assert.match(html, /<link rel="apple-touch-icon" href="icons\/icon-192\.png">/);
  assert.match(html, /'serviceWorker' in navigator/);
  assert.match(html, /register\('sw\.js'\)/);
});
