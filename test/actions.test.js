import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { ACTIONS } from '../src/actions.js';
import { createStarlingSync } from '../src/sync.js';
import { MESSAGES } from '../src/messages.js';
import { CONFIG, createFakeStarling } from './fixtures.js';

function setup(config = CONFIG) {
  const gladys = createFakeGladys();
  const starling = createFakeStarling();
  const sync = createStarlingSync(gladys, { createClient: starling.createClient });
  sync.setConfig(config);
  for (const [key, handler] of Object.entries(ACTIONS)) {
    gladys.onAction(key, (fields) => handler(gladys, { fields, sync }));
  }
  return { gladys, starling };
}

test('test_connection counts the accounts and spaces in four languages', async () => {
  const { gladys } = setup();
  const ack = await gladys.fake.action('test_connection', {});
  assert.equal(ack.success, true);
  const message = ack.data.message;
  assert.deepEqual(Object.keys(message).sort(), ['de', 'en', 'es', 'fr']);
  assert.equal(message.en, 'Connected: 1 account, 2 savings spaces.');
  assert.equal(message.fr, "Connecté : 1 compte, 2 espaces d'épargne.");
  assert.equal(gladys.fake.discoveredDevices.length, 3, 'the devices are published at once');
});

test('test_connection explains a refused token', async () => {
  const { gladys, starling } = setup();
  starling.state.failure = 401;
  const ack = await gladys.fake.action('test_connection', {});
  assert.equal(ack.success, false);
  assert.match(String(ack.error), new RegExp(MESSAGES.AUTH_FAILED.en.slice(0, 20)));
});

test('test_connection asks for the token when there is none', async () => {
  const { gladys } = setup({ ...CONFIG, access_token: '' });
  const ack = await gladys.fake.action('test_connection', {});
  assert.equal(ack.success, false);
  assert.match(String(ack.error), /personal access token/);
});
