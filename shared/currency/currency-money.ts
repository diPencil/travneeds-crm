import { decimalToMinor, minorToDecimal } from '../finance/money.js';

export function parseRateMultiplier(rate: string): bigint {
  if (!/^(0|[1-9]\d{0,11})(\.\d{1,8})?$/.test(rate)) throw new Error('Invalid exchange rate');
  const [whole, fraction = ''] = rate.split('.');
  const multiplier = BigInt(whole) * 100000000n + BigInt(fraction.padEnd(8, '0'));
  if (multiplier <= 0n) throw new Error('Invalid exchange rate');
  return multiplier;
}

export function formatRateMultiplier(multiplier: bigint): string {
  const whole = multiplier / 100000000n;
  const frac = multiplier % 100000000n;
  return `${whole}.${frac.toString().padStart(8, '0')}`;
}

export function convertCurrencyAmount(amount: string, rate: string): string {
  const multiplier = parseRateMultiplier(rate);
  const minor = decimalToMinor(amount);
  if (minor < 0n) throw new Error('Invalid conversion amount');
  const converted = (minor * multiplier + 50000000n) / 100000000n;
  if (converted > 999999999999999999n) throw new Error('Conversion amount exceeds limit');
  return minorToDecimal(converted);
}

export function invertCurrencyRate(rate: string): string {
  const m = parseRateMultiplier(rate);
  const inv = (10000000000000000n + m / 2n) / m;
  return formatRateMultiplier(inv);
}

export function invertCurrencyAmount(amount: string, rate: string): string {
  const m = parseRateMultiplier(rate);
  const minor = decimalToMinor(amount);
  if (minor < 0n) throw new Error('Invalid conversion amount');
  const converted = (minor * 100000000n + m / 2n) / m;
  if (converted > 999999999999999999n) throw new Error('Conversion amount exceeds limit');
  return minorToDecimal(converted);
}

export function crossCurrencyAmount(
  amount: string,
  rateFrom: string,
  rateTo: string,
): { convertedAmount: string; rate: string } {
  const mFrom = parseRateMultiplier(rateFrom);
  const mTo = parseRateMultiplier(rateTo);
  const minor = decimalToMinor(amount);
  if (minor < 0n) throw new Error('Invalid conversion amount');
  const converted = (minor * mTo + mFrom / 2n) / mFrom;
  if (converted > 999999999999999999n) throw new Error('Conversion amount exceeds limit');
  const crossRate = (mTo * 100000000n + mFrom / 2n) / mFrom;
  return { convertedAmount: minorToDecimal(converted), rate: formatRateMultiplier(crossRate) };
}
