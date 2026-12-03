import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateWidgetContent, WIDGET_COLORS } from '@gladysassistant/integration-sdk';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import {
  BALANCES_ACTIONS,
  BALANCES_WIDGET,
  WIDGETS,
  buildBalancesContent,
  refreshWidgets,
} from '../src/widgets.js';
import { createStarlingSync } from '../src/sync.js';
import { MESSAGES } from '../src/messages.js';
import { CONFIG, createFakeStarling } from './fixtures.js';

const balances = WIDGETS[BALANCES_WIDGET];

function setup() {
  const gladys = createFakeGladys();
  const starling = createFakeStarling();
  const sync = createStarlingSync(gladys, { createClient: starling.createClient });
  sync.setConfig(CONFIG);
  return { gladys, starling, sync };
}

const getContent = (gladys, sync, language = 'en') =>
  balances.get(gladys, { settings: {}, language, units: 'metric', sync });

test('the balances content shows one tile per account and the savings spaces', async () => {
  const { gladys, sync } = setup();
  await sync.refresh();
  const content = await getContent(gladys, sync);
  // [] = nothing the core would drop, truncate or trim to the content budget.
  assert.deepEqual(validateWidgetContent(content), []);

  const tiles = content.components.filter((c) => c.type === 'value');
  assert.deepEqual(tiles, [
    { type: 'value', label: 'Personal', icon: 'credit-card', unit: '£', value: 1180.25 },
  ]);
  const status = content.components.find((c) => c.type === 'status');
  assert.deepEqual(
    status.items.map((item) => [item.label, item.value]),
    [
      ['Holiday', '£250.00 / £1,000.00 (25 %)'],
      ['Rainy day', '£80.00'],
    ],
  );
});

test('the amounts follow the language of the dashboard', async () => {
  const { gladys, sync } = setup();
  await sync.refresh();
  const content = await getContent(gladys, sync, 'fr');
  const status = content.components.find((c) => c.type === 'status');
  assert.match(status.items[0].value, /250,00\s£/);
});

test('a reached space is green, a negative balance is red', async () => {
  const { gladys, starling, sync } = setup();
  const [account] = starling.state.accounts;
  account.balance.effective = -15;
  account.goals[0].saved = 1000;
  await sync.refresh();
  const content = await getContent(gladys, sync);
  assert.deepEqual(validateWidgetContent(content), []);
  assert.equal(content.components.find((c) => c.type === 'value').color, WIDGET_COLORS.DANGER);
  const status = content.components.find((c) => c.type === 'status');
  assert.equal(status.items[0].color, WIDGET_COLORS.SUCCESS);
  assert.equal(status.items[1].color, WIDGET_COLORS.INFO);
});

test('without data, the widget says what to do and stays valid', async () => {
  const content = buildBalancesContent(null, { connected: null, message: null });
  assert.deepEqual(validateWidgetContent(content), []);
  assert.ok(content.components.some((c) => c.type === 'text' && c.text.en));
});

test('a failed refresh keeps the last balances with the reason', async () => {
  const { gladys, starling, sync } = setup();
  await sync.refresh();
  starling.state.failure = 401;
  await sync.refresh().catch(() => {});
  const content = await getContent(gladys, sync);
  assert.deepEqual(validateWidgetContent(content), []);
  const caption = content.components.find((c) => c.type === 'text');
  assert.deepEqual(caption.text, MESSAGES.AUTH_FAILED);
  assert.ok(
    content.components.some((c) => c.type === 'value'),
    'last balances kept',
  );
});

test('the content budget holds with many accounts and spaces', () => {
  const goals = Array.from({ length: 15 }, (_, i) => ({
    uid: `g${i}`,
    name: `A savings space with a very long name number ${i}`,
    currency: 'GBP',
    saved: 123456.78,
    target: 999999.99,
    percentage: 12,
  }));
  const accounts = Array.from({ length: 8 }, (_, i) => ({
    uid: `a${i}`,
    name: `Business account with a long name ${i}`,
    currency: 'USD',
    balance: { cleared: 1, effective: 1, pending: 0 },
    savingsGoals: i === 0 ? goals : [],
  }));
  const content = buildBalancesContent({ accounts }, { connected: true, message: null });
  assert.deepEqual(validateWidgetContent(content), []);
});

test('the refresh button is handled and answers a short toast', async () => {
  const { gladys, starling, sync } = setup();
  const content = await getContent(gladys, sync);
  const button = content.components.find((c) => c.type === 'button');
  assert.equal(button.action.key, BALANCES_ACTIONS.REFRESH);
  const message = await balances.action(gladys, {
    actionKey: button.action.key,
    params: {},
    settings: {},
    sync,
  });
  assert.deepEqual(message, MESSAGES.REFRESHED);
  for (const text of Object.values(message)) {
    assert.ok(text.length <= 200);
  }
  assert.ok(starling.requests.length > 0, 'the API was read');
});

test('an unknown widget action fails, so the user sees the error', async () => {
  const { gladys, sync } = setup();
  await assert.rejects(
    balances.action(gladys, { actionKey: 'unknown', params: {}, settings: {}, sync }),
    /Unknown widget action/,
  );
});

test('the widget is reachable through the SDK handlers', async () => {
  const { gladys, sync } = setup();
  await sync.refresh();
  gladys.onWidgetGet(BALANCES_WIDGET, (request) => balances.get(gladys, { ...request, sync }));
  const ack = await gladys.fake.widgetGet(BALANCES_WIDGET);
  assert.equal(ack.success, true);
});

test('refreshWidgets nudges every widget', () => {
  const fresh = createFakeGladys();
  refreshWidgets(fresh);
  assert.deepEqual(fresh.fake.widgetRefreshes, Object.keys(WIDGETS));
});
