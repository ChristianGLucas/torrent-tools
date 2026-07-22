import { TorrentFile, ValidationResult } from '../gen/messages_pb';
import { AxiomContext } from '../gen/axiomContext';
import { BencodeValue, decode } from './bencode_vendor';
import { checkSize, asDict, asBytes, asArray, TorrentError, errorToken } from './lib';

/**
 * Validate a .torrent file's structure against BEP 3's minimum
 * requirements (decodes as bencode; has a top-level info dict with name,
 * piece length, pieces, and exactly one of length/files) and report every
 * problem found, not just the first.
 *
 * @param ax - Platform context: ax.log for logging, ax.secrets for secrets.
 */
export function validateTorrent(ax: AxiomContext, input: TorrentFile): ValidationResult {
  const out = new ValidationResult();
  const data = input.getData_asU8();

  let top: BencodeValue;
  try {
    checkSize(data, 'data');
    if (!data || data.length === 0) {
      throw new TorrentError('NOT_BENCODE', 'data is empty');
    }
    top = decode(data);
  } catch (e) {
    // A decode failure is a stronger failure than a structural "issue" —
    // there was no structure to even check.
    out.setValid(false);
    out.setError(errorToken(e));
    return out;
  }

  const issues: string[] = [];
  const topDict = asDict(top);
  if (!topDict) {
    issues.push('top-level bencode value is not a dictionary');
    out.setValid(false);
    out.setIssuesList(issues);
    return out;
  }

  const info = asDict(topDict['info']);
  if (!info) {
    issues.push('missing top-level "info" dictionary');
    out.setValid(false);
    out.setIssuesList(issues);
    return out;
  }

  if (typeof info['piece length'] !== 'number' || (info['piece length'] as number) <= 0) {
    issues.push('info."piece length" must be a positive integer');
  }

  const pieces = asBytes(info['pieces']);
  if (!pieces) {
    issues.push('info."pieces" is missing or not a byte string');
  } else if (pieces.length % 20 !== 0) {
    issues.push(`info."pieces" length (${pieces.length}) is not a multiple of 20`);
  }

  const nameBytes = asBytes(info['name']);
  if (!nameBytes || nameBytes.length === 0) {
    issues.push('info."name" is missing, empty, or not a byte string');
  }

  const hasFiles = Array.isArray(info['files']);
  const hasLength = typeof info['length'] === 'number';
  if (hasFiles && hasLength) {
    issues.push('info has both "length" and "files" — exactly one is required');
  } else if (!hasFiles && !hasLength) {
    issues.push('info has neither "length" nor "files" — exactly one is required');
  } else if (hasFiles) {
    const files = info['files'] as BencodeValue[];
    if (files.length === 0) {
      issues.push('info."files" is present but empty');
    }
    files.forEach((f, i) => {
      const fd = asDict(f);
      if (!fd) {
        issues.push(`info.files[${i}] is not a dictionary`);
        return;
      }
      if (typeof fd['length'] !== 'number' || (fd['length'] as number) < 0) {
        issues.push(`info.files[${i}]."length" must be a non-negative integer`);
      }
      const path = asArray(fd['path']);
      if (!path || path.length === 0) {
        issues.push(`info.files[${i}]."path" is missing or empty`);
      }
    });
  } else if (hasLength && (info['length'] as number) < 0) {
    issues.push('info."length" must be non-negative');
  }

  out.setValid(issues.length === 0);
  out.setIssuesList(issues);
  return out;
}
