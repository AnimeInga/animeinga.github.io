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
  assert.match(html, /registro da sua jornada pelo AnimeIngá 2026/i);
  assert.match(html, /quests, experiência, níveis e recompensas da edição realizada/i);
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
  assert.match(component, /currentArea !== 'quests'/);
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

function builtPageSources() {
  const html = readFileSync(distUrl, 'utf8');
  const chunks = [...html.matchAll(/"\.\/(_astro\/[^"]+\.js)"/g)].map((match) => match[1]);
  return [
    html,
    ...[...new Set(chunks)].map((chunk) => readFileSync(new URL(`../dist/${chunk}`, import.meta.url), 'utf8')),
  ].join('\n');
}

test('ao vivo, estandes, ranking e sorteio publicam hooks visuais no build', () => {
  const sources = builtPageSources();
  for (const hook of ['data-live-current-title', 'data-stand-card', 'data-ranking-podium', 'data-ticket-number']) {
    assert.ok(sources.includes(hook), `hook ${hook} ausente no HTML gerado`);
  }
});

test('passaporte e quests publicam hooks visuais da guilda no build', () => {
  const html = readFileSync(distUrl, 'utf8');
  for (const hook of ['data-passport-level-badge', 'data-quest-card', 'data-reward-card']) {
    assert.ok(html.includes(hook), `hook ${hook} ausente no HTML gerado`);
  }
});

test('passaporte preserva campos, período de quest, filtros e prefixo dinâmico', () => {
  const html = readFileSync(distUrl, 'utf8');
  const component = readFileSync(componentUrl, 'utf8');
  for (const hook of [
    'data-passport-code',
    'data-passport-level',
    'data-passport-xp',
    'data-passport-name',
    'data-passport-summary',
    'data-quest-period',
    'data-quest-completed-at',
    'data-reward-title',
    'data-reward-level',
    'data-reward-status',
    'data-progress-label',
    'data-progress-text',
    'data-filter-search',
    'data-filter-status',
    'data-filter-level',
    'data-filter-stand',
    'data-results-count',
  ]) {
    assert.ok(html.includes(hook), `hook ${hook} ausente no HTML gerado`);
  }
  assert.match(html, /<form[^>]*id="aventureiro-login"/);
  assert.match(component, /applyParticipantPrefix/);
  assert.match(component, /currentArea !== 'quests'/);
});

test('passaporte não exibe posição de ranking', () => {
  const html = readFileSync(distUrl, 'utf8');
  const passport = html.match(/<section[^>]*id="aventureiro-passaporte"[\s\S]*?<\/section>/);
  assert.ok(passport, 'seção do passaporte não encontrada');
  assert.doesNotMatch(passport[0], /ranking|posição|position/i);
});

test('programação, quizzes e perfil publicam hooks visuais da guilda no build', () => {
  const html = readFileSync(distUrl, 'utf8');
  for (const hook of ['data-talk-period', 'data-quiz-xp', 'data-profile-card']) {
    assert.ok(html.includes(hook), `hook ${hook} ausente no HTML gerado`);
  }
  for (const hook of ['data-review-form', 'data-nps-form', 'data-question-form', 'data-profile-form', 'data-consent-form']) {
    assert.ok(html.includes(hook), `hook legado ${hook} removido do HTML gerado`);
  }
});

test('talks separam período, palestrante e papel com datas ausentes ocultas', () => {
  const component = readFileSync(new URL('../src/components/evento/ContentArea.astro', import.meta.url), 'utf8');
  assert.match(component, /data-talk-period/);
  assert.match(component, /data-talk-speaker/);
  assert.match(component, /data-talk-role/);
  assert.match(component, /formatEventTimeRange/);
  assert.match(component, /\[data-talk-period\]'\)![.\s\S]{0,200}hidden = !range/);
  assert.doesNotMatch(component, /`\s*·\s*\$\{talk\.speakerName/);
  assert.doesNotMatch(component, /`\s*·\s*\$\{talk\.speakerRole/);
});

test('quizzes destacam XP e estande como metadados separados do título', () => {
  const component = readFileSync(new URL('../src/components/evento/QuizArea.astro', import.meta.url), 'utf8');
  assert.match(component, /data-quiz-xp/);
  assert.match(component, /data-quiz-stand/);
  assert.match(component, /answerXp/);
  assert.match(component, /correctXp/);
  assert.match(component, /<fieldset>/);
  assert.match(component, /<legend/);
  assert.doesNotMatch(component, /correctOptionId|\.innerHTML\s*=/);
});

test('perfil e consentimento usam cards de perfil uniformes', () => {
  const component = readFileSync(new URL('../src/components/evento/ProfileArea.astro', import.meta.url), 'utf8');
  assert.match(component, /<form[^>]*data-profile-form[^>]*data-profile-card/);
  assert.match(component, /<form[^>]*data-consent-form[^>]*data-profile-card/);
  assert.match(component, /maxlength="500"/);
  assert.match(component, /maxlength="200"/);
});

test('áreas públicas usam DOM seguro e TV limpa o timer', () => {
  const component = readFileSync(new URL('../src/components/evento/PublicAreas.astro', import.meta.url), 'utf8');
  const raffle = readFileSync(new URL('../src/components/evento/ParticipantRaffle.astro', import.meta.url), 'utf8');
  assert.match(component, /createTvPoller/);
  assert.match(component, /document\.hidden/);
  assert.match(component, /pagehide/);
  assert.match(component, /raffle/);
  assert.match(component, /replaceChildren/);
  assert.match(raffle, /replaceChildren/);
  assert.doesNotMatch(component + raffle, /\.innerHTML\s*=|correctOptionId/);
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


test('recompensas não expõem estoque exato e senha volta a ficar oculta após login', () => {
  const component = readFileSync(componentUrl, 'utf8');
  assert.doesNotMatch(component, /no estoque hoje/);
  assert.match(component, /passwordInput\.value = '';[\s\S]{0,250}passwordInput\.type = 'password'/);
  assert.match(component, /passwordToggle\.setAttribute\('aria-pressed', 'false'\)/);
});


test('campo de autenticação identifica explicitamente o PIN de quatro dígitos', () => {
  const html = readFileSync(distUrl, 'utf8');
  assert.match(html, /<label for="aventureiro-password"[^>]*>PIN de 4 dígitos<\/label>/);
});


test('vitrine de estoque é uma divulgação nativa com dados e estado de erro', () => {
  const html = readFileSync(distUrl, 'utf8');
  assert.match(html, /<details[^>]*data-inventory/);
  for (const hook of ['data-inventory-list', 'data-inventory-updated', 'data-inventory-error']) {
    assert.ok(html.includes(hook), `hook ${hook} ausente`);
  }
  assert.match(html, /Estoque da Guilda/);
});


test('aba Quests tem descrição própria e painéis separados por área', () => {
  const eventApp = readFileSync(new URL('../src/components/evento/EventApp.astro', import.meta.url), 'utf8');
  const adventure = readFileSync(componentUrl, 'utf8');
  assert.match(eventApp, /quests: \{title: 'Quests', description: 'Consulte e filtre as missões da sua jornada\.'/);
  assert.match(adventure, /currentArea = detail\.area/);
  assert.match(adventure, /passport\.hidden = !state\.authenticated \|\| currentArea !== 'passport'/);
  assert.match(adventure, /catalog\.hidden = !state\.authenticated \|\| currentArea !== 'quests'/);
  assert.match(adventure, /loginPanel\.hidden = state\.authenticated \|\| currentArea !== 'login'/);
});


test('troca de área atualiza visibilidade sem despachar uma nova sessão', () => {
  const adventure = readFileSync(componentUrl, 'utf8');
  const listener = adventure.match(/addEventListener\('animeinga:area'[\s\S]*?document\.addEventListener\('animeinga:expire'/)?.[0] ?? '';
  assert.ok(listener, 'listener de área não encontrado');
  assert.match(listener, /renderPassport\(state\)/);
  assert.match(listener, /renderInventory\(state\)/);
  assert.match(listener, /renderQuests\(state\)/);
  assert.doesNotMatch(listener, /render\(controller\.getState\(\)\)/);
  assert.doesNotMatch(listener, /dispatchEvent|animeinga:session/);
});
