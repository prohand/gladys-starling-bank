// -----------------------------------------------------------------------------
// Integration configuration.
//
// The configuration is filled in by the user in Gladys, from the `config_schema`
// declared in `gladys-assistant-integration.json`. The SDK fetches it
// (`gladys.getConfig()`) and notifies every change (`gladys.onConfigUpdated()`).
// This module only provides defaults and normalizes the received object, so the
// rest of the code never has to deal with `undefined` or form strings.
// -----------------------------------------------------------------------------

export const ENVIRONMENTS = { PRODUCTION: 'production', SANDBOX: 'sandbox' };

// Bounds of the refresh interval, in seconds (same as the manifest `min`/`max`).
export const POLL_FREQUENCY_BOUNDS = { min: 60, max: 3600 };

// Defaults: they MUST stay consistent with the `default` values declared in the
// `config_schema` of the manifest (test/manifest.test.js checks it).
export const DEFAULT_CONFIG = {
  // Personal access token from the Starling developer portal. No default:
  // without it the integration waits, and says so in the Configuration screen.
  access_token: '',
  environment: ENVIRONMENTS.PRODUCTION,
  // Seconds between two reads of the Starling API.
  poll_frequency: 300,
};

/**
 * Merge the user config with the defaults.
 * @param {Record<string, unknown>} raw config returned by the SDK
 */
export function normalizeConfig(raw = {}) {
  const pollFrequency = Number(raw.poll_frequency ?? DEFAULT_CONFIG.poll_frequency);
  return {
    ...DEFAULT_CONFIG,
    ...raw,
    // A token pasted from the portal often carries a stray space or line break.
    access_token: typeof raw.access_token === 'string' ? raw.access_token.trim() : '',
    environment:
      raw.environment === ENVIRONMENTS.SANDBOX ? ENVIRONMENTS.SANDBOX : ENVIRONMENTS.PRODUCTION,
    // Clamped: a too short interval would burn the API rate limit.
    poll_frequency: Number.isFinite(pollFrequency)
      ? Math.min(POLL_FREQUENCY_BOUNDS.max, Math.max(POLL_FREQUENCY_BOUNDS.min, pollFrequency))
      : DEFAULT_CONFIG.poll_frequency,
  };
}
