import { TorrentFile, InfoHash } from '../gen/messages_pb';
import { AxiomContext } from '../gen/axiomContext';
import { decodeTorrentBytes, getInfoDict, computeInfoHashBytes, base32Encode, errorToken } from './lib';

/**
 * Compute the torrent's canonical SHA-1 info-hash — the value that
 * identifies it across trackers, DHT, and magnet links — by decoding the
 * torrent and canonically re-bencoding just the info dictionary (sorted
 * keys, per BEP 3) before hashing. Returns both lowercase hex and RFC 4648
 * Base32 (the form magnet links use). Verified against a real,
 * independently-computed torrent as the correctness oracle.
 *
 * @param ax - Platform context: ax.log for logging, ax.secrets for secrets.
 */
export function computeInfoHash(ax: AxiomContext, input: TorrentFile): InfoHash {
  const out = new InfoHash();
  try {
    const data = input.getData_asU8();
    const top = decodeTorrentBytes(data);
    const info = getInfoDict(top);
    const hash = computeInfoHashBytes(info);
    out.setHex(hash.toString('hex'));
    out.setBase32(base32Encode(hash));
    return out;
  } catch (e) {
    out.setError(errorToken(e));
    return out;
  }
}
