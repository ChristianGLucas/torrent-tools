import { TorrentFile } from '../gen/messages_pb';
import { extractTrackers } from './extract_trackers';
import {
  ctx,
  BBB_TORRENT_B64,
  BBB_ORACLE,
  SINGLE_FILE_TORRENT_B64,
  SINGLE_FILE_ORACLE,
  MALFORMED_B64,
  DEDUP_TRACKER_B64,
} from './testkit';

function torrentFile(b64: string): TorrentFile {
  const f = new TorrentFile();
  f.setData(Buffer.from(b64, 'base64'));
  return f;
}

describe('ExtractTrackers', () => {
  it('extracts every tracker from a real torrent with an 8-tier announce-list, matching the oracle', () => {
    const result = extractTrackers(ctx, torrentFile(BBB_TORRENT_B64));
    expect(result.getError()).toBe('');
    expect(result.getTrackersList()).toEqual(BBB_ORACLE.announceListFlattened);
  });

  it('extracts trackers from a torrent with a 2-URL announce-list', () => {
    const result = extractTrackers(ctx, torrentFile(SINGLE_FILE_TORRENT_B64));
    expect(result.getError()).toBe('');
    expect(result.getTrackersList()).toEqual(SINGLE_FILE_ORACLE.announceListFlattened);
  });

  it('deduplicates a tracker that appears in both announce and announce-list', () => {
    const result = extractTrackers(ctx, torrentFile(DEDUP_TRACKER_B64));
    expect(result.getError()).toBe('');
    expect(result.getTrackersList()).toEqual(['http://tracker.test/a']);
  });

  it('returns a structured error for malformed input, never a crash', () => {
    const result = extractTrackers(ctx, torrentFile(MALFORMED_B64));
    expect(result.getError()).toContain('NOT_BENCODE');
    expect(result.getTrackersList()).toHaveLength(0);
  });
});
