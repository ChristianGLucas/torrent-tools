import { BencodeEncodeInput } from '../gen/messages_pb';
import { encodeBencode } from './encode_bencode';
import { decodeBencode } from './decode_bencode';
import { BencodeInput } from '../gen/messages_pb';
import { ctx, WEIRD_VALUE_B64 } from './testkit';

function encodeInput(json: string): BencodeEncodeInput {
  const i = new BencodeEncodeInput();
  i.setJson(json);
  return i;
}

// jspb's getData_asU8() returns a plain Uint8Array; wrapping it in
// Buffer.from() makes jest's deep-equality comparison against a
// Buffer.from(string) expected value structural (both Buffers) rather than
// tripping on Uint8Array-vs-Buffer's different internal shape.
function asBuf(bytes: Uint8Array): Buffer {
  return Buffer.from(bytes);
}

describe('EncodeBencode', () => {
  it('encodes a bare integer to the exact expected bencode bytes', () => {
    const result = encodeBencode(ctx, encodeInput('42'));
    expect(result.getError()).toBe('');
    expect(asBuf(result.getData_asU8())).toEqual(Buffer.from('i42e'));
  });

  it('encodes a string to the exact expected bencode bytes', () => {
    const result = encodeBencode(ctx, encodeInput(JSON.stringify('spam')));
    expect(result.getError()).toBe('');
    expect(asBuf(result.getData_asU8())).toEqual(Buffer.from('4:spam'));
  });

  it('encodes a list to the exact expected bencode bytes', () => {
    const result = encodeBencode(ctx, encodeInput(JSON.stringify([1, 2, 3])));
    expect(asBuf(result.getData_asU8())).toEqual(Buffer.from('li1ei2ei3ee'));
  });

  it('canonicalizes dictionary key order regardless of input JSON key order (BEP 3)', () => {
    const outOfOrder = encodeBencode(ctx, encodeInput(JSON.stringify({ zebra: 1, apple: 2 })));
    const inOrder = encodeBencode(ctx, encodeInput(JSON.stringify({ apple: 2, zebra: 1 })));
    expect(outOfOrder.getError()).toBe('');
    // "apple" must sort before "zebra" regardless of input order.
    expect(asBuf(outOfOrder.getData_asU8())).toEqual(Buffer.from('d5:applei2e5:zebrai1ee'));
    expect(asBuf(outOfOrder.getData_asU8())).toEqual(asBuf(inOrder.getData_asU8()));
  });

  it('round-trips a $bencode_bytes_base64 sentinel back to the exact original bytes', () => {
    const raw = Buffer.from([0xff, 0xfe, 0x00, 0x80]);
    const json = JSON.stringify({ $bencode_bytes_base64: raw.toString('base64') });
    const result = encodeBencode(ctx, encodeInput(json));
    expect(result.getError()).toBe('');
    expect(asBuf(result.getData_asU8())).toEqual(Buffer.concat([Buffer.from('4:'), raw]));
  });

  it('full round trip: DecodeBencode -> EncodeBencode reproduces the ORIGINAL bytes exactly (canonical input)', () => {
    const decodeIn = new BencodeInput();
    decodeIn.setData(Buffer.from(WEIRD_VALUE_B64, 'base64'));
    const decoded = decodeBencode(ctx, decodeIn);
    expect(decoded.getError()).toBe('');

    const reencoded = encodeBencode(ctx, encodeInput(decoded.getJson()));
    expect(reencoded.getError()).toBe('');
    expect(asBuf(reencoded.getData_asU8())).toEqual(Buffer.from(WEIRD_VALUE_B64, 'base64'));
  });

  it('is deterministic', () => {
    const a = encodeBencode(ctx, encodeInput(JSON.stringify({ b: 1, a: 2 })));
    const b = encodeBencode(ctx, encodeInput(JSON.stringify({ b: 1, a: 2 })));
    expect(asBuf(a.getData_asU8())).toEqual(asBuf(b.getData_asU8()));
  });

  it('rejects a non-integer JSON number (bencode has no float type)', () => {
    const result = encodeBencode(ctx, encodeInput('3.14'));
    expect(result.getError()).toContain('UNSUPPORTED_JSON_VALUE');
    expect(result.getData_asU8()).toHaveLength(0);
  });

  it('rejects top-level JSON null (bencode has no null)', () => {
    const result = encodeBencode(ctx, encodeInput('null'));
    expect(result.getError()).toContain('UNSUPPORTED_JSON_VALUE');
  });

  it('returns a structured error for invalid JSON text, never a crash', () => {
    const result = encodeBencode(ctx, encodeInput('{not valid json'));
    expect(result.getError()).toContain('INVALID_JSON');
  });

  it('returns a structured error for empty input', () => {
    const result = encodeBencode(ctx, new BencodeEncodeInput());
    expect(result.getError()).not.toBe('');
  });

  it('REGRESSION: a "__proto__" key round-trips as a real dictionary entry, not silently dropped', () => {
    // Deliberately a raw JSON TEXT string, NOT `JSON.stringify({__proto__: ...})`
    // — that JS object-LITERAL syntax is special-cased by the language spec
    // itself (it sets the object's actual [[Prototype]] at construction,
    // producing an object with ZERO own properties), which is a different
    // mechanism from what a caller's JSON payload triggers. The real attack
    // surface is JSON TEXT parsed via JSON.parse, which uses
    // CreateDataProperty semantics and DOES produce a genuine own
    // "__proto__" property — exactly what jsonToBencodeValue's `out[k] = ...`
    // accumulator must then preserve rather than silently drop.
    const json = '{"__proto__":{"x":1}}';
    const result = encodeBencode(ctx, encodeInput(json));
    expect(result.getError()).toBe('');
    expect(asBuf(result.getData_asU8())).toEqual(Buffer.from('d9:__proto__d1:xi1eee'));
    // And it must NOT be the empty-dict encoding (the pre-fix bug's output).
    expect(asBuf(result.getData_asU8())).not.toEqual(Buffer.from('de'));
  });

  it('REGRESSION: "__proto__" as a key does not pollute Object.prototype for subsequent calls', () => {
    encodeBencode(ctx, encodeInput('{"__proto__":{"polluted":true}}'));
    // If the buggy assignment had actually reached Object.prototype (rather
    // than being safely stored as an own property on a null-prototype
    // object), every plain object in the process would now have `.polluted`.
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });
});
