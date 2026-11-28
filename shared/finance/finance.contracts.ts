import type { InvoiceLineInput } from './invoice-calculation.js';

export const paymentStatuses = [
  'unpaid',
  'deposit_paid',
  'partially_paid',
  'fully_paid',
  'overdue',
] as const;
export type FinancePaymentStatus = (typeof paymentStatuses)[number];
export interface FinanceSource {
  status: 'pending_trips' | 'ready';
  postingAvailable: false;
  manualInvoicesAvailable: true;
}
export interface FinanceBooking {
  id: string;
  reference: string;
  customerId?: string | null;
  customer: string;
  agentId: string | null;
  agent: string | null;
  category: string | null;
  currency: string;
  totalAmount: string;
  paidAmount: string;
  outstandingBalance: string;
  supplierPaid: string;
  supplierCost: string | null;
  totalCost: string | null;
  profit: string | null;
  profitMargin: string | null;
  dueOn: string | null;
  bookedAt: string;
  paymentStatus: FinancePaymentStatus;
  invoiceId: string | null;
  invoiceNumber: string | null;
  invoiceStatus: string | null;
  invoiceDate: string | null;
}
export interface FinanceSummary {
  cashReceived: string;
  receivables: string;
  supplierPayables: string | null;
  totalAmount: string;
  totalCost: string | null;
  netProfit: string | null;
  profitMargin: string | null;
  overdue: number;
  bookings: number;
}
export interface FinanceOverview {
  source: FinanceSource;
  currency: string;
  summary: FinanceSummary | null;
  bookings: FinanceBooking[];
  total: number;
  page: number;
  pageSize: number;
}
export interface FinanceOptions {
  invoiceCurrencies: string[];
  source: FinanceSource;
  baseCurrency: string;
  defaultCurrency?: string;
  agents: { id: string; name: string }[];
  suppliers: { id: string; name: string }[];
  customers: { id: string; name: string }[];
  currencies: string[];
  invoiceDefaults?: {
    companyName: string;
    address: string;
    phone: string;
    email: string;
    footer: string;
    footerRight: string;
  };
}
export interface EligibleBooking {
  id: string;
  reference: string;
  currency: string;
  totalAmount: string;
  paidAmount: string;
  outstandingBalance: string;
  status: string;
  paymentStatus: string;
}
export interface EligibleInvoice {
  id: string;
  number: string;
  referenceCode: string | null;
  bookingId: string | null;
  bookingReference: string | null;
  currency: string;
  totalAmount: string;
  paidAmount: string;
  outstandingBalance: string;
  status: string;
}
export interface EligibleTargetsResponse {
  bookings: EligibleBooking[];
  invoices: EligibleInvoice[];
}
export interface FinanceInvoice {
  id: string;
  referenceCode?: string | null;
  legacyReference?: string | null;
  bookingId: string | null;
  bookingReference: string | null;
  number: string | null;
  party: 'customer' | 'supplier';
  supplierId?: string | null;
  billTo: string;
  kind: string;
  status: 'draft' | 'issued' | 'void';
  currency: string;
  amount: string;
  paidAmount?: string;
  outstandingBalance?: string;
  paymentStatus?: 'unpaid' | 'partially_paid' | 'paid' | 'void';
  issuedOn: string | null;
  dueOn: string | null;
  terms: string | null;
  notes: string | null;
  attachmentUrl?: string | null;
}

export interface CreateSupplierInvoicePayload {
  supplierId: string;
  bookingId?: string;
  invoiceNumber: string;
  currency: string;
  amount: string;
  issuedOn?: string;
  dueOn?: string;
  status?: 'draft' | 'issued';
  attachmentUrl?: string;
  notes?: string;
  requestKey: string;
}

export interface BookingCancellationSettlementPayload {
  cancellationFee: string;
  refundAmount: string;
  supplierPenalty: string;
  reason?: string;
  requestKey: string;
}

export interface BookingCancellationSettlement {
  id: string;
  bookingId: string;
  travelBookingId: string;
  currency: string;
  originalAmount: string;
  paidAmount: string;
  cancellationFee: string;
  refundAmount: string;
  supplierPenalty: string;
  refundPaymentId: string | null;
  reason: string | null;
  settledBy: string;
  settledAt: string;
}
export interface FinanceInvoiceList {
  source: FinanceSource;
  currency: string;
  invoices: FinanceInvoice[];
  total: number;
  page: number;
  pageSize: number;
}
export interface FinancePayment {
  id: string;
  paymentCode?: string | null;
  purpose: string;
  status: 'pending' | 'verified' | 'void';
  amount: string;
  currency: string;
  method: string;
  reference: string | null;
  settledOn: string | null;
  processedBy: string | null;
  notes: string | null;
}
export interface FinanceBookingDetail {
  source: FinanceSource;
  booking: FinanceBooking;
  payments: FinancePayment[];
  invoices: FinanceInvoice[];
  invoiceDefaults?: { items: InvoiceLineInput[]; email: string | null; phone: string | null };
}
export interface FinanceReports {
  source: FinanceSource;
  currency: string;
  summary: FinanceSummary | null;
  monthly: {
    month: string;
    bookings?: number;
    revenue: string;
    cost: string | null;
    profit: string | null;
  }[];
  categories: {
    name: string | null;
    bookings: number;
    revenue: string;
    cost: string | null;
    profit: string | null;
  }[];
  agents: {
    id: string | null;
    name: string | null;
    bookings: number;
    revenue: string;
    cashReceived: string;
    outstandingBalance: string;
    cost: string | null;
    profit: string | null;
    margin: string | null;
  }[];
}
