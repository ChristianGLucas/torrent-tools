// Direct unit tests of lib.ts's standalone helpers not already fully
// exercised through node-level tests: base32Encode against the RFC 4648
// oracle, and the size/depth bounds.
import { base32Encode, checkSize, TorrentError, MAX_INPUT_BYTES } from './lib';
import { RFC4648_BASE32_VECTORS } from './testkit';

describe('base32Encode', () => {
  it.each(RFC4648_BASE32_VECTORS)('matches the RFC 4648 test vector for "%s"', ({ input, base32 }) => {
    expect(base32Encode(Buffer.from(input, 'utf8'))).toBe(base32);
  });

  it('encodes a 20-byte SHA-1-sized input to exactly 32 characters, no padding', () => {
    const twentyBytes = Buffer.alloc(20, 0xab);
    const encoded = base32Encode(twentyBytes);
    expect(encoded).toHaveLength(32);
    expect(encoded).not.toContain('=');
  });

  it('is deterministic', () => {
    const bytes = Buffer.from([1, 2, 3, 4, 5]);
    expect(base32Encode(bytes)).toBe(base32Encode(bytes));
  });
});

describe('checkSize', () => {
  it('accepts input at or under the cap', () => {
    expect(() => checkSize(new Uint8Array(MAX_INPUT_BYTES), 'data')).not.toThrow();
  });

  it('rejects input over the cap with a structured INPUT_TOO_LARGE error', () => {
    expect(() => checkSize(new Uint8Array(MAX_INPUT_BYTES + 1), 'data')).toThrow(TorrentError);
    try {
      checkSize(new Uint8Array(MAX_INPUT_BYTES + 1), 'data');
      fail('expected checkSize to throw');
    } catch (e) {
      expect(e).toBeInstanceOf(TorrentError);
      expect((e as TorrentError).token).toBe('INPUT_TOO_LARGE');
    }
  });
});
