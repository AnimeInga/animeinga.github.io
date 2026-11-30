import {test} from 'node:test';
import assert from 'node:assert/strict';
import {existsSync, readFileSync} from 'node:fs';

const dataUrl = new URL('../src/data/animeinga-tech.json', import.meta.url);
const pageUrl = new URL('../src/pages/animeinga-tech.astro', import.meta.url);

test('AnimeIngá Tech: conteúdo e template existem', () => {
  assert.ok(existsSync(dataUrl), 'data/animeinga-tech.json não existe');
  assert.ok(existsSync(pageUrl), 'pages/animeinga-tech.astro não existe');
});

test('AnimeIngá Tech: equipe, cronograma e participação estão publicados', () => {
  const data = JSON.parse(readFileSync(dataUrl, 'utf8'));
  const content = JSON.stringify(data).toLocaleLowerCase('pt-BR');

  assert.match(content, /animeingá tech/);
  assert.match(content, /enderson menezes/);
  assert.match(content, /ariel toniatto/);
  assert.match(content, /evaldo/);
  assert.match(content, /gustavo henrique/);
  assert.match(content, /desenvolvedor/);
  assert.match(content, /gabriela baroni/);
  assert.match(content, /psicóloga/);
  assert.match(content, /01\/12\/2026/);
  assert.match(content, /06\/12\/2026/);
  assert.match(content, /23h59/);
  assert.match(content, /08\/12\/2026/);
  assert.match(content, /12 e 13\/12\/2026/);
  assert.match(content, /5 \(cinco\) finalistas/);
  assert.match(content, /14 \(quatorze\) a 21 \(vinte e um\) anos/);
  assert.match(content, /até 3 \(três\) integrantes/);
  assert.match(content, /responsável legal/);
});

test('AnimeIngá Tech: modelo de declaração contém nascimento e assinatura gov.br', () => {
  const data = JSON.parse(readFileSync(dataUrl, 'utf8'));
  const content = JSON.stringify(data).toLocaleLowerCase('pt-BR');

  assert.match(content, /declaracao-responsavel/);
  assert.match(content, /modelo de declaração/);
  assert.match(content, /data de nascimento do responsável legal/);
  assert.match(content, /data de nascimento de cada participante/);
  assert.match(content, /maiores e menores de idade/);
  assert.match(content, /assinatura eletrônica/);
  assert.match(content, /gov\.br/);
  assert.match(content, /pdf/);

  const declaration = data.sections.find((section) => section.id === 'declaracao-responsavel');
  assert.equal(declaration.subsections, undefined, 'O site não deve duplicar os subitens do PDF');
});

test('AnimeIngá Tech: PDF preenchível existe e possui download no modelo', () => {
  const pdfUrl = new URL('../public/docs/declaracao-autorizacao-responsavel-legal-animeinga-tech-2026.pdf', import.meta.url);
  const data = JSON.parse(readFileSync(dataUrl, 'utf8'));
  const page = readFileSync(pageUrl, 'utf8');
  const declaration = data.sections.find((section) => section.id === 'declaracao-responsavel');

  assert.ok(existsSync(pdfUrl), 'PDF preenchível não existe');
  assert.equal(declaration.documentUrl, '/docs/declaracao-autorizacao-responsavel-legal-animeinga-tech-2026.pdf');
  assert.match(page, /section\.documentUrl/);
  assert.match(page, /Baixar PDF preenchível/);
  assert.match(page, /22 campos editáveis/);
  assert.match(page, /download/);
});

test('AnimeIngá Tech: autoria, direitos e revisão jurídica estão claros', () => {
  const data = JSON.parse(readFileSync(dataUrl, 'utf8'));
  const content = JSON.stringify(data).toLocaleLowerCase('pt-BR');

  assert.match(content, /terceiriz/);
  assert.match(content, /inteligência artificial/);
  assert.match(content, /declar/);
  assert.match(content, /não.*adquir/);
  assert.match(content, /titularidade/);
  assert.match(content, /não exclusiva/);
  assert.match(content, /exploração comercial/);
  assert.match(content, /direito de imagem/);
  assert.match(content, /lgpd/);
  assert.match(content, /revisão jurídica/);
  assert.equal(data.formUrl, 'https://forms.gle/6PWnNKMq8gzZ3Ytk7');
});

test('AnimeIngá Tech: botão só vira link quando formUrl estiver preenchido', () => {
  const page = readFileSync(pageUrl, 'utf8');

  assert.match(page, /data\.formUrl\s*\?/);
  assert.match(page, /target="_blank"/);
  assert.match(page, /rel="noopener noreferrer"/);
  assert.match(page, /btn--disabled/);
  assert.match(page, /Inscrições em breve/);
});

test('AnimeIngá Tech: aparece como atração sem item próprio no menu principal', () => {
  const layout = readFileSync(new URL('../src/layouts/Layout.astro', import.meta.url), 'utf8');
  const competitions = JSON.parse(readFileSync(new URL('../src/data/competitions.json', import.meta.url), 'utf8'));
  const tech = competitions.competitions.find((competition) => competition.id === 'animeinga-tech');

  assert.doesNotMatch(layout, /\{href: 'animeinga-tech\.html', label: 'AnimeIngá Tech'\}/);
  assert.ok(tech, 'AnimeIngá Tech não está em competitions.json');
  assert.equal(tech.regulationUrl, 'animeinga-tech.html');
  assert.equal(tech.registrationUrl, 'https://forms.gle/6PWnNKMq8gzZ3Ytk7');
  assert.equal(tech.status, 'inscricoes');
});

test('Apps Script: gerador existe e configura o formulário oficial', () => {
  const scriptUrl = new URL('../scripts/appscript.gs', import.meta.url);
  assert.ok(existsSync(scriptUrl), 'scripts/appscript.gs não existe');
  const script = readFileSync(scriptUrl, 'utf8');

  assert.match(script, /function criarFormularioAnimeIngaTech\(\)/);
  assert.match(script, /FormApp\.create\('AnimeIngá Tech 2026 — Inscrição de Projetos'\)/);
  assert.match(script, /setCollectEmail\(true\)/);
  assert.match(script, /setLimitOneResponsePerUser\(true\)/);
  assert.match(script, /setConfirmationMessage\(/);
  assert.match(script, /https:\/\/animeinga\.com\.br\/animeinga-tech\.html/);
  assert.match(script, /06\/12\/2026/);
  assert.match(script, /23h59/);
  assert.match(script, /getPublishedUrl\(\)/);
  assert.match(script, /getEditUrl\(\)/);
  assert.match(script, /formId/);
});

test('Apps Script: cobre participantes, projeto, autoria e aceites separados', () => {
  const script = readFileSync(new URL('../scripts/appscript.gs', import.meta.url), 'utf8');

  for (const expected of [
    'Nome completo do responsável pela inscrição',
    'Data de nascimento do responsável pela inscrição',
    'Dados dos demais integrantes',
    'Nome do projeto',
    'Resumo do projeto',
    'Contribuição de cada integrante',
    'Link do site ou demonstração',
    'Link do repositório ou amostra de código',
    'Link da apresentação',
    'Uso de inteligência artificial',
    'ACEITE — REGULAMENTO',
    'ACEITE — VERACIDADE E AUTORIA',
    'ACEITE — LICENÇA LIMITADA',
    'ACEITE — PRIVACIDADE E LGPD',
    'ACEITE — DIREITO DE IMAGEM',
  ]) {
    assert.ok(script.includes(expected), `Campo ou aceite ausente: ${expected}`);
  }

  assert.match(script, /terceirizados/);
  assert.match(script, /setRequired\(true\)/);
  assert.doesNotMatch(script, /addFileUploadItem|SpreadsheetApp|\bCPF\b/i);
});

test('Apps Script: declaração exige apenas upload manual de PDF assinado', () => {
  const script = readFileSync(new URL('../scripts/appscript.gs', import.meta.url), 'utf8');

  assert.match(script, /Envio da declaração de autorização do responsável legal/);
  assert.match(script, /ETAPA MANUAL OBRIGATÓRIA/);
  assert.match(script, /Upload de arquivo/);
  assert.match(script, /PDF/);
  assert.match(script, /gov\.br/);
  assert.match(script, /Baixe o PDF preenchível/);
  assert.doesNotMatch(script, /addText\(form, 'Nome completo do responsável legal'/);
  assert.doesNotMatch(script, /addText\(form, 'Contato do responsável legal'/);
  assert.doesNotMatch(script, /addText\(form, 'E-mail do responsável legal'/);
});
