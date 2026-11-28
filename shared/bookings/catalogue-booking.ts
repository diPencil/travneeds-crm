import { decimalToMinor, minorToDecimal } from '../finance/money.js';
import type { CatalogueEntry } from '../catalogue/catalogue.contracts.js';

export const bookingPriceBases = ['service', 'traveller', 'room-night'] as const;
export type BookingPriceBasis = (typeof bookingPriceBases)[number];
export const bookingAmountPattern = /^(0|[1-9]\d{0,15})(\.\d{1,2})?$/;

export interface CatalogueBookingOptions {
  entries: Pick<CatalogueEntry, 'id' | 'name' | 'kind' | 'version' | 'hotelId' | 'details'>[];
  hotelOptions: { hotelId: string; optionId: string }[];
  suppliers: { id: string; name: string }[];
  currencies: string[];
  defaultCurrency: string;
}
export interface CatalogueBookingPricing {
  entryVersion: number;
  basis: BookingPriceBasis;
  roomCount: number;
  room?: { id: string; version: number };
  mealId?: string;
  destinationId?: string;
  supplierId?: string;
  unitPrice?: string;
  unitCost?: string | null;
  addOns: {
    id: string;
    version: number;
    quantity: number;
    unitPrice?: string;
    unitCost?: string | null;
  }[];
}

export function bookingRoomFits(
  limits: Pick<CatalogueEntry['details'], 'adults' | 'children' | 'infants'>,
  travellers: { adults: number; children: number; infants: number },
  rooms: number,
) {
  return (['adults', 'children', 'infants'] as const).every((group) => {
    const limit = limits[group];
    return limit === undefined || travellers[group] <= limit * rooms;
  });
}

export function bookingNights(start: string, end: string) {
  const date = (value: string) => {
    const parsed = new Date(value + 'T00:00:00Z');
    return value >= '1000-01-01' &&
      Number.isFinite(parsed.getTime()) &&
      parsed.toISOString().slice(0, 10) === value
      ? parsed.getTime()
      : NaN;
  };
  return (date(end) - date(start)) / 86400000;
}

export function catalogueBookingTotals(
  lines: { price: string; cost: string | null; quantity: number }[],
) {
  let total = 0n;
  let cost: bigint | null = 0n;
  for (const line of lines) {
    if (
      !Number.isSafeInteger(line.quantity) ||
      line.quantity < 1 ||
      !bookingAmountPattern.test(line.price) ||
      (line.cost !== null && !bookingAmountPattern.test(line.cost))
    )
      return null;
    const quantity = BigInt(line.quantity);
    total += decimalToMinor(line.price) * quantity;
    cost = cost === null || line.cost === null ? null : cost + decimalToMinor(line.cost) * quantity;
  }
  const profit = cost === null ? null : total - cost;
  const absolute = profit === null ? null : profit < 0n ? -profit : profit;
  const margin =
    absolute === null || total === 0n ? null : (absolute * 10000n + total / 2n) / total;
  const totalAmount = minorToDecimal(total);
  const costAmount = cost === null ? null : minorToDecimal(cost);
  if (
    !bookingAmountPattern.test(totalAmount) ||
    (costAmount !== null && !bookingAmountPattern.test(costAmount))
  )
    return null;
  return {
    total: totalAmount,
    cost: costAmount,
    profit: profit === null ? null : minorToDecimal(profit),
    margin:
      margin === null ? null : minorToDecimal(profit !== null && profit < 0n ? -margin : margin),
  };
}

export function bookingUnitRate(details: CatalogueEntry['details'], currency: string) {
  return details.currency === currency ? { price: details.price, cost: details.cost } : {};
}
