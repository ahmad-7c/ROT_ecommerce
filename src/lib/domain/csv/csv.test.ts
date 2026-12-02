import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parseOrderDate } from './dates';
import { csvCell, escapeFormula, toCsv, toNationalPk } from './export';
import { GENERIC_TEMPLATE_CSV } from './generic';
import { parseImportCsv } from './import';
import type { ParsedImport } from './types';

const sample = (name: string) => readFileSync(new URL(`../../../../samples/${name}`, import.meta.url), 'utf8');

function parsed(text: string): ParsedImport {
  const r = parseImportCsv(text);
  if (!r.ok) throw new Error(r.message);
  return r.data;
}

const HEADER = 'order_id,customer_name,phone,address,city,cod_amount,items,order_date\n';

describe('generic CSV', () => {
  it('parses the sample with the expected counts', () => {
    const d = parsed(sample('generic_orders.csv'));
    expect(d.format).toBe('generic');
    expect(d.totalOrders).toBe(28);
    expect(d.rejected).toBe(2);
    expect(d.candidates).toHaveLength(26);
    expect(d.duplicateInFile).toBe(0);
    expect(d.errors.map((e) => e.externalOrderId)).toEqual(['#1018', '#1019']);
    expect(d.errors[0]?.messages).toContain('cod_amount is required');
    expect(d.errors[1]?.messages).toContain('cod_amount cannot be negative');
    // invalid phones + landline are imported, not rejected
    expect(d.candidates.filter((c) => c.phoneE164 === null).map((c) => c.externalOrderId)).toEqual([
      '#1008',
      '#1009',
      '#1010',
      '#1011',
    ]);
  });

  it('parses amounts exactly', () => {
    const d = parsed(sample('generic_orders.csv'));
    const amount = (id: string) => d.candidates.find((c) => c.externalOrderId === id)?.codAmountPaisa;
    expect(amount('#1001')).toBe(249900); // "Rs 2,499"
    expect(amount('#1027')).toBe(289950); // 2899.50
    expect(amount('#1017')).toBe(4500000); // "Rs 45,000"
  });

  it('normalizes phone and city', () => {
    const d = parsed(sample('generic_orders.csv'));
    const c = d.candidates.find((x) => x.externalOrderId === '#1006');
    expect(c).toMatchObject({ phoneE164: '+923011234572', city: 'rwp', cityNormalized: 'rawalpindi' });
  });

  it('strips a UTF-8 BOM', () => {
    const d = parsed('﻿' + HEADER + '#1,Ayesha Khan,03001234567,"House 1, Street 2, Gulberg",Lahore,100,,\n');
    expect(d.candidates).toHaveLength(1);
    expect(d.candidates[0]?.externalOrderId).toBe('#1');
  });

  it('trims cells and matches headers case-insensitively', () => {
    const d = parsed(
      'Order_ID, Customer_Name ,PHONE,address,city,cod_amount\n  #7  , Ali Khan ,03001234567, House 1 Street 2 Gulberg ,Lahore, 2499.50 \n',
    );
    expect(d.candidates[0]).toMatchObject({ externalOrderId: '#7', customerName: 'Ali Khan', codAmountPaisa: 249950 });
  });

  it('rejects rows with missing required fields, with messages', () => {
    const d = parsed(HEADER + ',,,,,abc,,\n');
    expect(d.rejected).toBe(1);
    expect(d.errors[0]?.messages).toEqual(
      expect.arrayContaining([
        'order_id is required',
        'customer_name is required',
        'address is required',
        'city is required',
        'cod_amount must be a number like 2499 or "Rs 2,499.50"',
      ]),
    );
  });

  it('rejects bad dates', () => {
    const d = parsed(HEADER + '#1,Ayesha Khan,03001234567,"House 1, Street 2",Lahore,100,,31/02/2026\n');
    expect(d.errors[0]?.messages).toEqual(['order_date must be ISO 8601 (2026-12-02) or DD/MM/YYYY']);
  });

  it('counts within-file duplicates: first wins', () => {
    const row = (amt: number) => `#9,Ayesha Khan,03001234567,"House 1, Street 2",Lahore,${amt},,\n`;
    const d = parsed(HEADER + row(100) + row(200) + row(300));
    expect(d.candidates).toHaveLength(1);
    expect(d.candidates[0]?.codAmountPaisa).toBe(10000);
    expect(d.duplicateInFile).toBe(2);
  });

  it('the downloadable template is itself a valid import', () => {
    const d = parsed(GENERIC_TEMPLATE_CSV);
    expect(d.candidates).toHaveLength(1);
    expect(d.rejected).toBe(0);
  });
});

describe('file-level checks', () => {
  it('rejects empty files, unknown formats, oversize and too many orders', () => {
    expect(parseImportCsv('')).toMatchObject({ ok: false, error: 'EMPTY' });
    expect(parseImportCsv(HEADER)).toMatchObject({ ok: false, error: 'EMPTY' });
    expect(parseImportCsv('a,b,c\n1,2,3\n')).toMatchObject({ ok: false, error: 'UNKNOWN_FORMAT' });
    expect(parseImportCsv(HEADER, 5 * 1024 * 1024 + 1)).toMatchObject({ ok: false, error: 'TOO_LARGE' });
    const many = HEADER + Array.from({ length: 2001 }, (_, i) => `#${i},A Khan,03001234567,x,Lahore,1,,`).join('\n');
    expect(parseImportCsv(many)).toMatchObject({ ok: false, error: 'TOO_MANY_ORDERS' });
  });
});

describe('shopify CSV', () => {
  const d = parsed(sample('shopify_orders.csv'));
  const byId = (id: string) => d.candidates.find((c) => c.externalOrderId === id);

  it('auto-detects and counts orders, skipping non-COD', () => {
    expect(d.format).toBe('shopify');
    expect(d.totalOrders).toBe(12);
    expect(d.skippedNonCod).toBe(2);
    expect(d.candidates).toHaveLength(10);
    expect(d.rejected).toBe(0);
    expect(byId('#2004')).toBeUndefined();
    expect(byId('#2009')).toBeUndefined();
  });

  it('groups multi-line-item orders', () => {
    expect(byId('#2001')?.itemsSummary).toBe('Lawn Suit 3pc ×1, Dupatta ×2, Clutch ×1');
    expect(byId('#2010')?.itemsSummary).toBe('Smart Watch ×1, Watch Strap ×2');
    expect(byId('#2001')?.codAmountPaisa).toBe(450000);
  });

  it('phone fallback order: Shipping Phone → Phone → Billing Phone', () => {
    expect(byId('#2001')?.phoneE164).toBe('+923001234567'); // shipping
    expect(byId('#2003')?.phoneE164).toBe('+923331234569'); // Phone column
    expect(byId('#2006')?.phoneE164).toBe('+923011234572'); // billing
  });

  it('joins address1 and address2', () => {
    expect(byId('#2002')?.address).toBe('Flat 4B Block 7, Clifton Block 2');
    expect(byId('#2003')?.address).toBe('H# 45, Sector G-9/2');
  });

  it('parses Created at with its offset', () => {
    expect(byId('#2001')?.orderPlacedAt?.toISOString()).toBe('2026-12-01T09:23:45.000Z');
  });

  it('falls back to Financial Status = pending when Payment Method is absent', () => {
    const csv =
      'Name,Financial Status,Total,Lineitem name,Lineitem quantity,Shipping Name,Shipping Address1,Shipping City,Shipping Phone\n' +
      '#1,pending,100,Mug,1,Ali Khan,"House 1, Street 2",Lahore,03001234567\n' +
      '#2,paid,100,Mug,1,Ali Khan,"House 1, Street 2",Lahore,03001234567\n';
    const r = parsed(csv);
    expect(r.candidates.map((c) => c.externalOrderId)).toEqual(['#1']);
    expect(r.skippedNonCod).toBe(1);
  });

  it('uses Billing Name when Shipping Name is empty, and rejects rows without Name', () => {
    const csv =
      'Name,Financial Status,Total,Lineitem name,Lineitem quantity,Billing Name,Shipping Name,Shipping Address1,Shipping City\n' +
      '#1,pending,100,Mug,,Sara Ali,,"House 1, Street 2",Lahore\n' +
      ',pending,100,Mug,1,X,X,y,Lahore\n';
    const r = parsed(csv);
    expect(r.candidates[0]).toMatchObject({ customerName: 'Sara Ali', itemsSummary: 'Mug ×1', phoneE164: null });
    expect(r.rejected).toBe(1);
  });
});

describe('dates', () => {
  it.each([
    ['', null],
    ['02/12/2026', '2026-12-01T19:00:00.000Z'], // midnight PKT
    ['2026-12-02', '2026-12-01T19:00:00.000Z'],
    ['2026-12-02T10:00', '2026-12-02T05:00:00.000Z'],
    ['2026-12-02T10:00:00Z', '2026-12-02T10:00:00.000Z'],
    ['2026-12-02T10:00:00.123Z', '2026-12-02T10:00:00.000Z'],
    ['2026-12-02 10:00:00 -0100', '2026-12-02T11:00:00.000Z'],
  ])('%j → %s', (raw, iso) => {
    const r = parseOrderDate(raw);
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.date?.toISOString() ?? null).toBe(iso);
  });

  it.each(['12/31/2026', '2026-13-01', '2026-12-02T25:00', 'yesterday', '2026-12-02T10:00+5'])('rejects %j', (raw) => {
    expect(parseOrderDate(raw).ok).toBe(false);
  });
});

describe('export', () => {
  it.each([
    ['=HYPERLINK("x")', `'=HYPERLINK("x")`],
    ['+92300', `'+92300`],
    ['-5', `'-5`],
    ['@SUM(A1)', `'@SUM(A1)`],
    ['\tcmd', `'\tcmd`],
    ['\rcmd', `'\rcmd`],
    ['normal', 'normal'],
    ['a=b', 'a=b'],
  ])('escapeFormula(%j)', (input, out) => {
    expect(escapeFormula(input)).toBe(out);
  });

  it('quotes cells with commas, quotes and newlines after escaping', () => {
    expect(csvCell('House 1, Street 2')).toBe('"House 1, Street 2"');
    expect(csvCell('say "hi"')).toBe('"say ""hi"""');
    expect(csvCell('=1,2')).toBe(`"'=1,2"`);
    expect(csvCell(null)).toBe('');
    expect(csvCell(2499)).toBe('2499');
  });

  it('builds a CSV document', () => {
    expect(toCsv(['a', 'b'], [['1', '=x']])).toBe("a,b\r\n1,'=x\r\n");
  });

  it('formats phones nationally', () => {
    expect(toNationalPk('+923001234567')).toBe('03001234567');
    expect(toNationalPk('garbage')).toBe('garbage');
  });
});
