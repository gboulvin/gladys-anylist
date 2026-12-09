import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateWidgetContent } from '@gladysassistant/integration-sdk';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { SHOPPING_LIST_WIDGET, WIDGETS, refreshWidgets } from '../src/widgets.js';
import { service } from '../src/service.js';
import { normalizeConfig } from '../src/config.js';
import { FakeAnyList, groceries } from './helpers.js';

const widget = WIDGETS[SHOPPING_LIST_WIDGET];

async function setup(lists = [groceries()]) {
  const account = new FakeAnyList(lists);
  service.createClient = () => account;
  service.configure(normalizeConfig({ email: `${Math.random()}@example.com`, password: 'pw' }));
  const gladys = createFakeGladys();
  await service.refresh(gladys);
  return { account, gladys, list: gladys.externalIds('list', 'list-1').device };
}

const getContent = (gladys, list) =>
  widget.get(gladys, { settings: { list }, language: 'en', units: 'metric' });

test('the widget content is rendered exactly as sent', async () => {
  const { gladys, list } = await setup();
  assert.deepEqual(validateWidgetContent(await getContent(gladys, list)), []);
});

test('the empty and the not-found states are valid too', async () => {
  const { gladys, list, account } = await setup();
  account.list('list-1').items.forEach((item) => (item.checked = true));
  await service.refresh(gladys, { silent: true });
  assert.deepEqual(validateWidgetContent(await getContent(gladys, list)), []);
  const unknown = await getContent(gladys, 'nope');
  assert.deepEqual(validateWidgetContent(unknown), []);
  assert.equal(unknown.components[0].type, 'text');
});

test('the live tile references a feature the integration publishes', async () => {
  const { gladys, list } = await setup();
  const featureIds = service
    .buildDevices(gladys)
    .flatMap((d) => d.features.map((f) => f.external_id));
  const tile = (await getContent(gladys, list)).components.find((c) => c.device_feature);
  assert.ok(featureIds.includes(tile.device_feature));
});

test('every button action is handled and answers a short toast', async () => {
  const { gladys, list, account } = await setup();
  const buttons = (await getContent(gladys, list)).components.filter((c) => c.type === 'button');
  assert.equal(buttons.length, 2);
  for (const { action } of buttons) {
    const message = await widget.action(gladys, { actionKey: action.key, params: action.params });
    assert.ok(typeof message === 'object' && message.en.length <= 200);
  }
  assert.ok(account.list('list-1').items.every((item) => !item.checked));
  await assert.rejects(widget.action(gladys, { actionKey: 'nope', params: {} }), /Unknown widget/);
});

test('refreshWidgets nudges every declared widget', () => {
  const nudged = [];
  refreshWidgets({ requestWidgetRefresh: (key) => nudged.push(key) });
  assert.deepEqual(nudged, [SHOPPING_LIST_WIDGET]);
});
