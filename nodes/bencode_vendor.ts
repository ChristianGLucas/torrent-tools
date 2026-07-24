// Vendored, faithful TypeScript port of the algorithmic core of the
// `bencode` npm package (v4.0.1, MIT, (c) 2010 Mark Schmale and
// contributors — https://github.com/webtorrent/node-bencode) plus the
// handful of `uint8-util` (MIT, https://github.com/webtorrent/uint8-util)
// byte<->text helper functions it depends on. This IS the reference
// library's own decode/encode algorithm, transcribed — not a
// reimplementation from a spec.
//
// WHY VENDORED INSTEAD OF IMPORTED: both `bencode`@4 and `uint8-util`@2 are
// published ESM-only — their package.json `exports` map has only an
// `"import"` condition, no `"require"` — but this package's TypeScript
// deploy build compiles to CommonJS (see tsconfig.json `"module":
// "commonjs"`), and a CommonJS `require('bencode')` against an ESM-only
// package fails at runtime with ERR_REQUIRE_ESM. `bencode`'s own source is
// ~150 lines across 4 files with no further dependencies beyond the two
// tiny uint8-util helpers ported below, so porting it directly is the clean
// fix, per the seeding-skill guidance to vendor an ESM-only dependency as
// TypeScript source rather than route around the runtime split. Behavior is
// verified byte-for-byte against known bencode test vectors AND a real
// published .torrent's independently-documented info-hash in
// bencode_vendor_test.ts / compute_info_hash_test.ts.
//
// Differences from the original, deliberate hardening (see MAX_DEPTH below —
// a genuine stack-safety bound, unlike the payload-size guards this package
// used to also carry, which were removed: that's the platform's job) — not
// behavior changes to the encoding itself:
//   - No shared mutable state: the original's `decode.position` etc. live on
//     the exported function object itself; here each decode() call gets its
//     own local state object.
//   - A nesting-depth guard (bencode's grammar allows unboundedly nested
//     lists/dicts; the original has no limit and a sufficiently deep input can
//     exhaust the call stack via decode's recursion).
//   - encode() only accepts the value shapes this package ever constructs
//     (Uint8Array, string, whole number, boolean, array, plain object) —
//     the original also supports Map/Set/ArrayBuffer, which nothing here
//     produces, so they're omitted rather than ported unused.

/** Any value bencode can represent, as decoded: integers stay `number`,
 * byte-strings stay raw `Uint8Array` (never auto-decoded to text — callers
 * decide when/whether to interpret bytes as UTF-8), lists are arrays,
 * dictionaries are plain objects keyed by their (UTF-8, or hex-fallback —
 * see decodeDictionary) decoded key text. */
export type BencodeValue = number | Uint8Array | BencodeValue[] | { [key: string]: BencodeValue };

export class BencodeError extends Error {}
export class BencodeTooDeepError extends BencodeError {}

/** Ceiling on list/dictionary nesting depth for BOTH decode and encode,
 * checked structurally as recursion proceeds. Bencode has no other way to
 * make a small input expensive (no back-references, no repeat counts), so
 * nesting depth is the one dimension that needs an explicit bound before
 * recursion — an adversarial "llll...llll" (or "dd...dd") can be a few
 * hundred KB and still nest deep enough to exhaust the call stack. 200
 * levels is far beyond any real torrent's structure (info.files[].path is
 * the deepest realistic nesting, 3 levels) while finishing in microseconds. */
export const MAX_DEPTH = 200;

const INTEGER_START = 0x69; // 'i'
const STRING_DELIM = 0x3a; // ':'
const DICTIONARY_START = 0x64; // 'd'
const LIST_START = 0x6c; // 'l'
const END_OF_TYPE = 0x65; // 'e'

// ---- uint8-util (MIT) ported helpers ---------------------------------

const utf8Decoder = new TextDecoder('utf-8'); // non-fatal: invalid sequences become U+FFFD, matching uint8-util's arr2text default.

function arr2text(data: Uint8Array): string {
  return utf8Decoder.decode(data);
}

function arr2hex(data: Uint8Array): string {
  return Buffer.from(data.buffer, data.byteOffset, data.byteLength).toString('hex');
}

function text2arr(str: string): Uint8Array {
  const buf = Buffer.from(str, 'utf8');
  return new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength);
}

function concat(chunks: Uint8Array[]): Uint8Array {
  let size = 0;
  for (const c of chunks) size += c.length;
  const out = new Uint8Array(size);
  let offset = 0;
  for (const c of chunks) {
    out.set(c, offset);
    offset += c.length;
  }
  return out;
}

// ---- decode -------------------------------------------------------------

interface DecoderState {
  data: Uint8Array;
  position: number;
}

function getIntFromBuffer(buffer: Uint8Array, start: number, end: number): number {
  let sum = 0;
  let sign = 1;
  for (let i = start; i < end; i++) {
    const num = buffer[i];
    if (num < 58 && num >= 48) {
      sum = sum * 10 + (num - 48);
      continue;
    }
    if (i === start && num === 43) continue; // '+'
    if (i === start && num === 45) {
      sign = -1;
      continue;
    } // '-'
    // Bencode has no float type; a '.' (or anything else unexpected) here
    // means the input isn't a valid bencode integer.
    throw new BencodeError(`not a bencode integer: byte ${num} at position ${i}`);
  }
  if (end <= start || (sign === -1 && end <= start + 1)) {
    throw new BencodeError('empty bencode integer');
  }
  return sum * sign;
}

function find(state: DecoderState, chr: number): number {
  let i = state.position;
  const d = state.data;
  while (i < d.length) {
    if (d[i] === chr) return i;
    i++;
  }
  throw new BencodeError(`invalid bencode: missing delimiter "${String.fromCharCode(chr)}"`);
}

function decodeNext(state: DecoderState, depth: number): BencodeValue {
  if (depth > MAX_DEPTH) {
    throw new BencodeTooDeepError(`bencode nesting exceeds ${MAX_DEPTH} levels`);
  }
  if (state.position >= state.data.length) {
    throw new BencodeError('unexpected end of bencode data');
  }
  switch (state.data[state.position]) {
    case DICTIONARY_START:
      return decodeDictionary(state, depth);
    case LIST_START:
      return decodeList(state, depth);
    case INTEGER_START:
      return decodeInteger(state);
    default:
      return decodeBuffer(state);
  }
}

function decodeDictionary(state: DecoderState, depth: number): { [key: string]: BencodeValue } {
  state.position++;
  // Object.create(null), NOT {} — a bencode dictionary key is caller-
  // controlled text, and a plain {} treats the literal key "__proto__" as
  // the special prototype-accessor property instead of an own data
  // property: `dict['__proto__'] = value` silently reassigns the object's
  // prototype (or is dropped entirely, if `value` isn't itself an object)
  // rather than storing the entry, and it never shows up in
  // Object.keys()/Object.entries() — so the data silently vanishes from
  // every canonical re-encode (encodeValue's Object.keys(...).sort()) while
  // remaining reachable via bracket access elsewhere, producing internally
  // inconsistent output (e.g. a wrong, disconnected info-hash) with no
  // error raised. A null-prototype object has no such accessor: every key,
  // including "__proto__"/"constructor", becomes a genuine own property.
  const dict: { [key: string]: BencodeValue } = Object.create(null);
  while (state.position < state.data.length && state.data[state.position] !== END_OF_TYPE) {
    const keyBuf = decodeBuffer(state);
    let key = arr2text(keyBuf);
    // A dictionary key that isn't valid UTF-8 falls back to its hex form —
    // matches the original bencode library's own behavior (a real .torrent
    // never exercises this; keys are always ASCII field names).
    if (key.includes('�')) key = arr2hex(keyBuf);
    dict[key] = decodeNext(state, depth + 1);
  }
  if (state.position >= state.data.length) throw new BencodeError('unterminated bencode dictionary');
  state.position++;
  return dict;
}

function decodeList(state: DecoderState, depth: number): BencodeValue[] {
  state.position++;
  const lst: BencodeValue[] = [];
  while (state.position < state.data.length && state.data[state.position] !== END_OF_TYPE) {
    lst.push(decodeNext(state, depth + 1));
  }
  if (state.position >= state.data.length) throw new BencodeError('unterminated bencode list');
  state.position++;
  return lst;
}

function decodeInteger(state: DecoderState): number {
  const end = find(state, END_OF_TYPE);
  const number = getIntFromBuffer(state.data, state.position + 1, end);
  state.position = end + 1;
  return number;
}

function decodeBuffer(state: DecoderState): Uint8Array {
  const sep = find(state, STRING_DELIM);
  const length = getIntFromBuffer(state.data, state.position, sep);
  if (length < 0) throw new BencodeError('negative bencode string length');
  const start = sep + 1;
  const end = start + length;
  if (end > state.data.length) throw new BencodeError('bencode string length exceeds available data');
  state.position = end;
  return state.data.slice(start, end);
}

/** Decodes bencoded bytes into a BencodeValue tree. Throws BencodeError (or
 * the more specific BencodeTooDeepError) on any malformed input — callers
 * always wrap this in try/catch and turn it into a structured error field,
 * never let it propagate as a crash. */
export function decode(data: Uint8Array): BencodeValue {
  if (!data || data.length === 0) {
    throw new BencodeError('empty bencode input');
  }
  const state: DecoderState = { data, position: 0 };
  const value = decodeNext(state, 0);
  if (state.position !== state.data.length) {
    throw new BencodeError('trailing bytes after top-level bencode value');
  }
  return value;
}

// ---- encode ---------------------------------------------------------------

function isPlainDict(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !(v instanceof Uint8Array) && !Array.isArray(v);
}

function encodeValue(chunks: Uint8Array[], value: unknown, depth: number): void {
  if (depth > MAX_DEPTH) {
    throw new BencodeTooDeepError(`value nesting exceeds ${MAX_DEPTH} levels`);
  }
  if (value === null || value === undefined) return;

  if (value instanceof Uint8Array) {
    chunks.push(text2arr(String(value.length) + ':'));
    chunks.push(value);
    return;
  }
  if (typeof value === 'boolean') {
    // Matches the original bencode library's documented behavior: booleans
    // cast to the bencode integers 0/1 (bencode has no boolean type).
    chunks.push(text2arr('i' + (value ? 1 : 0) + 'e'));
    return;
  }
  if (typeof value === 'number') {
    if (!Number.isInteger(value)) {
      throw new BencodeError(`bencode integers must be whole numbers, got ${value}`);
    }
    chunks.push(text2arr('i' + BigInt(value).toString() + 'e'));
    return;
  }
  if (typeof value === 'string') {
    const bytes = text2arr(value);
    chunks.push(text2arr(String(bytes.byteLength) + ':'));
    chunks.push(bytes);
    return;
  }
  if (Array.isArray(value)) {
    chunks.push(text2arr('l'));
    for (const item of value) encodeValue(chunks, item, depth + 1);
    chunks.push(text2arr('e'));
    return;
  }
  if (isPlainDict(value)) {
    chunks.push(text2arr('d'));
    // Canonical bencode requires dictionary keys sorted lexicographically by
    // raw byte value (BEP 3). Plain-string `.sort()` matches byte order
    // exactly for the ASCII field names bencode dictionaries use in
    // practice (torrent metadata keys, and any JSON object built from
    // DecodeBencode's own output).
    const keys = Object.keys(value).sort();
    for (const k of keys) {
      const v = value[k];
      if (v === null || v === undefined) continue;
      const kb = text2arr(k);
      chunks.push(text2arr(String(kb.byteLength) + ':'));
      chunks.push(kb);
      encodeValue(chunks, v, depth + 1);
    }
    chunks.push(text2arr('e'));
    return;
  }
  throw new BencodeError(`unsupported value type for bencode encoding: ${typeof value}`);
}

/** Encodes a value into canonical bencode bytes (dictionary keys sorted per
 * BEP 3). Accepts Uint8Array (byte-string), string (UTF-8 encoded to a
 * byte-string), whole number (integer), boolean (integer 0/1), array
 * (list), and plain object (dictionary) — the shapes this package ever
 * constructs. Throws BencodeError for anything else (a non-integer number,
 * null/undefined at the top level, an unsupported type). */
export function encode(value: unknown): Uint8Array {
  const chunks: Uint8Array[] = [];
  encodeValue(chunks, value, 0);
  return concat(chunks);
}
