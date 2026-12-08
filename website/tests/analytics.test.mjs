import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readdirSync, readFileSync} from 'node:fs';
import {join} from 'node:path';

const dist = new URL('../dist', import.meta.url).pathname;
const measurementId = 'G-ZCHYE284LK';
const pages = readdirSync(dist)
  .filter((file) => file.endsWith('.html'))
  .map((name) => ({name, html: readFileSync(join(dist, name), 'utf8')}));

for (const {name, html} of pages) {
  test(`${name}: GA4 é carregado e configurado uma única vez`, () => {
    const loaders = [...html.matchAll(
      new RegExp(`<script\\b[^>]*src="https://www\\.googletagmanager\\.com/gtag/js\\?id=${measurementId}"[^>]*></script>`, 'g'),
    )];
    assert.equal(loaders.length, 1, 'cada página deve carregar o GA4 uma vez');
    assert.match(loaders[0][0], /<script\b[^>]*\basync\b/, 'o carregamento não pode bloquear a página');

    const configs = [...html.matchAll(new RegExp(`gtag\\('config', '${measurementId}'\\)`, 'g'))];
    assert.equal(configs.length, 1, 'cada página deve configurar o GA4 uma vez');
    assert.match(html, /window\.dataLayer = window\.dataLayer \|\| \[\]/);
    assert.match(html, /gtag\('js', new Date\(\)\)/);
  });
}
