import { MagnetLinkInput } from '../gen/messages_pb';
import { generateMagnetLink } from './generate_magnet_link';
import { ctx, BBB_TORRENT_B64, BBB_ORACLE, MALFORMED_B64 } from './testkit';

function magnetInput(b64: string, maxTrackers = 0): MagnetLinkInput {
  const m = new MagnetLinkInput();
  m.setData(Buffer.from(b64, 'base64'));
  m.setMaxTrackers(maxTrackers);
  return m;
}

describe('GenerateMagnetLink', () => {
  it('builds a magnet URI with the correct info-hash, name, and every tracker', () => {
    const result = generateMagnetLink(ctx, magnetInput(BBB_TORRENT_B64));
    expect(result.getError()).toBe('');
    expect(result.getInfoHashHex()).toBe(BBB_ORACLE.infoHashHex);
    const uri = result.getUri();
    expect(uri.startsWith('magnet:?')).toBe(true);
    expect(uri).toContain(`xt=urn:btih:${BBB_ORACLE.infoHashHex}`);
    expect(uri).toContain(`dn=${encodeURIComponent(BBB_ORACLE.name)}`);
    for (const tracker of BBB_ORACLE.announceListFlattened) {
      expect(uri).toContain(`tr=${encodeURIComponent(tracker)}`);
    }
    // Exactly one tr= per tracker (no duplication of the primary announce).
    const trCount = (uri.match(/tr=/g) || []).length;
    expect(trCount).toBe(BBB_ORACLE.announceListFlattened.length);
  });

  it('caps the number of embedded trackers when max_trackers is set', () => {
    const result = generateMagnetLink(ctx, magnetInput(BBB_TORRENT_B64, 2));
    expect(result.getError()).toBe('');
    const trCount = (result.getUri().match(/tr=/g) || []).length;
    expect(trCount).toBe(2);
  });

  it('is a valid, parseable URI (query params decode back to the expected values)', () => {
    const result = generateMagnetLink(ctx, magnetInput(BBB_TORRENT_B64));
    const query = result.getUri().slice('magnet:?'.length);
    const params = new URLSearchParams(query);
    expect(params.get('xt')).toBe(`urn:btih:${BBB_ORACLE.infoHashHex}`);
    expect(params.get('dn')).toBe(BBB_ORACLE.name);
  });

  it('returns a structured error for malformed input, never a crash', () => {
    const result = generateMagnetLink(ctx, magnetInput(MALFORMED_B64));
    expect(result.getError()).toContain('NOT_BENCODE');
    expect(result.getUri()).toBe('');
  });
});
