// -----------------------------------------------------------------------------
// A fake Starling API for the tests: answers like the real one, from a
// mutable state, without any network. `createFakeStarling()` returns
// `{ state, fetchImpl, createClient, requests }`.
// -----------------------------------------------------------------------------

import { createStarlingClient } from '../src/starling.js';

export const TOKEN = 'test-token-0123456789';

const amount = (major, currency = 'GBP') => ({ currency, minorUnits: Math.round(major * 100) });

export function defaultState() {
  return {
    accounts: [
      {
        accountUid: 'acc-personal-1',
        accountType: 'PRIMARY',
        defaultCategory: 'cat-1',
        currency: 'GBP',
        createdAt: '2020-01-01T00:00:00.000Z',
        name: 'Personal',
        balance: { cleared: 1200.5, effective: 1180.25, pending: -20.25 },
        goals: [
          {
            savingsGoalUid: 'goal-holiday',
            name: 'Holiday',
            target: 1000,
            saved: 250,
            savedPercentage: 25,
            state: 'ACTIVE',
          },
          { savingsGoalUid: 'goal-rainy', name: 'Rainy day', saved: 80, state: 'ACTIVE' },
          { savingsGoalUid: 'goal-old', name: 'Old car', saved: 0, state: 'ARCHIVED' },
        ],
      },
    ],
    // Set to an HTTP status (401...) or 'network' to make every call fail.
    failure: null,
  };
}

function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

export function createFakeStarling(state = defaultState()) {
  const requests = [];

  async function fetchImpl(url, options = {}) {
    const { pathname, origin } = new URL(url);
    requests.push({ url, origin, path: pathname, headers: options.headers ?? {} });
    if (state.failure === 'network') {
      throw new TypeError('fetch failed');
    }
    if (state.failure) {
      return json({ error: 'invalid_token' }, state.failure);
    }
    if (options.headers?.Authorization !== `Bearer ${TOKEN}`) {
      return json({ error: 'invalid_token' }, 401);
    }
    const path = pathname.replace(/^\/api\/v2/, '');
    if (path === '/accounts') {
      return json({
        accounts: state.accounts.map(({ balance: _b, goals: _g, ...account }) => account),
      });
    }
    let match = path.match(/^\/accounts\/([^/]+)\/balance$/);
    if (match) {
      const account = state.accounts.find((a) => a.accountUid === match[1]);
      if (!account) return json({}, 404);
      const { cleared, effective, pending } = account.balance;
      return json({
        clearedBalance: amount(cleared, account.currency),
        effectiveBalance: amount(effective, account.currency),
        pendingTransactions: amount(pending, account.currency),
        acceptedOverdraft: amount(0, account.currency),
      });
    }
    match = path.match(/^\/account\/([^/]+)\/savings-goals$/);
    if (match) {
      const account = state.accounts.find((a) => a.accountUid === match[1]);
      if (!account) return json({}, 404);
      return json({
        savingsGoalList: account.goals.map(({ target, saved, ...goal }) => ({
          ...goal,
          ...(target === undefined ? {} : { target: amount(target, account.currency) }),
          totalSaved: amount(saved, account.currency),
        })),
      });
    }
    return json({ error: 'not_found' }, 404);
  }

  return {
    state,
    requests,
    fetchImpl,
    createClient: (options) => createStarlingClient({ ...options, fetchImpl }),
  };
}

export const CONFIG = { access_token: TOKEN, environment: 'production', poll_frequency: 300 };
