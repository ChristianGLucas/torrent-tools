import { TorrentFile, FileList, TorrentEntry } from '../gen/messages_pb';
import { AxiomContext } from '../gen/axiomContext';
import { decodeTorrentBytes, getInfoDict, extractFiles, errorToken } from './lib';

/**
 * List every file in a torrent — path and length — handling single-file
 * (info.length) and multi-file (info.files[]) torrents uniformly, plus
 * is_multi_file, total_size, and file_count. No package-level cap on how
 * many files are returned (the platform bounds payload size).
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
    return out;
  } catch (e) {
    out.setError(errorToken(e));
    return out;
  }
}
