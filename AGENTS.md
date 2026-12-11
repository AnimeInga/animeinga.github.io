# AGENTS.md — AnimeIngá Website

Este documento orienta agentes, colaboradores e futuros mantenedores que trabalharem no site do AnimeIngá.

## Sobre o projeto

O site do AnimeIngá é a página oficial do maior evento de cultura pop e japonesa de Maringá.

- **Stack atual**: [Astro 5](https://astro.build/) (site estático, zero JavaScript por padrão, ilhas de interatividade via scripts inline) e GitHub Pages.
- **Idioma padrão**: português do Brasil (`pt-BR`).
- **Domínio**: https://animeinga.com.br

## Estrutura de diretórios

```
.
├── archive/2023/          # Conteúdo da edição 2023 (arquivado para consulta)
├── website/               # Código-fonte do site atual (Astro)
│   ├── src/
│   │   ├── data/          # TODO o conteúdo editável (JSONs com campo _leia-me)
│   │   ├── pages/         # Páginas (.astro) — index, sobre, equipe, animeinga-tech, aventureiro, cronograma, regulamentos, regulamento-artists-alley, regulamento-concurso-cosplay, regulamento-concurso-kpop, comercial
│   │   ├── components/    # Countdown, Marquee, SakuraFall
│   │   ├── layouts/       # Layout.astro (head com SEO completo)
│   │   └── styles/        # global.css (design system: variáveis CSS)
│   ├── public/            # Assets estáticos (logo, ícones, og-image, CNAME, robots.txt)
│   ├── scripts/           # relative-paths.mjs (pós-build) e appscript.gs (gerador manual do Google Forms do AnimeIngá Tech)
│   ├── astro.config.mjs
│   └── package.json
├── .github/workflows/     # Workflows de CI/CD
├── README.md
└── AGENTS.md              # Este arquivo
```

### `archive/2023/`

- Apenas **conteúdo** da edição 2023 (textos, imagens, vídeos, PDFs).
- Não deve ser alterado, exceto para correções pontuais de arquivo corrompido.
- Não publicar este diretório no site.

### Assets de logo

- `public/img/logo.png` — Logo original, otimizada para fundos claros.
- `public/img/logo-dark.png` — Versão com o texto "ANIME" em branco, usada no tema escuro do site.
- `public/img/og-image.png` — Imagem de compartilhamento (Open Graph, 1200×630).

### `website/src/data/`

- **Toda edição de conteúdo rotineira acontece aqui**, sem tocar em código.
- Cada JSON possui um campo `_leia-me` com instruções específicas.
- URLs vazias em `competitions.json` mantêm os botões desabilitados com a faixa "EM BREVE"; ao preencher a URL, o botão é ativado automaticamente.
- `regulamento-artists-alley.json` é a fonte da página `regulamento-artists-alley.html`; os itens de cada seção são uma lista ordenada e se renumeram sozinhos.
- `regulamento-concurso-cosplay.json` e `regulamento-concurso-kpop.json` seguem o mesmo modelo da página de regulamento com numeração oficial, subseções, cronograma e botões de inscrição.
- `animeinga-tech.json` é a fonte da página `animeinga-tech.html` e reúne apresentação, equipe, cronograma, regulamento e termos do projeto. O campo `formUrl` recebe a URL pública gerada por `scripts/appscript.gs`; enquanto estiver vazio, o botão de inscrição permanece desabilitado. O modelo preenchível da declaração de responsável legal está em `public/docs/declaracao-autorizacao-responsavel-legal-animeinga-tech-2026.pdf` e é vinculado pelo campo `documentUrl`.
- `aventureiro.json` configura a Central do Aventureiro: `apiBaseUrl` e `publicKey`. A chave `evm_pk_...` é pública e pode aparecer no frontend; tokens de participantes e chaves administrativas nunca devem ser gravados nesse arquivo. A plataforma Eventos.Maringa.Br é usada somente como API, sem links para o frontend externo.
- `cronograma.json` é a fonte única da página `cronograma.html` e do resumo da home. Mantém os horários oficiais separados por dia e classifica cada evento com `area="palco"` ou `area="atividade"`; a página agrupa os dois blocos e a home destaca somente atrações confirmadas do Palco Principal. A rota interna do aplicativo é `aventureiro.html`. A futura API da TV não deve ser consumida até ter um contrato documentado.

### Aplicativo modular do evento

- `src/components/evento/` contém a shell e as áreas públicas/privadas; `EventApp.astro` coordena a navegação sem duplicar autenticação.
- `src/lib/evento-*.ts` separa configuração, flags, controladores de domínio e o polling da TV. O cliente compartilhado está em `aventureiro-api.ts`.
- `/config` deve ser lido na inicialização e após 403 de recurso. Flags ausentes ficam desativadas; conteúdo com flags locais usa a regra mais restritiva.
- Menores e faixa etária desconhecida nunca chamam perfil ou consentimento. A TV usa intervalo de 15 segundos somente com LIVE_TV, aba ativa e documento visível.
- O OpenAPI oficial usado pelos contratos está em `https://eventosmaringa.kimi.place/openapi.json`. Testes usam mocks e nunca executam escritas reais.

## Como rodar localmente

Usando o Makefile (recomendado):

```bash
make install   # instala dependências
make dev       # inicia o servidor de desenvolvimento
```

Ou diretamente via npm:

```bash
cd website
npm install
npm run dev
```

O servidor de desenvolvimento iniciará em http://localhost:4321.

## Build e testes

Antes de finalizar qualquer alteração, execute:

```bash
cd website
npm run build
```

O build deve passar sem erros e gera `website/dist/` (incluindo `sitemap.xml`).

## Padrões de código

- Componentes e páginas em **Astro**; interatividade via `<script>` inline no próprio componente (sem framework JS no cliente).
- Respeitar `prefers-reduced-motion` em qualquer animação.
- Manter o tema escuro como padrão (variáveis em `src/styles/global.css`).
- Textos do site devem estar em português do Brasil.
- Imagens devem ser otimizadas antes de commitar.
- Links internos usam formato de arquivo (`sobre.html`, `equipe.html`...), pois o build usa `format: 'file'`.

## Adicionando novas páginas

1. Criar o arquivo `.astro` em `website/src/pages/`.
2. Usar o `Layout` (`src/layouts/Layout.astro`) para manter navbar, footer e SEO.
3. Adicionar o link no array `navItems` do `Layout.astro`, se a página for de navegação principal.

## Deploy

O deploy é automático via GitHub Actions:

- Push na branch `main` → publica em `gh-pages` (produção).
- Push na branch `develop` → publica em `gh-pages-develop` (homologação).

O arquivo `website/public/CNAME` garante o domínio customizado `animeinga.com.br`.

## Cuidados importantes

- Não mover, renomear ou deletar `archive/2023/` sem autorização da organização.
- Não subir segredos, tokens ou dados pessoais no repositório.
- Sempre verificar se o build passa antes de abrir PR.

## Contato

- E-mail: contato@animeinga.com.br
- Instagram: https://instagram.com/animeinga
- GitHub: https://github.com/animeinga
