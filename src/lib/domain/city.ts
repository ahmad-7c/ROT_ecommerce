/**
 * City normalization (SPEC §7.4). Unknown cities are never rejected;
 * they only add the UNKNOWN_CITY risk signal.
 */

const ALIASES: Readonly<Record<string, string>> = {
  khi: 'karachi',
  lhr: 'lahore',
  isb: 'islamabad',
  rwp: 'rawalpindi',
  pindi: 'rawalpindi',
  fsd: 'faisalabad',
  lyallpur: 'faisalabad',
  mux: 'multan',
  pesh: 'peshawar',
  wah: 'wah cantt',
  'wah cantonment': 'wah cantt',
};

export const KNOWN_CITIES: ReadonlySet<string> = new Set([
  'karachi', 'lahore', 'faisalabad', 'rawalpindi', 'gujranwala', 'peshawar', 'multan',
  'hyderabad', 'islamabad', 'quetta', 'bahawalpur', 'sargodha', 'sialkot', 'sukkur',
  'larkana', 'sheikhupura', 'rahim yar khan', 'jhang', 'dera ghazi khan', 'gujrat',
  'sahiwal', 'wah cantt', 'mardan', 'kasur', 'okara', 'mingora', 'nawabshah', 'chiniot',
  'kotri', 'kamoke', 'hafizabad', 'sadiqabad', 'mirpur khas', 'burewala', 'kohat',
  'khanewal', 'dera ismail khan', 'turbat', 'muzaffargarh', 'abbottabad',
  'mandi bahauddin', 'jhelum', 'attock', 'chakwal', 'mirpur', 'muzaffarabad', 'gilgit',
]);

/** Lowercase, trim, collapse whitespace, strip trailing punctuation, resolve aliases. */
export function normalizeCity(raw: string): string | null {
  const cleaned = raw
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/[\s.,;:!?\-]+$/, '')
    .trim();
  if (cleaned === '') return null;
  return ALIASES[cleaned] ?? cleaned;
}

export function isKnownCity(normalized: string | null): boolean {
  return normalized !== null && KNOWN_CITIES.has(normalized);
}
