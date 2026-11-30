/*
 * Como usar:
 * 1. Acesse https://script.google.com com a conta Google da organização.
 * 2. Crie um novo projeto, apague o código inicial e cole este arquivo.
 * 3. Execute uma única vez a função criarFormularioAnimeIngaTech e autorize o acesso ao Google Forms.
 * 4. ETAPA MANUAL OBRIGATÓRIA: na seção 3, adicione a pergunta "Envio da declaração de autorização do responsável legal" com o tipo "Upload de arquivo". Configure 1 arquivo PDF de até 10 MB e deixe a resposta opcional, pois o documento só é exigido quando houver menor. O Apps Script e a API do Forms não permitem criar essa pergunta automaticamente.
 * 5. No log, copie publishedUrl e preencha formUrl em website/src/data/animeinga-tech.json.
 * 6. Revise o formulário antes da divulgação. A limitação a uma resposta e o upload exigem login na conta Google.
 * O formulário é criado somente após a execução manual; nenhum recurso externo é criado pelo build do site.
 */

const REGULAMENTO_URL = 'https://animeinga.com.br/animeinga-tech.html';

function criarFormularioAnimeIngaTech() {
  const form = FormApp.create('AnimeIngá Tech 2026 — Inscrição de Projetos');

  form
    .setDescription(
      'Inscrições para sistemas e startups desenvolvidos por jovens de 14 a 21 anos.\n\n' +
      'Inscrições de 01/12/2026 até 06/12/2026, às 23h59, no horário de Brasília. ' +
      'Cinco projetos serão selecionados para compartilhar o estande único do AnimeIngá Tech no AnimeIngá, nos dias 12 e 13/12/2026.\n\n' +
      'Leia o regulamento, a licença limitada, o termo de imagem e o aviso de privacidade antes de continuar:\n' +
      REGULAMENTO_URL + '\n\n' +
      'A AnimeIngá não adquire a propriedade de nenhum projeto ou código-fonte. ' +
      'O e-mail será coletado e cada conta poderá enviar uma resposta.'
    )
    .setCollectEmail(true)
    .setLimitOneResponsePerUser(true)
    .setProgressBar(true)
    .setAllowResponseEdits(true)
    .setAcceptingResponses(true)
    .setConfirmationMessage(
      'Inscrição enviada. A equipe AnimeIngá Tech analisará as informações e os materiais. ' +
      'Os cinco finalistas serão divulgados em 08/12/2026 nos canais oficiais. ' +
      'Mantenha os links acessíveis e acompanhe o e-mail informado.'
    );

  addSection(
    form,
    '1. Responsável pela inscrição',
    'A pessoa que preencher este formulário será o contato principal do projeto. Em equipes, ela declara que todos os integrantes conhecem e aceitam as regras.'
  );
  addText(form, 'Nome completo do responsável pela inscrição', 'Informe o nome civil completo, sem apelidos.', true);
  addDate(form, 'Data de nascimento do responsável pela inscrição', 'Todos os integrantes devem ter de 14 a 21 anos, inclusive, na data da inscrição.', true);
  addText(form, 'Telefone/WhatsApp do responsável pela inscrição', 'Inclua o DDD. Exemplo: (44) 99999-9999.', true);
  addText(form, 'Cidade e UF', 'Exemplo: Maringá — PR.', true);

  addSection(
    form,
    '2. Participação individual ou em equipe',
    'Equipes podem ter até três integrantes, incluindo o responsável pela inscrição. Todos devem ter de 14 a 21 anos e participar efetivamente do desenvolvimento.'
  );
  addMultipleChoice(form, 'Modalidade da inscrição', '', ['Individual', 'Equipe de até 3 integrantes'], true);
  addText(form, 'Nome da equipe', 'Preencha somente se a inscrição for em equipe e houver um nome de equipe.', false);
  addParagraph(
    form,
    'Dados dos demais integrantes',
    'Em equipes, informe uma pessoa por linha no formato: nome completo | data de nascimento | função no projeto | e-mail. Não repita o responsável pela inscrição. Em inscrições individuais, escreva "Não se aplica".',
    true
  );
  addAcceptance(
    form,
    'CONFIRMAÇÃO — IDADE E COMPOSIÇÃO DA EQUIPE',
    'Confirmo que todos os integrantes têm de 14 a 21 anos na data da inscrição, que a equipe possui no máximo três integrantes e que nenhum integrante participa de outra inscrição.',
    'Confirmo as informações sobre idade e composição da equipe.'
  );

  addSection(
    form,
    '3. Envio da declaração de autorização do responsável legal',
    'Obrigatório somente quando houver participante menor de 18 anos. Baixe o PDF preenchível disponível em ' + REGULAMENTO_URL + '#declaracao-responsavel, preencha os campos do responsável legal e de todos os participantes, maiores ou menores de idade, salve o documento e realize a assinatura eletrônica pelo gov.br. Envie um único PDF assinado na pergunta de upload desta seção. Se todos os integrantes forem maiores de idade, prossiga sem enviar o documento.'
  );

  addSection(
    form,
    '4. Sobre o projeto',
    'Descreva a solução com clareza. A comissão considerará inovação, execução e qualidade técnica, impacto, apresentação, viabilidade e clareza da demonstração.'
  );
  addText(form, 'Nome do projeto', 'Informe o nome oficial ou o nome provisório utilizado pela equipe.', true);
  addMultipleChoice(
    form,
    'Categoria principal',
    'Escolha a categoria que melhor representa o projeto.',
    ['Sistema ou plataforma', 'Aplicativo', 'Jogo digital', 'Startup ou produto digital', 'Ferramenta digital', 'Outro'],
    true
  );
  addParagraph(form, 'Resumo do projeto', 'Explique em poucas linhas o que o projeto faz e para quem ele foi criado.', true);
  addParagraph(form, 'Problema ou oportunidade', 'Qual problema ou necessidade motivou o desenvolvimento?', true);
  addParagraph(form, 'Solução e principais funcionalidades', 'Descreva como o projeto resolve o problema e quais funcionalidades já existem.', true);
  addMultipleChoice(
    form,
    'Estágio atual do projeto',
    '',
    ['Protótipo', 'Versão funcional em testes', 'Projeto em uso ou validação com usuários', 'Startup em operação'],
    true
  );
  addParagraph(form, 'Tecnologias, ferramentas e serviços utilizados', 'Inclua linguagens, bibliotecas, frameworks, plataformas, hospedagem e APIs relevantes.', true);
  addParagraph(form, 'Contribuição de cada integrante', 'Informe o que cada pessoa desenvolveu ou executou efetivamente. Em inscrição individual, descreva sua própria contribuição.', true);
  addParagraph(form, 'Diferenciais e próximos passos', 'Explique o que diferencia o projeto, suas limitações atuais e como ele pode evoluir.', true);

  addSection(
    form,
    '5. Materiais para avaliação',
    'Envie links com acesso liberado à comissão até a divulgação dos finalistas. Informe ao menos um dos três links abaixo. Não inclua senhas, chaves de acesso ou dados pessoais de usuários.'
  );
  addText(form, 'Link do site ou demonstração', 'URL pública ou com acesso de leitura liberado para a comissão.', false);
  addText(form, 'Link do repositório ou amostra de código', 'O código não precisa ser público. Pode ser um repositório privado com leitura liberada ou uma amostra suficiente para avaliação.', false);
  addText(form, 'Link da apresentação', 'URL para slides, PDF, vídeo ou outro material de apresentação acessível sem download obrigatório.', false);
  addAcceptance(
    form,
    'CONFIRMAÇÃO — MATERIAIS DE AVALIAÇÃO',
    'Confirmo que informei ao menos um link válido, que o material permite conhecer adequadamente o projeto e que as permissões de acesso permanecerão ativas até 08/12/2026.',
    'Confirmo o envio e o acesso aos materiais.'
  );

  addSection(
    form,
    '6. Autoria, terceiros e inteligência artificial',
    'O núcleo do projeto deve ter sido concebido e desenvolvido pelos inscritos. Ferramentas, bibliotecas, infraestrutura e provedores de inteligência artificial são permitidos dentro das regras do regulamento.'
  );
  addAcceptance(
    form,
    'DECLARAÇÃO — DESENVOLVIMENTO PRÓPRIO',
    'Declaro que o projeto foi concebido e desenvolvido pelos inscritos, sem contratação de empresas ou profissionais terceirizados para executar seu desenvolvimento, e que os integrantes conseguem explicar suas contribuições.',
    'Declaro que o desenvolvimento é próprio e atende a essa regra.'
  );
  addAcceptance(
    form,
    'DECLARAÇÃO — RECURSOS E DIREITOS DE TERCEIROS',
    'Declaro que bibliotecas, APIs, fontes, imagens, marcas, dados e demais recursos de terceiros são utilizados conforme suas licenças e autorizações.',
    'Declaro que os recursos de terceiros estão regularmente utilizados.'
  );
  addMultipleChoice(
    form,
    'Uso de inteligência artificial',
    'A utilização é permitida, mas deve ser declarada. Isso não elimina pontos por si só.',
    ['Não utilizamos inteligência artificial no projeto.', 'Utilizamos inteligência artificial como ferramenta ou provedor no projeto.'],
    true
  );
  addParagraph(
    form,
    'Detalhes do uso de inteligência artificial',
    'Se utilizada, informe provedores ou ferramentas e as finalidades: programação, conteúdo, testes, documentação, prototipação ou outras. Se não utilizada, escreva "Não se aplica".',
    true
  );

  addSection(
    form,
    '7. Participação presencial',
    'Os cinco finalistas serão divulgados em 08/12/2026 e compartilharão o estande único do AnimeIngá Tech nos dias 12 e 13/12/2026. Nesse espaço, poderão abordar visitantes, apresentar seus projetos e divulgar sua participação na votação, conforme os horários e as orientações operacionais comunicados pela organização.'
  );
  addAcceptance(
    form,
    'CONFIRMAÇÃO — DISPONIBILIDADE E MATERIAIS',
    'Se selecionado, confirmo a disponibilidade para participar presencialmente, cumprir os horários, produzir os materiais necessários e submeter flyers e banners simples à aprovação prévia da organização.',
    'Confirmo a disponibilidade e as responsabilidades da participação presencial.'
  );
  addParagraph(form, 'Necessidades técnicas ou de acessibilidade', 'Descreva recursos ou adaptações necessários para a demonstração e participação. A organização avaliará a viabilidade e informará previamente a estrutura disponível.', false);

  addSection(
    form,
    '8. Regulamento, direitos e autorizações',
    'Os textos completos estão no site oficial. Os resumos abaixo não substituem a leitura integral: ' + REGULAMENTO_URL
  );
  addAcceptance(
    form,
    'ACEITE — REGULAMENTO',
    'Li o regulamento completo, incluindo elegibilidade, cronograma, seleção, participação presencial, votação, conduta e desclassificação: ' + REGULAMENTO_URL + '#regulamento',
    'Li e aceito o regulamento oficial.'
  );
  addAcceptance(
    form,
    'ACEITE — VERACIDADE E AUTORIA',
    'Declaro que todas as informações e declarações enviadas são verdadeiras e que a equipe poderá comprovar sua contribuição e autoria quando solicitado.',
    'Declaro a veracidade das informações e a autoria do projeto.'
  );
  addAcceptance(
    form,
    'ACEITE — LICENÇA LIMITADA',
    'Autorizo a avaliação interna e, se selecionado, a exibição e divulgação dos materiais relacionados ao AnimeIngá Tech 2026, nos limites do item 7 do regulamento. A AnimeIngá não adquire titularidade, exclusividade ou direito de exploração comercial independente. Termo completo: ' + REGULAMENTO_URL + '#propriedade-intelectual',
    'Concedo somente a licença limitada descrita no item 7 do regulamento.'
  );
  addAcceptance(
    form,
    'ACEITE — PRIVACIDADE E LGPD',
    'Declaro estar ciente das finalidades, do compartilhamento operacional, da conservação e dos direitos sobre dados pessoais descritos no item 10. Quando aplicável, o responsável legal também está ciente. Aviso completo: ' + REGULAMENTO_URL + '#privacidade',
    'Li e aceito o aviso de privacidade e o tratamento necessário à participação.'
  );
  addAcceptance(
    form,
    'ACEITE — DIREITO DE IMAGEM',
    'Autorizo os registros de imagem, voz, nome e apresentação para documentação e divulgação do AnimeIngá Tech e do AnimeIngá, conforme o item 9. Para menores, a autorização consta da declaração preenchida e assinada pelo responsável legal via gov.br. Termo completo: ' + REGULAMENTO_URL + '#imagem',
    'Li e aceito o termo de direito de imagem, com autorização do responsável legal quando aplicável.'
  );
  addAcceptance(
    form,
    'ACEITE — CIÊNCIA DA EQUIPE',
    'Declaro que todos os demais integrantes e, quando aplicável, seus responsáveis legais leram e concordaram com o regulamento e com os aceites desta inscrição.',
    'Confirmo a ciência e a concordância de toda a equipe e dos responsáveis legais aplicáveis.'
  );

  const result = {
    formId: form.getId(),
    editUrl: form.getEditUrl(),
    publishedUrl: form.getPublishedUrl(),
  };

  Logger.log('ETAPA MANUAL OBRIGATÓRIA: abra a URL de edição e, na seção 3, adicione "Envio da declaração de autorização do responsável legal" como "Upload de arquivo", aceitando 1 PDF de até 10 MB. Deixe opcional para inscrições sem menores.');
  Logger.log('Formulário criado: %s', result.formId);
  Logger.log('URL de edição: %s', result.editUrl);
  Logger.log('URL pública para formUrl: %s', result.publishedUrl);
  return result;
}

function addSection(form, title, helpText) {
  form.addSectionHeaderItem().setTitle(title).setHelpText(helpText);
}

function addText(form, title, helpText, required) {
  form.addTextItem().setTitle(title).setHelpText(helpText).setRequired(required);
}

function addParagraph(form, title, helpText, required) {
  form.addParagraphTextItem().setTitle(title).setHelpText(helpText).setRequired(required);
}

function addDate(form, title, helpText, required) {
  form.addDateItem().setTitle(title).setHelpText(helpText).setRequired(required);
}

function addMultipleChoice(form, title, helpText, choices, required) {
  form.addMultipleChoiceItem().setTitle(title).setHelpText(helpText).setChoiceValues(choices).setRequired(required);
}

function addAcceptance(form, title, helpText, choice) {
  form.addCheckboxItem().setTitle(title).setHelpText(helpText).setChoiceValues([choice]).setRequired(true);
}
