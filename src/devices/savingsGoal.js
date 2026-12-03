// -----------------------------------------------------------------------------
// Device type: SAVINGS SPACE
// One device per open savings space ("savings goal" in the Starling API) of
// every account: the amount saved, and the target when the space has one.
// -----------------------------------------------------------------------------

import { DEVICE_FEATURE_CATEGORIES, DEVICE_FEATURE_TYPES } from '@gladysassistant/integration-sdk';
import { currencyUnit } from '../money.js';

const DEVICE_TYPE = 'savings-goal';

// Feature keys are forever: Gladys keys the history and the scenes on them.
export const SAVINGS_GOAL_FEATURES = {
  TOTAL_SAVED: 'total_saved',
  TARGET: 'target',
};

// A space never goes below zero. Finite max: Gladys stores it NOT NULL.
const SAVED_RANGE = { min: 0, max: 100_000_000 };

function amountFeature(ids, key, name, currency, keepHistory) {
  return {
    name,
    external_id: ids.feature(key),
    category: DEVICE_FEATURE_CATEGORIES.CURRENCY,
    type: DEVICE_FEATURE_TYPES.CURRENCY.DECIMAL,
    unit: currencyUnit(currency),
    ...SAVED_RANGE,
    read_only: true,
    has_feedback: false,
    keep_history: keepHistory,
  };
}

export const savingsGoal = {
  key: DEVICE_TYPE,

  /** Ids of a space, from the Starling `savingsGoalUid` (stable, unique). */
  ids(gladys, goal) {
    return gladys.externalIds(DEVICE_TYPE, goal.uid);
  },

  buildDevice(gladys, goal) {
    const ids = savingsGoal.ids(gladys, goal);
    return {
      name: `Starling space ${goal.name}`,
      external_id: ids.device,
      features: [
        amountFeature(ids, SAVINGS_GOAL_FEATURES.TOTAL_SAVED, 'Saved', goal.currency, true),
        // The target changes rarely: no history needed.
        amountFeature(ids, SAVINGS_GOAL_FEATURES.TARGET, 'Target', goal.currency, false),
      ],
    };
  },

  /** States of the space features; a space without target publishes no target. */
  states(gladys, goal) {
    const ids = savingsGoal.ids(gladys, goal);
    return [
      [SAVINGS_GOAL_FEATURES.TOTAL_SAVED, goal.saved],
      [SAVINGS_GOAL_FEATURES.TARGET, goal.target],
    ]
      .filter(([, value]) => value !== null)
      .map(([key, state]) => ({ device_feature_external_id: ids.feature(key), state }));
  },
};
