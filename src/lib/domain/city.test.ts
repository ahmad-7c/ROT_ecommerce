import { describe, expect, it } from 'vitest';
import { isKnownCity, KNOWN_CITIES, normalizeCity } from './city';

describe('normalizeCity', () => {
  it('lowercases, trims, collapses spaces, strips trailing punctuation', () => {
    expect(normalizeCity('  Rahim   Yar  Khan. ')).toBe('rahim yar khan');
    expect(normalizeCity('LAHORE,')).toBe('lahore');
  });

  it.each([
    ['KHI', 'karachi'],
    ['lhr', 'lahore'],
    ['Isb', 'islamabad'],
    ['rwp', 'rawalpindi'],
    ['Pindi', 'rawalpindi'],
    ['fsd', 'faisalabad'],
    ['Lyallpur', 'faisalabad'],
    ['mux', 'multan'],
    ['pesh', 'peshawar'],
    ['Wah', 'wah cantt'],
    ['wah cantonment', 'wah cantt'],
  ])('resolves alias %s → %s', (raw, expected) => {
    expect(normalizeCity(raw)).toBe(expected);
  });

  it('returns null for empty input', () => {
    expect(normalizeCity('  ')).toBeNull();
    expect(normalizeCity('...')).toBeNull();
  });

  it('keeps unknown cities as-is (normalized)', () => {
    expect(normalizeCity('Timbuktu')).toBe('timbuktu');
  });
});

describe('isKnownCity', () => {
  it('knows at least 40 cities', () => expect(KNOWN_CITIES.size).toBeGreaterThanOrEqual(40));
  it('recognises known and rejects unknown/null', () => {
    expect(isKnownCity('karachi')).toBe(true);
    expect(isKnownCity('dera ismail khan')).toBe(true);
    expect(isKnownCity('timbuktu')).toBe(false);
    expect(isKnownCity(null)).toBe(false);
  });
});
