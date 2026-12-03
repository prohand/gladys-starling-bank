import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEVICE_FEATURE_CATEGORIES,
  DEVICE_FEATURE_TYPES,
  DEVICE_FEATURE_UNITS,
} from '@gladysassistant/integration-sdk';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { buildDiscoveredDevices, buildStates, findEntry } from '../src/devices/index.js';
import { ACCOUNT_FEATURES } from '../src/devices/account.js';
import { SAVINGS_GOAL_FEATURES } from '../src/devices/savingsGoal.js';
import { fetchSnapshot } from '../src/starling.js';
import { TOKEN, createFakeStarling } from './fixtures.js';

async function loadSnapshot(starling = createFakeStarling()) {
  return fetchSnapshot(starling.createClient({ accessToken: TOKEN, environment: 'production' }));
}

test('one device per account and per open savings space', async () => {
  const gladys = createFakeGladys();
  const devices = buildDiscoveredDevices(gladys, await loadSnapshot());
  assert.deepEqual(
    devices.map((d) => d.name),
    ['Starling Personal', 'Starling space Holiday', 'Starling space Rainy day'],
  );
});

test('external ids are built from the Starling uids, never from a label', async () => {
  const gladys = createFakeGladys();
  const [accountDevice, goalDevice] = buildDiscoveredDevices(gladys, await loadSnapshot());
  assert.equal(accountDevice.external_id, gladys.externalIds('account', 'acc-personal-1').device);
  assert.equal(goalDevice.external_id, gladys.externalIds('savings-goal', 'goal-holiday').device);

  // Renaming the account in the Starling app keeps the same ids.
  const starling = createFakeStarling();
  starling.state.accounts[0].name = 'Main';
  const [renamed] = buildDiscoveredDevices(gladys, await loadSnapshot(starling));
  assert.equal(renamed.external_id, accountDevice.external_id);
  assert.deepEqual(
    renamed.features.map((f) => f.external_id),
    accountDevice.features.map((f) => f.external_id),
  );
});

test('balances are currency features in the account currency', async () => {
  const gladys = createFakeGladys();
  const snapshot = await loadSnapshot();
  const [accountDevice] = buildDiscoveredDevices(gladys, snapshot);
  for (const feature of accountDevice.features) {
    assert.equal(feature.category, DEVICE_FEATURE_CATEGORIES.CURRENCY);
    assert.equal(feature.type, DEVICE_FEATURE_TYPES.CURRENCY.DECIMAL);
    assert.equal(feature.unit, DEVICE_FEATURE_UNITS.POUND_STERLING);
    assert.equal(feature.read_only, true);
  }

  const starling = createFakeStarling();
  starling.state.accounts[0].currency = 'EUR';
  const [euroDevice] = buildDiscoveredDevices(gladys, await loadSnapshot(starling));
  assert.equal(euroDevice.features[0].unit, DEVICE_FEATURE_UNITS.EURO);
});

test('Gladys accepts the discovery payload', async () => {
  // The SDK fake checks it like the host API: prefix, category/type/unit,
  // and the NOT NULL columns of every feature.
  const gladys = createFakeGladys();
  const devices = buildDiscoveredDevices(gladys, await loadSnapshot());
  await gladys.publishDiscoveredDevices(devices);
  assert.equal(gladys.fake.discoveredDevices.length, devices.length);
});

test('every feature carries the columns Gladys needs to create it', async () => {
  const gladys = createFakeGladys();
  for (const device of buildDiscoveredDevices(gladys, await loadSnapshot())) {
    for (const feature of device.features) {
      const where = `${device.name} / ${feature.name}`;
      assert.ok(typeof feature.name === 'string' && feature.name.length > 0, `${where}: name`);
      assert.equal(typeof feature.read_only, 'boolean', `${where}: read_only`);
      assert.equal(typeof feature.has_feedback, 'boolean', `${where}: has_feedback`);
      assert.ok(Number.isFinite(feature.min), `${where}: min`);
      assert.ok(Number.isFinite(feature.max), `${where}: max`);
      assert.ok(feature.min <= feature.max, `${where}: min <= max`);
    }
  }
});

test('the states carry every known amount, and Gladys accepts them', async () => {
  const gladys = createFakeGladys();
  const states = buildStates(gladys, await loadSnapshot());
  const account = gladys.externalIds('account', 'acc-personal-1');
  const holiday = gladys.externalIds('savings-goal', 'goal-holiday');
  const rainy = gladys.externalIds('savings-goal', 'goal-rainy');
  const byId = Object.fromEntries(states.map((s) => [s.device_feature_external_id, s.state]));
  assert.deepEqual(byId, {
    [account.feature(ACCOUNT_FEATURES.EFFECTIVE_BALANCE)]: 1180.25,
    [account.feature(ACCOUNT_FEATURES.CLEARED_BALANCE)]: 1200.5,
    [account.feature(ACCOUNT_FEATURES.PENDING_TRANSACTIONS)]: -20.25,
    [holiday.feature(SAVINGS_GOAL_FEATURES.TOTAL_SAVED)]: 250,
    [holiday.feature(SAVINGS_GOAL_FEATURES.TARGET)]: 1000,
    // No target on this space: no target state (never a fake 0).
    [rainy.feature(SAVINGS_GOAL_FEATURES.TOTAL_SAVED)]: 80,
  });
  await gladys.publishStates(states);
  assert.equal(gladys.fake.states.length, states.length);
});

test('findEntry resolves a device external_id to its account or space', async () => {
  const gladys = createFakeGladys();
  const snapshot = await loadSnapshot();
  const accountEntry = findEntry(
    gladys,
    snapshot,
    gladys.externalIds('account', 'acc-personal-1').device,
  );
  assert.equal(accountEntry.kind, 'account');
  assert.equal(accountEntry.account.name, 'Personal');

  const goalEntry = findEntry(
    gladys,
    snapshot,
    gladys.externalIds('savings-goal', 'goal-rainy').device,
  );
  assert.equal(goalEntry.kind, 'savings-goal');
  assert.equal(goalEntry.goal.name, 'Rainy day');

  assert.equal(findEntry(gladys, snapshot, 'ext:test-integration:nope'), null);
  assert.equal(findEntry(gladys, null, 'anything'), null);
});

test('no snapshot, no devices and no states', () => {
  const gladys = createFakeGladys();
  assert.deepEqual(buildDiscoveredDevices(gladys, null), []);
  assert.deepEqual(buildStates(gladys, null), []);
});
