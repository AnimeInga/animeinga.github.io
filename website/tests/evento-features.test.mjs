import {test} from 'node:test';
import assert from 'node:assert/strict';
import {canUseAdultArea, canUseContentFeature, featuresFromConfig} from '../src/lib/evento-features.ts';

const names = ['ACCOUNTS', 'ADULT_PROFILE', 'SPONSOR_STANDS', 'QUESTS', 'REWARDS', 'RANKING', 'LIVE_TV', 'TALKS', 'TALK_REVIEWS', 'NPS', 'QUIZZES', 'LEADS', 'RAFFLE'];

test('todas as flags existem e recursos ausentes ficam desativados', () => {
  const features = featuresFromConfig({data: {features: {ACCOUNTS: true, LIVE_TV: true}}});
  assert.deepEqual(Object.keys(features).sort(), [...names].sort());
  assert.equal(features.ACCOUNTS, true);
  assert.equal(features.LIVE_TV, true);
  for (const name of names.filter((name) => !['ACCOUNTS', 'LIVE_TV'].includes(name))) assert.equal(features[name], false);
  assert.deepEqual(featuresFromConfig(null), Object.fromEntries(names.map((name) => [name, false])));
});

test('conteúdo exige flag global e local correspondentes', () => {
  const config = featuresFromConfig({features: {TALKS: true, TALK_REVIEWS: true, NPS: true}});
  assert.equal(canUseContentFeature(config, {talks: true, reviews: true, nps: true}, 'reviews'), true);
  assert.equal(canUseContentFeature(config, {talks: true, reviews: false, nps: true}, 'reviews'), false);
  assert.equal(canUseContentFeature({...config, TALK_REVIEWS: false}, {reviews: true}, 'reviews'), false);
  assert.equal(canUseContentFeature({...config, NPS: false}, {nps: true}, 'nps'), false);
  assert.equal(canUseContentFeature({...config, TALKS: false}, {talks: true}, 'talks'), false);
});

test('área adulta exige adulto confirmado e ao menos uma flag aplicável', () => {
  const enabled = featuresFromConfig({features: {ADULT_PROFILE: true}});
  assert.equal(canUseAdultArea({ageGroup: 'ADULT'}, enabled), true);
  assert.equal(canUseAdultArea({ageGroup: 'MINOR'}, enabled), false);
  assert.equal(canUseAdultArea({}, enabled), false);
  assert.equal(canUseAdultArea({ageGroup: 'ADULT'}, featuresFromConfig({})), false);
  assert.equal(canUseAdultArea({ageGroup: 'ADULT'}, featuresFromConfig({features: {LEADS: true}})), true);
});
