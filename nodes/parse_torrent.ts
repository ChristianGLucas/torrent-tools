import { TorrentFile, TorrentInfo } from '../gen/messages_pb';
import { AxiomContext } from '../gen/axiomContext';
import {
  decodeTorrentBytes,
  getInfoDict,
  asUtf8,
  asInt,
  asBytes,
  computeInfoHashBytes,
  extractFiles,
  extractTrackers,
  base32Encode,
  errorToken,
} from './lib';

/**
 * Parse a .torrent file into its full normalized structure in one call:
 * name, announce, announce-list, comment, created-by, creation-date (as
 * declared in the file, never wall-clock), encoding, private flag, piece
 * length, piece count, total content size, single/multi-file mode, file
 * count, and the SHA-1 info-hash (hex + Base32) as a convenience. Malformed
 * input returns a structured error, never a crash.
 *
 * @param ax - Platform context: ax.log for logging, ax.secrets for secrets.
 */
export function parseTorrent(ax: AxiomContext, input: TorrentFile): TorrentInfo {
  const out = new TorrentInfo();
  try {
    const data = input.getData_asU8();
    const top = decodeTorrentBytes(data);
    const info = getInfoDict(top);

    out.setName(asUtf8(info['name']));
    out.setAnnounce(asUtf8(top['announce']));
    // announce_list here is every tracker EXCEPT the primary announce (so
    // the two fields together, like ExtractTrackers, cover every tracker
    // without an awkward duplicate of `announce` inside announce_list).
    out.setAnnounceListList(extractTrackers(top).filter((t) => t !== asUtf8(top['announce'])));
    out.setComment(asUtf8(top['comment']));
    out.setCreatedBy(asUtf8(top['created by']));

    const creationDate = top['creation date'];
    if (typeof creationDate === 'number') {
      out.setCreationDate(creationDate);
      out.setHasCreationDate(true);
    }

    out.setEncoding(asUtf8(top['encoding']));
    out.setIsPrivate(asInt(info['private']) === 1);
    out.setPieceLength(asInt(info['piece length']));

    const pieces = asBytes(info['pieces']);
    out.setNumPieces(pieces ? Math.floor(pieces.length / 20) : 0);

    const files = extractFiles(info);
    out.setTotalSize(files.totalSize);
    out.setIsMultiFile(files.isMultiFile);
    out.setFileCount(files.fileCount);

    const hash = computeInfoHashBytes(info);
    out.setInfoHashHex(hash.toString('hex'));
    out.setInfoHashBase32(base32Encode(hash));

    return out;
  } catch (e) {
    out.setError(errorToken(e));
    return out;
  }
}
