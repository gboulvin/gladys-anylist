// -----------------------------------------------------------------------------
// Minimal protobuf wire-format codec.
//
// AnyList's private API speaks protobuf. Only a handful of messages matter to
// this integration (shopping lists, their items, and the edit operations), so
// a ~100 line codec replaces a full protobuf library: the SDK stays the only
// runtime dependency. Field numbers come from the AnyList web client's schema.
// -----------------------------------------------------------------------------

const WIRE = { VARINT: 0, FIXED64: 1, LENGTH_DELIMITED: 2, FIXED32: 5 };

function encodeVarint(value) {
  let n = BigInt(value);
  const bytes = [];
  while (n > 0x7fn) {
    bytes.push(Number(n & 0x7fn) | 0x80);
    n >>= 7n;
  }
  bytes.push(Number(n));
  return Buffer.from(bytes);
}

function tag(field, wire) {
  return encodeVarint((field << 3) | wire);
}

/** Encode a string field. Undefined or empty values are left out. */
export function stringField(field, value) {
  if (value === undefined || value === null || value === '') {
    return Buffer.alloc(0);
  }
  const data = Buffer.from(String(value), 'utf8');
  return Buffer.concat([tag(field, WIRE.LENGTH_DELIMITED), encodeVarint(data.length), data]);
}

/** Encode a boolean field (always written, `false` included). */
export function boolField(field, value) {
  return Buffer.concat([tag(field, WIRE.VARINT), encodeVarint(value ? 1 : 0)]);
}

/** Encode an embedded message field from an already encoded message. */
export function messageField(field, encoded) {
  return Buffer.concat([tag(field, WIRE.LENGTH_DELIMITED), encodeVarint(encoded.length), encoded]);
}

/**
 * Decode a message into `{ field, value }` entries, in order. A varint value is
 * a number, a length-delimited one a Buffer (string or sub-message, the caller
 * knows which), fixed-width ones a Buffer too.
 */
export function decodeMessage(buffer) {
  const entries = [];
  let pos = 0;
  const readVarint = () => {
    let result = 0n;
    let shift = 0n;
    for (;;) {
      if (pos >= buffer.length) {
        throw new Error('Truncated protobuf message');
      }
      const byte = buffer[pos];
      pos += 1;
      result |= BigInt(byte & 0x7f) << shift;
      if ((byte & 0x80) === 0) {
        return result;
      }
      shift += 7n;
    }
  };
  while (pos < buffer.length) {
    const key = Number(readVarint());
    const field = key >>> 3;
    const wire = key & 7;
    if (wire === WIRE.VARINT) {
      entries.push({ field, value: Number(readVarint()) });
    } else if (wire === WIRE.LENGTH_DELIMITED) {
      const length = Number(readVarint());
      if (pos + length > buffer.length) {
        throw new Error('Truncated protobuf message');
      }
      entries.push({ field, value: buffer.subarray(pos, pos + length) });
      pos += length;
    } else if (wire === WIRE.FIXED64 || wire === WIRE.FIXED32) {
      const length = wire === WIRE.FIXED64 ? 8 : 4;
      if (pos + length > buffer.length) {
        throw new Error('Truncated protobuf message');
      }
      entries.push({ field, value: buffer.subarray(pos, pos + length) });
      pos += length;
    } else {
      throw new Error(`Unsupported protobuf wire type ${wire}`);
    }
  }
  return entries;
}
