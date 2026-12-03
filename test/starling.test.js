import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  API_BASE_URLS,
  StarlingApiError,
  createStarlingClient,
  fetchSnapshot,
  toMajorUnits,
} from '../src/starling.js';
import { TOKEN, createFakeStarling } from './fixtures.js';

test('toMajorUnits converts minor units and keeps a missing amount null', () => {
  assert.equal(toMajorUnits({ currency: 'GBP', minorUnits: 123456 }), 1234.56);
  assert.equal(toMajorUnits({ currency: 'GBP', minorUnits: -2025 }), -20.25);
  assert.equal(toMajorUnits(undefined), null);
  assert.equal(toMajorUnits({ currency: 'GBP' }), null);
});

test('fetchSnapshot reads the accounts, balances and open savings spaces', async () => {
  const starling = createFakeStarling();
  const client = starling.createClient({ accessToken: TOKEN, environment: 'production' });
  const snapshot = await fetchSnapshot(client);

  assert.equal(snapshot.accounts.length, 1);
  const [account] = snapshot.accounts;
  assert.equal(account.uid, 'acc-personal-1');
  assert.equal(account.name, 'Personal');
  assert.equal(account.currency, 'GBP');
  assert.deepEqual(account.balance, { cleared: 1200.5, effective: 1180.25, pending: -20.25 });
  assert.deepEqual(
    account.savingsGoals.map((g) => g.uid),
    ['goal-holiday', 'goal-rainy'],
    'the archived space is left out',
  );
  assert.deepEqual(account.savingsGoals[0], {
    uid: 'goal-holiday',
    name: 'Holiday',
    currency: 'GBP',
    saved: 250,
    target: 1000,
    percentage: 25,
  });
  assert.equal(account.savingsGoals[1].target, null, 'a space without target');
  assert.ok(!Number.isNaN(Date.parse(snapshot.fetchedAt)));
});

test('the client calls the production API with the bearer token', async () => {
  const starling = createFakeStarling();
  const client = starling.createClient({ accessToken: TOKEN, environment: 'production' });
  await fetchSnapshot(client);
  const paths = starling.requests.map((r) => r.path).sort();
  assert.deepEqual(paths, [
    '/api/v2/account/acc-personal-1/savings-goals',
    '/api/v2/accounts',
    '/api/v2/accounts/acc-personal-1/balance',
  ]);
  for (const request of starling.requests) {
    assert.equal(request.origin, new URL(API_BASE_URLS.production).origin);
    assert.equal(request.headers.Authorization, `Bearer ${TOKEN}`);
  }
});

test('the sandbox environment calls the sandbox API', async () => {
  const starling = createFakeStarling();
  const client = starling.createClient({ accessToken: TOKEN, environment: 'sandbox' });
  await client.getAccounts();
  assert.equal(starling.requests[0].origin, 'https://api-sandbox.starlingbank.com');
});

test('a refused token is an auth error that never quotes the token', async () => {
  const starling = createFakeStarling();
  const client = starling.createClient({ accessToken: 'wrong-token', environment: 'production' });
  const err = await client.getAccounts().catch((e) => e);
  assert.ok(err instanceof StarlingApiError);
  assert.equal(err.status, 401);
  assert.equal(err.isAuthError, true);
  assert.ok(!err.message.includes('wrong-token'));
});

test('a network failure is a StarlingApiError without status', async () => {
  const starling = createFakeStarling();
  starling.state.failure = 'network';
  const client = starling.createClient({ accessToken: TOKEN, environment: 'production' });
  const err = await client.getAccounts().catch((e) => e);
  assert.ok(err instanceof StarlingApiError);
  assert.equal(err.status, null);
  assert.equal(err.isAuthError, false);
});

test('a server error is reported with its status', async () => {
  const client = createStarlingClient({
    accessToken: TOKEN,
    environment: 'production',
    fetchImpl: async () => new Response('oops', { status: 503 }),
  });
  await assert.rejects(client.getAccounts(), (err) => err.status === 503 && !err.isAuthError);
});

test('the percentage is computed when the API does not give it', async () => {
  const starling = createFakeStarling();
  starling.state.accounts[0].goals = [
    { savingsGoalUid: 'g', name: 'Bike', target: 300, saved: 100, state: 'ACTIVE' },
  ];
  const client = starling.createClient({ accessToken: TOKEN, environment: 'production' });
  const snapshot = await fetchSnapshot(client);
  assert.equal(snapshot.accounts[0].savingsGoals[0].percentage, 33);
});
