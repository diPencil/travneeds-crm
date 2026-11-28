import type { LocalizedContent } from '../quotations/quotation.contracts.js';

import type { CatalogueBookingPricing } from './catalogue-booking.js';

export const bookingStatuses = ['pending', 'confirmed', 'completed', 'cancelled'] as const;
export type BookingStatus = (typeof bookingStatuses)[number];
export const bookingSources = ['quotation', 'catalogue'] as const;
export type BookingSource = (typeof bookingSources)[number];
export const bookingTransitions: Record<BookingStatus, readonly BookingStatus[]> = {
  pending: ['confirmed', 'cancelled'],
  confirmed: ['completed', 'cancelled'],
  completed: [],
  cancelled: [],
};

export interface Booking {
  id: string;
  reference: string;
  legacyReference?: string | null;
  /** Null for catalogue bookings */
  quotationId: string | null;
  /** Null for catalogue bookings */
  quotationReference: string | null;
  /** Null for catalogue bookings */
  quotationVersion: number | null;
  bookingSource: BookingSource;
  customerId: string;
  customerReference?: string | null;
  customerName: string;
  title: LocalizedContent;
  startDate: string | null;
  endDate: string | null;
  currency: string;
  total: string;
  status: BookingStatus;
  version: number;
  financeId: string;
  createdAt: string;
  cancellationSettlement?: {
    cancellationFee: string;
    refundAmount: string;
    supplierPenalty: string;
    reason: string | null;
    settledAt: string;
  } | null;
}

export interface CreateCatalogueBookingInput {
  catalogueEntryId: string;
  customerId: string;
  startDate: string;
  endDate: string;
  adults: number;
  children: number;
  infants: number;
  agentId: string;
  currency: string;
  totalAmount?: string;
  pricing?: CatalogueBookingPricing;
  /** Null means supplier cost is unknown — must NOT be treated as zero */
  supplierCostAmount?: string | null;
  notes: string;
  confirmImmediately: boolean;
  requestKey: string;
}

export interface QuotationBookingFile {
  quotationVersion: number;
}

export interface QuotationBookingCompletion {
  customerId?: string;
  startDate?: string;
  endDate?: string;
  totalAmount?: string;
  supplierCost?: string;
  onRequestPrices?: string[];
  onRequestCosts?: (string | null)[];
  notes?: string;
}

export interface BookingDirectory {
  bookings: Booking[];
  total: number;
  page: number;
  pageSize: number;
  counts: Record<BookingStatus, number>;
  totals: { currency: string; amount: string }[];
  currencies: string[];
}
