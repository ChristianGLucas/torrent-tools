import { TorrentFile } from '../gen/messages_pb';
import { computeInfoHash } from './compute_info_hash';
import {
  ctx,
  BBB_TORRENT_B64,
  BBB_ORACLE,
  SINGLE_FILE_TORRENT_B64,
  SINGLE_FILE_ORACLE,
  MALFORMED_B64,
  PROTO_TORRENT_B64,
  PROTO_TORRENT_CORRECT_INFO_HASH,
  PROTO_TORRENT_WRONG_EMPTY_DICT_HASH,
} from './testkit';

function torrentFile(b64: string): TorrentFile {
  const f = new TorrentFile();
  f.setData(Buffer.from(b64, 'base64'));
  return f;
}

describe('ComputeInfoHash', () => {
  it("matches a real .torrent file's independently-computed info-hash (hex)", () => {
    const result = computeInfoHash(ctx, torrentFile(BBB_TORRENT_B64));
    expect(result.getError()).toBe('');
    expect(result.getHex()).toBe(BBB_ORACLE.infoHashHex);
    expect(result.getHex()).toHaveLength(40);
  });

  it('matches the independently-computed info-hash (Base32)', () => {
    const result = computeInfoHash(ctx, torrentFile(BBB_TORRENT_B64));
    expect(result.getBase32()).toBe(BBB_ORACLE.infoHashBase32);
    expect(result.getBase32()).toHaveLength(32);
  });

  it('matches the second, independently-built single-file/private oracle', () => {
    const result = computeInfoHash(ctx, torrentFile(SINGLE_FILE_TORRENT_B64));
    expect(result.getError()).toBe('');
    expect(result.getHex()).toBe(SINGLE_FILE_ORACLE.infoHashHex);
    expect(result.getBase32()).toBe(SINGLE_FILE_ORACLE.infoHashBase32);
  });

  it('is deterministic across repeated invocations', () => {
    const a = computeInfoHash(ctx, torrentFile(BBB_TORRENT_B64));
    const b = computeInfoHash(ctx, torrentFile(BBB_TORRENT_B64));
    expect(a.getHex()).toBe(b.getHex());
    expect(a.getBase32()).toBe(b.getBase32());
  });

  it('produces DIFFERENT hashes for different torrents (not a constant)', () => {
    const a = computeInfoHash(ctx, torrentFile(BBB_TORRENT_B64));
    const b = computeInfoHash(ctx, torrentFile(SINGLE_FILE_TORRENT_B64));
    expect(a.getHex()).not.toBe(b.getHex());
  });

  it('returns a structured error for malformed bencode, never a crash', () => {
    const result = computeInfoHash(ctx, torrentFile(MALFORMED_B64));
    expect(result.getError()).toContain('NOT_BENCODE');
    expect(result.getHex()).toBe('');
  });

  it('returns a structured error for empty input', () => {
    const result = computeInfoHash(ctx, new TorrentFile());
    expect(result.getError()).not.toBe('');
  });

  it('REGRESSION: an info dict nested under a literal "__proto__" key hashes CORRECTLY, not as an empty dict', () => {
    // Before the fix, `info['__proto__'] = <object>` silently dropped the
    // assignment from Object.keys(info) (the special accessor absorbed
    // it), so encode(info) canonically re-serialized to the EMPTY
    // dictionary "de" and this hashed as SHA-1("de") — a wrong hash
    // completely disconnected from the info dict's real declared content,
    // and identical for any two different "__proto__"-keyed torrents.
    const result = computeInfoHash(ctx, torrentFile(PROTO_TORRENT_B64));
    expect(result.getError()).toBe('');
    expect(result.getHex()).toBe(PROTO_TORRENT_CORRECT_INFO_HASH);
    expect(result.getHex()).not.toBe(PROTO_TORRENT_WRONG_EMPTY_DICT_HASH);
  });
});
