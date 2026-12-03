// -----------------------------------------------------------------------------
// Device type: STARLING ACCOUNT
// One device per account of the token (personal, joint, business...), with
// the balances Home Assistant exposes: cleared and effective, plus the amount
// of the pending transactions (the difference between both).
// -----------------------------------------------------------------------------

import { DEVICE_FEATURE_CATEGORIES, DEVICE_FEATURE_TYPES } from '@gladysassistant/integration-sdk';
import { currencyUnit } from '../money.js';

const DEVICE_TYPE = 'account';

// Feature keys are forever: Gladys keys the history and the scenes on them.
export const ACCOUNT_FEATURES = {
  CLEARED_BALANCE: 'cleared_balance',
  EFFECTIVE_BALANCE: 'effective_balance',
  PENDING_TRANSACTIONS: 'pending_transactions',
};

// A balance can be negative (arranged overdraft). The range only matters to
// the dashboard gauges; it has to be finite, Gladys stores it NOT NULL.
const BALANCE_RANGE = { min: -1_000_000, max: 100_000_000 };

function balanceFeature(ids, key, name, currency) {
  return {
    name,
    external_id: ids.feature(key),
    category: DEVICE_FEATURE_CATEGORIES.CURRENCY,
    type: DEVICE_FEATURE_TYPES.CURRENCY.DECIMAL,
    unit: currencyUnit(currency),
    ...BALANCE_RANGE,
    read_only: true,
    has_feedback: false,
    keep_history: true,
  };
}

export const account = {
  key: DEVICE_TYPE,

  /** Ids of an account, from the Starling `accountUid` (stable, unique). */
  ids(gladys, starlingAccount) {
    return gladys.externalIds(DEVICE_TYPE, starlingAccount.uid);
  },

  buildDevice(gladys, starlingAccount) {
    const ids = account.ids(gladys, starlingAccount);
    const { currency } = starlingAccount;
    return {
      name: `Starling ${starlingAccount.name}`,
      external_id: ids.device,
      // No poll_frequency: the integration refreshes every account in one
      // pass with its own timer (src/sync.js), not one API round per device.
      features: [
        balanceFeature(ids, ACCOUNT_FEATURES.EFFECTIVE_BALANCE, 'Effective balance', currency),
        balanceFeature(ids, ACCOUNT_FEATURES.CLEARED_BALANCE, 'Cleared balance', currency),
        balanceFeature(
          ids,
          ACCOUNT_FEATURES.PENDING_TRANSACTIONS,
          'Pending transactions',
          currency,
        ),
      ],
    };
  },

  /** States of the account features; an amount the API did not give is skipped. */
  states(gladys, starlingAccount) {
    const ids = account.ids(gladys, starlingAccount);
    const { balance } = starlingAccount;
    return [
      [ACCOUNT_FEATURES.EFFECTIVE_BALANCE, balance.effective],
      [ACCOUNT_FEATURES.CLEARED_BALANCE, balance.cleared],
      [ACCOUNT_FEATURES.PENDING_TRANSACTIONS, balance.pending],
    ]
      .filter(([, value]) => value !== null)
      .map(([key, state]) => ({ device_feature_external_id: ids.feature(key), state }));
  },
};
