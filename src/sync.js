// -----------------------------------------------------------------------------
// Refresh loop: read the Starling API, then tell Gladys.
//
// One refresh reads every account and space in one pass (fetchSnapshot), then:
//   1. re-publishes the discovered devices when the list changed (a space
//      opened or closed, an account renamed);
//   2. publishes the balances that changed (publishChangedStates);
//   3. fires the scene triggers (src/triggers.js) — periodic refreshes only;
//   4. updates the connection status of the Configuration screen and nudges
//      the dashboard widget.
//
// Gladys polls at most once a minute and per device: a bank API is better
// read with our own timer, at the interval the user chose, in one pass.
//
// Why only the periodic refreshes fire scene events: a refresh asked by a
// scene action must never fire an event (a scene bound to it would loop
// through the integration). Such a refresh leaves the comparison baseline
// alone, so the change it saw is still reported by the next periodic one.
// -----------------------------------------------------------------------------

import { createLogger } from '@gladysassistant/integration-sdk';
import { createStarlingClient, fetchSnapshot } from './starling.js';
import { buildDiscoveredDevices, buildStates } from './devices/index.js';
import { TRIGGERS, diffSnapshots } from './triggers.js';
import { MESSAGES, describeFailure } from './messages.js';
import { refreshWidgets } from './widgets.js';
import { normalizeConfig } from './config.js';

const logger = createLogger({ name: 'sync' });

// Re-send an unchanged balance this often, so it stays recently dated.
const STATE_HEARTBEAT_MS = 30 * 60 * 1000;

/** A refresh attempted without a token: nothing to call, nothing to report. */
export class MissingTokenError extends Error {
  constructor() {
    super(MESSAGES.MISSING_TOKEN.en);
    this.name = 'MissingTokenError';
  }
}

/**
 * @param {import('@gladysassistant/integration-sdk').GladysIntegration} gladys
 * @param {{ createClient?: typeof createStarlingClient }} [options] the tests
 *   inject a client served from fixtures (no network)
 */
export function createStarlingSync(gladys, { createClient = createStarlingClient } = {}) {
  let config = normalizeConfig();
  let snapshot = null;
  // Last snapshot of a periodic refresh: what the scene events compare with.
  let eventBaseline = null;
  // Was the API reachable at the last periodic refresh (connection_lost)?
  let eventHealthy = null;
  // What the Configuration screen and the widget show.
  let status = { connected: null, message: null };
  let publishedDevices = null;
  let inFlight = null;
  let timer = null;

  async function setStatus(connected, message = null) {
    if (status.connected === connected && status.message === message) {
      return;
    }
    status = { connected, message };
    await gladys.setConnectionStatus(connected, message ?? undefined);
  }

  async function fireEvents(events) {
    for (const { key, data } of events) {
      try {
        await gladys.publishSceneEvent(key, data);
      } catch (err) {
        // One refused event (rate limit...) must not hide the others.
        logger.error(`Scene event ${key} refused`, err);
      }
    }
  }

  async function publish(next, { forceDevices }) {
    const devices = buildDiscoveredDevices(gladys, next);
    const signature = JSON.stringify(devices);
    if (forceDevices || signature !== publishedDevices) {
      await gladys.publishDiscoveredDevices(devices);
      publishedDevices = signature;
    }
    const states = buildStates(gladys, next);
    if (states.length > 0) {
      await gladys.publishChangedStates(states, { heartbeat: STATE_HEARTBEAT_MS });
    }
  }

  async function run({ periodic, forceDevices }) {
    if (!config.access_token) {
      snapshot = null;
      await setStatus(false, MESSAGES.MISSING_TOKEN);
      refreshWidgets(gladys);
      throw new MissingTokenError();
    }

    let next;
    try {
      const client = createClient({
        accessToken: config.access_token,
        environment: config.environment,
      });
      next = await fetchSnapshot(client);
    } catch (err) {
      const { reason, message } = describeFailure(err);
      if (periodic) {
        if (eventHealthy === true) {
          await fireEvents([{ key: TRIGGERS.CONNECTION_LOST, data: { reason } }]);
        }
        eventHealthy = false;
      }
      await setStatus(false, message);
      refreshWidgets(gladys);
      throw err;
    }

    snapshot = next;
    await publish(next, { forceDevices });
    if (periodic || eventBaseline === null) {
      // The very first snapshot becomes the baseline whoever asked for it:
      // there is no "before" to compare with yet, so nothing is lost.
      if (periodic) {
        await fireEvents(diffSnapshots(gladys, eventBaseline, next));
        eventHealthy = true;
      }
      eventBaseline = next;
    }
    await setStatus(true);
    refreshWidgets(gladys);
    return next;
  }

  /**
   * Refresh now. Concurrent calls share the refresh in flight.
   * @param {{ periodic?: boolean, forceDevices?: boolean }} [options]
   *   `periodic`: fire the scene events (timer only); `forceDevices`:
   *   re-publish the devices even when unchanged (scan requested by Gladys).
   * @returns {Promise<import('./starling.js').Snapshot>}
   */
  function refresh({ periodic = false, forceDevices = false } = {}) {
    if (!inFlight) {
      inFlight = run({ periodic, forceDevices }).finally(() => {
        inFlight = null;
      });
      return inFlight;
    }
    if (!forceDevices) {
      return inFlight;
    }
    // A scan joining a refresh in flight still owes Gladys the device list.
    return inFlight.then(async (shared) => {
      await gladys.publishDiscoveredDevices(buildDiscoveredDevices(gladys, shared));
      return shared;
    });
  }

  async function tick() {
    try {
      await refresh({ periodic: true });
    } catch (err) {
      if (err instanceof MissingTokenError) {
        logger.info('Waiting for a Starling access token in the configuration');
      } else {
        // The message names the HTTP status and the path, never the token.
        logger.warn(`Refresh failed: ${err.message}`);
      }
    }
  }

  return {
    /** Apply a new configuration (takes effect at the next refresh). */
    setConfig(newConfig) {
      const previous = config;
      config = normalizeConfig(newConfig);
      if (
        previous.access_token !== config.access_token ||
        previous.environment !== config.environment
      ) {
        // Another token can mean other accounts: start the comparisons over.
        eventBaseline = null;
        eventHealthy = null;
      }
    },

    getConfig: () => config,

    /** Latest snapshot, `null` before the first successful refresh. */
    getSnapshot: () => snapshot,

    /** What the Configuration screen shows: `{ connected, message }`. */
    getStatus: () => status,

    refresh,

    /** Publish the current balances again (a device was just created). */
    async republishStates() {
      const states = buildStates(gladys, snapshot);
      if (states.length > 0) {
        await gladys.publishChangedStates(states, { heartbeat: STATE_HEARTBEAT_MS });
      }
    },

    /** Refresh now, then every `poll_frequency` seconds. */
    async start() {
      this.stop();
      timer = setInterval(tick, config.poll_frequency * 1000);
      await tick();
    },

    stop() {
      if (timer) {
        clearInterval(timer);
        timer = null;
      }
    },
  };
}
