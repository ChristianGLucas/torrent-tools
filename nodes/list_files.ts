import { TorrentFile, FileList, TorrentEntry } from '../gen/messages_pb';
import { AxiomContext } from '../gen/axiomContext';
import { decodeTorrentBytes, getInfoDict, extractFiles, MAX_FILES_RETURNED, errorToken } from './lib';

/**
 * List every file in a torrent — path and length — handling single-file
 * (info.length) and multi-file (info.files[]) torrents uniformly, plus
 * is_multi_file, total_size, and the true file_count even when the file
 * list itself is capped (5000 entries) for very large torrents.
 *
 * @param ax - Platform context: ax.log for logging, ax.secrets for secrets.
 */
export function listFiles(ax: AxiomContext, input: TorrentFile): FileList {
  const out = new FileList();
  try {
    const data = input.getData_asU8();
    const top = decodeTorrentBytes(data);
    const info = getInfoDict(top);
    const files = extractFiles(info);

    const entries = files.entries.map((f) => {
      const e = new TorrentEntry();
      e.setPath(f.path);
      e.setLength(f.length);
      return e;
    });
    out.setFilesList(entries);
    out.setIsMultiFile(files.isMultiFile);
    out.setTotalSize(files.totalSize);
    out.setFileCount(files.fileCount);
    out.setTruncated(files.fileCount > MAX_FILES_RETURNED);
    return out;
  } catch (e) {
    out.setError(errorToken(e));
    return out;
  }
}
