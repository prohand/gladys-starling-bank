// -----------------------------------------------------------------------------
// Scene triggers (manifest `scene_triggers`).
//
// Balances are STATES (device features): a scene that needs "balance below
// £50" uses the standard device-state trigger of Gladys. The triggers below
// are EVENTS, things that happened between two refreshes, with details a
// state cannot carry (how much came in or went out, which space was filled).
//
// Each is fired once per transition, never once per refresh. `data` only
// carries the keys the manifest declares (`fields` + `variables`): the core
// would drop any other.
// -----------------------------------------------------------------------------

import { account } from './devices/account.js';
import { savingsGoal } from './devices/savingsGoal.js';
import { roundCents } from './money.js';

// Keys are forever: scenes store them.
export const TRIGGERS = {
  BALANCE_CHANGED: 'balance_changed',
  SAVINGS_GOAL_REACHED: 'savings_goal_reached',
  CONNECTION_LOST: 'connection_lost',
};

export const SCENE_TRIGGER_KEYS = Object.values(TRIGGERS);

// Options of the `direction` filter of balance_changed.
export const BALANCE_DIRECTIONS = { INCREASE: 'increase', DECREASE: 'decrease' };

// Options of the `reason` filter of connection_lost.
export const CONNECTION_LOST_REASONS = { AUTH: 'auth', UNREACHABLE: 'unreachable' };

const byUid = (list) => new Map(list.map((item) => [item.uid, item]));

/**
 * The scene events between two snapshots: `[{ key, data }]`.
 * Nothing on the first snapshot (no "before" to compare with), nor for an
 * account or space that appeared in between.
 */
export function diffSnapshots(gladys, previous, current) {
  if (!previous || !current) {
    return [];
  }
  const events = [];
  const previousAccounts = byUid(previous.accounts);
  for (const currentAccount of current.accounts) {
    const previousAccount = previousAccounts.get(currentAccount.uid);
    if (!previousAccount) {
      continue;
    }

    // The effective balance moves as soon as a card payment is authorized,
    // not days later when it clears: what a "money spent" scene expects.
    const before = previousAccount.balance.effective;
    const after = currentAccount.balance.effective;
    if (before !== null && after !== null && before !== after) {
      const change = roundCents(after - before);
      events.push({
        key: TRIGGERS.BALANCE_CHANGED,
        data: {
          device: account.ids(gladys, currentAccount).device,
          direction: change > 0 ? BALANCE_DIRECTIONS.INCREASE : BALANCE_DIRECTIONS.DECREASE,
          account_name: currentAccount.name,
          balance: after,
          previous_balance: before,
          change,
          currency: currentAccount.currency,
        },
      });
    }

    const previousGoals = byUid(previousAccount.savingsGoals);
    for (const goal of currentAccount.savingsGoals) {
      const previousGoal = previousGoals.get(goal.uid);
      if (!previousGoal || !goal.target || goal.saved === null || previousGoal.saved === null) {
        continue;
      }
      // Reached = crossed the target since the last refresh. Compared with
      // the CURRENT target, so raising the target never fires it.
      if (previousGoal.saved < goal.target && goal.saved >= goal.target) {
        events.push({
          key: TRIGGERS.SAVINGS_GOAL_REACHED,
          data: {
            device: savingsGoal.ids(gladys, goal).device,
            goal_name: goal.name,
            total_saved: goal.saved,
            target: goal.target,
            currency: goal.currency,
          },
        });
      }
    }
  }
  return events;
}
