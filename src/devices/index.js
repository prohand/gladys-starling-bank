// -----------------------------------------------------------------------------
// Device registry.
//
// The devices are not fixed: they are the accounts and savings spaces the
// Starling API returns for the token. Every function here takes a snapshot
// (see fetchSnapshot in src/starling.js) and maps it to Gladys payloads:
//   - account.js     : one device per account (balances);
//   - savingsGoal.js : one device per open savings space (saved, target).
// -----------------------------------------------------------------------------

import { account } from './account.js';
import { savingsGoal } from './savingsGoal.js';

export const DEVICE_BLUEPRINTS = [account, savingsGoal];

const accountsOf = (snapshot) => snapshot?.accounts ?? [];

/** The discovery payload: every account, then its spaces. */
export function buildDiscoveredDevices(gladys, snapshot) {
  return accountsOf(snapshot).flatMap((starlingAccount) => [
    account.buildDevice(gladys, starlingAccount),
    ...starlingAccount.savingsGoals.map((goal) => savingsGoal.buildDevice(gladys, goal)),
  ]);
}

/** The states of every feature, in the publishStates format. */
export function buildStates(gladys, snapshot) {
  return accountsOf(snapshot).flatMap((starlingAccount) => [
    ...account.states(gladys, starlingAccount),
    ...starlingAccount.savingsGoals.flatMap((goal) => savingsGoal.states(gladys, goal)),
  ]);
}

/**
 * Find what a device external_id stands for in a snapshot:
 * `{ kind: 'account', account }`, `{ kind: 'savings-goal', account, goal }`,
 * or `null` (unknown, or no longer returned by the API).
 */
export function findEntry(gladys, snapshot, externalId) {
  for (const starlingAccount of accountsOf(snapshot)) {
    if (account.ids(gladys, starlingAccount).device === externalId) {
      return { kind: account.key, account: starlingAccount };
    }
    for (const goal of starlingAccount.savingsGoals) {
      if (savingsGoal.ids(gladys, goal).device === externalId) {
        return { kind: savingsGoal.key, account: starlingAccount, goal };
      }
    }
  }
  return null;
}
