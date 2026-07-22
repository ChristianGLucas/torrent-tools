import { BencodeInput, BencodeDecoded } from '../gen/messages_pb';
import { AxiomContext } from '../gen/axiomContext';
import { decode } from './bencode_vendor';
import { checkSize, bencodeToJson, errorToken, TorrentError } from './lib';

/**
 * Decode an arbitrary bencode value — not necessarily a .torrent file, any
 * integer, byte string, list, or dictionary — into a JSON string. Byte
 * strings that are valid UTF-8 become plain JSON strings; non-UTF-8 byte
 * strings become a one-field object (key "$bencode_bytes_base64") so
 * EncodeBencode can round-trip them losslessly. Malformed input returns a
 * structured error, never a crash.
 *
 * @param ax - Platform context: ax.log for logging, ax.secrets for secrets.
 */
export function decodeBencode(ax: AxiomContext, input: BencodeInput): BencodeDecoded {
  const out = new BencodeDecoded();
  try {
    const data = input.getData_asU8();
    checkSize(data, 'data');
    if (!data || data.length === 0) {
      throw new TorrentError('NOT_BENCODE', 'data is empty');
    }
    const value = decode(data);
    out.setJson(JSON.stringify(bencodeToJson(value)));
    return out;
  } catch (e) {
    out.setError(errorToken(e));
    return out;
  }
}
