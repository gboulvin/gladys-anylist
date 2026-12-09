// -----------------------------------------------------------------------------
// Entry point of the Gladys external integration.
//
// Role of this file: wire the SDK to the AnyList service (src/service.js). It
// holds NO business logic. It:
//   1. instantiates the SDK (connection, auth, reconnection: handled for you);
//   2. registers the event handlers BEFORE connect();
//   3. connects and publishes the shopping lists as devices.
//
// The SDK reads GLADYS_HOST_API_URL, GLADYS_INTEGRATION_TOKEN and
// GLADYS_INTEGRATION_SELECTOR from the container environment by itself.
// -----------------------------------------------------------------------------

import { GladysIntegration, logger } from '@gladysassistant/integration-sdk';
import { ACTIONS } from './src/actions.js';
import { hasCredentials, normalizeConfig } from './src/config.js';
import { SCENE_ACTIONS } from './src/scenes.js';
import { logRefreshFailure, service } from './src/service.js';
import { WIDGETS, refreshWidgets } from './src/widgets.js';

const gladys = new GladysIntegration();

// Current configuration (hot-reloaded via onConfigUpdated).
let config = normalizeConfig();

const NOT_CONFIGURED = {
  en: 'Fill in your AnyList email and password in the configuration.',
  fr: "Renseignez l'e-mail et le mot de passe AnyList dans la configuration.",
  de: 'Gib E-Mail und Passwort von AnyList in der Konfiguration ein.',
  es: 'Introduce el correo y la contraseña de AnyList en la configuración.',
};

// Read the account, publish the lists as discoverable devices and report the
// application-level connection status shown in the Configuration screen.
async function syncAccount() {
  service.configure(config);
  if (!hasCredentials(config)) {
    await gladys.setConnectionStatus(false, NOT_CONFIGURED);
    return;
  }
  try {
    await service.refresh(gladys, { silent: true });
    await gladys.publishDiscoveredDevices(service.buildDevices(gladys));
    await gladys.setConnectionStatus(true);
  } catch (err) {
    logRefreshFailure(err);
    await gladys
      .setConnectionStatus(false, {
        en: 'Could not read AnyList: check the email and password, and the logs.',
        fr: "Lecture d'AnyList impossible : vérifiez l'e-mail, le mot de passe et les logs.",
        de: 'AnyList konnte nicht gelesen werden: prüfe E-Mail, Passwort und Logs.',
        es: 'No se pudo leer AnyList: revisa el correo, la contraseña y los registros.',
      })
      .catch(() => {});
  }
}

// --- Discovery: Gladys asks for the list of devices --------------------------
gladys.onScanRequest(async () => {
  logger.info('onScanRequest -> publishing the shopping lists');
  service.configure(config);
  await service.refresh(gladys, { silent: true });
  await gladys.publishDiscoveredDevices(service.buildDevices(gladys));
});

// --- Polling: Gladys asks to refresh a device --------------------------------
// The lists are polled once a minute at most; the service reads the account at
// the interval the user chose. One read serves every list device.
gladys.onPoll(async () => {
  if (await service.refreshIfDue(gladys, config)) {
    refreshWidgets(gladys);
  }
});

// The lists are read-only devices: there is nothing to command from Gladys,
// scene actions and the widget write to AnyList instead.

// --- Manifest actions: buttons in the Configuration screen -------------------
for (const [actionKey, handler] of Object.entries(ACTIONS)) {
  gladys.onAction(actionKey, () => handler(gladys, { config }));
}

// --- Scene actions ------------------------------------------------------------
// Scene TRIGGERS need no handler: the service fires them with
// publishSceneEvent when a read shows a change (see src/service.js).
for (const [actionKey, handler] of Object.entries(SCENE_ACTIONS)) {
  gladys.onSceneAction(actionKey, (fields) => handler(gladys, { fields, config }));
}

// --- Dashboard widgets -------------------------------------------------------
for (const [widgetKey, widget] of Object.entries(WIDGETS)) {
  gladys.onWidgetGet(widgetKey, (request) => widget.get(gladys, { ...request, config }));
  if (typeof widget.action === 'function') {
    gladys.onWidgetAction(widgetKey, (actionKey, params, { settings }) =>
      widget.action(gladys, { actionKey, params, settings, config }),
    );
  }
}

// --- Configuration updated by the user ---------------------------------------
gladys.onConfigUpdated(async (newConfig) => {
  logger.info('onConfigUpdated -> new configuration received');
  config = normalizeConfig(newConfig);
  await syncAccount();
  refreshWidgets(gladys);
});

// --- Connection lifecycle ----------------------------------------------------
gladys.on('connected', async () => {
  try {
    config = normalizeConfig(await gladys.getConfig());
    await syncAccount();
    refreshWidgets(gladys);
  } catch (err) {
    logger.error('Post-connection initialization failed', err);
  }
});

// --- Graceful shutdown -------------------------------------------------------
gladys.handleShutdown((signal) => {
  logger.info(`Received ${signal} -> graceful shutdown`);
});

// --- Startup -----------------------------------------------------------------
logger.info('Starting the AnyList integration...');
gladys.connect().catch((err) => {
  logger.error('Initial connection failed', err);
  process.exit(1);
});
