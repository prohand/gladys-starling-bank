// -----------------------------------------------------------------------------
// Starling Bank public API client (v2, read-only).
//
// Authentication: a personal access token created in the Starling developer
// portal, sent as a bearer token. The scopes needed are `account:read`,
// `balance:read` and `savings-goal:read`. The token is never logged nor put in
// an error message.
//
// Endpoints used (the same as the Home Assistant integration's library):
//   GET /accounts                               the accounts of the token
//   GET /accounts/{accountUid}/balance          balances of one account
//   GET /account/{accountUid}/savings-goals     savings spaces of one account
// -----------------------------------------------------------------------------

import { ENVIRONMENTS } from './config.js';

export const API_BASE_URLS = {
  [ENVIRONMENTS.PRODUCTION]: 'https://api.starlingbank.com/api/v2',
  [ENVIRONMENTS.SANDBOX]: 'https://api-sandbox.starlingbank.com/api/v2',
};

const REQUEST_TIMEOUT_MS = 15_000;

// Savings spaces in these states are being or have been closed: not published.
const CLOSED_GOAL_STATES = new Set(['ARCHIVING', 'ARCHIVED']);

/** An answer of the Starling API that is not a success. */
export class StarlingApiError extends Error {
  /**
   * @param {number | null} status HTTP status, null when the API was not reached
   * @param {string} message
   */
  constructor(status, message) {
    super(message);
    this.name = 'StarlingApiError';
    this.status = status;
  }

  /** The token is missing, expired, revoked or lacks a scope. */
  get isAuthError() {
    return this.status === 401 || this.status === 403;
  }
}

/**
 * Convert a Starling amount (`{ currency, minorUnits }`) to major units
 * (pounds, euros, dollars: the three Starling currencies have 2 decimals).
 * Resolves `null` for a missing amount, so a gap never reads as 0.
 */
export function toMajorUnits(amount) {
  if (!amount || !Number.isFinite(amount.minorUnits)) {
    return null;
  }
  return amount.minorUnits / 100;
}

/**
 * @param {object} options
 * @param {string} options.accessToken personal access token
 * @param {string} [options.environment] 'production' | 'sandbox'
 * @param {typeof fetch} [options.fetchImpl] injected by the tests (no network)
 */
export function createStarlingClient({ accessToken, environment, fetchImpl = fetch }) {
  const baseUrl = API_BASE_URLS[environment] ?? API_BASE_URLS[ENVIRONMENTS.PRODUCTION];

  async function request(path) {
    let response;
    try {
      response = await fetchImpl(`${baseUrl}${path}`, {
        headers: { Authorization: `Bearer ${accessToken}`, Accept: 'application/json' },
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });
    } catch (err) {
      throw new StarlingApiError(null, `Starling API unreachable: ${err.message}`);
    }
    if (!response.ok) {
      throw new StarlingApiError(
        response.status,
        `Starling API answered HTTP ${response.status} on ${path}`,
      );
    }
    return response.json();
  }

  const uid = (value) => encodeURIComponent(value);

  return {
    async getAccounts() {
      return (await request('/accounts')).accounts ?? [];
    },
    async getBalance(accountUid) {
      return request(`/accounts/${uid(accountUid)}/balance`);
    },
    async getSavingsGoals(accountUid) {
      return (await request(`/account/${uid(accountUid)}/savings-goals`)).savingsGoalList ?? [];
    },
  };
}

function normalizeSavingsGoal(goal, accountCurrency) {
  const saved = toMajorUnits(goal.totalSaved);
  const target = toMajorUnits(goal.target);
  let percentage = Number.isFinite(goal.savedPercentage) ? goal.savedPercentage : null;
  if (percentage === null && saved !== null && target) {
    percentage = Math.floor((saved / target) * 100);
  }
  return {
    uid: goal.savingsGoalUid,
    name: goal.name || 'Space',
    currency: goal.totalSaved?.currency ?? goal.target?.currency ?? accountCurrency,
    saved,
    target,
    percentage,
  };
}

/**
 * Read everything the integration shows, in one pass: the accounts of the
 * token, their balances and their open savings spaces.
 *
 * @returns {Promise<Snapshot>}
 * @typedef {{ uid: string, name: string, currency: string, saved: number | null,
 *   target: number | null, percentage: number | null }} SavingsGoal
 * @typedef {{ uid: string, name: string, type: string | null, currency: string,
 *   balance: { cleared: number | null, effective: number | null, pending: number | null },
 *   savingsGoals: SavingsGoal[] }} Account
 * @typedef {{ accounts: Account[], fetchedAt: string }} Snapshot
 */
export async function fetchSnapshot(client) {
  const rawAccounts = await client.getAccounts();
  const accounts = await Promise.all(
    rawAccounts
      .filter((account) => account.accountUid)
      .map(async (account) => {
        const [balance, goals] = await Promise.all([
          client.getBalance(account.accountUid),
          client.getSavingsGoals(account.accountUid),
        ]);
        const currency = account.currency ?? balance.effectiveBalance?.currency ?? 'GBP';
        return {
          uid: account.accountUid,
          name: account.name || account.accountType || 'Starling',
          type: account.accountType ?? null,
          currency,
          balance: {
            cleared: toMajorUnits(balance.clearedBalance),
            effective: toMajorUnits(balance.effectiveBalance),
            pending: toMajorUnits(balance.pendingTransactions),
          },
          savingsGoals: goals
            .filter((goal) => goal.savingsGoalUid && !CLOSED_GOAL_STATES.has(goal.state))
            .map((goal) => normalizeSavingsGoal(goal, currency)),
        };
      }),
  );
  return { accounts, fetchedAt: new Date().toISOString() };
}
