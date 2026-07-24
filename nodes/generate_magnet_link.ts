import { MagnetLinkInput, MagnetLink } from '../gen/messages_pb';
import { AxiomContext } from '../gen/axiomContext';
import {
  decodeTorrentBytes,
  getInfoDict,
  asUtf8,
  computeInfoHashBytes,
  extractTrackers,
  errorToken,
} from './lib';

/**
 * Build a magnet:? URI (BEP 9) from a .torrent file's info-hash, name, and
 * trackers — the standard shareable link a torrent client can open
 * directly without the .torrent file itself. Optionally caps the number of
 * embedded trackers.
 *
 * @param ax - Platform context: ax.log for logging, ax.secrets for secrets.
 */
export function generateMagnetLink(ax: AxiomContext, input: MagnetLinkInput): MagnetLink {
  const out = new MagnetLink();
  try {
    const data = input.getData_asU8();
    const top = decodeTorrentBytes(data);
    const info = getInfoDict(top);

    const hash = computeInfoHashBytes(info);
    const hex = hash.toString('hex');
    out.setInfoHashHex(hex);

    // max_trackers > 0 caps the embedded list at that many; 0 (unset) means
    // every tracker found, with no package-level ceiling on top of that —
    // the platform bounds payload size.
    const requested = input.getMaxTrackers();
    const allTrackers = extractTrackers(top);
    const trackers = requested > 0 ? allTrackers.slice(0, requested) : allTrackers;

    const name = asUtf8(info['name']);
    const parts = [`xt=urn:btih:${hex}`];
    if (name) {
      parts.push(`dn=${encodeURIComponent(name)}`);
    }
    for (const tr of trackers) {
      parts.push(`tr=${encodeURIComponent(tr)}`);
    }
    out.setUri(`magnet:?${parts.join('&')}`);
    return out;
  } catch (e) {
    out.setError(errorToken(e));
    return out;
  }
}
