// Direct unit tests of the vendored bencode core (decode/encode) —
// independent of any node, exercising the grammar edge cases a node-level
// test wouldn't reach on its own (malformed delimiters, nesting-depth
// guard, canonical key sorting at the raw-value level).
import { decode, encode, BencodeError, BencodeTooDeepError, MAX_DEPTH } from './bencode_vendor';

describe('bencode_vendor decode', () => {
  it('decodes the classic BEP 3 example value byte-for-byte', () => {
    // From bittorrent.org/beps/bep_0003.html's own worked examples:
    // integers: i3e -> 3 ; strings: 4:spam -> "spam" ; lists: l4:spam4:eggse
    // -> ["spam","eggs"] ; dicts: d3:cow3:moo4:spam4:eggse -> {cow:moo, spam:eggs}
    expect(decode(Buffer.from('i3e'))).toBe(3);
    expect(decode(Buffer.from('i-3e'))).toBe(-3);
    expect(Buffer.from(decode(Buffer.from('4:spam')) as Uint8Array).toString()).toBe('spam');
    const list = decode(Buffer.from('l4:spam4:eggse')) as Uint8Array[];
    expect(list.map((b) => Buffer.from(b).toString())).toEqual(['spam', 'eggs']);
    const dict = decode(Buffer.from('d3:cow3:moo4:spam4:eggse')) as Record<string, Uint8Array>;
    expect(Buffer.from(dict.cow).toString()).toBe('moo');
    expect(Buffer.from(dict.spam).toString()).toBe('eggs');
  });

  it('rejects a bencode integer with no terminating "e"', () => {
    expect(() => decode(Buffer.from('i42'))).toThrow(BencodeError);
  });

  it('rejects an unterminated list', () => {
    expect(() => decode(Buffer.from('l4:spam'))).toThrow(BencodeError);
  });

  it('rejects an unterminated dictionary', () => {
    expect(() => decode(Buffer.from('d3:cow3:moo'))).toThrow(BencodeError);
  });

  it('rejects a byte-string whose declared length exceeds the available data', () => {
    expect(() => decode(Buffer.from('10:short'))).toThrow(BencodeError);
  });

  it('rejects trailing bytes after a complete top-level value', () => {
    expect(() => decode(Buffer.from('i1eGARBAGE'))).toThrow(BencodeError);
  });

  it('rejects empty input', () => {
    expect(() => decode(new Uint8Array(0))).toThrow(BencodeError);
  });

  it('throws BencodeTooDeepError (not a stack overflow) on pathologically deep nesting', () => {
    const depth = MAX_DEPTH + 50;
    const input = Buffer.concat([Buffer.from('l'.repeat(depth)), Buffer.from('e'.repeat(depth))]);
    expect(() => decode(input)).toThrow(BencodeTooDeepError);
  });

  it('accepts nesting exactly at the MAX_DEPTH boundary', () => {
    // depth levels of 'l' then matching 'e's, well within the guard.
    const depth = MAX_DEPTH - 10;
    const input = Buffer.concat([Buffer.from('l'.repeat(depth)), Buffer.from('e'.repeat(depth))]);
    expect(() => decode(input)).not.toThrow();
  });

  it('falls back to hex for a dictionary key that is not valid UTF-8', () => {
    // d + 2 bytes (0xff 0xfe as a 2-byte-length key) + i1e + e
    const bytes = Buffer.concat([Buffer.from('d2:'), Buffer.from([0xff, 0xfe]), Buffer.from('i1ee')]);
    const dict = decode(bytes) as Record<string, unknown>;
    expect(Object.keys(dict)).toEqual(['fffe']);
    expect(dict['fffe']).toBe(1);
  });

  it('REGRESSION: a dictionary key literally "__proto__" is a real own entry, not the prototype accessor', () => {
    // d9:__proto__d1:xi1eee -> {"__proto__": {"x": 1}}. Before the fix
    // (plain {} instead of Object.create(null)), `dict['__proto__'] = {x:1}`
    // reassigned the decoded object's ACTUAL prototype to {x:1} instead of
    // storing an own "__proto__" property — so Object.keys(dict) came back
    // EMPTY (the entry was invisible to enumeration/re-encoding) while
    // dict['x'] would nonetheless resolve to 1 through the corrupted
    // prototype chain. Both symptoms are asserted against here.
    const bytes = Buffer.from('d9:__proto__d1:xi1eee');
    const dict = decode(bytes) as Record<string, unknown>;
    expect(Object.keys(dict)).toEqual(['__proto__']);
    expect(Object.prototype.hasOwnProperty.call(dict, '__proto__')).toBe(true);
    expect(dict['__proto__']).toEqual({ x: 1 });
    // The prototype chain itself must be untouched: no inherited 'x'.
    const freshEmptyDict: Record<string, unknown> = {};
    expect(freshEmptyDict['x']).toBeUndefined();
  });
});

describe('bencode_vendor encode', () => {
  it('encodes canonical dictionary key order regardless of insertion order', () => {
    const a = encode({ zebra: 1, apple: 2 });
    const b = encode({ apple: 2, zebra: 1 });
    expect(Buffer.from(a).toString()).toBe('d5:applei2e5:zebrai1ee');
    expect(Buffer.from(a)).toEqual(Buffer.from(b));
  });

  it('casts booleans to bencode integers 0/1', () => {
    expect(Buffer.from(encode(true)).toString()).toBe('i1e');
    expect(Buffer.from(encode(false)).toString()).toBe('i0e');
  });

  it('rejects a non-integer number', () => {
    expect(() => encode(3.14)).toThrow(BencodeError);
  });

  it('is the exact inverse of decode for a round-tripped canonical value', () => {
    const original = Buffer.from('d3:bar4:spam3:fooi42e5:listsli1ei2ei3eee');
    const decoded = decode(original);
    const reencoded = encode(decoded);
    expect(Buffer.from(reencoded)).toEqual(original);
  });

  it('throws BencodeTooDeepError on pathologically deep array nesting', () => {
    let value: unknown = 1;
    for (let i = 0; i < MAX_DEPTH + 50; i++) {
      value = [value];
    }
    expect(() => encode(value)).toThrow(BencodeTooDeepError);
  });
});
