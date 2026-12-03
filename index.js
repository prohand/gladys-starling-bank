// -----------------------------------------------------------------------------
// Entry point of the Starling Bank integration for Gladys.
//
// Wiring only: the SDK handlers are registered BEFORE connect(), and every
// piece of work lives in src/ (sync.js reads the Starling API and publishes
// to Gladys). The SDK reads GLADYS_HOST_API_URL, GLADYS_INTEGRATION_TOKEN and
// GLADYS_INTEGRATION_SELECTOR from the environment the supervisor provides.
// -----------------------------------------------------------------------------

import { GladysIntegration, logger } from '@gladysassistant/integration-sdk';
import { createStarlingSync } from './src/sync.js';
import { ACTIONS } from './src/actions.js';
import { SCENE_ACTIONS } from './src/scenes.js';
import { WIDGETS } from './src/widgets.js';

const gladys = new GladysIntegration();
const sync = createStarlingSync(gladys);

// --- Discovery: Gladys asks for the list of devices --------------------------
gladys.onScanRequest(async () => {
  logger.info('onScanRequest -> reading the Starling accounts');
  await sync.refresh({ forceDevices: true });
});

// --- A device was just added: give it its balances without waiting ----------
gladys.onDeviceCreated(async () => {
  await sync.republishStates();
});

// --- Manifest actions (Configuration screen) ---------------------------------
for (const [key, handler] of Object.entries(ACTIONS)) {
  gladys.onAction(key, (fields) => handler(gladys, { fields, sync }));
}

// --- Scene actions -----------------------------------------------------------
// Scene TRIGGERS need no handler: src/sync.js fires them after each refresh.
for (const [key, handler] of Object.entries(SCENE_ACTIONS)) {
  gladys.onSceneAction(key, (fields) => handler(gladys, { fields, sync }));
}

// --- Dashboard widgets -------------------------------------------------------
for (const [key, widget] of Object.entries(WIDGETS)) {
  gladys.onWidgetGet(key, (request) => widget.get(gladys, { ...request, sync }));
  gladys.onWidgetAction(key, (actionKey, params, { settings }) =>
    widget.action(gladys, { actionKey, params, settings, sync }),
  );
}

// --- Configuration updated by the user ---------------------------------------
gladys.onConfigUpdated(async (newConfig) => {
  logger.info('onConfigUpdated -> restarting the refresh loop');
  sync.setConfig(newConfig);
  await sync.start();
});

// --- Connection lifecycle ----------------------------------------------------
gladys.on('connected', async () => {
  try {
    sync.setConfig(await gladys.getConfig());
    // Refreshes now (devices, balances, connection status), then on a timer.
    await sync.start();
  } catch (err) {
    logger.error('Post-connection initialization failed', err);
  }
});

gladys.on('disconnected', () => {
  sync.stop();
});

// --- Graceful shutdown -------------------------------------------------------
gladys.handleShutdown((signal) => {
  logger.info(`Received ${signal} -> graceful shutdown`);
  sync.stop();
});

// --- Startup -----------------------------------------------------------------
logger.info('Starting the Starling Bank integration...');
gladys.connect().catch((err) => {
  logger.error('Initial connection failed', err);
  process.exit(1);
});
