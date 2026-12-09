import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { SCENE_ACTIONS } from '../src/scenes.js';
import { ACTIONS } from '../src/actions.js';
import { service } from '../src/service.js';
import { normalizeConfig } from '../src/config.js';
import { FakeAnyList, groceries } from './helpers.js';

const manifest = JSON.parse(
  await readFile(new URL('../gladys-assistant-integration.json', import.meta.url), 'utf8'),
);
const keysOf = (list) => (list ?? []).map((entry) => entry.key);

async function setup() {
  const account = new FakeAnyList([groceries()]);
  service.createClient = () => account;
  service.configure(normalizeConfig({ email: `${Math.random()}@example.com`, password: 'pw' }));
  const gladys = createFakeGladys();
  await service.refresh(gladys);
  return { account, gladys, list: gladys.externalIds('list', 'list-1').device };
}

const FIELDS = {
  add_item: (list) => ({ list, item: 'Bread', details: '1 loaf' }),
  check_item: (list) => ({ list, item: 'Milk' }),
  uncheck_item: (list) => ({ list, item: 'Eggs' }),
  remove_item: (list) => ({ list, item: 'Milk' }),
  uncheck_all: (list) => ({ list }),
};

test('every scene action runs and only returns the outputs it declares', async () => {
  for (const declaration of manifest.scene_actions) {
    const { gladys, list } = await setup();
    const outputs = await SCENE_ACTIONS[declaration.key](gladys, {
      fields: FIELDS[declaration.key](list),
    });
    const declared = keysOf(declaration.outputs);
    assert.ok(Object.keys(outputs).length > 0, `${declaration.key} returns outputs`);
    for (const key of Object.keys(outputs)) {
      assert.ok(declared.includes(key), `${declaration.key}: "${key}" is not declared`);
    }
    // Every field the test sends is declared (and every required one is sent).
    const fields = FIELDS[declaration.key](list);
    for (const field of declaration.fields) {
      assert.ok(!field.required || field.key in fields, `${declaration.key}: ${field.key}`);
    }
    for (const key of Object.keys(fields)) {
      assert.ok(keysOf(declaration.fields).includes(key), `${declaration.key}: ${key}`);
    }
  }
});

test('add_item, check_item and remove_item change the account', async () => {
  const { gladys, list, account } = await setup();
  assert.deepEqual(await SCENE_ACTIONS.add_item(gladys, { fields: FIELDS.add_item(list) }), {
    added: true,
    to_buy: 2,
  });
  assert.deepEqual(await SCENE_ACTIONS.check_item(gladys, { fields: FIELDS.check_item(list) }), {
    found: true,
    to_buy: 1,
  });
  await SCENE_ACTIONS.remove_item(gladys, { fields: FIELDS.check_item(list) });
  assert.deepEqual(
    account.list('list-1').items.map((item) => item.name),
    ['Eggs', 'Bread'],
  );
  assert.equal(gladys.fake.sceneEvents.length, 0, 'an action never fires a trigger');
});

test('the test_connection action reports the lists found, in four languages', async () => {
  const { gladys } = await setup();
  const message = await ACTIONS.test_connection(gladys);
  for (const lang of ['en', 'fr', 'de', 'es']) assert.match(message[lang], /1/);
});
