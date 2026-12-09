// -----------------------------------------------------------------------------
// Manifest actions: buttons of the Configuration screen, keyed by the action
// `key` declared in gladys-assistant-integration.json. The message resolved by
// a handler is displayed under the button.
// -----------------------------------------------------------------------------

import { service } from './service.js';

export const ACTIONS = {
  async test_connection(gladys) {
    if (!service.isConfigured) {
      return {
        en: 'Fill in your AnyList email and password first.',
        fr: "Renseignez d'abord l'e-mail et le mot de passe AnyList.",
        de: 'Gib zuerst E-Mail und Passwort von AnyList ein.',
        es: 'Primero introduce el correo y la contraseña de AnyList.',
      };
    }
    const lists = await service.refresh(gladys, { silent: true });
    return {
      en: `Connected: ${lists.length} shopping list(s) found.`,
      fr: `Connecté : ${lists.length} liste(s) de courses trouvée(s).`,
      de: `Verbunden: ${lists.length} Einkaufsliste(n) gefunden.`,
      es: `Conectado: ${lists.length} lista(s) de la compra encontrada(s).`,
    };
  },
};
