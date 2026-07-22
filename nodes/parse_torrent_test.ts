import { TorrentFile } from '../gen/messages_pb';
import { parseTorrent } from './parse_torrent';
import {
  ctx,
  BBB_TORRENT_B64,
  BBB_ORACLE,
  SINGLE_FILE_TORRENT_B64,
  SINGLE_FILE_ORACLE,
  MALFORMED_B64,
  PROTO_TORRENT_B64,
} from './testkit';

function torrentFile(b64: string): TorrentFile {
  const f = new TorrentFile();
  f.setData(Buffer.from(b64, 'base64'));
  return f;
}

describe('ParseTorrent', () => {
  it('parses a real multi-file torrent against the independent oracle', () => {
    const result = parseTorrent(ctx, torrentFile(BBB_TORRENT_B64));
    expect(result.getError()).toBe('');
    expect(result.getName()).toBe(BBB_ORACLE.name);
    expect(result.getAnnounce()).toBe(BBB_ORACLE.announce);
    expect(result.getComment()).toBe(BBB_ORACLE.comment);
    expect(result.getCreatedBy()).toBe(BBB_ORACLE.createdBy);
    expect(result.getHasCreationDate()).toBe(true);
    expect(result.getCreationDate()).toBe(BBB_ORACLE.creationDate);
    expect(result.getEncoding()).toBe(BBB_ORACLE.encoding);
    expect(result.getIsPrivate()).toBe(BBB_ORACLE.isPrivate);
    expect(result.getPieceLength()).toBe(BBB_ORACLE.pieceLength);
    expect(result.getNumPieces()).toBe(BBB_ORACLE.numPieces);
    expect(result.getTotalSize()).toBe(BBB_ORACLE.totalSize);
    expect(result.getIsMultiFile()).toBe(true);
    expect(result.getFileCount()).toBe(BBB_ORACLE.fileCount);
    // The convenience info-hash fields must match the independent oracle too.
    expect(result.getInfoHashHex()).toBe(BBB_ORACLE.infoHashHex);
    expect(result.getInfoHashBase32()).toBe(BBB_ORACLE.infoHashBase32);
    // announce_list is every tracker other than the primary announce.
    const expectedList = BBB_ORACLE.announceListFlattened.filter((t) => t !== BBB_ORACLE.announce);
    expect(result.getAnnounceListList().sort()).toEqual(expectedList.sort());
  });

  it('parses a synthetic single-file, private torrent against its own independent oracle', () => {
    const result = parseTorrent(ctx, torrentFile(SINGLE_FILE_TORRENT_B64));
    expect(result.getError()).toBe('');
    expect(result.getName()).toBe(SINGLE_FILE_ORACLE.name);
    expect(result.getIsMultiFile()).toBe(false);
    expect(result.getFileCount()).toBe(1);
    expect(result.getTotalSize()).toBe(SINGLE_FILE_ORACLE.totalSize);
    expect(result.getIsPrivate()).toBe(true);
    expect(result.getNumPieces()).toBe(SINGLE_FILE_ORACLE.numPieces);
    expect(result.getInfoHashHex()).toBe(SINGLE_FILE_ORACLE.infoHashHex);
    expect(result.getInfoHashBase32()).toBe(SINGLE_FILE_ORACLE.infoHashBase32);
  });

  it('is deterministic: parsing the same torrent twice yields identical output', () => {
    const a = parseTorrent(ctx, torrentFile(BBB_TORRENT_B64));
    const b = parseTorrent(ctx, torrentFile(BBB_TORRENT_B64));
    expect(a.getInfoHashHex()).toBe(b.getInfoHashHex());
    expect(a.getTotalSize()).toBe(b.getTotalSize());
  });

  it('returns a structured error, not a crash, for malformed input', () => {
    const result = parseTorrent(ctx, torrentFile(MALFORMED_B64));
    expect(result.getError()).not.toBe('');
    expect(result.getError()).toContain('NOT_BENCODE');
    expect(result.getName()).toBe('');
  });

  it('returns a structured error for empty input', () => {
    const result = parseTorrent(ctx, new TorrentFile());
    expect(result.getError()).not.toBe('');
  });

  it('returns MISSING_INFO_DICT for bencode that is a dictionary but has no "info" key', () => {
    // Hand-built minimal bencode: d8:announce3:xxxe (a dict with only "announce").
    const bytes = Buffer.from('d8:announce3:xxxe');
    const f = new TorrentFile();
    f.setData(bytes);
    const result = parseTorrent(ctx, f);
    expect(result.getError()).toContain('MISSING_INFO_DICT');
  });

  it('REGRESSION: info dict nested one level under a literal "__proto__" key is NOT readable as if flattened', () => {
    // Before the fix, `info['__proto__'] = innerInfo` (innerInfo being an
    // object) reassigned info's ACTUAL prototype to innerInfo, so bracket
    // reads like info['name']/info['length'] resolved THROUGH the
    // prototype chain to innerInfo's fields — ParseTorrent would silently
    // report a real-looking name/size while ComputeInfoHash (which
    // re-encodes info via Object.keys(), which never walks the prototype
    // chain) hashed the empty dict. That divergence — one code path seeing
    // data the other doesn't — is exactly the bug. After the fix, info has
    // no inherited "name"/"length" at all (Object.create(null) has no
    // prototype), so this is correctly a structural error, not a
    // successful-but-wrong parse.
    const result = parseTorrent(ctx, torrentFile(PROTO_TORRENT_B64));
    expect(result.getError()).toContain('INVALID_FILE_STRUCTURE');
    expect(result.getName()).toBe('');
  });
});
