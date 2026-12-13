/**
 * Decimal-safe multiplication of a 2-decimal price string by a positive integer
 * ticket count without floating-point rounding drift.
 */
export function calculateDecimalTotal(unitPrice: string, quantity: number): string {
  const trimmed = unitPrice.trim();
  const match = /^(\d+)(?:\.(\d{1,2}))?$/.exec(trimmed);
  if (!match || !Number.isInteger(quantity) || quantity < 0) {
    return '0.00';
  }

  const whole = Number(match[1] ?? '0');
  const fraction = (match[2] ?? '').padEnd(2, '0');
  const unitCents = whole * 100 + Number(fraction);
  const totalCents = unitCents * quantity;

  const totalWhole = Math.floor(totalCents / 100);
  const totalRemainder = String(totalCents % 100).padStart(2, '0');
  return `${totalWhole}.${totalRemainder}`;
}

export function formatDateTime(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) {
    return isoString;
  }

  return new Intl.DateTimeFormat(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short'
  }).format(date);
}

/**
 * Converts an ISO-8601 UTC timestamp to a local `datetime-local` input value (YYYY-MM-DDTHH:mm).
 */
export function isoToLocalDateTimeInput(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) {
    return '';
  }

  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours()
  )}:${pad(date.getMinutes())}`;
}

export function isEventStarted(startTimeIso: string): boolean {
  const startMs = new Date(startTimeIso).getTime();
  return Number.isNaN(startMs) || startMs <= Date.now();
}

export function isValidDecimalPriceInput(value: string): boolean {
  return /^\d+(\.\d{1,2})?$/.test(value.trim());
}
