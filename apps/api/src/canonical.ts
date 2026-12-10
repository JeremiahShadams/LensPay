/**
 * Canonical JSON serialization for signed payment request payloads.
 *
 * A simplified RFC 8785 (JSON Canonicalization Scheme) subset sufficient for
 * LensPay's signed payment request. Keys are sorted recursively; strings are
 * UTF-8 encoded; numbers are serialized as integers when whole, otherwise with
 * minimal decimal representation. Amounts are always decimal strings, never
 * JavaScript numbers, to avoid precision loss.
 *
 * This is deterministic: the same logical value always produces the same bytes,
 * which is required for signature stability.
 */

export function canonicalize(value: unknown): string {
  return serialize(value);
}

function serialize(value: unknown): string {
  if (value === null) return 'null';
  if (value === undefined) throw new Error('undefined is not valid in canonical JSON');
  if (typeof value === 'boolean') return value ? 'true' : 'false';
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) throw new Error('NaN/Infinity are not valid in canonical JSON');
    return Number.isInteger(value) ? String(value) : value.toString();
  }
  if (typeof value === 'string') return quoteString(value);
  if (Array.isArray(value)) {
    return '[' + value.map(serialize).join(',') + ']';
  }
  if (typeof value === 'object') {
    const keys = Object.keys(value).sort();
    return '{' + keys.map((k) => quoteString(k) + ':' + serialize((value as Record<string, unknown>)[k])).join(',') + '}';
  }
  throw new Error(`Unsupported type in canonical JSON: ${typeof value}`);
}

function quoteString(s: string): string {
  let out = '"';
  for (let i = 0; i < s.length; i++) {
    const ch = s.charCodeAt(i);
    if (ch === 0x22) out += '\\"';        // quote
    else if (ch === 0x5c) out += '\\\\';  // backslash
    else if (ch === 0x08) out += '\\b';
    else if (ch === 0x0c) out += '\\f';
    else if (ch === 0x0a) out += '\\n';
    else if (ch === 0x0d) out += '\\r';
    else if (ch === 0x09) out += '\\t';
    else if (ch < 0x20) out += '\\u' + ch.toString(16).padStart(4, '0');
    else out += s[i];
  }
  out += '"';
  return out;
}

export function canonicalBytes(value: unknown): Uint8Array {
  return new TextEncoder().encode(canonicalize(value));
}
