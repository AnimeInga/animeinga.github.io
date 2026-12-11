import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const dist = new URL('../dist/', import.meta.url);
const read = (path) => readFileSync(new URL(path, dist), 'utf8');
const readJson = (path) => JSON.parse(readFileSync(new URL(path, new URL('../src/data/', import.meta.url)), 'utf8'));

const registrationUrls = [
  'https://forms.gle/6PWnNKMq8gzZ3Ytk7',
  'https://forms.gle/MiN81Li7BXsferfN7',
  'https://forms.gle/8cGecuwsJMrJwsPj9',
  'https://forms.gle/vUXimHvZVzeowBQt5',
  'https://forms.gle/p3M4Fd5TgF3vyFxU7',
  'https://www.sympla.com.br/evento/animeinga-2026-inscricoes-dos-campeonatos-de-e-sports/3630410',
  'https://www.zaipass.com.br/e/animeinga/animeinga-esports-2026',
];

const affectedPages = [
  'regulamentos.html',
  'animeinga-tech.html',
  'regulamento-artists-alley.html',
  'regulamento-concurso-cosplay.html',
  'regulamento-concurso-kpop.html',
  'regulamento-esports-cs2.html',
  'regulamento-esports-valorant.html',
  'regulamento-esports-lol.html',
  'regulamento-esports-ea-fc-25.html',
  'regulamento-esports-street-fighter-6.html',
  'regulamento-esports-mortal-kombat-1.html',
  'comercial.html',
];

test('nenhuma URL de inscrição permanece ativa nas páginas afetadas', () => {
  for (const page of affectedPages) {
    const html = read(page);
    for (const url of registrationUrls) {
      assert.doesNotMatch(html, new RegExp(`<a[^>]*href="${url.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}"`), `${page} mantém ${url} como link`);
    }
  }
});

test('todas as páginas afetadas informam inscrições encerradas', () => {
  for (const page of affectedPages) {
    assert.match(read(page), /Inscrições encerradas/i, `${page} não informa o encerramento`);
  }
});

test('cards e dados de inscrição estão encerrados e sem URLs ativas', () => {
  const competitions = readJson('competitions.json');
  for (const competition of competitions.competitions) {
    assert.equal(competition.status, 'encerrado', `${competition.id} ainda divulga inscrições abertas`);
    assert.equal(competition.registrationUrl ?? '', '', `${competition.id} mantém registrationUrl`);
  }
  assert.deepEqual(competitions.competitions.find((competition) => competition.id === 'esports').registrations, []);

  for (const file of [
    'animeinga-tech.json',
    'regulamento-artists-alley.json',
    'regulamento-concurso-cosplay.json',
    'regulamento-concurso-kpop.json',
  ]) {
    assert.equal(readJson(file).formUrl, '', `${file} mantém formUrl`);
  }
  for (const file of [
    'regulamento-esports-cs2.json',
    'regulamento-esports-valorant.json',
    'regulamento-esports-lol.json',
    'regulamento-esports-console.json',
  ]) {
    assert.equal(readJson(file).registrationUrl, '', `${file} mantém registrationUrl`);
  }
  assert.equal(readJson('commercial.json').stand.ctaUrl, '');
  assert.equal(readJson('site.json').exhibitorFormUrl, '');
});
