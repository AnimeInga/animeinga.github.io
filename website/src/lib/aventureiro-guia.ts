import {formatValidation, type Quest} from './aventureiro-model.ts';

function escapeText(value: unknown) {
  return String(value ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
}

// Apenas campos do catálogo. Sem scripts, sessão, dados do participante ou estoque.
export function buildQuestGuide(quests: Quest[], syncedAt: number): string {
  const stamp = new Intl.DateTimeFormat('pt-BR', {
    timeZone: 'America/Sao_Paulo', dateStyle: 'short', timeStyle: 'short',
  });
  const date = (value: string | null) => value && Number.isFinite(Date.parse(value))
    ? stamp.format(new Date(value)) : '';
  const levels = ['Aprendiz', 'Iniciante', 'Veterano', 'Herói'];
  const groups = new Map<number, Quest[]>();
  for (const quest of quests) {
    const id = quest.levelId ?? 0;
    if (!groups.has(id)) groups.set(id, []);
    groups.get(id)!.push(quest);
  }
  const sections = Array.from(groups, ([id, entries], index) => {
    const title = levels[id - 1] ?? 'Outras missões';
    const cards = entries.map((q) => {
      const from = date(q.startsAt);
      const until = date(q.endsAt);
      const notes = [from && 'Início em ' + from, until && 'Até ' + until, q.limitNotes].filter(Boolean);
      return `<article><b>${escapeText(q.code)} · ${escapeText(q.xpReward)} XP</b>
<h3>${escapeText(q.title)}</h3><p>${escapeText(q.instructions)}</p>
<footer>${escapeText(q.standName || 'Estande a confirmar')} · ${escapeText(formatValidation(q))}
${notes.length ? '<br>' + escapeText(notes.join(' · ')) : ''}</footer></article>`;
    });
    return {
      link: `<a href="#grupo-${index}">${title} (${entries.length})</a>`,
      body: `<section id="grupo-${index}"><h2>${title}</h2>${cards.join('\n')}<a href="#inicio">Voltar ao início ↑</a></section>`,
    };
  });
  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Guia de missões | AnimeIngá 2026</title>
<style>
body{font:1rem/1.5 system-ui,sans-serif;background:#14121b;color:#fff;margin:auto;max-width:45rem;padding:1rem;overflow-wrap:anywhere}
header{border-top:4px solid #ff5579;padding-top:1.4rem}
h1,h3{line-height:1.2;margin:.4rem 0}h2{margin:2rem 0 .8rem}
b,a,h2{color:#ffb6c6}b{font-size:.85rem;letter-spacing:.05em}
nav{display:flex;gap:.6rem;flex-wrap:wrap}a{display:inline-block;padding:.65rem 0}
nav a{padding:.65rem .9rem;border:1px solid #90546c;border-radius:2rem}
article{padding:1rem 1.2rem;margin-bottom:.9rem;border-radius:.8rem;background:#24212e;break-inside:avoid}
footer,small{color:#dbd5e3}p{white-space:pre-line}
@media print{body,article{background:white;color:black}nav,a{display:none}footer,b,h2,small{color:#382440}h2{break-after:avoid}article{border:1px solid #ccc}}
</style></head><body id="inicio"><header><b>ANIMEINGÁ 2026  /  GUILDA</b>
<h1>Guia de missões</h1><small>${quests.length} missões · Catálogo de ${stamp.format(syncedAt)} (horário de Brasília)</small>
<p>Use a busca do navegador para encontrar uma missão. Confirme vagas, horários e validações com a equipe. Este guia não atualiza o passaporte.</p>
<nav>${sections.map(s => s.link).join('')}</nav></header>
${sections.map(s => s.body).join('\n')}</body></html>`;
}
