import { test } from 'node:test';
import assert from 'node:assert/strict';
import { boolField, decodeMessage, messageField, stringField } from '../src/protobuf.js';
import { encodeOperations, parseUserData } from '../src/anylist.js';

test('fields round-trip through the codec, multi-byte varints and UTF-8 included', () => {
  const long = 'é'.repeat(100); // > 127 bytes: a two-byte length
  const encoded = Buffer.concat([stringField(1, long), boolField(6, true), stringField(9, '')]);
  const entries = decodeMessage(encoded);
  assert.equal(entries.length, 2, 'an empty string is left out');
  assert.equal(entries[0].value.toString('utf8'), long);
  assert.deepEqual(entries[1], { field: 6, value: 1 });
});

test('a truncated message is refused', () => {
  const encoded = stringField(1, 'hello');
  assert.throws(() => decodeMessage(encoded.subarray(0, 3)), /Truncated/);
});

test('parseUserData reads the lists and items of a user-data response', () => {
  const item = (id, name, checked, details) =>
    messageField(
      4,
      Buffer.concat([
        stringField(1, id),
        stringField(4, name),
        stringField(5, details),
        boolField(6, checked),
      ]),
    );
  const list = messageField(
    1,
    Buffer.concat([
      stringField(1, 'L1'),
      stringField(3, 'Groceries'),
      item('a', 'Milk', false, '2 L'),
      item('b', 'Eggs', true),
    ]),
  );
  const response = messageField(1, list);
  assert.deepEqual(parseUserData(response), [
    {
      id: 'L1',
      name: 'Groceries',
      items: [
        { id: 'a', name: 'Milk', details: '2 L', checked: false },
        { id: 'b', name: 'Eggs', details: '', checked: true },
      ],
    },
  ]);
});

test('an operation list carries the handler, the list and the item', () => {
  const [{ field, value }] = decodeMessage(
    encodeOperations({
      handlerId: 'set-list-item-checked',
      listId: 'L1',
      itemId: 'a',
      updatedValue: 'y',
    }),
  );
  assert.equal(field, 1);
  const op = decodeMessage(value);
  const metadata = decodeMessage(op.find((e) => e.field === 1).value);
  assert.equal(metadata.find((e) => e.field === 2).value.toString(), 'set-list-item-checked');
  assert.equal(op.find((e) => e.field === 2).value.toString(), 'L1');
  assert.equal(op.find((e) => e.field === 3).value.toString(), 'a');
  assert.equal(op.find((e) => e.field === 4).value.toString(), 'y');
});
