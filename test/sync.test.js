import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { MissingTokenError, createStarlingSync } from '../src/sync.js';
import { MESSAGES } from '../src/messages.js';
import { TRIGGERS } from '../src/triggers.js';
import { BALANCES_WIDGET } from '../src/widgets.js';
import { ACCOUNT_FEATURES } from '../src/devices/account.js';
import { CONFIG, createFakeStarling } from './fixtures.js';

function setup(config = CONFIG) {
  const gladys = createFakeGladys();
  const starling = createFakeStarling();
  const sync = createStarlingSync(gladys, { createClient: starling.createClient });
  sync.setConfig(config);
  return { gladys, starling, sync };
}

const personal = (starling) => starling.state.accounts[0];

test('a refresh publishes the devices, the balances and the connection status', async () => {
  const { gladys, sync } = setup();
  const snapshot = await sync.refresh();

  assert.equal(snapshot.accounts.length, 1);
  assert.equal(gladys.fake.discoveredDevices.length, 3);
  const balanceId = gladys
    .externalIds('account', 'acc-personal-1')
    .feature(ACCOUNT_FEATURES.EFFECTIVE_BALANCE);
  assert.equal(gladys.fake.lastState(balanceId), 1180.25);
  assert.deepEqual(gladys.fake.connectionStatus, { connected: true });
  assert.ok(gladys.fake.widgetRefreshes.includes(BALANCES_WIDGET), 'the widget is nudged');
  assert.equal(sync.getSnapshot(), snapshot);
});

test('without a token, the integration says so and calls nothing', async () => {
  const { gladys, starling, sync } = setup({ ...CONFIG, access_token: '' });
  await assert.rejects(sync.refresh(), MissingTokenError);
  assert.equal(starling.requests.length, 0);
  assert.equal(gladys.fake.connectionStatus.connected, false);
  assert.deepEqual(gladys.fake.connectionStatus.message, MESSAGES.MISSING_TOKEN);
});

test('a refused token sets a disconnected status with the reason', async () => {
  const { gladys, starling, sync } = setup();
  starling.state.failure = 401;
  await assert.rejects(sync.refresh(), (err) => err.isAuthError);
  assert.deepEqual(gladys.fake.connectionStatus, {
    connected: false,
    message: MESSAGES.AUTH_FAILED,
  });
  assert.deepEqual(sync.getStatus(), { connected: false, message: MESSAGES.AUTH_FAILED });

  starling.state.failure = 'network';
  await assert.rejects(sync.refresh());
  assert.deepEqual(gladys.fake.connectionStatus.message, MESSAGES.UNREACHABLE);

  starling.state.failure = null;
  await sync.refresh();
  assert.deepEqual(gladys.fake.connectionStatus, { connected: true });
});

test('the devices are re-published only when the list changes, or on a scan', async (t) => {
  const { gladys, starling, sync } = setup();
  const publish = t.mock.method(gladys, 'publishDiscoveredDevices');
  await sync.refresh();
  await sync.refresh();
  assert.equal(publish.mock.callCount(), 1, 'same list, published once');

  personal(starling).goals.push({
    savingsGoalUid: 'goal-new',
    name: 'New bike',
    saved: 0,
    state: 'ACTIVE',
  });
  await sync.refresh();
  assert.equal(publish.mock.callCount(), 2, 'a new space re-publishes the list');
  assert.equal(gladys.fake.discoveredDevices.length, 4);

  await sync.refresh({ forceDevices: true });
  assert.equal(publish.mock.callCount(), 3, 'a scan always re-publishes');
});

test('unchanged balances are not published again', async () => {
  const { gladys, sync } = setup();
  await sync.refresh();
  const published = gladys.fake.states.length;
  await sync.refresh();
  assert.equal(gladys.fake.states.length, published);
});

test('concurrent refreshes share one API round', async () => {
  const { starling, sync } = setup();
  const [a, b] = await Promise.all([sync.refresh(), sync.refresh()]);
  assert.equal(a, b);
  assert.equal(starling.requests.filter((r) => r.path === '/api/v2/accounts').length, 1);
});

test('a scan joining a refresh in flight still publishes the devices', async (t) => {
  const { gladys, sync } = setup();
  const publish = t.mock.method(gladys, 'publishDiscoveredDevices');
  await Promise.all([sync.refresh(), sync.refresh({ forceDevices: true })]);
  assert.equal(publish.mock.callCount(), 2);
});

test('a balance change between two periodic refreshes fires balance_changed', async () => {
  const { gladys, starling, sync } = setup();
  await sync.refresh({ periodic: true });
  assert.equal(gladys.fake.sceneEvents.length, 0, 'nothing to compare with yet');

  personal(starling).balance.effective = 1150.05;
  await sync.refresh({ periodic: true });
  assert.deepEqual(gladys.fake.sceneEvents, [
    {
      key: TRIGGERS.BALANCE_CHANGED,
      data: {
        device: gladys.externalIds('account', 'acc-personal-1').device,
        direction: 'decrease',
        account_name: 'Personal',
        balance: 1150.05,
        previous_balance: 1180.25,
        change: -30.2,
        currency: 'GBP',
      },
    },
  ]);

  await sync.refresh({ periodic: true });
  assert.equal(gladys.fake.sceneEvents.length, 1, 'no change, no event');

  personal(starling).balance.effective = 2150.05;
  await sync.refresh({ periodic: true });
  assert.equal(gladys.fake.sceneEvents[1].data.direction, 'increase');
  assert.equal(gladys.fake.sceneEvents[1].data.change, 1000);
});

test('a refresh asked by an action fires nothing, the next periodic one reports the change', async () => {
  const { gladys, starling, sync } = setup();
  await sync.refresh({ periodic: true });
  personal(starling).balance.effective = 1000;
  await sync.refresh();
  assert.equal(gladys.fake.sceneEvents.length, 0, 'no event from an action refresh');
  await sync.refresh({ periodic: true });
  assert.equal(gladys.fake.sceneEvents.length, 1);
  assert.equal(gladys.fake.sceneEvents[0].data.previous_balance, 1180.25);
});

test('filling a savings space fires savings_goal_reached once', async () => {
  const { gladys, starling, sync } = setup();
  await sync.refresh({ periodic: true });
  const holiday = personal(starling).goals[0];
  holiday.saved = 1000;
  holiday.savedPercentage = 100;
  await sync.refresh({ periodic: true });
  const reached = gladys.fake.sceneEvents.filter((e) => e.key === TRIGGERS.SAVINGS_GOAL_REACHED);
  assert.deepEqual(reached, [
    {
      key: TRIGGERS.SAVINGS_GOAL_REACHED,
      data: {
        device: gladys.externalIds('savings-goal', 'goal-holiday').device,
        goal_name: 'Holiday',
        total_saved: 1000,
        target: 1000,
        currency: 'GBP',
      },
    },
  ]);
  holiday.saved = 1100;
  await sync.refresh({ periodic: true });
  assert.equal(
    gladys.fake.sceneEvents.filter((e) => e.key === TRIGGERS.SAVINGS_GOAL_REACHED).length,
    1,
    'already reached: no new event',
  );
});

test('connection_lost fires on the transition only', async () => {
  const { gladys, starling, sync } = setup();
  starling.state.failure = 'network';
  await assert.rejects(sync.refresh({ periodic: true }));
  assert.equal(gladys.fake.sceneEvents.length, 0, 'never connected: nothing was lost');

  starling.state.failure = null;
  await sync.refresh({ periodic: true });
  starling.state.failure = 403;
  await assert.rejects(sync.refresh({ periodic: true }));
  await assert.rejects(sync.refresh({ periodic: true }));
  assert.deepEqual(gladys.fake.sceneEvents, [
    { key: TRIGGERS.CONNECTION_LOST, data: { reason: 'auth' } },
  ]);
});

test('a new token starts the comparisons over', async () => {
  const { gladys, starling, sync } = setup();
  await sync.refresh({ periodic: true });
  sync.setConfig({ ...CONFIG, access_token: `${CONFIG.access_token} ` }); // same once trimmed
  personal(starling).balance.effective = 1;
  await sync.refresh({ periodic: true });
  assert.equal(gladys.fake.sceneEvents.length, 1, 'same token: compared');

  // Another environment (or token) can mean other accounts: no comparison.
  sync.setConfig({ ...CONFIG, environment: 'sandbox' });
  personal(starling).balance.effective = 2;
  await sync.refresh({ periodic: true });
  assert.equal(gladys.fake.sceneEvents.length, 1, 'new environment: baseline reset');
  assert.equal(starling.requests.at(-1).origin, 'https://api-sandbox.starlingbank.com');
});

test('start refreshes now and then on the interval, stop ends it', async (t) => {
  t.mock.timers.enable({ apis: ['setInterval'] });
  const { starling, sync } = setup({ ...CONFIG, poll_frequency: 60 });
  const rounds = () => starling.requests.filter((r) => r.path === '/api/v2/accounts').length;

  await sync.start();
  assert.equal(rounds(), 1);
  t.mock.timers.tick(60_000);
  await new Promise((resolve) => setImmediate(resolve));
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(rounds(), 2);

  sync.stop();
  t.mock.timers.tick(120_000);
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(rounds(), 2);
});

test('start without a token only waits, it does not throw', async () => {
  const { gladys, sync } = setup({ ...CONFIG, access_token: '' });
  await sync.start();
  sync.stop();
  assert.equal(gladys.fake.connectionStatus.connected, false);
});

test('republishStates re-sends the balances a new device needs', async () => {
  const { gladys, sync } = setup();
  await sync.republishStates(); // nothing yet: no call
  assert.equal(gladys.fake.states.length, 0);
  await sync.refresh();
  const published = gladys.fake.states.length;
  gladys.forgetPublishedStates();
  await sync.republishStates();
  assert.equal(gladys.fake.states.length, published * 2);
});
