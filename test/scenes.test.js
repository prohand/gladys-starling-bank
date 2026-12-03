import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { SCENE_ACTIONS } from '../src/scenes.js';
import { createStarlingSync } from '../src/sync.js';
import { BALANCE_DIRECTIONS, CONNECTION_LOST_REASONS, TRIGGERS } from '../src/triggers.js';
import { CONFIG, createFakeStarling } from './fixtures.js';

const manifest = JSON.parse(
  await readFile(new URL('../gladys-assistant-integration.json', import.meta.url), 'utf8'),
);
const declarationOf = (list, key) => manifest[list].find((entry) => entry.key === key);
const keysOf = (list) => (list ?? []).map((entry) => entry.key);

function setup() {
  const gladys = createFakeGladys();
  const starling = createFakeStarling();
  const sync = createStarlingSync(gladys, { createClient: starling.createClient });
  sync.setConfig(CONFIG);
  return { gladys, starling, sync };
}

// Produce one event of every trigger, through the real refresh loop.
async function fireEveryTrigger() {
  const { gladys, starling, sync } = setup();
  await sync.refresh({ periodic: true });
  const [account] = starling.state.accounts;
  account.balance.effective += 10;
  account.goals[0].saved = account.goals[0].target;
  await sync.refresh({ periodic: true });
  starling.state.failure = 'network';
  await sync.refresh({ periodic: true }).catch(() => {});
  return gladys.fake.sceneEvents;
}

test('every declared trigger is really fired', async () => {
  const fired = new Set((await fireEveryTrigger()).map((e) => e.key));
  assert.deepEqual([...fired].sort(), keysOf(manifest.scene_triggers).sort());
});

test('scene event data only carries keys the trigger declares, as primitives', async () => {
  for (const { key, data } of await fireEveryTrigger()) {
    const trigger = declarationOf('scene_triggers', key);
    // The core keeps the `fields` keys (filters) and the `variables` keys:
    // any other key would be silently dropped.
    const declared = [...keysOf(trigger.fields), ...keysOf(trigger.variables)];
    for (const [dataKey, value] of Object.entries(data)) {
      assert.ok(declared.includes(dataKey), `${key}: data.${dataKey} is not declared`);
      assert.ok(value === null || typeof value !== 'object', `${key}: data.${dataKey}`);
    }
    // Every declared variable is filled.
    for (const variable of keysOf(trigger.variables)) {
      assert.ok(data[variable] !== undefined, `${key}: variable ${variable} is missing`);
    }
  }
});

test('the filter values sent are options of the manifest filters', async () => {
  const optionsOf = (triggerKey, fieldKey) =>
    declarationOf('scene_triggers', triggerKey)
      .fields.find((f) => f.key === fieldKey)
      .options.map((o) => o.value)
      .sort();
  assert.deepEqual(
    optionsOf(TRIGGERS.BALANCE_CHANGED, 'direction'),
    Object.values(BALANCE_DIRECTIONS).sort(),
  );
  assert.deepEqual(
    optionsOf(TRIGGERS.CONNECTION_LOST, 'reason'),
    Object.values(CONNECTION_LOST_REASONS).sort(),
  );
});

test('refresh_balances reads the API and returns the declared outputs', async () => {
  const { gladys, starling, sync } = setup();
  const outputs = await SCENE_ACTIONS.refresh_balances(gladys, { fields: {}, sync });
  assert.deepEqual(outputs, { account_count: 1, savings_goal_count: 2 });
  assert.ok(starling.requests.length > 0);
  assert.deepEqual(
    Object.keys(outputs).sort(),
    keysOf(declarationOf('scene_actions', 'refresh_balances').outputs).sort(),
  );
  assert.equal(gladys.fake.sceneEvents.length, 0, 'a scene action never fires an event');
});

test('refresh_balances fails the action when the token is refused', async () => {
  const { gladys, starling, sync } = setup();
  starling.state.failure = 401;
  await assert.rejects(SCENE_ACTIONS.refresh_balances(gladys, { fields: {}, sync }));
});

test('get_balance returns the effective or cleared balance of an account', async () => {
  const { gladys, sync } = setup();
  const device = gladys.externalIds('account', 'acc-personal-1').device;
  const effective = await SCENE_ACTIONS.get_balance(gladys, {
    fields: { device, balance_type: 'effective' },
    sync,
  });
  assert.deepEqual(effective, { balance: 1180.25, currency: 'GBP', name: 'Personal' });
  assert.deepEqual(
    Object.keys(effective).sort(),
    keysOf(declarationOf('scene_actions', 'get_balance').outputs).sort(),
  );

  const cleared = await SCENE_ACTIONS.get_balance(gladys, {
    fields: { device, balance_type: 'cleared' },
    sync,
  });
  assert.equal(cleared.balance, 1200.5);
});

test('get_balance returns what a savings space holds', async () => {
  const { gladys, sync } = setup();
  await sync.refresh();
  const outputs = await SCENE_ACTIONS.get_balance(gladys, {
    fields: { device: gladys.externalIds('savings-goal', 'goal-holiday').device },
    sync,
  });
  assert.deepEqual(outputs, { balance: 250, currency: 'GBP', name: 'Holiday' });
});

test('get_balance fails on a device that is not a Starling account or space', async () => {
  const { gladys, sync } = setup();
  await assert.rejects(
    SCENE_ACTIONS.get_balance(gladys, { fields: { device: 'ext:other:device' }, sync }),
    /Not a Starling account or space/,
  );
});

test('the scene actions are reachable through the SDK handlers', async () => {
  const { gladys, sync } = setup();
  for (const [key, handler] of Object.entries(SCENE_ACTIONS)) {
    gladys.onSceneAction(key, (fields) => handler(gladys, { fields, sync }));
  }
  const ack = await gladys.fake.sceneAction('refresh_balances', {});
  assert.equal(ack.success, true);
  assert.deepEqual(ack.data.outputs, { account_count: 1, savings_goal_count: 2 });
});
