// -----------------------------------------------------------------------------
// Dashboard widget (SDK v0.14+, Gladys 5.1+).
//
// `shopping_list` shows one shopping list: how many items are left to buy
// (a live tile), the items themselves, and shortcuts. The content is
// declarative (core vocabulary), no HTML.
// -----------------------------------------------------------------------------

import { createLogger, WIDGET_COLORS } from '@gladysassistant/integration-sdk';
import { service } from './service.js';

const logger = createLogger({ name: 'widgets' });

export const SHOPPING_LIST_WIDGET = 'shopping_list';

const ACTIONS = { REFRESH: 'refresh', UNCHECK_ALL: 'uncheck_all' };

// A card-list shows 8 rows at most: the first unchecked items.
const MAX_ROWS = 8;
const TITLE_MAX = 60;

const truncate = (text, max) => (text.length > max ? `${text.slice(0, max - 1)}…` : text);

export const WIDGETS = {
  [SHOPPING_LIST_WIDGET]: {
    async get(gladys, { settings }) {
      logger.debug(`onWidgetGet <- ${SHOPPING_LIST_WIDGET}`);
      const list = service.isConfigured
        ? service.findListByDevice(gladys, settings.list)
        : undefined;
      if (!list) {
        return {
          ttl_seconds: 60,
          components: [
            {
              type: 'text',
              text: {
                en: 'Pick a shopping list in the widget settings (the integration must be configured).',
                fr: 'Choisissez une liste de courses dans les réglages du widget (l’intégration doit être configurée).',
                de: 'Wähle in den Widget-Einstellungen eine Einkaufsliste (die Integration muss konfiguriert sein).',
                es: 'Elige una lista de la compra en los ajustes del widget (la integración debe estar configurada).',
              },
            },
          ],
        };
      }
      const toBuy = list.items.filter((item) => !item.checked);
      const components = [
        {
          type: 'value',
          label: { en: 'To buy', fr: 'À acheter', de: 'Zu kaufen', es: 'Por comprar' },
          icon: 'shopping-cart',
          device_feature: gladys.externalIds('list', list.id).feature('to-buy'),
        },
      ];
      if (toBuy.length > 0) {
        components.push({
          type: 'card-list',
          items: toBuy.slice(0, MAX_ROWS).map((item) => ({
            title: truncate(item.name, TITLE_MAX),
            ...(item.details ? { subtitle: truncate(item.details, TITLE_MAX) } : {}),
          })),
        });
      } else {
        components.push({
          type: 'status',
          items: [
            {
              label: list.name || 'AnyList',
              icon: 'check-circle',
              value: {
                en: 'Nothing to buy',
                fr: 'Rien à acheter',
                de: 'Nichts zu kaufen',
                es: 'Nada que comprar',
              },
              color: WIDGET_COLORS.SUCCESS,
            },
          ],
        });
      }
      components.push(
        {
          type: 'button',
          label: { en: 'Refresh', fr: 'Actualiser', de: 'Aktualisieren', es: 'Actualizar' },
          icon: 'refresh-cw',
          style: 'secondary',
          action: { key: ACTIONS.REFRESH, params: { list: settings.list } },
        },
        {
          type: 'button',
          label: {
            en: 'Uncheck all',
            fr: 'Tout décocher',
            de: 'Alle abwählen',
            es: 'Desmarcar todo',
          },
          icon: 'rotate-ccw',
          style: 'secondary',
          action: { key: ACTIONS.UNCHECK_ALL, params: { list: settings.list }, confirm: true },
        },
      );
      return { ttl_seconds: 60, components };
    },

    // `params` are declared in the content above and sent back as-is.
    async action(gladys, { actionKey, params }) {
      logger.info(`onWidgetAction <- ${SHOPPING_LIST_WIDGET}.${actionKey}`);
      if (actionKey === ACTIONS.REFRESH) {
        await service.refresh(gladys);
        return { en: 'Up to date.', fr: 'À jour.', de: 'Aktuell.', es: 'Actualizado.' };
      }
      if (actionKey === ACTIONS.UNCHECK_ALL) {
        await service.uncheckAll(gladys, params.list);
        return {
          en: 'All items unchecked.',
          fr: 'Tous les articles sont décochés.',
          de: 'Alle Artikel abgewählt.',
          es: 'Todos los artículos desmarcados.',
        };
      }
      throw new Error(`Unknown widget action: ${actionKey}`);
    },
  },
};

/** Ask the core to re-pull the widgets now instead of waiting for the TTL. */
export function refreshWidgets(gladys) {
  for (const key of Object.keys(WIDGETS)) {
    gladys.requestWidgetRefresh(key);
  }
}
