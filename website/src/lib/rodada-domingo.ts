import type {AdventurerQuest} from './aventureiro-model.ts';

// Rodada única de 13/12 em Maringá. A data das validações vem do servidor.
const inicio = Date.parse('2026-12-13T00:00:00-03:00');
const fim = Date.parse('2026-12-14T00:00:00-03:00');

export const etapas = [
  {nome: 'Aprendiz', meta: 4, premio: 'Rank 3'},
  {nome: 'Iniciante', meta: 3, premio: 'Rank 2'},
  {nome: 'Veterano', meta: 3, premio: null},
  {nome: 'Herói', meta: 2, premio: 'Rank 1'},
];

export function rodadaDomingo(catalogo: AdventurerQuest[]) {
  const contagens = etapas.map(() => 0);
  const contabilizadas = new Set<number>();
  let indice = 0;
  let xp = 0;
  let semData = false;
  const concluidas = catalogo.filter((q) => q.completed).map((q) => ({
    q, instante: Date.parse(q.completedAt ?? ''),
  })).sort((a, b) => (a.instante || 0) - (b.instante || 0) || a.q.levelId - b.q.levelId);

  for (const {q, instante} of concluidas) {
    if (!Number.isFinite(instante)) {
      semData = true;
      continue;
    }
    if (instante < inicio || instante >= fim || contabilizadas.has(q.id)) continue;
    const nivel = q.levelId - 1;
    if (!Number.isInteger(nivel) || nivel < 0 || nivel > indice) continue;
    contabilizadas.add(q.id);
    xp += q.xpReward;
    contagens[nivel]++;
    if (nivel === indice && contagens[nivel] >= etapas[nivel].meta && indice < etapas.length - 1) indice++;
  }

  const missoes = catalogo.map((q) => contabilizadas.has(q.id) ? q : {
    ...q, completed: false, completedAt: null, proofSubmitted: false,
  });
  const etapa = etapas[indice];
  const feitas = Math.min(contagens[indice], etapa.meta);
  const terminou = indice === etapas.length - 1 && feitas === etapa.meta;
  const metas = etapas.map((e, i) => ({...e, atingida: contagens[i] >= e.meta}));
  return {indice, etapa, feitas, terminou, metas, xp, missoes, semData, total: contabilizadas.size};
}
