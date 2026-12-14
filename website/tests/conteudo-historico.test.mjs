import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const readJson = (name) => JSON.parse(readFileSync(new URL(`../src/data/${name}.json`, import.meta.url), 'utf8'));

test('Sobre apresenta a nova casa e as atrações de 2026 como história', () => {
  const about = readJson('about');
  assert.match(about.paragraphs.at(-1), /Em 2026[\s\S]*levou o evento/);
  const history2026 = about.history.find((item) => item.year === '2026');
  assert.match(history2026.description, /ganhou um novo lar/);
  assert.match(history2026.description, /público aproximado de 43 mil pessoas/i);
  const html = readFileSync(new URL('../dist/sobre.html', import.meta.url), 'utf8');
  assert.match(html, /público aproximado de 43 mil pessoas/i);
  assert.doesNotMatch(about.attractions.subtitle, /preparando para 2026/i);
  assert.doesNotMatch(JSON.stringify(about.attractions.items), /serão divulgadas em breve/i);
});

test('Competições são apresentadas como registros da edição encerrada', () => {
  const data = readJson('competitions');
  assert.match(data.page.title, /2026/);
  assert.match(data.page.subtitle, /edição 2026/i);
  assert.match(data.page.notice, /edição encerrada/i);
  for (const competition of data.competitions) {
    assert.equal(competition.status, 'encerrado');
    assert.doesNotMatch(competition.description, /garanta sua participação|inscreva-se|suba ao palco|prepare sua performance|serão disputadas|vai aquecer|participe como/i);
  }
});

test('Comercial separa o histórico de 2026 das próximas oportunidades', () => {
  const commercial = readJson('commercial');
  assert.match(commercial.subtitle, /próximas edições/i);
  assert.equal(commercial.stand.title, 'Stands na edição 2026');
  assert.match(commercial.stand.text, /edição 2026 foi encerrada/i);
  assert.match(commercial.partnership.title, /próximas edições/i);
  assert.match(commercial.tiers.find((tier) => tier.competitionId === 'artist-alley').description, /edição 2026/i);
});

test('área de inscrições de eSports é identificada como encerrada', () => {
  const page = readFileSync(new URL('../src/pages/regulamentos.astro', import.meta.url), 'utf8');
  assert.match(page, /Inscrições da edição 2026/);
  assert.doesNotMatch(page, /Garanta sua participação/);
});

test('AnimeIngá Tech apresenta sua jornada como registro de 2026', () => {
  const tech = readJson('animeinga-tech');
  assert.match(tech.page.subtitle, /edição 2026/i);
  assert.doesNotMatch(tech.page.subtitle, /Inscreva|concorra/i);
  assert.doesNotMatch(JSON.stringify(tech.steps), /avaliará|selecionará|participarão|compartilharão|será divulgado/i);
});

test('Equipe e acessibilidade identificam o contexto da edição 2026', () => {
  const team = readJson('team');
  const accessibility = readJson('acessibilidade');
  assert.match(team.departments[0].description, /construíram|fizeram/i);
  assert.match(accessibility.subtitle, /edição 2026/i);
  assert.match(accessibility.intro, /edição 2026/i);
});
