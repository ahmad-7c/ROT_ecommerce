/** Shared types for CSV import parsing (SPEC §9). */

export type ImportFormat = 'shopify' | 'generic';

export type ImportRowError = { row: number; externalOrderId?: string; messages: string[] };

/** A validated order ready for duplicate checks and scoring. */
export type CandidateOrder = {
  /** 1-based CSV line of the (first) row; the header is line 1. */
  row: number;
  externalOrderId: string;
  customerName: string;
  phoneRaw: string;
  phoneE164: string | null;
  address: string;
  city: string;
  cityNormalized: string | null;
  codAmountPaisa: number;
  itemsSummary: string;
  orderPlacedAt: Date | null;
};

export type ParsedImport = {
  format: ImportFormat;
  /** Orders found in the file (generic: data rows; Shopify: grouped orders, incl. non-COD). */
  totalOrders: number;
  /** Unique by externalOrderId; first occurrence wins. */
  candidates: CandidateOrder[];
  /** Later rows repeating an order id already seen in this file. */
  duplicateInFile: number;
  skippedNonCod: number;
  rejected: number;
  /** Capped at MAX_ERRORS. */
  errors: ImportRowError[];
};

export type ParseImportResult =
  | { ok: true; data: ParsedImport }
  | { ok: false; error: 'EMPTY' | 'TOO_LARGE' | 'TOO_MANY_ORDERS' | 'UNKNOWN_FORMAT' | 'MALFORMED'; message: string };

export const MAX_FILE_BYTES = 5 * 1024 * 1024;
export const MAX_ORDERS = 2000;
export const MAX_ERRORS = 500;
