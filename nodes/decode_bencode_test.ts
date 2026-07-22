import { BencodeInput } from '../gen/messages_pb';
import { decodeBencode } from './decode_bencode';
import {
  ctx,
  WEIRD_VALUE_B64,
  WEIRD_VALUE_RAW_BYTES_B64,
  MALFORMED_B64,
  BENCODE_INTEGER_B64,
  PROTO_KEY_ONLY_B64,
} from './testkit';

function bencodeInput(b64: string): BencodeInput {
  const i = new BencodeInput();
  i.setData(Buffer.from(b64, 'base64'));
  return i;
}

describe('DecodeBencode', () => {
  it('decodes a bare bencode integer to a JSON number', () => {
    const result = decodeBencode(ctx, bencodeInput(BENCODE_INTEGER_B64));
    expect(result.getError()).toBe('');
    expect(JSON.parse(result.getJson())).toBe(42);
  });

  it('decodes integer, string, list, nested dict, and a non-UTF-8 byte-string in one value', () => {
    const result = decodeBencode(ctx, bencodeInput(WEIRD_VALUE_B64));
    expect(result.getError()).toBe('');
    const parsed = JSON.parse(result.getJson());
    expect(parsed.int).toBe(12345);
    expect(parsed.str).toBe('hello world');
    expect(parsed.list).toEqual([1, 2, 'x']);
    expect(parsed.dict).toEqual({ nested: 'y' });
    // Non-UTF-8 bytes (FF FE 00 80) must use the sentinel object, not a
    // plain (mangled) JSON string.
    expect(parsed.raw).toEqual({ $bencode_bytes_base64: WEIRD_VALUE_RAW_BYTES_B64 });
  });

  it('is deterministic', () => {
    const a = decodeBencode(ctx, bencodeInput(WEIRD_VALUE_B64));
    const b = decodeBencode(ctx, bencodeInput(WEIRD_VALUE_B64));
    expect(a.getJson()).toBe(b.getJson());
  });

  it('returns a structured error for malformed input, never a crash', () => {
    const result = decodeBencode(ctx, bencodeInput(MALFORMED_B64));
    expect(result.getError()).toContain('NOT_BENCODE');
    expect(result.getJson()).toBe('');
  });

  it('returns a structured error for empty input', () => {
    const result = decodeBencode(ctx, new BencodeInput());
    expect(result.getError()).not.toBe('');
  });

  it('REGRESSION: a dictionary key literally "__proto__" decodes to a real, visible JSON property', () => {
    // Before the fix, decodeDictionary's `dict[key] = value` on a plain {}
    // silently dropped a "__proto__" key (the special accessor absorbed
    // the assignment), so it never appeared in the output JSON at all.
    const result = decodeBencode(ctx, bencodeInput(PROTO_KEY_ONLY_B64));
    expect(result.getError()).toBe('');
    const parsed = JSON.parse(result.getJson());
    expect(Object.prototype.hasOwnProperty.call(parsed, '__proto__')).toBe(true);
    expect(parsed.__proto__).toEqual({ x: 1 });
    expect(Object.keys(parsed)).toEqual(['__proto__']);
  });
});
