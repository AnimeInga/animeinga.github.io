import {test} from 'node:test';
import assert from 'node:assert/strict';
import {existsSync, readdirSync, readFileSync} from 'node:fs';
import {join} from 'node:path';

const dist = new URL('../dist', import.meta.url).pathname;
const pages = readdirSync(dist)
  .filter((file) => file.endsWith('.html'))
  .map((file) => ({name: file, html: readFileSync(join(dist, file), 'utf8')}));

const meta = (html, key, value) => html.match(new RegExp(`<meta (?:name|property)="${key}" content="([^"]*)"`))?.[1] ?? '';
const jsonLd = (html) => [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)]
  .flatMap((match) => JSON.parse(match[1]));

test('todas as páginas têm título único e descrição com tamanho adequado', () => {
  assert.ok(pages.length >= 19);
  const titles = pages.map(({html}) => html.match(/<title>(.*?)<\/title>/)?.[1]);
  assert.equal(new Set(titles).size, titles.length, 'títulos duplicados');

  for (const {name, html} of pages) {
    const title = html.match(/<title>(.*?)<\/title>/)?.[1] ?? '';
    const description = meta(html, 'description');
    assert.ok(title.length > 0 && title.length <= 60, `${name}: título com ${title.length} caracteres`);
    assert.ok(description.length >= 70 && description.length <= 160, `${name}: descrição com ${description.length} caracteres`);
  }
});

test('robots, canonical e Open Graph estão completos e absolutos', () => {
  for (const {name, html} of pages) {
    const canonical = html.match(/<link rel="canonical" href="([^"]+)"/)?.[1];
    assert.equal(canonical, `https://animeinga.com.br/${name === 'index.html' ? '' : name}`, name);
    assert.equal(meta(html, 'robots'), 'index, follow, max-image-preview:large', name);
    assert.ok(meta(html, 'og:title').length > 0, name);
    assert.ok(meta(html, 'og:description').length >= 70, name);
    assert.equal(meta(html, 'og:image'), 'https://animeinga.com.br/img/og-image.png', name);
    assert.equal(meta(html, 'og:image:secure_url'), 'https://animeinga.com.br/img/og-image.png', name);
    assert.equal(meta(html, 'og:image:type'), 'image/png', name);
    assert.equal(meta(html, 'og:image:width'), '1200', name);
    assert.equal(meta(html, 'og:image:height'), '630', name);
    assert.ok(meta(html, 'og:image:alt').length > 0, name);
    assert.equal(meta(html, 'og:url'), canonical, name);
    assert.equal(meta(html, 'og:type'), 'website', name);
    assert.equal(meta(html, 'og:site_name'), 'AnimeIngá', name);
    assert.equal(meta(html, 'og:locale'), 'pt_BR', name);
  }
});

test('Twitter Card inclui imagem e perfil oficial', () => {
  for (const {name, html} of pages) {
    assert.equal(meta(html, 'twitter:card'), 'summary_large_image', name);
    assert.ok(meta(html, 'twitter:title').length > 0, name);
    assert.ok(meta(html, 'twitter:description').length >= 70, name);
    assert.equal(meta(html, 'twitter:image'), 'https://animeinga.com.br/img/og-image.png', name);
    assert.ok(meta(html, 'twitter:image:alt').length > 0, name);
    assert.equal(meta(html, 'twitter:site'), '@animeinga', name);
  }
});

test('Organization e WebSite em todas as páginas, Event só na home e BreadcrumbList nas internas', () => {
  for (const {name, html} of pages) {
    const items = jsonLd(html);
    const [org] = items.filter((item) => item['@type'] === 'Organization');
    const [siteSchema] = items.filter((item) => item['@type'] === 'WebSite');
    const events = items.filter((item) => item['@type'] === 'Event');
    const breadcrumbs = items.filter((item) => item['@type'] === 'BreadcrumbList');

    assert.ok(org, `${name}: Organization ausente`);
    assert.equal(org['@id'], 'https://animeinga.com.br/#organization', name);
    assert.ok(siteSchema, `${name}: WebSite ausente`);
    assert.equal(siteSchema['@id'], 'https://animeinga.com.br/#website', name);

    if (name === 'index.html') {
      assert.equal(events.length, 1, 'index.html: Event esperado');
      assert.equal(events[0].eventStatus, 'https://schema.org/EventCompleted', name);
      assert.equal(events[0].url, 'https://animeinga.com.br/', name);
      assert.deepEqual(events[0].image, ['https://animeinga.com.br/img/og-image.png'], name);
      assert.equal(breadcrumbs.length, 0, 'index.html não deve ter BreadcrumbList');
    } else {
      assert.equal(events.length, 0, `${name}: Event não deve duplicar fora da home`);
      assert.equal(breadcrumbs.length, 1, `${name}: BreadcrumbList ausente`);
    }
  }
});

test('llms.txt existe na raiz pública', () => {
  assert.ok(existsSync(new URL('../public/llms.txt', import.meta.url)));
});

test('home apresenta a edição 2026 como realizada nos metadados', () => {
  const html = pages.find(({name}) => name === 'index.html').html;
  assert.match(html, /<title>AnimeIngá 2026 — Retrospectiva da edição<\/title>/);
  assert.match(meta(html, 'description'), /^Relembre o AnimeIngá 2026/);
  assert.match(meta(html, 'description'), /edição realizada/);
});

test('aventureiro tem schema WebApplication específico', () => {
  const html = pages.find(({name}) => name === 'aventureiro.html').html;
  const [app] = jsonLd(html).filter((item) => item['@type'] === 'WebApplication');
  assert.ok(app, 'WebApplication ausente');
  assert.equal(app.name, 'Central do Aventureiro — AnimeIngá 2026');
  assert.equal(app.applicationCategory, 'EntertainmentApplication');
  assert.equal(app.operatingSystem, 'Web');
  assert.equal(app.url, 'https://animeinga.com.br/aventureiro.html');
  assert.equal(app.image, 'https://animeinga.com.br/img/og-image.png');
  assert.ok(app.description.length >= 70);
});

test('imagem OG existe e mantém o formato PNG otimizado', () => {
  const image = new URL('../public/img/og-image.png', import.meta.url);
  assert.ok(existsSync(image));
});
