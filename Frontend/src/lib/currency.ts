/**
 * Formats integer paise to INR string using Indian numbering (e.g., ₹1,25,000).
 * Avoids floating-point arithmetic on totals by splitting integer paise directly.
 */
export function formatPaise(paise: number): string {
  const safe = Number.isFinite(paise) ? Math.trunc(paise) : 0;
  const negative = safe < 0;
  const abs = Math.abs(safe);
  const rupeesPart = Math.floor(abs / 100);
  const paisePart = abs % 100;

  const formattedRupees = new Intl.NumberFormat('en-IN').format(rupeesPart);
  const suffix =
    paisePart === 0 ? '' : `.${String(paisePart).padStart(2, '0')}`;

  return `${negative ? '-' : ''}₹${formattedRupees}${suffix}`;
}

/**
 * Parses a decimal rupee string (e.g. "450000" or "1250.50") into exact integer paise
 * without floating-point multiplication errors.
 */
export function rupeesToPaise(input: string): number | null {
  const trimmed = input.trim().replace(/,/g, '');
  if (!trimmed || !/^\d+(\.\d{1,2})?$/.test(trimmed)) {
    return null;
  }

  const [whole, frac = ''] = trimmed.split('.');
  const paddedFrac = frac.padEnd(2, '0');
  const paise = Number(whole) * 100 + Number(paddedFrac);

  if (!Number.isSafeInteger(paise)) {
    return null;
  }

  return paise;
}

/**
 * Converts integer paise to a plain numeric string for form inputs.
 */
export function paiseToRupeesInput(paise: number): string {
  const safe = Math.trunc(paise);
  const rupees = Math.floor(safe / 100);
  const rem = safe % 100;
  if (rem === 0) return String(rupees);
  return `${rupees}.${String(rem).padStart(2, '0')}`;
}

export function formatDate(dateStr?: string | null): string {
  if (!dateStr) return '—';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function toDateInputValue(dateStr?: string | null): string {
  if (!dateStr) return new Date().toISOString().slice(0, 10);
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return new Date().toISOString().slice(0, 10);
  return d.toISOString().slice(0, 10);
}
