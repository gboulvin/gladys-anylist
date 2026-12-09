// -----------------------------------------------------------------------------
// Integration configuration.
//
// The configuration is filled in by the user in Gladys, from the `config_schema`
// declared in `gladys-assistant-integration.json`. The SDK fetches it for you
// (`gladys.getConfig()`) and notifies you of every change through
// `gladys.onConfigUpdated()`.
//
// This module only provides defaults and normalizes the received object, so the
// rest of the code never has to deal with `undefined`.
// -----------------------------------------------------------------------------

// Defaults: they MUST stay consistent with the `default` values declared in the
// `config_schema` of the manifest. `email` and `password` have none.
export const DEFAULT_CONFIG = {
  // Seconds between two reads of the AnyList account. Gladys polls at most
  // once a minute: slower intervals are applied by skipping polls (see
  // refreshIfDue in src/service.js).
  poll_frequency: 300,
};

/**
 * Merge the user config with the defaults.
 * @param {Record<string, unknown>} raw config returned by the SDK
 */
export function normalizeConfig(raw = {}) {
  const frequency = Number(raw.poll_frequency ?? DEFAULT_CONFIG.poll_frequency);
  return {
    email: typeof raw.email === 'string' ? raw.email.trim() : '',
    password: typeof raw.password === 'string' ? raw.password : '',
    // Config may arrive as strings from a form; never poll faster than a minute.
    poll_frequency: Number.isFinite(frequency) ? Math.max(60, frequency) : 300,
  };
}

/** True once the user filled in the AnyList account. */
export function hasCredentials(config) {
  return config.email !== '' && config.password !== '';
}
