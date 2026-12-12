import {test} from 'node:test';
import assert from 'node:assert/strict';
import {buildQuestGuide} from '../src/lib/aventureiro-guia.ts';

test('guia inclui apenas informações das missões e escapa textos do catálogo', () => {
  const html = buildQuestGuide([{
    code: 'APRENDIZ-01', title: '<script>alert(1)</script>', levelId: 1, xpReward: 5,
    instructions: 'Encontre a equipe', proofLabel: 'Foto', validationMode: 'PHOTO',
    completedAt: 'privado', publicCode: 'AV-00001', accessToken: 'segredo', spotsLeft: 997,
    proofUrl: 'https://example.com', standName: 'Arte & Cultura',
  }], Date.UTC(2026, 11, 12, 16, 0));
  assert.match(html, /APRENDIZ-01 · 5 XP/);
  assert.match(html, /Arte &amp; Cultura/);
  assert.match(html, /&lt;script&gt;/);
  assert.doesNotMatch(html, /<script|https:|privado|AV-00001|segredo|997/);
});
