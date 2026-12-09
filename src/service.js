// -----------------------------------------------------------------------------
// Shopping lists service: the in-memory picture of the AnyList account.
//
// It keeps the last snapshot of every list, publishes the device states, and
// fires the scene triggers by comparing two snapshots (AnyList does not push
// changes to us: we read the account at the user's refresh interval).
// -----------------------------------------------------------------------------

import {
  createLogger,
  DEVICE_FEATURE_CATEGORIES,
  DEVICE_FEATURE_TYPES,
  DEVICE_POLL_FREQUENCIES,
} from '@gladysassistant/integration-sdk';
import { AnyListClient } from './anylist.js';
import { hasCredentials } from './config.js';

const logger = createLogger({ name: 'service' });

// Scene trigger keys, as declared in the manifest `scene_triggers` field. Keys
// are forever: scenes store them.
export const ITEM_ADDED_TRIGGER = 'item_added';
export const ITEM_CHECKED_TRIGGER = 'item_checked';
export const SCENE_TRIGGER_KEYS = [ITEM_ADDED_TRIGGER, ITEM_CHECKED_TRIGGER];

// At most this many events per list and per refresh: a list imported in bulk
// must not flood the scenes.
const MAX_EVENTS_PER_REFRESH = 10;

// Gladys' poll ticks drift by a few milliseconds: a read due within the next
// half-minute runs now, so a 300 s interval does not slip to 360 s.
const POLL_TOLERANCE_MS = 30_000;

export const normalizeName = (name) => String(name).trim().toLowerCase();

export class ShoppingService {
  constructor({ createClient = (config) => new AnyListClient(config) } = {}) {
    this.createClient = createClient;
    this.client = null;
    this.account = null;
    this.lists = [];
    // The first snapshot only sets the baseline: nothing "happened" yet.
    this.hasBaseline = false;
    this.lastRead = undefined;
    this.inflight = null;
    this.lastError = null;
  }

  /** Apply a (new) configuration; a changed account drops the snapshot. */
  configure(config) {
    if (!hasCredentials(config)) {
      this.client = null;
      this.account = null;
      this.lists = [];
      this.hasBaseline = false;
      return;
    }
    const account = `${config.email}\n${config.password}`;
    if (account !== this.account) {
      this.client = this.createClient({ email: config.email, password: config.password });
      this.account = account;
      this.lists = [];
      this.hasBaseline = false;
      this.lastRead = undefined;
    }
  }

  get isConfigured() {
    return this.client !== null;
  }

  requireClient() {
    if (!this.client) {
      throw new Error(
        'AnyList is not configured: fill in the account in the integration settings.',
      );
    }
    return this.client;
  }

  /** The discovery payload: one device per shopping list. */
  buildDevices(gladys) {
    return this.lists.map((list) => this.buildDevice(gladys, list));
  }

  buildDevice(gladys, list) {
    const ids = gladys.externalIds('list', list.id);
    return {
      name: list.name || 'AnyList',
      external_id: ids.device,
      // Gladys polls once a minute; the service applies the user's interval
      // (refreshIfDue). Both fields: the older cores poll only with both.
      should_poll: true,
      poll_frequency: DEVICE_POLL_FREQUENCIES.EVERY_MINUTES,
      features: [
        {
          name: 'Items to buy',
          external_id: ids.feature('to-buy'),
          category: DEVICE_FEATURE_CATEGORIES.COUNTER_SENSOR,
          type: DEVICE_FEATURE_TYPES.SENSOR.INTEGER,
          min: 0,
          max: 10000,
          read_only: true,
          has_feedback: false,
          keep_history: true,
        },
      ],
    };
  }

  findListByDevice(gladys, deviceExternalId) {
    return this.lists.find(
      (list) => gladys.externalIds('list', list.id).device === deviceExternalId,
    );
  }

  /** Read the account; fire the triggers for what changed since the last read. */
  refresh(gladys, { silent = false } = {}) {
    // Share a read already under way: two callers want the same fresh data.
    this.inflight ??= this.doRefresh(gladys, silent).finally(() => {
      this.inflight = null;
    });
    return this.inflight;
  }

  async doRefresh(gladys, silent) {
    const previous = this.lists;
    const hadBaseline = this.hasBaseline;
    try {
      this.lists = await this.requireClient().getLists();
    } catch (err) {
      this.lastError = err;
      throw err;
    }
    this.lastError = null;
    this.hasBaseline = true;
    this.lastRead = Date.now();
    await this.publishStates(gladys);
    if (hadBaseline && !silent) {
      await this.fireEvents(gladys, previous, this.lists);
    }
    return this.lists;
  }

  /** Refresh at the user's interval; resolves true when the account was read. */
  async refreshIfDue(gladys, config) {
    if (!this.isConfigured) return false;
    const due =
      this.lastRead === undefined ||
      Date.now() - this.lastRead >= config.poll_frequency * 1000 - POLL_TOLERANCE_MS;
    if (!due) return false;
    await this.refresh(gladys);
    return true;
  }

  async publishStates(gladys) {
    for (const list of this.lists) {
      const ids = gladys.externalIds('list', list.id);
      const toBuy = list.items.filter((item) => !item.checked).length;
      await gladys.publishState(ids.feature('to-buy'), toBuy);
    }
  }

  async fireEvents(gladys, before, after) {
    for (const list of after) {
      const old = before.find((candidate) => candidate.id === list.id);
      if (!old) continue; // a brand new list: its items are not "new" events
      const oldItems = new Map(old.items.map((item) => [item.id, item]));
      const events = [];
      for (const item of list.items) {
        const was = oldItems.get(item.id);
        if (!was && !item.checked) events.push([ITEM_ADDED_TRIGGER, item]);
        else if (was && !was.checked && item.checked) events.push([ITEM_CHECKED_TRIGGER, item]);
      }
      for (const [key, item] of events.slice(0, MAX_EVENTS_PER_REFRESH)) {
        // The core keeps the keys declared in the trigger `fields` (filters:
        // `list` is a device external_id) and `variables` (for the scene).
        await gladys.publishSceneEvent(key, {
          list: gladys.externalIds('list', list.id).device,
          list_name: list.name,
          item: item.name,
        });
      }
    }
  }

  // --- Commands --------------------------------------------------------------
  // After a write we re-read the account silently: the change was made by the
  // user (a scene, a widget), so it must not fire a trigger back into scenes.

  resolveList(gladys, deviceExternalId) {
    const list = this.findListByDevice(gladys, deviceExternalId);
    if (!list) {
      throw new Error(`Unknown shopping list: ${deviceExternalId}`);
    }
    return list;
  }

  findItem(list, name, checked) {
    const wanted = normalizeName(name);
    return list.items.find(
      (item) => normalizeName(item.name) === wanted && item.checked === checked,
    );
  }

  /** Add an item; an unchecked twin is left alone, a checked one comes back. */
  async addItem(gladys, deviceExternalId, { name, details }) {
    const list = this.resolveList(gladys, deviceExternalId);
    const client = this.requireClient();
    let added = true;
    if (this.findItem(list, name, false)) {
      added = false;
    } else {
      const checkedTwin = this.findItem(list, name, true);
      if (checkedTwin) await client.setChecked(list.id, checkedTwin.id, false);
      else await client.addItem(list.id, { name, details });
    }
    await this.refresh(gladys, { silent: true });
    return { added, to_buy: this.toBuy(deviceExternalId, gladys) };
  }

  async setItemChecked(gladys, deviceExternalId, { name, checked }) {
    const list = this.resolveList(gladys, deviceExternalId);
    const item = this.findItem(list, name, !checked);
    if (item) {
      await this.requireClient().setChecked(list.id, item.id, checked);
      await this.refresh(gladys, { silent: true });
      return { found: true, to_buy: this.toBuy(deviceExternalId, gladys) };
    }
    // Already in the wanted state still counts as found.
    return {
      found: Boolean(this.findItem(list, name, checked)),
      to_buy: this.toBuy(deviceExternalId, gladys),
    };
  }

  async removeItem(gladys, deviceExternalId, { name }) {
    const list = this.resolveList(gladys, deviceExternalId);
    const item = this.findItem(list, name, false) ?? this.findItem(list, name, true);
    if (item) {
      await this.requireClient().removeItem(list.id, item);
      await this.refresh(gladys, { silent: true });
    }
    return { found: Boolean(item), to_buy: this.toBuy(deviceExternalId, gladys) };
  }

  async uncheckAll(gladys, deviceExternalId) {
    const list = this.resolveList(gladys, deviceExternalId);
    await this.requireClient().uncheckAll(list.id);
    await this.refresh(gladys, { silent: true });
    return { to_buy: this.toBuy(deviceExternalId, gladys) };
  }

  toBuy(deviceExternalId, gladys) {
    const list = this.findListByDevice(gladys, deviceExternalId);
    return list ? list.items.filter((item) => !item.checked).length : 0;
  }
}

export const service = new ShoppingService();

export function logRefreshFailure(err) {
  logger.error(`AnyList read failed: ${err.message}`);
}
