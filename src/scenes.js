// -----------------------------------------------------------------------------
// Scene actions (SDK v0.14+, Gladys 5.1+).
//
// Each action declared in the manifest `scene_actions` field is handled here,
// keyed by that same `key`; index.js registers every entry with
// `gladys.onSceneAction(key, ...)`. `fields` arrive RESOLVED (the `list` field
// is the chosen list device external_id) and the handler returns the declared
// scalar `outputs`.
//
// Never fire a scene event as a consequence of an action: the service re-reads
// the account silently after each write, so a scene cannot loop on itself.
// -----------------------------------------------------------------------------

import { createLogger } from '@gladysassistant/integration-sdk';
import { service } from './service.js';

const logger = createLogger({ name: 'scenes' });

export const SCENE_ACTIONS = {
  async add_item(gladys, { fields }) {
    logger.info(`Scene action add_item <- ${fields.list}`);
    return service.addItem(gladys, fields.list, { name: fields.item, details: fields.details });
  },

  async check_item(gladys, { fields }) {
    logger.info(`Scene action check_item <- ${fields.list}`);
    return service.setItemChecked(gladys, fields.list, { name: fields.item, checked: true });
  },

  async uncheck_item(gladys, { fields }) {
    logger.info(`Scene action uncheck_item <- ${fields.list}`);
    return service.setItemChecked(gladys, fields.list, { name: fields.item, checked: false });
  },

  async remove_item(gladys, { fields }) {
    logger.info(`Scene action remove_item <- ${fields.list}`);
    return service.removeItem(gladys, fields.list, { name: fields.item });
  },

  async uncheck_all(gladys, { fields }) {
    logger.info(`Scene action uncheck_all <- ${fields.list}`);
    return service.uncheckAll(gladys, fields.list);
  },
};
