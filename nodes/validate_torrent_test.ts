import { TorrentFile } from '../gen/messages_pb';
import { validateTorrent } from './validate_torrent';
import {
  ctx,
  BBB_TORRENT_B64,
  SINGLE_FILE_TORRENT_B64,
  MINIMAL_TORRENT_B64,
  MALFORMED_B64,
  BENCODE_INTEGER_B64,
  NO_INFO_B64,
  BOTH_LENGTH_AND_FILES_B64,
  NEITHER_LENGTH_NOR_FILES_B64,
  BAD_PIECES_LENGTH_B64,
  NO_NAME_B64,
  MULTI_ISSUE_B64,
} from './testkit';

function torrentFile(b64: string): TorrentFile {
  const f = new TorrentFile();
  f.setData(Buffer.from(b64, 'base64'));
  return f;
}

describe('ValidateTorrent', () => {
  it('validates a real, well-formed multi-file torrent as valid with zero issues', () => {
    const result = validateTorrent(ctx, torrentFile(BBB_TORRENT_B64));
    expect(result.getError()).toBe('');
    expect(result.getValid()).toBe(true);
    expect(result.getIssuesList()).toHaveLength(0);
  });

  it('validates a well-formed single-file torrent as valid', () => {
    const result = validateTorrent(ctx, torrentFile(SINGLE_FILE_TORRENT_B64));
    expect(result.getValid()).toBe(true);
    expect(result.getIssuesList()).toHaveLength(0);
  });

  it('validates a minimal well-formed torrent as valid', () => {
    const result = validateTorrent(ctx, torrentFile(MINIMAL_TORRENT_B64));
    expect(result.getValid()).toBe(true);
    expect(result.getIssuesList()).toHaveLength(0);
  });

  it('sets `error` (not an issue) for input that is not bencode at all', () => {
    const result = validateTorrent(ctx, torrentFile(MALFORMED_B64));
    expect(result.getValid()).toBe(false);
    expect(result.getError()).toContain('NOT_BENCODE');
    expect(result.getIssuesList()).toHaveLength(0);
  });

  it('reports an issue (not `error`) for valid bencode that is not a dictionary', () => {
    const result = validateTorrent(ctx, torrentFile(BENCODE_INTEGER_B64));
    expect(result.getValid()).toBe(false);
    expect(result.getError()).toBe('');
    expect(result.getIssuesList().join(' ')).toContain('not a dictionary');
  });

  it('reports a missing "info" dictionary as an issue', () => {
    const result = validateTorrent(ctx, torrentFile(NO_INFO_B64));
    expect(result.getValid()).toBe(false);
    expect(result.getIssuesList().join(' ')).toContain('info');
  });

  it('reports info having BOTH "length" and "files" as an issue', () => {
    const result = validateTorrent(ctx, torrentFile(BOTH_LENGTH_AND_FILES_B64));
    expect(result.getValid()).toBe(false);
    expect(result.getIssuesList().some((i) => i.includes('both "length" and "files"'))).toBe(true);
  });

  it('reports info having NEITHER "length" nor "files" as an issue', () => {
    const result = validateTorrent(ctx, torrentFile(NEITHER_LENGTH_NOR_FILES_B64));
    expect(result.getValid()).toBe(false);
    expect(result.getIssuesList().some((i) => i.includes('neither "length" nor "files"'))).toBe(true);
  });

  it('reports a "pieces" length that is not a multiple of 20 as an issue', () => {
    const result = validateTorrent(ctx, torrentFile(BAD_PIECES_LENGTH_B64));
    expect(result.getValid()).toBe(false);
    expect(result.getIssuesList().some((i) => i.includes('pieces'))).toBe(true);
  });

  it('reports a missing "name" as an issue', () => {
    const result = validateTorrent(ctx, torrentFile(NO_NAME_B64));
    expect(result.getValid()).toBe(false);
    expect(result.getIssuesList().some((i) => i.includes('name'))).toBe(true);
  });

  it('is exhaustive: a torrent with 3 independent problems reports all 3, not just the first', () => {
    const result = validateTorrent(ctx, torrentFile(MULTI_ISSUE_B64));
    expect(result.getValid()).toBe(false);
    const issues = result.getIssuesList();
    expect(issues.some((i) => i.includes('name'))).toBe(true);
    expect(issues.some((i) => i.includes('pieces'))).toBe(true);
    expect(issues.some((i) => i.includes('neither "length" nor "files"'))).toBe(true);
    expect(issues.length).toBeGreaterThanOrEqual(3);
  });

  it('returns a structured error for empty input', () => {
    const result = validateTorrent(ctx, new TorrentFile());
    expect(result.getValid()).toBe(false);
    expect(result.getError()).not.toBe('');
  });
});
