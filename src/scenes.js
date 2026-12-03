// -----------------------------------------------------------------------------
// Scene actions (manifest `scene_actions`).
//
// Each handler receives the RESOLVED fields (scene variables substituted,
// defaults applied, validated by the core) and the sync controller
// (src/sync.js), and resolves the declared `outputs` (scalars only), readable
// by the following actions of the scene. Throwing fails this action only.
//
// None of them fires a scene event: a refresh asked by a scene is a
// non-periodic one, see src/sync.js.
// -----------------------------------------------------------------------------

import { createLogger } from '@gladysassistant/integration-sdk';
import { findEntry } from './devices/index.js';
import { account } from './devices/account.js';

const logger = createLogger({ name: 'scenes' });

// Options of the `balance_type` field of get_balance.
export const BALANCE_TYPES = { EFFECTIVE: 'effective', CLEARED: 'cleared' };

const countGoals = (snapshot) =>
  snapshot.accounts.reduce((total, a) => total + a.savingsGoals.length, 0);

export const SCENE_ACTIONS = {
  async refresh_balances(_gladys, { sync }) {
    logger.info('Scene action refresh_balances');
    const snapshot = await sync.refresh();
    return {
      account_count: snapshot.accounts.length,
      savings_goal_count: countGoals(snapshot),
    };
  },

  async get_balance(gladys, { fields, sync }) {
    logger.info(`Scene action get_balance <- ${fields.device}`);
    // The latest refresh is at most `poll_frequency` old; read the API only
    // when there is none yet (the integration just started).
    const snapshot = sync.getSnapshot() ?? (await sync.refresh());
    const entry = findEntry(gladys, snapshot, fields.device);
    if (!entry) {
      throw new Error(`Not a Starling account or space: ${fields.device}`);
    }
    if (entry.kind === account.key) {
      // The option values are the keys of `account.balance`.
      const type =
        fields.balance_type === BALANCE_TYPES.CLEARED
          ? BALANCE_TYPES.CLEARED
          : BALANCE_TYPES.EFFECTIVE;
      return {
        balance: entry.account.balance[type],
        currency: entry.account.currency,
        name: entry.account.name,
      };
    }
    // A savings space has one balance: what it holds.
    return { balance: entry.goal.saved, currency: entry.goal.currency, name: entry.goal.name };
  },
};
