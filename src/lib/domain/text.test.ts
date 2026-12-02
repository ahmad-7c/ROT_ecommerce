import { describe, expect, it } from 'vitest';
import { parseCancelReason, sanitizeNote } from './text';

describe('sanitizeNote', () => {
  it('trims, strips control chars and collapses whitespace', () => {
    expect(sanitizeNote('  Near\u0000 the\tgreen\r\n gate ‮ ')).toBe('Near the green gate');
  });
  it('caps at 200 characters (by code point)', () => {
    expect(sanitizeNote('😀'.repeat(250))).toHaveLength(400); // 200 emoji × 2 UTF-16 units
    expect(Array.from(sanitizeNote('x'.repeat(300)) ?? '')).toHaveLength(200);
  });
  it('returns null for empty or non-string input', () => {
    expect(sanitizeNote('   ')).toBeNull();
    expect(sanitizeNote(undefined)).toBeNull();
    expect(sanitizeNote(42)).toBeNull();
  });
});

describe('parseCancelReason', () => {
  it('accepts known codes only', () => {
    expect(parseCancelReason('found_cheaper')).toBe('found_cheaper');
    expect(parseCancelReason('drop table')).toBeNull();
    expect(parseCancelReason(null)).toBeNull();
  });
});
