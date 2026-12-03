// -----------------------------------------------------------------------------
// Manifest actions: buttons of the Configuration screen (manifest `actions`).
// The resolved message is shown under the button; a thrown error too.
// -----------------------------------------------------------------------------

import { createLogger } from '@gladysassistant/integration-sdk';
import { connectedMessage, describeFailure, MESSAGES } from './messages.js';
import { MissingTokenError } from './sync.js';

const logger = createLogger({ name: 'actions' });

export const ACTIONS = {
  // Reads the API right away with the saved configuration, and publishes
  // what it found: the devices show up in the Discovery tab at once.
  async test_connection(_gladys, { sync }) {
    logger.info('Action test_connection -> live request to Starling');
    try {
      const snapshot = await sync.refresh();
      const goals = snapshot.accounts.reduce((total, a) => total + a.savingsGoals.length, 0);
      return connectedMessage(snapshot.accounts.length, goals);
    } catch (err) {
      const message = err instanceof MissingTokenError ? MESSAGES.MISSING_TOKEN : null;
      // An action error is a plain string: the English text.
      throw new Error((message ?? describeFailure(err).message).en, { cause: err });
    }
  },
};
