import {test} from 'node:test';
import assert from 'node:assert/strict';
import {rodadaDomingo} from '../src/lib/rodada-domingo.ts';

function missao(id, levelId, completedAt = '2026-12-13T14:00:00Z') {
  return {id, levelId, completedAt, completed: true, proofSubmitted: true, xpReward: [5,10,20,40][levelId-1]};
}
const jornada = [1,1,1,1,2,2,2,3,3,3,4,4].map((nivel, i) => missao(i+1, nivel));

test('sábado em Maringá fica fora da jornada sem perder o registro original', () => {
  const ontem = missao(1, 1, '2026-12-13T02:59:59Z');
  const dia = rodadaDomingo([ontem]);
  assert.equal(dia.xp, 0);
  assert.equal(dia.total, 0);
  assert.equal(dia.missoes[0].completedAt, null);
  assert.equal(dia.missoes[0].proofSubmitted, false);
  assert.ok(ontem.completed);
  assert.equal(rodadaDomingo([missao(2,1,'2026-12-13T03:00:00Z')]).total, 1);
  assert.equal(rodadaDomingo([missao(2,1,'2026-12-14T03:00:00Z')]).total, 0);
});

test('avança por missões de cada nível e exige duas de Herói para concluir', () => {
  for (const [n,nome,feitas] of [[3,'Aprendiz',3],[4,'Iniciante',0],[7,'Veterano',0],[10,'Herói',0],[11,'Herói',1],[12,'Herói',2]]) {
    const dia = rodadaDomingo(jornada.slice(0,n).reverse());
    assert.equal(dia.etapa.nome,nome);
    assert.equal(dia.feitas,feitas);
    assert.equal(dia.terminou,n === 12);
  }
  assert.equal(rodadaDomingo(jornada).xp,190);
});

test('missão repetida, XP extra e validação antecipada não pulam etapas', () => {
  const dia = rodadaDomingo([...jornada.slice(0,4), jornada[0], missao(88,1), missao(89,2,'2026-12-13T13:00:00Z')]);
  assert.equal(dia.total,5);
  assert.equal(dia.xp,25);
  assert.equal(dia.feitas,0);
  assert.equal(dia.etapa.nome,'Iniciante');
});

test('avisa sobre uma conclusão sem data', () => {
  const dia = rodadaDomingo([missao(1,1,null)]);
  assert.equal(dia.semData,true);
  assert.equal(dia.total,0);
});

test('três prêmios, sem nova premiação na entrada em Herói', () => {
  for (const [n, ranks] of [[0, []], [4, [3]], [7, [3, 2]], [10, [3, 2]], [11, [3, 2]], [12, [3, 2, 1]]]) {
    const dia = rodadaDomingo(jornada.slice(0, n));
    const premios = dia.metas.filter(m => m.atingida && m.premio).map(m => m.premio);
    assert.deepEqual(premios, ranks.map(rank => `Rank ${rank}`));
  }
});
