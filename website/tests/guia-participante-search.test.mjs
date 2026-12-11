import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const helperUrl = new URL('../src/lib/guia-participante-search.ts', import.meta.url);
const pageUrl = new URL('../src/pages/guia-participante.astro', import.meta.url);
const distUrl = new URL('../dist/guia-participante.html', import.meta.url);

test('normalização remove acentos, ignora caixa e consolida espaços', async () => {
  const {normalizeGuideSearch} = await import(helperUrl.href);
  assert.equal(normalizeGuideSearch('  Criança\t MÉDICO  '), 'crianca medico');
  assert.equal(normalizeGuideSearch('Ação'), 'acao');
  assert.equal(normalizeGuideSearch('   '), '');
});

test('busca encontra singular, plural e texto sem acentos', async () => {
  const {matchesGuideQuery} = await import(helperUrl.href);
  assert.equal(matchesGuideQuery('Marmita', ['Refeições e marmitas']), true);
  assert.equal(matchesGuideQuery('criança', ['Alimentação para criancas']), true);
  assert.equal(matchesGuideQuery('laudo médico', ['Apresentar laudo médico obrigatório']), true);
});

test('todas as palavras precisam existir, mesmo distribuídas entre título e keywords', async () => {
  const {matchesGuideQuery} = await import(helperUrl.href);
  assert.equal(matchesGuideQuery('laudo médico', ['Laudo obrigatório', 'documento médico']), true);
  assert.equal(matchesGuideQuery('laudo veterinário', ['Laudo obrigatório', 'documento médico']), false);
  assert.equal(matchesGuideQuery('termo inexistente', ['Alimentos e bebidas']), false);
});

test('consulta vazia ou composta só de espaços mantém todo o conteúdo', async () => {
  const {matchesGuideQuery} = await import(helperUrl.href);
  assert.equal(matchesGuideQuery('', ['qualquer conteúdo']), true);
  assert.equal(matchesGuideQuery('   ', ['qualquer conteúdo']), true);
});

test('página usa o componente específico do guia', () => {
  const source = readFileSync(pageUrl, 'utf8');
  assert.match(source, /import ParticipantGuide from '\.\.\/components\/ParticipantGuide\.astro'/);
  assert.match(source, /<ParticipantGuide content=\{content\}/);
});

test('HTML gerado oferece busca rotulada, acesso rápido e estados anunciáveis', () => {
  const html = readFileSync(distUrl, 'utf8');
  assert.match(html, /<search(?:\s|>)/);
  assert.match(html, /<label for="guia-busca">/);
  assert.match(html, /<input[^>]*id="guia-busca"[^>]*type="search"/);
  assert.match(html, /<nav[^>]*aria-label="Seções do guia"/);
  assert.match(html, /aria-live="polite"/);
  assert.match(html, /<button[^>]*type="button"[^>]*data-guide-clear[^>]*>/);
  assert.match(html, /Nenhum tópico encontrado/);
});

test('HTML inicial conserva tópicos, âncoras e não expõe os arquivos de origem', () => {
  const html = readFileSync(distUrl, 'utf8');
  assert.match(html, /<section[^>]*id="alimentos"[^>]*data-guide-section/);
  assert.match(html, /<article[^>]*id="alimentos-preparados"[^>]*data-guide-topic/);
  assert.match(html, /Alimentos manipulados \/ preparados/);
  assert.match(html, /CIPTEA/);
  assert.match(html, /Como funciona a triagem de props/);
  assert.match(html, /<ol[^>]*>\s*<li>Passo 1/);
  assert.doesNotMatch(html, /materiais_instagram|\.docx|\.pdf/i);
});
