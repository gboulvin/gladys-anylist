// -----------------------------------------------------------------------------
// AnyList client (cloud).
//
// AnyList has no public API: this talks to the one its web app uses
// (https://www.anylist.com, protobuf over HTTPS), like the Home Assistant
// integration and the `anylist` npm package do. Only the shopping lists are
// covered: read the lists and their items, add, check, uncheck and remove.
//
// Tokens are kept under /data (the one writable volume) so a restart does not
// log in again. They are never logged.
// -----------------------------------------------------------------------------

import { randomUUID } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { boolField, decodeMessage, messageField, stringField } from './protobuf.js';

const BASE_URL = 'https://www.anylist.com';
const API_VERSION = '3';
const CREDENTIALS_FILE = 'anylist-credentials.json';
// `fetch` alone waits up to 5 minutes for a silent server: every request gives
// up after this deadline instead.
export const REQUEST_TIMEOUT_MS = 15_000;

const text = (buffer) => buffer.toString('utf8');

function parseItem(buffer) {
  const item = { id: '', name: '', details: '', checked: false };
  for (const { field, value } of decodeMessage(buffer)) {
    if (field === 1) item.id = text(value);
    else if (field === 4) item.name = text(value);
    else if (field === 5) item.details = text(value);
    else if (field === 6) item.checked = value !== 0;
  }
  return item;
}

function parseList(buffer) {
  const list = { id: '', name: '', items: [] };
  for (const { field, value } of decodeMessage(buffer)) {
    if (field === 1) list.id = text(value);
    else if (field === 3) list.name = text(value);
    else if (field === 4) list.items.push(parseItem(value));
  }
  return list;
}

/**
 * Decode the `data/user-data/get` response into `[{ id, name, items }]`.
 * PBUserDataResponse.shoppingListsResponse (1) -> newLists (1) -> ShoppingList.
 */
export function parseUserData(buffer) {
  const lists = [];
  for (const top of decodeMessage(buffer)) {
    if (top.field !== 1) continue;
    for (const entry of decodeMessage(top.value)) {
      if (entry.field === 1) lists.push(parseList(entry.value));
    }
  }
  return lists;
}

function operation({ handlerId, listId, itemId, updatedValue, item, userId }) {
  const metadata = Buffer.concat([
    stringField(1, randomUUID()),
    stringField(2, handlerId),
    stringField(3, userId),
  ]);
  const encodedItem = item
    ? messageField(
        6,
        Buffer.concat([
          stringField(1, item.id),
          stringField(3, listId),
          stringField(4, item.name),
          stringField(5, item.details),
          boolField(6, item.checked === true),
        ]),
      )
    : Buffer.alloc(0);
  return Buffer.concat([
    messageField(1, metadata),
    stringField(2, listId),
    stringField(3, itemId),
    stringField(4, updatedValue),
    encodedItem,
  ]);
}

/** Encode a PBListOperationList holding one operation. */
export function encodeOperations(op) {
  return messageField(1, operation(op));
}

export class AnyListError extends Error {
  constructor(message, status) {
    super(message);
    this.name = 'AnyListError';
    this.status = status;
  }
}

export class AnyListClient {
  /**
   * @param {{ email: string, password: string, dataDir?: string|null }} options
   * `dataDir` is where the tokens are kept; null keeps them in memory only.
   */
  constructor({ email, password, dataDir = '/data' }) {
    this.email = email;
    this.password = password;
    this.dataDir = dataDir;
    this.clientId = null;
    this.accessToken = null;
    this.refreshToken = null;
    this.userId = null;
    this.loaded = false;
  }

  get credentialsPath() {
    return this.dataDir ? path.join(this.dataDir, CREDENTIALS_FILE) : null;
  }

  async loadCredentials() {
    if (this.loaded) return;
    this.loaded = true;
    if (this.credentialsPath) {
      try {
        const saved = JSON.parse(await readFile(this.credentialsPath, 'utf8'));
        this.clientId = saved.clientId ?? null;
        // Tokens belong to one account: drop them when the email changed.
        if (saved.email === this.email) {
          this.accessToken = saved.accessToken ?? null;
          this.refreshToken = saved.refreshToken ?? null;
          this.userId = saved.userId ?? null;
        }
      } catch {
        // No saved credentials yet (or unreadable): log in again.
      }
    }
    this.clientId ??= randomUUID();
  }

  async saveCredentials() {
    if (!this.credentialsPath) return;
    try {
      await mkdir(this.dataDir, { recursive: true });
      await writeFile(
        this.credentialsPath,
        JSON.stringify({
          email: this.email,
          clientId: this.clientId,
          accessToken: this.accessToken,
          refreshToken: this.refreshToken,
          userId: this.userId,
        }),
        { mode: 0o600 },
      );
    } catch {
      // Not fatal: the next restart simply logs in again.
    }
  }

  async authRequest(route, fields) {
    const form = new FormData();
    for (const [key, value] of Object.entries(fields)) form.append(key, value);
    const response = await fetch(`${BASE_URL}/${route}`, {
      method: 'POST',
      headers: { 'X-AnyLeaf-API-Version': API_VERSION },
      body: form,
      redirect: 'manual',
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
    if (!response.ok) {
      throw new AnyListError(
        `AnyList authentication failed (HTTP ${response.status})`,
        response.status,
      );
    }
    const tokens = await response.json();
    this.accessToken = tokens.access_token;
    this.refreshToken = tokens.refresh_token;
    this.userId = tokens.user_id ?? this.userId;
    await this.saveCredentials();
  }

  async login() {
    await this.loadCredentials();
    await this.authRequest('auth/token', { email: this.email, password: this.password });
  }

  async refresh() {
    if (!this.refreshToken) {
      return this.login();
    }
    try {
      await this.authRequest('auth/token/refresh', { refresh_token: this.refreshToken });
    } catch (err) {
      if (err.status !== 401) throw err;
      await this.login();
    }
    return undefined;
  }

  /** Authenticated POST, with one transparent token renewal on a 401. */
  async post(route, form) {
    await this.loadCredentials();
    if (!this.accessToken) await this.login();
    for (let attempt = 0; attempt < 2; attempt += 1) {
      const response = await fetch(`${BASE_URL}/${route}`, {
        method: 'POST',
        headers: {
          'X-AnyLeaf-API-Version': API_VERSION,
          'X-AnyLeaf-Client-Identifier': this.clientId,
          authorization: `Bearer ${this.accessToken}`,
        },
        body: form,
        redirect: 'manual',
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });
      if (response.status === 401 && attempt === 0) {
        await this.refresh();
        continue;
      }
      if (!response.ok) {
        throw new AnyListError(`AnyList request failed (HTTP ${response.status})`, response.status);
      }
      return Buffer.from(await response.arrayBuffer());
    }
    throw new AnyListError('AnyList request failed (HTTP 401)', 401);
  }

  /** Every shopping list with its items: `[{ id, name, items: [{ id, name, details, checked }] }]`. */
  async getLists() {
    return parseUserData(await this.post('data/user-data/get'));
  }

  async sendOperation(op) {
    const form = new FormData();
    form.append(
      'operations',
      new Blob([encodeOperations({ ...op, userId: this.userId ?? undefined })]),
      'blob',
    );
    await this.post('data/shopping-lists/update', form);
  }

  /** Add an item and return its id. */
  async addItem(listId, { name, details = '' }) {
    const id = randomUUID().replaceAll('-', '');
    await this.sendOperation({
      handlerId: 'add-shopping-list-item',
      listId,
      itemId: id,
      item: { id, name, details, checked: false },
    });
    return id;
  }

  async setChecked(listId, itemId, checked) {
    await this.sendOperation({
      handlerId: 'set-list-item-checked',
      listId,
      itemId,
      updatedValue: checked ? 'y' : 'n',
    });
  }

  async removeItem(listId, item) {
    await this.sendOperation({
      handlerId: 'remove-shopping-list-item',
      listId,
      itemId: item.id,
      item,
    });
  }

  async uncheckAll(listId) {
    await this.sendOperation({ handlerId: 'uncheck-all', listId });
  }
}
