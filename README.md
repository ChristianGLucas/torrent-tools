# torrent-tools

Deterministic, offline parsing and inspection of BitTorrent `.torrent` metainfo files
([BEP 3](http://bittorrent.org/beps/bep_0003.html)) and bencode data generally, for the
[Axiom](https://axiomide.com) marketplace, published under the `christiangeorgelucas` handle.

The algorithmic core (bencode decode/encode) is a faithful TypeScript port of
[`bencode`](https://github.com/webtorrent/node-bencode) (MIT) — the standard pure-JS bencode
encoder/decoder, zero native dependencies. It's vendored rather than imported because `bencode`
(and its own dependency `uint8-util`) publish ESM-only, and this package's deploy build compiles
to CommonJS; see `nodes/bencode_vendor.ts` for the full rationale and provenance.

Every node is a pure, stateless transform: a `.torrent` file (or any bencode value) is always
supplied by the caller as bytes (base64 over the JSON/HTTP bridge). There is no network access, no
peers or trackers contacted, no filesystem access, and no reliance on wall-clock time or
randomness. Input is bounded (4 MB, matching the Axiom transport cap) and nesting depth is bounded
(200 levels) so a malformed or adversarial input always yields a structured error — never a crash.

## Nodes

| Node | What it does |
|---|---|
| `ParseTorrent` | Full normalized parse: name, trackers, comment/created-by/creation-date, encoding, private flag, piece length/count, total size, single/multi-file mode, file count, and the SHA-1 info-hash (hex + Base32) |
| `ComputeInfoHash` | The canonical SHA-1 info-hash — hex and RFC 4648 Base32 — computed by canonically re-bencoding the `info` dictionary (BEP 3 sorted keys) and hashing it |
| `ListFiles` | Every file's path and length, single- or multi-file mode, plus total size |
| `ExtractTrackers` | Every tracker URL (`announce` + flattened `announce-list`, deduplicated) |
| `GenerateMagnetLink` | A `magnet:?xt=urn:btih:...` URI (BEP 9) from the torrent's info-hash, name, and trackers |
| `ValidateTorrent` | Structural validation against BEP 3's minimum requirements, reporting every problem found |
| `DecodeBencode` | Decode an arbitrary bencode value (not necessarily a `.torrent`) to JSON |
| `EncodeBencode` | Encode a JSON value back into canonical bencode bytes — the inverse of `DecodeBencode` |

`ComputeInfoHash`'s correctness is verified against a real, published `.torrent` file
(WebTorrent's own Big Buck Bunny demo torrent) whose info-hash was independently computed —
with a from-scratch bencode decoder, not this package's own code — during authoring.

## License

MIT — see [LICENSE](./LICENSE). The vendored bencode algorithm (`nodes/bencode_vendor.ts`) is a
port of `bencode` (MIT, © 2010 Mark Schmale and contributors) and `uint8-util` (MIT) — see the
file header for full attribution.

Built for the Axiom marketplace.
