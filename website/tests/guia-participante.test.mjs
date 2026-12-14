import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const dataUrl = new URL('../src/data/guia-participante.json', import.meta.url);
const readContent = () => JSON.parse(readFileSync(dataUrl, 'utf8'));

test('guia tem as seis seções previstas e tópicos indexáveis com IDs únicos', () => {
  const content = readContent();
  assert.deepEqual(content.sections.map((section) => section.id), [
    'doacao',
    'alimentos',
    'acessibilidade',
    'cosplay',
    'proibidos',
    'portaria',
  ]);

  const sectionIds = content.sections.map((section) => section.id);
  const topics = content.sections.flatMap((section) => section.topics ?? []);
  const topicIds = topics.map((topic) => topic.id);
  assert.equal(new Set(sectionIds).size, sectionIds.length);
  assert.equal(new Set(topicIds).size, topicIds.length);
  assert.ok(topics.length > 0);

  for (const topic of topics) {
    assert.ok(topic.title, 'todo tópico precisa de título');
    assert.ok(Array.isArray(topic.keywords) && topic.keywords.length > 0, `${topic.id} precisa de palavras-chave`);
    assert.ok(topic.paragraphs?.length || topic.bullets?.length, `${topic.id} precisa de conteúdo`);
  }
});

test('guia é identificado como referência histórica da edição 2026', () => {
  const content = readContent();
  assert.match(content.subtitle, /edição 2026/i);
  assert.match(content.intro, /edição 2026/i);
  assert.doesNotMatch(content.subtitle + content.intro, /antes de sair de casa|aproveitar o evento/i);
});

test('doação de 1 kg é somente de alimento, recomendada e não obrigatória', () => {
  const content = readContent();
  const donation = content.sections.find((section) => section.id === 'doacao');
  const text = JSON.stringify(donation);

  assert.match(text, /1 kg de alimento não perecível é recomendada, mas não obrigatória/);
  assert.doesNotMatch(JSON.stringify(content), /\bração\b/i);
});

test('alimentos manipulados ou preparados seguem integralmente a orientação atualizada', () => {
  const content = readContent();
  const topic = content.sections
    .find((section) => section.id === 'alimentos')
    ?.topics.find((item) => item.id === 'alimentos-preparados');

  assert.equal(topic?.title, 'Alimentos manipulados / preparados');
  assert.deepEqual(topic?.paragraphs, [
    'Refeições caseiras, marmitas ou alimentos abertos/manipulados só serão liberados mediante apresentação de laudo médico comprovando restrição ou condição alimentar, como diabetes, intolerâncias severas ou alergias, ou em caso de alimentação de crianças de até 02 anos. O laudo deve estar obrigatoriamente no nome do participante, acompanhado de documento oficial com foto. Os vasilhames deverão ser transparentes e de plástico.',
  ]);
});

test('acessibilidade informa público, documentos e benefícios do atendimento preferencial', () => {
  const content = readContent();
  const accessibility = JSON.stringify(content.sections.find((section) => section.id === 'acessibilidade'));

  for (const expected of [
    'CIPTEA',
    '60 anos',
    'gestantes',
    'lactantes',
    'mobilidade reduzida',
    'a partir das 9h',
    'Palco Principal',
    'acompanhantes',
  ]) {
    assert.match(accessibility, new RegExp(expected, 'i'));
  }
});

test('cosplay diferencia materiais liberados sob inspeção de itens inseguros', () => {
  const content = readContent();
  const cosplay = JSON.stringify(content.sections.find((section) => section.id === 'cosplay'));

  for (const expected of [
    'EVA',
    'balsa',
    'cordas frouxas',
    'ponta laranja ou vermelha',
    'totalmente descarregados',
    'conferência tátil e visual',
    'Passo 5',
    'comprometam a circulação',
  ]) {
    assert.match(cosplay, new RegExp(expected, 'i'));
  }
});

test('lista de proibidos conserva todas as categorias dos materiais de origem', () => {
  const content = readContent();
  const prohibited = JSON.stringify(content.sections.find((section) => section.id === 'proibidos'));

  for (const expected of [
    'cigarros',
    'vapes',
    'armas de fogo',
    'armas de pressão',
    'armas brancas',
    'artes marciais',
    'armas de arremesso',
    'munição',
    'objetos contundentes',
    'ferramentas',
    'perfurantes e cortantes',
    'correntes e chicotes',
    'dispositivos elétricos',
    'explosivos e pirotecnia',
    'inflamáveis e aerossóis',
    'substâncias perigosas',
    'vidro e objetos quebráveis',
    'recipientes opacos',
  ]) {
    assert.match(prohibited, new RegExp(expected, 'i'));
  }
});
