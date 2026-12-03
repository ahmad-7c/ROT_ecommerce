/**
 * Flash-style notices passed through the URL after a redirect. Only
 * whitelisted codes are rendered, and numbers are parsed, so the URL can't
 * inject text.
 */
const MESSAGES: Record<string, (n: number, skipped: number) => string> = {
  shipped: (n, s) => `${n} order(s) marked shipped.${s ? ` ${s} skipped (cancelled or not pending).` : ''}`,
  delivered: (n, s) => `${n} order(s) marked delivered.${s ? ` ${s} skipped (not shipped).` : ''}`,
  returned: (n, s) => `${n} order(s) marked returned; open orders from those customers were rescored.${s ? ` ${s} skipped (not shipped).` : ''}`,
  confirmed: () => 'Order marked confirmed.',
  cancelled: () => 'Order cancelled.',
  invalid_state: () => "That change isn't allowed in the order's current state.",
  none_selected: () => 'Select at least one order first.',
  added: () => 'Order added and scored. Send the confirmation link below.',
  bad_phone: () => 'Enter a Pakistani mobile number, e.g. 0300 1234567.',
  phone_fixed: () => 'Phone fixed. You can now send the confirmation link.',
  saved: () => 'Settings saved.',
};

const int = (v: unknown) => {
  const n = Number(Array.isArray(v) ? v[0] : v);
  return Number.isSafeInteger(n) && n >= 0 ? n : 0;
};

export function Notice({ sp }: { sp: Record<string, string | string[] | undefined> }) {
  const code = Array.isArray(sp.notice) ? sp.notice[0] : sp.notice;
  const fn = code ? MESSAGES[code] : undefined;
  if (!fn) return null;
  return (
    <p role="status" className="rounded-lg border bg-muted/50 px-3 py-2 text-sm">
      {fn(int(sp.n), int(sp.skipped))}
    </p>
  );
}
