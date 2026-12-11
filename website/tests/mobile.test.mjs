import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readdirSync, readFileSync} from 'node:fs';
import {join} from 'node:path';
import {runInNewContext} from 'node:vm';
import {stripTypeScriptTypes} from 'node:module';

const dist = new URL('../dist', import.meta.url).pathname;
const globalCss = readFileSync(new URL('../src/styles/global.css', import.meta.url), 'utf8');
const regulationSource = readFileSync(new URL('../src/components/EsportsRegulation.astro', import.meta.url), 'utf8');
const layoutSource = readFileSync(new URL('../src/layouts/Layout.astro', import.meta.url), 'utf8');
const menuScript = layoutSource.match(/<!-- Menu mobile -->\s*<script>([\s\S]*?)<\/script>/)?.[1];

const pages = readdirSync(dist)
  .filter((file) => file.endsWith('.html'))
  .map((file) => ({name: file, html: readFileSync(join(dist, file), 'utf8')}));

function createMenu() {
  const listeners = {};
  const classes = new Set();
  const nav = {
    addEventListener: (type, listener) => { listeners[type] = listener; },
    contains: (target) => target === 'inside',
  };
  const toggle = {
    attributes: {'aria-expanded': 'false', 'aria-label': 'Abrir menu'},
    focused: false,
    setAttribute(name, value) { this.attributes[name] = value; },
    addEventListener: (type, listener) => { listeners[type] = listener; },
    closest: () => nav,
    focus() { this.focused = true; },
  };
  const menu = {
    classList: {
      toggle: (name, open) => open ? classes.add(name) : classes.delete(name),
      contains: (name) => classes.has(name),
    },
  };
  const document = {
    querySelector: (selector) => selector === '[data-nav-toggle]' ? toggle : menu,
    addEventListener: (type, listener) => { listeners[type] = listener; },
  };

  runInNewContext(stripTypeScriptTypes(menuScript), {document});
  return {classes, listeners, toggle};
}

test('todas as páginas declaram viewport móvel explícito', () => {
  assert.ok(pages.length >= 19);
  for (const {name, html} of pages) {
    assert.match(html, /<meta name="viewport" content="width=device-width, initial-scale=1\.0">/, name);
  }
});

test('toggle móvel tem alvo mínimo de 48 por 48 pixels', () => {
  assert.match(globalCss, /\.navbar__toggle\s*\{[^}]*min-width:\s*48px/);
  assert.match(globalCss, /\.navbar__toggle\s*\{[^}]*min-height:\s*48px/);
});

test('textos longos dos regulamentos de eSports quebram dentro da viewport', () => {
  assert.match(regulationSource, /\.reg-text\s*\{[^}]*overflow-wrap:\s*anywhere/);
});

test('menu abre e fecha por clique com nome e estado acessível atualizados', () => {
  const {classes, listeners, toggle} = createMenu();
  listeners.click();
  assert.ok(classes.has('is-open'));
  assert.equal(toggle.attributes['aria-expanded'], 'true');
  assert.equal(toggle.attributes['aria-label'], 'Fechar menu');

  listeners.click();
  assert.ok(!classes.has('is-open'));
  assert.equal(toggle.attributes['aria-expanded'], 'false');
  assert.equal(toggle.attributes['aria-label'], 'Abrir menu');
});

test('Escape fecha o menu e devolve o foco ao toggle', () => {
  const {classes, listeners, toggle} = createMenu();
  listeners.click();
  listeners.keydown({key: 'Escape'});
  assert.ok(!classes.has('is-open'));
  assert.equal(toggle.attributes['aria-expanded'], 'false');
  assert.equal(toggle.focused, true);
});

test('focusout mantém o menu aberto dentro do nav e fecha ao sair', () => {
  const {classes, listeners, toggle} = createMenu();
  listeners.click();
  listeners.focusout({relatedTarget: 'inside'});
  assert.ok(classes.has('is-open'));

  listeners.focusout({relatedTarget: null});
  assert.ok(!classes.has('is-open'));

  listeners.click();
  listeners.focusout({relatedTarget: 'outside'});
  assert.ok(!classes.has('is-open'));
  assert.equal(toggle.attributes['aria-expanded'], 'false');
});
