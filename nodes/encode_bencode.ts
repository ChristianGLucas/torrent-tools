import { BencodeEncodeInput, BencodeEncoded } from '../gen/messages_pb';
import { AxiomContext } from '../gen/axiomContext';
import { encode, BencodeError, BencodeTooDeepError } from './bencode_vendor';
import { jsonToBencodeValue, errorToken, TorrentError, MAX_INPUT_BYTES } from './lib';

/**
 * Encode a JSON value back into canonical bencode bytes (dictionary keys
 * sorted per BEP 3) — the inverse of DecodeBencode, using the same
 * $bencode_bytes_base64 sentinel-object convention for raw byte-strings.
 * Every JSON number must be a whole integer (bencode has no float type).
 *
 * @param ax - Platform context: ax.log for logging, ax.secrets for secrets.
 */
export function encodeBencode(ax: AxiomContext, input: BencodeEncodeInput): BencodeEncoded {
  const out = new BencodeEncoded();
  try {
    const json = input.getJson();
    if (Buffer.byteLength(json, 'utf8') > MAX_INPUT_BYTES) {
      throw new TorrentError('INPUT_TOO_LARGE', `json exceeds ${MAX_INPUT_BYTES} bytes`);
    }
    if (!json || json.trim().length === 0) {
      throw new TorrentError('INVALID_JSON', 'json is empty');
    }
    let parsed: unknown;
    try {
      parsed = JSON.parse(json);
    } catch (e) {
      throw new TorrentError('INVALID_JSON', e instanceof Error ? e.message : String(e));
    }
    const value = jsonToBencodeValue(parsed);
    let bytes: Uint8Array;
    try {
      bytes = encode(value);
    } catch (e) {
      // encode() itself rejects a non-integer number or an unsupported
      // shape — that's a bad JSON VALUE, not malformed bencode input, so
      // it gets its own token rather than errorToken's generic
      // BencodeError -> NOT_BENCODE mapping (which is about DECODING).
      if (e instanceof BencodeTooDeepError) {
        throw new TorrentError('TOO_DEEPLY_NESTED', e.message);
      }
      if (e instanceof BencodeError) {
        throw new TorrentError('UNSUPPORTED_JSON_VALUE', e.message);
      }
      throw e;
    }
    out.setData(bytes);
    return out;
  } catch (e) {
    out.setError(errorToken(e));
    return out;
  }
}
