export type ReferenceType = 'LD' | 'CU' | 'SUP' | 'QT' | 'BK' | 'INV' | 'PAY';

export const REFERENCE_PREFIXES: Record<ReferenceType, string> = {
  LD: 'TN-LD-',
  CU: 'TN-CU-',
  SUP: 'TN-SUP-',
  QT: 'TN-QT-',
  BK: 'TN-BK-',
  INV: 'TN-INV-',
  PAY: 'TN-PAY-',
};

// 32-character unambiguous uppercase alphanumeric charset (numbers 2-9, letters A-Z excluding easily confused chars)
const CHARSET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';

/**
 * Generates an auto-generated, collision-resistant reference code.
 * Format: TN-{TYPE}-{6 uppercase alphanumeric characters}
 * Examples:
 * - Leads: TN-LD-K7M42P
 * - Customers: TN-CU-R8X53N
 * - Suppliers: TN-SUP-M6K92A
 * - Quotations: TN-QT-F4N82K
 * - Bookings: TN-BK-P4T92A
 * - Invoices: TN-INV-X7K43M
 * - Payments: TN-PAY-H8R52T
 */
export function generateReferenceCode(type: ReferenceType): string {
  const bytes = new Uint8Array(6);
  if (typeof globalThis !== 'undefined' && globalThis.crypto?.getRandomValues) {
    globalThis.crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < 6; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += CHARSET[bytes[i] % CHARSET.length];
  }
  return `${REFERENCE_PREFIXES[type]}${code}`;
}

export function isReferenceCode(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  return /^TN-(LD|CU|SUP|QT|BK|INV|PAY)-[23456789ABCDEFGHJKLMNPQRSTUVWXYZ0-9A-F]{6}$/i.test(
    value.trim(),
  );
}

export function formatEntityReference(
  type: ReferenceType,
  code: string | null | undefined,
  fallbackId?: string | number | null,
): string {
  if (code && typeof code === 'string' && code.trim().length > 0) {
    return code.trim();
  }
  if (fallbackId !== undefined && fallbackId !== null && String(fallbackId).trim().length > 0) {
    return `${REFERENCE_PREFIXES[type]}${String(fallbackId).padStart(6, '0')}`;
  }
  return `${REFERENCE_PREFIXES[type]}—`;
}
