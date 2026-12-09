import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { ShoppingService, SCENE_TRIGGER_KEYS } from '../src/service.js';
import { normalizeConfig } from '../src/config.js';
import { FakeAnyList, groceries } from './helpers.js';

const config = normalizeConfig({ email: 'me@example.com', password: 'pw' });

function setup() {
  const account = new FakeAnyList([groceries()]);
  const service = new ShoppingService({ createClient: () => account });
  service.configure(config);
  return { account, service, gladys: createFakeGladys() };
}

test('a list becomes a read-only device with a complete counter feature', async () => {
  const { service, gladys } = setup();
  await service.refresh(gladys);
  const [device] = service.buildDevices(gladys);
  assert.equal(device.name, 'Groceries');
  assert.equal(device.external_id, gladys.externalIds('list', 'list-1').device);
  for (const feature of device.features) {
    assert.ok(feature.name);
    assert.ok(Number.isFinite(feature.min) && Number.isFinite(feature.max));
    assert.equal(typeof feature.read_only, 'boolean');
    assert.equal(typeof feature.has_feedback, 'boolean');
  }
  assert.equal(gladys.fake.lastState(device.features[0].external_id), 1);
});

test('the first read is a baseline: it fires no trigger', async () => {
  const { service, gladys } = setup();
  await service.refresh(gladys);
  assert.equal(gladys.fake.sceneEvents.length, 0);
});

test('items added or checked in AnyList fire their trigger with declared data only', async () => {
  const { service, account, gladys } = setup();
  await service.refresh(gladys);
  account.list('list-1').items.push({ id: 'i3', name: 'Bread', details: '', checked: false });
  account.list('list-1').items[0].checked = true; // Milk
  await service.refresh(gladys);
  const keys = gladys.fake.sceneEvents.map((event) => event.key).sort();
  assert.deepEqual(keys, ['item_added', 'item_checked']);
  const added = gladys.fake.sceneEvents.find((event) => event.key === 'item_added');
  assert.deepEqual(added.data, {
    list: gladys.externalIds('list', 'list-1').device,
    list_name: 'Groceries',
    item: 'Bread',
  });
  assert.deepEqual(SCENE_TRIGGER_KEYS, ['item_added', 'item_checked']);
});

test('a flood of new items is capped per refresh', async () => {
  const { service, account, gladys } = setup();
  await service.refresh(gladys);
  for (let i = 0; i < 25; i += 1) {
    account
      .list('list-1')
      .items.push({ id: `n${i}`, name: `Item ${i}`, details: '', checked: false });
  }
  await service.refresh(gladys);
  assert.equal(gladys.fake.sceneEvents.length, 10);
});

test('writes made through the service never fire a trigger back', async () => {
  const { service, account, gladys } = setup();
  await service.refresh(gladys);
  const device = gladys.externalIds('list', 'list-1').device;
  await service.addItem(gladys, device, { name: 'Bread' });
  await service.setItemChecked(gladys, device, { name: 'bread', checked: true });
  assert.equal(gladys.fake.sceneEvents.length, 0);
  assert.equal(account.list('list-1').items.find((i) => i.name === 'Bread').checked, true);
});

test('addItem does not duplicate a pending item and brings a checked one back', async () => {
  const { service, account, gladys } = setup();
  await service.refresh(gladys);
  const device = gladys.externalIds('list', 'list-1').device;
  assert.deepEqual(await service.addItem(gladys, device, { name: ' MILK ' }), {
    added: false,
    to_buy: 1,
  });
  assert.deepEqual(await service.addItem(gladys, device, { name: 'eggs' }), {
    added: true,
    to_buy: 2,
  });
  assert.equal(account.list('list-1').items.length, 2, 'no new item was created');
  assert.deepEqual(await service.addItem(gladys, device, { name: 'Jam' }), {
    added: true,
    to_buy: 3,
  });
});

test('check, uncheck, remove and uncheck-all report what they found', async () => {
  const { service, account, gladys } = setup();
  await service.refresh(gladys);
  const device = gladys.externalIds('list', 'list-1').device;
  assert.deepEqual(await service.setItemChecked(gladys, device, { name: 'Milk', checked: true }), {
    found: true,
    to_buy: 0,
  });
  assert.deepEqual(await service.setItemChecked(gladys, device, { name: 'Nope', checked: true }), {
    found: false,
    to_buy: 0,
  });
  assert.deepEqual(await service.uncheckAll(gladys, device), { to_buy: 2 });
  assert.deepEqual(await service.removeItem(gladys, device, { name: 'Eggs' }), {
    found: true,
    to_buy: 1,
  });
  assert.equal(account.list('list-1').items.length, 1);
  await assert.rejects(service.addItem(gladys, 'unknown', { name: 'x' }), /Unknown shopping list/);
});

test('the poller reads the account at the interval of the config', async (t) => {
  t.mock.timers.enable({ apis: ['Date'] });
  const { service, gladys } = setup();
  const cfg = normalizeConfig({ email: 'a', password: 'b', poll_frequency: 300 });
  assert.equal(await service.refreshIfDue(gladys, cfg), true);
  for (let minute = 1; minute < 5; minute += 1) {
    t.mock.timers.tick(60_000);
    assert.equal(await service.refreshIfDue(gladys, cfg), false, `skipped at ${minute} min`);
  }
  t.mock.timers.tick(59_000);
  assert.equal(await service.refreshIfDue(gladys, cfg), true);
});

test('an unconfigured service reads nothing and refuses commands', async () => {
  const service = new ShoppingService();
  service.configure(normalizeConfig());
  assert.equal(await service.refreshIfDue(createFakeGladys(), normalizeConfig()), false);
  await assert.rejects(service.refresh(createFakeGladys()), /not configured/);
});
