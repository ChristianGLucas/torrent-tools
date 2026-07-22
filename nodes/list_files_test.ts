import { TorrentFile } from '../gen/messages_pb';
import { listFiles } from './list_files';
import { ctx, BBB_TORRENT_B64, BBB_ORACLE, SINGLE_FILE_TORRENT_B64, SINGLE_FILE_ORACLE, MALFORMED_B64 } from './testkit';

function torrentFile(b64: string): TorrentFile {
  const f = new TorrentFile();
  f.setData(Buffer.from(b64, 'base64'));
  return f;
}

describe('ListFiles', () => {
  it('lists every file of a real multi-file torrent, matching the independent oracle', () => {
    const result = listFiles(ctx, torrentFile(BBB_TORRENT_B64));
    expect(result.getError()).toBe('');
    expect(result.getIsMultiFile()).toBe(true);
    expect(result.getTotalSize()).toBe(BBB_ORACLE.totalSize);
    expect(result.getFileCount()).toBe(BBB_ORACLE.fileCount);
    expect(result.getTruncated()).toBe(false);
    const files = result.getFilesList().map((f) => ({ path: f.getPath(), length: f.getLength() }));
    expect(files).toEqual(BBB_ORACLE.files);
  });

  it('handles single-file mode: the file list is exactly one entry named after the torrent', () => {
    const result = listFiles(ctx, torrentFile(SINGLE_FILE_TORRENT_B64));
    expect(result.getError()).toBe('');
    expect(result.getIsMultiFile()).toBe(false);
    expect(result.getFileCount()).toBe(1);
    expect(result.getTotalSize()).toBe(SINGLE_FILE_ORACLE.totalSize);
    const files = result.getFilesList().map((f) => ({ path: f.getPath(), length: f.getLength() }));
    expect(files).toEqual(SINGLE_FILE_ORACLE.files);
  });

  it('total_size always equals the sum of every listed file length', () => {
    const result = listFiles(ctx, torrentFile(BBB_TORRENT_B64));
    const sum = result
      .getFilesList()
      .reduce((acc, f) => acc + f.getLength(), 0);
    expect(sum).toBe(result.getTotalSize());
  });

  it('returns a structured error for malformed input, never a crash', () => {
    const result = listFiles(ctx, torrentFile(MALFORMED_B64));
    expect(result.getError()).toContain('NOT_BENCODE');
    expect(result.getFilesList()).toHaveLength(0);
  });
});
