// Shared bounds, bencode<->torrent-domain glue, and small standalone
// algorithms (Base32) for the torrent-tools nodes. Not a node and not a
// test file, so it is neither registered nor collected by jest.
//
// The algorithmically hard part — bencode grammar decode/encode — is
// entirely owned by bencode_vendor.ts (a faithful port of the `bencode` npm
// package). What lives here is: (a) input-size bounds enforced BEFORE
// anything is decoded, (b) the bencode-tree <-> torrent-field glue (locating
// info/announce/files/etc., BEP-3-shaped), (c) the canonical info-hash
// computation, and (d) a from-scratch RFC 4648 Base32 encoder (no bencode or
// torrent library provides this; it's the encoding magnet links use for the
// info-hash).

import * as crypto from 'crypto';
import { BencodeValue, BencodeError, BencodeTooDeepError, MAX_DEPTH, decode, encode } from './bencode_vendor';

/** Ceiling for any raw bencode/.torrent input (TorrentFile.data,
 * MagnetLinkInput.data, BencodeInput.data). 4,000,000 bytes — at the ~4 MiB
 * Axiom transport cap, so this rejects with a clear structured error rather
 * than letting an oversized payload get cut off in transit or make the
 * node do needless work. Real .torrent files are almost always under a few
 * hundred KB even for huge multi-thousand-file collections (the `pieces`
 * field, the largest contributor, is only 20 bytes per piece). */
export const MAX_INPUT_BYTES = 4_000_000;

/** Ceiling on entries returned by ListFiles/computed file listings. A
 * torrent can legitimately declare tens of thousands of files (a large
 * dataset mirror); returning them all could itself approach the transport
 * cap. `file_count` always reports the true total regardless of this cap —
 * see FileList.truncated. */
export const MAX_FILES_RETURNED = 5000;

/** Safety ceiling on tracker URLs embedded in a generated magnet link,
 * applied even when MagnetLinkInput.max_trackers is 0 (unset/"all"). No
 * real torrent needs anywhere near this many trackers. */
export const MAX_TRACKERS_HARD_CAP = 200;

/** Structured error raised by this package's own domain logic (as opposed to
 * a raw BencodeError from the decoder). `token` is the stable, documented
 * error string every node's `error` output field uses. */
export class TorrentError extends Error {
  token: string;
  constructor(token: string, message?: string) {
    super(message ?? token);
    this.token = token;
  }
}

/** Turns any caught value into the stable error token a node's `error`
 * output field should carry. BencodeTooDeepError and BencodeError (from the
 * decoder) map to their own tokens; a TorrentError's own token is used
 * as-is; anything else falls back to a generic token with the message
 * attached for diagnostics. */
export function errorToken(e: unknown): string {
  if (e instanceof TorrentError) return `${e.token}: ${e.message}`;
  if (e instanceof BencodeTooDeepError) return `TOO_DEEPLY_NESTED: ${e.message}`;
  if (e instanceof BencodeError) return `NOT_BENCODE: ${e.message}`;
  if (e instanceof Error) return `INTERNAL_ERROR: ${e.message}`;
  return `INTERNAL_ERROR: ${String(e)}`;
}

/** Rejects oversized input (by actual byte length, not any decoded size) up
 * front, before a single byte is parsed. */
export function checkSize(data: Uint8Array, field: string): void {
  if (data.length > MAX_INPUT_BYTES) {
    throw new TorrentError('INPUT_TOO_LARGE', `${field} exceeds ${MAX_INPUT_BYTES} bytes`);
  }
}

function isDict(v: BencodeValue | undefined): v is { [key: string]: BencodeValue } {
  return typeof v === 'object' && v !== null && !Array.isArray(v) && !(v instanceof Uint8Array);
}

/** Decodes raw .torrent/bencode bytes and requires the top-level value to be
 * a dictionary (every valid .torrent file's top level is a dict; a bare
 * bencode integer/string/list is syntactically valid bencode but never a
 * valid .torrent). Applies the size bound first. */
export function decodeTorrentBytes(data: Uint8Array, field = 'data'): { [key: string]: BencodeValue } {
  checkSize(data, field);
  if (!data || data.length === 0) {
    throw new TorrentError('NOT_BENCODE', `${field} is empty`);
  }
  let parsed: BencodeValue;
  try {
    parsed = decode(data);
  } catch (e) {
    if (e instanceof BencodeTooDeepError) throw new TorrentError('TOO_DEEPLY_NESTED', e.message);
    throw new TorrentError('NOT_BENCODE', e instanceof Error ? e.message : String(e));
  }
  if (!isDict(parsed)) {
    throw new TorrentError('NOT_BENCODE', 'top-level bencode value is not a dictionary');
  }
  return parsed;
}

/** Extracts and validates the required top-level "info" dictionary. */
export function getInfoDict(top: { [key: string]: BencodeValue }): { [key: string]: BencodeValue } {
  const info = top['info'];
  if (!isDict(info)) {
    throw new TorrentError('MISSING_INFO_DICT', 'no top-level "info" dictionary');
  }
  return info;
}

export function asBytes(v: BencodeValue | undefined): Uint8Array | undefined {
  return v instanceof Uint8Array ? v : undefined;
}

/** Decodes a bencode byte-string field to UTF-8 text (lossy: invalid
 * sequences become the U+FFFD replacement character). Returns "" if the
 * field is absent or not a byte-string. */
export function asUtf8(v: BencodeValue | undefined): string {
  const b = asBytes(v);
  return b ? Buffer.from(b.buffer, b.byteOffset, b.byteLength).toString('utf8') : '';
}

export function asInt(v: BencodeValue | undefined): number {
  return typeof v === 'number' ? v : 0;
}

export function asArray(v: BencodeValue | undefined): BencodeValue[] | undefined {
  return Array.isArray(v) ? v : undefined;
}

export function asDict(v: BencodeValue | undefined): { [key: string]: BencodeValue } | undefined {
  return isDict(v) ? v : undefined;
}

/** Computes the torrent's SHA-1 info-hash: canonically re-bencode ONLY the
 * info dictionary (bencode_vendor's encode() always emits dictionary keys
 * in sorted order, which is what BEP 3 requires and what every
 * spec-compliant torrent already has), then SHA-1 those exact bytes. This
 * is the standard technique any bencode-based tool uses when its decoder
 * doesn't track raw byte offsets of sub-values (canonical re-encoding
 * reproduces the original bytes exactly for any spec-compliant torrent,
 * since BEP 3 already mandates sorted keys). */
export function computeInfoHashBytes(info: { [key: string]: BencodeValue }): Buffer {
  const reencoded = encode(info);
  return crypto.createHash('sha1').update(Buffer.from(reencoded)).digest();
}

const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

/** RFC 4648 Base32 encoding, unpadded (magnet-link "btih:" hashes are always
 * exactly 20 bytes -> exactly 32 Base32 characters with zero padding, since
 * 160 bits divides evenly by 5; this implementation is general-purpose and
 * simply never emits '=' for that specific, common case). No existing
 * dependency in this package's tree provides Base32 (Buffer only supports
 * base64/hex/latin1/etc.), so this is a small from-scratch, spec-verified
 * (RFC 4648 section 10 test vectors, in bencode_vendor_test.ts-adjacent
 * lib_test.ts) implementation — not a re-derivation of anything
 * algorithmically hard. */
export function base32Encode(bytes: Uint8Array): string {
  let bits = 0;
  let value = 0;
  let output = '';
  for (let i = 0; i < bytes.length; i++) {
    value = (value << 8) | bytes[i];
    bits += 8;
    while (bits >= 5) {
      output += BASE32_ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) {
    output += BASE32_ALPHABET[(value << (5 - bits)) & 31];
  }
  return output;
}

export interface ExtractedFiles {
  entries: Array<{ path: string; length: number }>;
  isMultiFile: boolean;
  totalSize: number;
  fileCount: number;
}

/** Extracts the file listing from an info dictionary, handling BEP 3's two
 * modes uniformly: single-file (info.length present, the torrent's own
 * `name` is the file path) and multi-file (info.files[], each with its own
 * `length` and a `path` list of path segments joined with "/"). Neither
 * present (or both) is a structural error. `entries` is capped at
 * MAX_FILES_RETURNED; `fileCount`/`totalSize` always reflect the true full
 * set regardless of the cap. */
export function extractFiles(info: { [key: string]: BencodeValue }): ExtractedFiles {
  const filesField = asArray(info['files']);
  const lengthField = info['length'];
  const hasFiles = filesField !== undefined;
  const hasLength = typeof lengthField === 'number';

  if (hasFiles === hasLength) {
    // Both present or both absent — BEP 3 requires exactly one.
    throw new TorrentError(
      'INVALID_FILE_STRUCTURE',
      hasFiles ? 'info has both "length" and "files"' : 'info has neither "length" nor "files"'
    );
  }

  if (hasLength) {
    const name = asUtf8(info['name']);
    return {
      entries: [{ path: name, length: lengthField as number }],
      isMultiFile: false,
      totalSize: lengthField as number,
      fileCount: 1,
    };
  }

  const files = filesField as BencodeValue[];
  let totalSize = 0;
  const entries: Array<{ path: string; length: number }> = [];
  for (let i = 0; i < files.length; i++) {
    const entry = asDict(files[i]);
    if (!entry) {
      throw new TorrentError('INVALID_FILE_STRUCTURE', `info.files[${i}] is not a dictionary`);
    }
    const length = asInt(entry['length']);
    const pathParts = asArray(entry['path']);
    if (!pathParts || pathParts.length === 0) {
      throw new TorrentError('INVALID_FILE_STRUCTURE', `info.files[${i}] has no "path"`);
    }
    const path = pathParts.map((p) => asUtf8(p)).join('/');
    totalSize += length;
    if (entries.length < MAX_FILES_RETURNED) {
      entries.push({ path, length });
    }
  }
  return {
    entries,
    isMultiFile: true,
    totalSize,
    fileCount: files.length,
  };
}

const strictUtf8Decoder = new TextDecoder('utf-8', { fatal: true });

/** DecodeBencode's JSON convention: a bencode integer -> JSON number; a
 * bencode byte-string that IS valid UTF-8 -> a plain JSON string; a
 * bencode byte-string that is NOT valid UTF-8 -> a one-key object
 * `{ $bencode_bytes_base64: "<base64>" }` (so EncodeBencode can round-trip
 * it losslessly — a plain JSON string cannot represent arbitrary bytes); a
 * list -> a JSON array; a dictionary -> a JSON object (key order is
 * whatever the source declared; EncodeBencode re-sorts on the way back
 * regardless, since canonical bencode order is a property of the OUTPUT,
 * not the input JSON). */
export function bencodeToJson(v: BencodeValue): unknown {
  if (v instanceof Uint8Array) {
    try {
      return strictUtf8Decoder.decode(v);
    } catch {
      return { $bencode_bytes_base64: Buffer.from(v.buffer, v.byteOffset, v.byteLength).toString('base64') };
    }
  }
  if (Array.isArray(v)) {
    return v.map(bencodeToJson);
  }
  if (typeof v === 'number') {
    return v;
  }
  // Object.create(null), NOT {} — see the identical rationale on
  // bencode_vendor.ts's decodeDictionary: a bracket-assignment `out[k] = ...`
  // where k is the literal string "__proto__" silently reassigns {}'s
  // prototype (or no-ops) instead of creating an own property, so that key's
  // data would otherwise vanish from this JSON output with no error.
  const out: Record<string, unknown> = Object.create(null);
  for (const [k, val] of Object.entries(v)) {
    out[k] = bencodeToJson(val);
  }
  return out;
}

/** The inverse of bencodeToJson: turns a JSON value (already JSON.parse'd)
 * into the plain-JS-value shape bencode_vendor's encode() accepts. Throws
 * TorrentError('UNSUPPORTED_JSON_VALUE', ...) for null/undefined (bencode
 * has no null) or anything encode() itself doesn't know how to represent;
 * encode() separately rejects a non-integer number. */
export function jsonToBencodeValue(v: unknown, depth = 0): unknown {
  if (depth > MAX_DEPTH) {
    throw new TorrentError('TOO_DEEPLY_NESTED', `JSON value nesting exceeds ${MAX_DEPTH} levels`);
  }
  if (v === null || v === undefined) {
    throw new TorrentError('UNSUPPORTED_JSON_VALUE', 'null/undefined has no bencode representation');
  }
  if (typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean') {
    return v;
  }
  if (Array.isArray(v)) {
    return v.map((x) => jsonToBencodeValue(x, depth + 1));
  }
  if (typeof v === 'object') {
    const obj = v as Record<string, unknown>;
    const keys = Object.keys(obj);
    if (keys.length === 1 && keys[0] === '$bencode_bytes_base64') {
      const b64 = obj[keys[0]];
      if (typeof b64 !== 'string') {
        throw new TorrentError('UNSUPPORTED_JSON_VALUE', '$bencode_bytes_base64 value must be a string');
      }
      return Buffer.from(b64, 'base64');
    }
    // Object.create(null), NOT {} — same reason as bencodeToJson above:
    // `out['__proto__'] = ...` on a plain {} silently drops the entry
    // instead of storing it, which is exactly how a crafted
    // {"__proto__": {...}} JSON payload previously vanished from the
    // re-encoded bencode with no error (verified: it produced the bytes
    // for an empty dictionary, "de", and therefore SHA-1("de") as the
    // info-hash for an info dict whose visible fields were anything but
    // empty — a silently wrong, internally-inconsistent result).
    const out: Record<string, unknown> = Object.create(null);
    for (const [k, val] of Object.entries(obj)) {
      out[k] = jsonToBencodeValue(val, depth + 1);
    }
    return out;
  }
  throw new TorrentError('UNSUPPORTED_JSON_VALUE', `unsupported JSON value type: ${typeof v}`);
}

/** Flattens announce (single tracker) + announce-list (BEP 12, a list of
 * tracker tiers) into one deduplicated, order-preserving list: `announce`
 * first (if present), then every announce-list URL in tier order, skipping
 * any URL already seen. */
export function extractTrackers(top: { [key: string]: BencodeValue }): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  const push = (url: string) => {
    if (url && !seen.has(url)) {
      seen.add(url);
      out.push(url);
    }
  };
  push(asUtf8(top['announce']));
  const tiers = asArray(top['announce-list']);
  if (tiers) {
    for (const tier of tiers) {
      const tierUrls = asArray(tier);
      if (!tierUrls) continue;
      for (const u of tierUrls) {
        push(asUtf8(u));
      }
    }
  }
  return out;
}
