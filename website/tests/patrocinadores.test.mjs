import {test} from 'node:test';
import assert from 'node:assert/strict';
import {existsSync, readFileSync} from 'node:fs';
import {join} from 'node:path';

const data = JSON.parse(readFileSync(new URL('../src/data/patrocinadores.json', import.meta.url), 'utf8'));
const publicDir = new URL('../public', import.meta.url).pathname;
const distDir = new URL('../dist', import.meta.url).pathname;

const allGroups = [data.realizacao, data.apoio, data.patrocinadores];
const allItems = allGroups.flatMap((group) => group.items);

test('todos os 10 logos existem em website/public e são PNG válidos', () => {
  assert.equal(allItems.length, 10);
  const pngSignature = Buffer.from([0x89, 0x50, 0x4e, 0x47]);

  for (const item of allItems) {
    assert.ok(item.image.startsWith('/img/patrocinadores/'), `caminho inesperado: ${item.image}`);
    const filePath = join(publicDir, item.image.replace(/^\//, ''));
    assert.ok(existsSync(filePath), `arquivo ausente: ${filePath}`);
    const fileData = readFileSync(filePath);
    const header = fileData.subarray(0, 4);
    assert.deepEqual(header, pngSignature, `arquivo não é PNG válido: ${filePath}`);
    const actualWidth = fileData.readUInt32BE(16);
    const actualHeight = fileData.readUInt32BE(20);
    assert.equal(item.width, actualWidth, `largura divergente para ${item.id}: JSON=${item.width}, PNG=${actualWidth}`);
    assert.equal(item.height, actualHeight, `altura divergente para ${item.id}: JSON=${item.height}, PNG=${actualHeight}`);
  }
});

test('grupos preservam a ordem e composição originais', () => {
  assert.deepEqual(
    data.realizacao.items.map((item) => item.id),
    ['srm'],
  );
  assert.deepEqual(
    data.apoio.items.map((item) => item.id),
    ['prefeitura-maringa', 'unicive'],
  );
  assert.deepEqual(
    data.patrocinadores.items.map((item) => item.id),
    [
      'syma-solutions',
      'bless-internet',
      'rpc',
      'cashfast',
      'rafael-garcia-arquitetura',
      'ranking-growth-hacking',
      'metanoia-eventos',
    ],
  );
});

test('hierarquia visual prioriza Realização > Apoio > Patrocinadores', () => {
  const minRealizacao = Math.min(...data.realizacao.items.map((item) => item.displayHeight));
  const maxApoio = Math.max(...data.apoio.items.map((item) => item.displayHeight));
  const minApoio = Math.min(...data.apoio.items.map((item) => item.displayHeight));
  const maxPatrocinadores = Math.max(...data.patrocinadores.items.map((item) => item.displayHeight));

  assert.ok(
    minRealizacao > maxApoio,
    `Realização (${minRealizacao}px) deve ser maior que Apoio (${maxApoio}px)`,
  );
  assert.ok(
    minApoio > maxPatrocinadores,
    `Apoio (${minApoio}px) deve ser maior que Patrocinadores (${maxPatrocinadores}px)`,
  );
});

for (const page of ['index.html', 'sobre.html', 'cronograma.html']) {
  test(`${page}: rodapé global renderiza patrocinadores com caminhos relativos e atributos de acessibilidade`, () => {
    const html = readFileSync(join(distDir, page), 'utf8');
    assert.match(html, /class="footer-sponsors"/);
    assert.match(html, />Realização</);
    assert.match(html, />Apoio</);
    assert.match(html, />Patrocinadores</);

    for (const item of allItems) {
      const escapedAlt = item.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const expectedSrc = `.${item.image}`.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const imgRegex = new RegExp(`<img\\b[^>]*src="${expectedSrc}"[^>]*>`, 'i');
      const match = html.match(imgRegex);
      assert.ok(match, `${page}: imagem não encontrada com src=.${item.image}`);
      const imgTag = match[0];
      assert.match(imgTag, new RegExp(`alt="${escapedAlt}"`), `${page}: alt incorreto para ${item.id}`);
      assert.match(imgTag, /loading="lazy"/, `${page}: faltou loading="lazy" em ${item.id}`);
      assert.match(imgTag, /width="\d+"/, `${page}: faltou width em ${item.id}`);
      assert.match(imgTag, /height="\d+"/, `${page}: faltou height em ${item.id}`);
    }
  });
}

test('index.html: renderiza as 9 URLs como links externos seguros e mantém Ranking Growth Hacking sem link', () => {
  const html = readFileSync(join(distDir, 'index.html'), 'utf8');
  const expectedUrls = {
    srm: 'https://srm.org.br/site/',
    'prefeitura-maringa': 'https://www.maringa.pr.gov.br',
    unicive: 'https://unicive.com',
    'syma-solutions': 'https://www.syma.com.br/',
    'bless-internet': 'https://blessinternet.com.br/',
    rpc: 'https://redeglobo.globo.com/rpc/',
    cashfast: 'https://www.cashfast.com.br',
    'rafael-garcia-arquitetura': 'https://www.instagram.com/rafaelgarciaarquitetura/',
    'metanoia-eventos': 'https://metanoiagg.com.br',
  };

  for (const item of allItems) {
    if (item.id === 'ranking-growth-hacking') {
      assert.equal(item.url, '', 'ranking-growth-hacking deve permanecer sem url');
      assert.doesNotMatch(
        html,
        /<a\b[^>]*class="footer-sponsors__link"[^>]*>\s*<img\b[^>]*alt="Ranking Growth Hacking"/i,
        'Ranking Growth Hacking não deve estar envolto em link',
      );
      continue;
    }

    const expectedUrl = expectedUrls[item.id];
    assert.equal(item.url, expectedUrl, `url inesperada para ${item.id}`);
    const escapedUrl = expectedUrl.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const escapedAlt = item.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const linkRegex = new RegExp(
      `<a\\b([^>]*href="${escapedUrl}"[^>]*)>\\s*<img\\b[^>]*alt="${escapedAlt}"`,
      'i',
    );
    const match = html.match(linkRegex);
    assert.ok(match, `link não encontrado para ${item.id} (${expectedUrl})`);
    assert.match(match[1], /target="_blank"/, `${item.id}: faltou target="_blank"`);
    assert.match(match[1], /rel="[^"]*noopener[^"]*noreferrer[^"]*"/, `${item.id}: faltou rel="noopener noreferrer"`);
  }
});
