import { TorrentFile, TrackerList } from '../gen/messages_pb';
import { AxiomContext } from '../gen/axiomContext';
import { decodeTorrentBytes, extractTrackers as extractTrackersFromTop, errorToken } from './lib';

/**
 * Extract every tracker/announce URL from a torrent — the primary
 * "announce" plus every "announce-list" (BEP 12) tier, flattened in order
 * and deduplicated.
 *
 * @param ax - Platform context: ax.log for logging, ax.secrets for secrets.
 */
export function extractTrackers(ax: AxiomContext, input: TorrentFile): TrackerList {
  const out = new TrackerList();
  try {
    const data = input.getData_asU8();
    const top = decodeTorrentBytes(data);
    out.setTrackersList(extractTrackersFromTop(top));
    return out;
  } catch (e) {
    out.setError(errorToken(e));
    return out;
  }
}
