import {test} from 'node:test';
import assert from 'node:assert/strict';
import {existsSync, readFileSync} from 'node:fs';

const dataUrl = new URL('../src/data/cronograma.json', import.meta.url);
const pageUrl = new URL('../src/pages/cronograma.astro', import.meta.url);
const indexUrl = new URL('../src/pages/index.astro', import.meta.url);
const layoutUrl = new URL('../src/layouts/Layout.astro', import.meta.url);
const distUrl = new URL('../dist/cronograma.html', import.meta.url);
const homeDistUrl = new URL('../dist/index.html', import.meta.url);

const read = (url) => readFileSync(url, 'utf8');
const readSchedule = () => JSON.parse(read(dataUrl));
const eventsFrom = (dayId, area) => readSchedule().days
  .find((day) => day.id === dayId)
  .events.filter((event) => event.area === area)
  .map((event) => [event.time, event.title]);

test('cronograma usa o aplicativo oficial e dois dias com eventos classificados', () => {
  assert.ok(existsSync(dataUrl), 'cronograma.json não existe');
  const schedule = readSchedule();
  assert.equal(schedule.appUrl, 'aventureiro.html');
  assert.equal(schedule.days.length, 2);
  assert.deepEqual(schedule.days.map((day) => day.id), ['sabado', 'domingo']);
  assert.match(schedule.notice, /registro da programação/i);
  for (const day of schedule.days) {
    assert.ok(day.date && day.label && day.summary);
    for (const event of day.events) {
      assert.ok(event.time && event.title && event.location && event.description);
      assert.equal(typeof event.confirmed, 'boolean');
      assert.ok(['palco', 'atividade'].includes(event.area), `${event.title} precisa de área válida`);
    }
  }
});

test('aviso identifica a programação como registro da edição realizada', () => {
  const schedule = readSchedule();
  assert.match(schedule.notice, /registro da programação/i);
  assert.match(schedule.notice, /apresentada nos dias 12 e 13 de dezembro de 2026/i);
  assert.doesNotMatch(schedule.notice, /mudanças|atualizações ao vivo/i);

  const html = read(distUrl);
  assert.match(html, /<p class="schedule-notice"[^>]*>[\s\S]*registro da programação/);
});

test('sábado tem a grade oficial do Palco Principal', () => {
  assert.deepEqual(eventsFrom('sabado', 'palco'), [
    ['10h30–12h00', 'Banda Kuroshin'],
    ['12h00–14h00', 'Banda Deságua'],
    ['14h00–15h00', 'Jojo'],
    ['15h00–16h00', 'Figuritalo'],
    ['16h00–17h00', 'Guilherme Briggs'],
    ['17h00–20h00', 'Concurso Cosplay'],
  ]);
});

test('domingo tem a grade oficial do Palco Principal', () => {
  assert.deepEqual(eventsFrom('domingo', 'palco'), [
    ['10h30–12h00', 'Banda Kuroshin'],
    ['12h00–14h00', 'Banda Deságua'],
    ['14h00–15h00', 'Jojo'],
    ['15h00–16h00', 'Naruto'],
    ['16h00–17h00', 'Muca'],
    ['17h00–17h30', 'Cospet'],
    ['17h30–20h00', 'Concurso Cosplay'],
  ]);
});

test('meets de convidados começam uma hora antes e não incluem bandas ou concursos', () => {
  const expectedMeets = {
    sabado: [
      ['13h00–13h50', 'Meet com Jojo'],
      ['14h00', 'Meet com Figuritalo'],
      ['15h00–15h50', 'Meet com Guilherme Briggs'],
    ],
    domingo: [
      ['13h00–13h50', 'Meet com Jojo'],
      ['14h00–14h50', 'Meet com Naruto'],
      ['15h00–15h50', 'Meet com Muca'],
    ],
  };

  for (const [dayId, expected] of Object.entries(expectedMeets)) {
    const day = readSchedule().days.find((item) => item.id === dayId);
    const meets = day.events.filter((event) => event.title.startsWith('Meet com '));
    assert.deepEqual(meets.map((event) => [event.time, event.title]), expected);
    for (const meet of meets) {
      assert.equal(meet.area, 'atividade');
      assert.equal(meet.location, 'Meet & Greet · local a confirmar');
    }
    assert.doesNotMatch(JSON.stringify(meets), /Cosplay|Cospet|Kuroshin|Deságua/i);
  }
});

test('AnimeIngá Tech descreve produtos da Comunidade e aulas para o público jovem', () => {
  for (const day of readSchedule().days) {
    const event = day.events.find((item) => item.title === 'AnimeIngá Tech');
    assert.equal(
      event.description,
      'Exposição de produtos criados pela Comunidade e Aulas de Programação para Crianças e Adolescentes.',
    );
  }
});

test('retirada de pulseiras aparece nos dois dias após a abertura', () => {
  for (const day of readSchedule().days) {
    const wristbands = day.events.find((event) => event.title === 'Retirada de pulseiras');
    assert.ok(wristbands, `faltou retirada de pulseiras em ${day.id}`);
    assert.equal(wristbands.time, 'Da abertura até 30 minutos antes da próxima sessão');
    assert.equal(wristbands.location, 'Balcão de pulseiras');
    assert.equal(wristbands.description, 'Balcão de pulseiras aberto da abertura até 30 minutos antes da próxima sessão.');
    assert.equal(wristbands.area, 'atividade');
    assert.equal(wristbands.confirmed, true);
    assert.ok(day.events.indexOf(wristbands) > day.events.findIndex((event) => event.title === 'Abertura do evento'));
    assert.ok(day.events.indexOf(wristbands) < day.events.findIndex((event) => event.title === 'Banda Kuroshin' && event.area === 'palco'));
  }
});

test('K-pop, eSports e atividades paralelas ficam fora do bloco do palco', () => {
  const schedule = readSchedule();
  const activities = schedule.days.flatMap((day) => day.events.filter((event) => event.area === 'atividade'));
  const stage = schedule.days.flatMap((day) => day.events.filter((event) => event.area === 'palco'));

  for (const title of ['Passagem de palco da Competição K-Pop', 'Competição K-Pop']) {
    const event = activities.find((item) => item.title === title);
    assert.ok(event, `${title} deveria estar nas atividades`);
    assert.match(event.location, /local a confirmar/i);
  }
  for (const title of ['Final de CS2', 'Final de VALORANT', 'Final de League of Legends']) {
    const event = activities.find((item) => item.title === title);
    assert.ok(event, `${title} deveria estar nas atividades`);
    assert.equal(event.location, 'Arena de eSports · Pavilhão Unimed');
    assert.equal(event.time, 'Horário a confirmar');
    assert.equal(event.confirmed, false);
  }
  assert.doesNotMatch(JSON.stringify(stage), /K-Pop|CS2|VALORANT|League of Legends|Meet com/);
  assert.ok(activities.some((event) => event.title === 'AnimeIngá Tech'));
  assert.ok(activities.some((event) => event.title.startsWith('Check-in')));
});

test('página de cronograma é estática, acessível e não depende da API da TV', () => {
  assert.ok(existsSync(pageUrl), 'cronograma.astro não existe');
  assert.ok(existsSync(distUrl), 'cronograma.html não foi gerado');
  const source = read(pageUrl);
  const html = read(distUrl);
  assert.match(source, /import schedule from '\.\.\/data\/cronograma\.json'/);
  assert.doesNotMatch(source, /\bfetch\s*\(|\/tv|api\/public/);
  assert.equal([...html.matchAll(/<h1[\s>]/g)].length, 1);
  assert.match(html, /Cronograma da edição 2026/);
  assert.match(html, /Confira como foi a programação/);
  assert.match(html, /Relembre sua jornada no aplicativo/);
  assert.doesNotMatch(source, /window\.setInterval|data-schedule-event-state|data-schedule-state/);
  assert.doesNotMatch(html, /Agora e próximos|Planeje sua jornada|atualizações ao vivo/);
  assert.match(html, /Horário a confirmar/);
  assert.match(html, /Abrir aplicativo/);
  assert.doesNotMatch(html, /Inscreva|Inscrições abertas/i);
  assert.doesNotMatch(html, /https:\/\/eventosmaringa\.kimi\.place\/eventos\//);
  const appLinks = [...html.matchAll(/<a\b[^>]*href="aventureiro\.html"[^>]*>/g)].map((match) => match[0]);
  assert.ok(appLinks.length >= 3, 'menu, hero e encerramento devem abrir a experiência interna');
  for (const appLink of appLinks) assert.doesNotMatch(appLink, /target="_blank"/);
});

test('grade permanece visualmente disponível sem depender da animação de reveal', () => {
  const html = read(distUrl);
  assert.equal([...html.matchAll(/<section class="schedule-day reveal"/g)].length, 0);
  assert.equal([...html.matchAll(/<section class="schedule-day"/g)].length, 2);
});

test('HTML agrupa palco e outras atividades com hierarquia de títulos', () => {
  const html = read(distUrl);
  assert.equal([...html.matchAll(/<h3[^>]*>Palco Principal<\/h3>/g)].length, 2);
  assert.equal([...html.matchAll(/<h3[^>]*>Outras atividades pelo evento<\/h3>/g)].length, 2);
  assert.equal([...html.matchAll(/<section[^>]*data-area="palco"/g)].length, 2);
  assert.equal([...html.matchAll(/<section[^>]*data-area="atividade"/g)].length, 2);
  assert.match(html, /<h4[^>]*>Banda Kuroshin<\/h4>/);
  assert.doesNotMatch(html, /Meet com Banda (Kuroshin|Deságua)/);
  assert.match(html, /Exposição de produtos criados pela Comunidade e Aulas de Programação para Crianças e Adolescentes\./);
  assert.match(html, /17h30–20h00/);
  assert.match(html, /Cospet/);
});

test('home apresenta a edição 2026 como realizada e mantém os acessos históricos', () => {
  const source = read(indexUrl);
  const html = read(homeDistUrl);
  assert.match(source, /import schedule from '\.\.\/data\/cronograma\.json'/);
  assert.match(source, /schedule\.days/);
  assert.match(html, /EDIÇÃO 2026 · REALIZADA/);
  assert.match(html, /Como foi a edição 2026/);
  assert.match(html, /Obrigado a todas as pessoas que fizeram parte/);
  assert.match(html, /<a class="btn btn--primary" href="#como-foi-2026"[^>]*>Confira como foi<\/a>/);
  assert.match(html, /href="cronograma\.html"/);
  assert.match(html, /href="aventureiro\.html"/);
  assert.match(html, /<a class="btn btn--ghost" href="guia-participante\.html"[^>]*>Guia do Participante 2026<\/a>/);
  assert.doesNotMatch(html, /class="countdown"/);
  assert.doesNotMatch(html, /O que vem por aí|Marque no calendário|Sua jornada começa agora/);
  assert.doesNotMatch(html, /Meet com/);
  assert.doesNotMatch(html, /Apresentações em Dupla/);
  assert.doesNotMatch(html, /https:\/\/eventosmaringa\.kimi\.place\/eventos\//);
  const finalCta = html.slice(html.indexOf('<section class="final-cta"'));
  assert.match(finalCta, /Relembre sua jornada/);
  assert.match(finalCta, /Abrir aplicativo/);
  assert.match(finalCta, /Ver cronograma/);
});

test('home anuncia fotos futuras e reserva espaço para o parceiro da galeria', () => {
  const html = read(homeDistUrl);
  assert.match(html, /<a class="btn btn--ghost" href="#fotos-do-evento"[^>]*>Fotos do evento<\/a>/);
  assert.match(html, /<section class="section gallery" id="fotos-do-evento"/);
  assert.match(html, /Fotos do Evento/);
  assert.match(html, /EM BREVE/);
  assert.match(html, /Espaço reservado para o parceiro da galeria/);
  assert.match(html, /<a class="btn btn--ghost" href="comercial\.html"[^>]*>Conheça as parcerias<\/a>/);
  assert.doesNotMatch(html, /Parcerias e stands para a edição 2026/);
});

test('cartões da home destacam os convidados com os inícios dos meets', () => {
  const html = read(homeDistUrl);
  const cards = [...html.matchAll(/<article class="day-card"[^>]*>([\s\S]*?)<\/article>/g)];
  assert.equal(cards.length, 2);

  const highlights = cards.map(([, card]) => [...card.matchAll(/<li[^>]*><span[^>]*>([^<]+)<\/span>([^<]+)<\/li>/g)]
    .map(([, time, title]) => [time, title]));
  assert.deepEqual(highlights, [
    [
      ['13h00', 'Jojo'],
      ['15h00', 'Guilherme Briggs'],
    ],
    [
      ['13h00', 'Jojo'],
      ['14h00', 'Painel Naruto'],
      ['15h00', 'Muca'],
    ],
  ]);
});

test('busca do cronograma é acessível e preserva os 34 eventos no HTML inicial', () => {
  const html = read(distUrl);
  assert.match(html, /<search[^>]*>/);
  assert.match(html, /<form[^>]*data-schedule-search[^>]*hidden/);
  assert.match(html, /<label for="cronograma-busca"[^>]*>O que você quer assistir\?<\/label>/);
  assert.match(html, /<input[^>]*id="cronograma-busca"[^>]*type="search"[^>]*name="q"/);
  assert.match(html, /<button[^>]*data-schedule-clear[^>]*>Limpar<\/button>/);
  assert.match(html, /role="status"[^>]*data-schedule-status/);
  assert.match(html, /data-schedule-empty[^>]*hidden/);
  assert.equal([...html.matchAll(/class="schedule-event"/g)].length, 34);
});

test('seleção de dias conserva os horários oficiais sem estados ao vivo', () => {
  const html = read(distUrl);
  assert.match(html, /data-schedule-timeline[^>]*hidden/);
  assert.match(html, /data-schedule-day-select="sabado"/);
  assert.match(html, /data-schedule-day-select="domingo"/);
  assert.doesNotMatch(html, /data-schedule-mode-current|data-schedule-event-state|data-schedule-state/);
  assert.match(html, /data-start="2026-12-12T14:00:00-03:00" data-end="2026-12-12T15:00:00-03:00" data-kind="range"[^>]*>[\s\S]*?<h4[^>]*>Jojo<\/h4>/);
  assert.match(html, /data-start="2026-12-13T15:00:00-03:00" data-end="2026-12-13T16:00:00-03:00" data-kind="range"[^>]*>[\s\S]*?<h4[^>]*>Naruto<\/h4>/);
  assert.match(html, /data-start="2026-12-13T16:00:00-03:00" data-end="2026-12-13T17:00:00-03:00" data-kind="range"[^>]*>[\s\S]*?<h4[^>]*>Muca<\/h4>/);
  assert.match(html, /data-kind="info"[^>]*>[\s\S]*?<h4[^>]*>Retirada de pulseiras<\/h4>/);
});

test('menu inclui cronograma e troca o CTA de expositor pelo aplicativo', () => {
  const source = read(layoutUrl);
  assert.match(source, /\{href: 'cronograma\.html', label: 'Cronograma 2026'\}/);
  assert.match(source, /\{href: 'regulamentos\.html', label: 'Competições 2026'\}/);
  assert.match(source, /Aplicativo do evento/);
  assert.match(source, /schedule\.appUrl/);
  assert.doesNotMatch(source, /Seja Expositor/);
  assert.match(source, /\{href: 'comercial\.html', label: 'Comercial'\}/);
});
