import {test} from 'node:test';
import assert from 'node:assert/strict';
import {existsSync, readFileSync} from 'node:fs';

const pageUrl = new URL('../src/pages/aventureiro.astro', import.meta.url);
const componentUrl = new URL('../src/components/AdventureApp.astro', import.meta.url);
const distUrl = new URL('../dist/aventureiro.html', import.meta.url);

test('Central do Aventureiro é gerada com título e um h1', () => {
  assert.ok(existsSync(pageUrl));
  assert.ok(existsSync(distUrl), 'aventureiro.html não foi gerado');
  const html = readFileSync(distUrl, 'utf8');
  assert.match(html, /<title>Central do Aventureiro — AnimeIngá<\/title>/);
  assert.equal([...html.matchAll(/<h1[\s>]/g)].length, 1);
  assert.match(html, /Central do Aventureiro/);
});

test('login tem rótulos, formatos, autofill e teclado numérico', () => {
  const html = readFileSync(distUrl, 'utf8');
  assert.match(html, /<form[^>]*id="aventureiro-login"/);
  assert.match(html, /<label[^>]*for="aventureiro-code"/);
  assert.match(html, /<input[^>]*id="aventureiro-code"[^>]*autocomplete="username"/);
  assert.match(html, /id="aventureiro-code"[^>]*autocapitalize="characters"/);
  assert.match(html, /<label[^>]*for="aventureiro-password"/);
  assert.match(html, /<input[^>]*id="aventureiro-password"[^>]*type="password"/);
  assert.match(html, /id="aventureiro-password"[^>]*autocomplete="current-password"/);
  assert.match(html, /id="aventureiro-password"[^>]*inputmode="numeric"/);
  assert.match(html, /id="aventureiro-password"[^>]*pattern="\[0-9\]\{4\}"/);
  assert.match(html, /id="aventureiro-password"[^>]*minlength="4"/);
  assert.match(html, /id="aventureiro-password"[^>]*maxlength="4"/);
  assert.match(html, /type="button"[^>]*data-password-toggle[^>]*aria-pressed="false"/);
});

test('página oferece estados, filtros, progresso e ações somente de leitura', () => {
  const html = readFileSync(distUrl, 'utf8');
  assert.match(html, /id="aventureiro-status"[^>]*role="status"/);
  assert.match(html, /id="aventureiro-error"[^>]*role="alert"/);
  assert.match(html, /data-feedback[^>]*role="status"[^>]*aria-live="polite"/);
  assert.match(html, /id="aventureiro-passaporte"/);
  assert.match(html, /id="aventureiro-quests"/);
  assert.match(html, /<progress[^>]*id="aventureiro-progress"/);
  assert.match(html, /id="aventureiro-search"[^>]*type="search"/);
  assert.match(html, /<label[^>]*for="aventureiro-filter-status"/);
  assert.match(html, /<label[^>]*for="aventureiro-filter-level"/);
  assert.match(html, /<label[^>]*for="aventureiro-filter-stand"/);
  assert.match(html, /<button[^>]*type="button"[^>]*data-refresh/);
  assert.match(html, /<button[^>]*type="button"[^>]*data-logout/);
  assert.match(html, /Validação de quests e retirada de brindes/);
  assert.match(html, /somente pela equipe/);
  assert.doesNotMatch(html, /<button[^>]*>\s*(Validar quest|Retirar brinde)/i);
});

test('catálogo começa oculto e só é exibido após autenticação', () => {
  const html = readFileSync(distUrl, 'utf8');
  const component = readFileSync(componentUrl, 'utf8');
  assert.match(html, /<section[^>]*class="quest-catalog"[^>]*data-catalog[^>]*hidden|<section[^>]*class="quest-catalog"[^>]*hidden[^>]*data-catalog/);
  assert.match(component, /catalog\.hidden = !state\.authenticated/);
});

test('Central usa a plataforma somente como API, sem links para o frontend externo', () => {
  const html = readFileSync(distUrl, 'utf8');
  const source = readFileSync(pageUrl, 'utf8');
  const config = JSON.parse(readFileSync(new URL('../src/data/aventureiro.json', import.meta.url), 'utf8'));
  assert.doesNotMatch(html, /https:\/\/eventosmaringa\.kimi\.place\/eventos\//);
  assert.doesNotMatch(source, /rankingUrl|tvUrl|Ver ranking|Abrir TV/);
  assert.equal(config.rankingUrl, undefined);
  assert.equal(config.tvUrl, undefined);
});

test('shell do evento usa tabs acessíveis com teclado e painel inicial', () => {
  const html = readFileSync(distUrl, 'utf8');
  const component = readFileSync(new URL('../src/components/evento/EventApp.astro', import.meta.url), 'utf8');
  assert.match(html, /role="tablist"/);
  assert.match(component, /role="tab"/);
  assert.match(component, /aria-selected/);
  assert.match(component, /ArrowRight/);
  assert.match(component, /ArrowLeft/);
  assert.match(component, /Home/);
  assert.match(component, /End/);
  assert.match(component, /role="tabpanel"/);
});

test('áreas públicas usam DOM seguro e TV limpa o timer', () => {
  const component = readFileSync(new URL('../src/components/evento/PublicAreas.astro', import.meta.url), 'utf8');
  assert.match(component, /createTvPoller/);
  assert.match(component, /document\.hidden/);
  assert.match(component, /pagehide/);
  assert.match(component, /raffle/);
  assert.match(component, /replaceChildren/);
  assert.doesNotMatch(component, /\.innerHTML\s*=|correctOptionId/);
});

test('conteúdo tem avaliações e NPS acessíveis sem HTML injetado', () => {
  const component = readFileSync(new URL('../src/components/evento/ContentArea.astro', import.meta.url), 'utf8');
  assert.match(component, /data-review-form/);
  assert.match(component, /data-nps-form/);
  assert.match(component, /contentRating/);
  assert.match(component, /didacticsRating/);
  assert.match(component, /canUseContentFeature/);
  assert.match(component, /replaceChildren/);
  assert.doesNotMatch(component, /\.innerHTML\s*=/);
});

test('quizzes usam fieldsets e nunca dependem de gabarito', () => {
  const component = readFileSync(new URL('../src/components/evento/QuizArea.astro', import.meta.url), 'utf8');
  assert.match(component, /<fieldset>/);
  assert.match(component, /<legend/);
  assert.match(component, /input\.type = 'radio'/);
  assert.match(component, /selectedOptionId/);
  assert.doesNotMatch(component, /correctOptionId|\.innerHTML\s*=/);
});

test('perfil e sorteio protegem menores e não oferecem ação administrativa', () => {
  const profile = readFileSync(new URL('../src/components/evento/ProfileArea.astro', import.meta.url), 'utf8');
  const raffle = readFileSync(new URL('../src/components/evento/ParticipantRaffle.astro', import.meta.url), 'utf8');
  assert.match(profile, /data-profile-form/);
  assert.match(profile, /data-consent-form/);
  assert.match(profile, /ageGroup !== 'ADULT'/);
  assert.match(profile, /maxlength="500"/);
  assert.match(profile, /maxlength="200"/);
  assert.match(raffle, /myTickets/);
  assert.match(raffle, /myWins/);
  assert.doesNotMatch(raffle, /sortear|executar sorteio/i);
  assert.doesNotMatch(profile + raffle, /\.innerHTML\s*=/);
});

test('atributo hidden prevalece sobre display dos formulários e painéis', () => {
  const css = readFileSync(new URL('../src/styles/global.css', import.meta.url), 'utf8');
  assert.match(css, /\[hidden\]\s*\{\s*display:\s*none\s*!important;/);
});

test('erros de escrita ficam visíveis em conteúdo, quizzes e perfil', () => {
  for (const name of ['ContentArea.astro', 'QuizArea.astro', 'ProfileArea.astro']) {
    const component = readFileSync(new URL(`../src/components/evento/${name}`, import.meta.url), 'utf8');
    assert.match(component, /data-.*-error\]'\)!\.hidden = state\.notice\?\.type !== 'error'/, name);
  }
});

test('áreas privadas limpam o estado quando a autenticação termina', () => {
  for (const name of ['ContentArea.astro', 'QuizArea.astro', 'ProfileArea.astro', 'ParticipantRaffle.astro']) {
    const component = readFileSync(new URL(`../src/components/evento/${name}`, import.meta.url), 'utf8');
    assert.match(component, /detail\.authenticated === false/, name);
    assert.match(component, /controller\.reset\(\)/, name);
  }
});

test('Astro integra cliente, sessão e DOM sem logs, persistência local ou HTML injetado', () => {
  const component = readFileSync(componentUrl, 'utf8');
  const controller = readFileSync(new URL('../src/lib/aventureiro-controller.ts', import.meta.url), 'utf8');
  const combined = component + controller;
  assert.match(component, /createAdventureApi/);
  assert.match(component, /sessionStorage/);
  assert.match(component, /textContent/);
  assert.match(component, /replaceChildren/);
  assert.match(controller, /Promise\.all/);
  assert.match(controller, /invalid_token/);
  assert.match(controller, /too_many_attempts/);
  assert.match(controller, /finally/);
  assert.doesNotMatch(combined, /console\.log|localStorage|\.innerHTML\s*=/);
});

test('Aventureiro entra na navegação principal', () => {
  const layout = readFileSync(new URL('../src/layouts/Layout.astro', import.meta.url), 'utf8');
  assert.match(layout, /\{href: 'aventureiro\.html', label: 'Aventureiro'\}/);
});

test('passaporte oferece guia offline e não mostra a quantidade de brindes', () => {
  const component = readFileSync(componentUrl, 'utf8');
  assert.match(component, /data-download/);
  assert.match(component, /data-sync/);
  assert.doesNotMatch(component, /remainingToday|no estoque hoje/);
});
