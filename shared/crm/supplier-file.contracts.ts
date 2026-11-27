import type { CrmRecord } from './crm.contracts.js';

export type SupplierLedgerType =
  'funding' | 'adjustment' | 'invoice_usage' | 'reversal' | 'direct_settlement';
export type SupplierLedgerDirection = 'credit' | 'debit';
export const supplierPaymentMethods = [
  'bank_transfer',
  'cash',
  'card',
  'gateway',
  'other',
] as const;
export type SupplierPaymentMethod = (typeof supplierPaymentMethods)[number];

export interface SupplierBalance {
  currency: string;
  currentBalance: string;
  totalFunded: string;
  totalUsed: string;
  isNegative: boolean;
}

export interface SupplierLedgerEntryItem {
  id: string;
  reference: string;
  currency: string;
  type: SupplierLedgerType;
  direction: SupplierLedgerDirection;
  amount: string;
  balanceBefore: string;
  balanceAfter: string;
  transactionDate: string;
  paymentMethod: string | null;
  externalReference: string | null;
  notes: string | null;
  createdByName: string | null;
  createdAt: string;
}

export interface SupplierFileOverview {
  supplier: CrmRecord;
  balances: SupplierBalance[];
  recentLedger: SupplierLedgerEntryItem[];
}

export interface SupplierStatementSummary {
  openingBalance: string;
  totalCredits: string;
  totalDebits: string;
  netMovement: string;
  closingBalance: string;
  currency: string;
  isNegative: boolean;
}

export interface SupplierStatementTransaction {
  id: string;
  reference: string;
  date: string;
  type: SupplierLedgerType;
  direction: SupplierLedgerDirection;
  debit: string | null;
  credit: string | null;
  amount: string;
  runningBalance: string;
  paymentMethod: string | null;
  externalReference: string | null;
  notes: string | null;
  createdByName: string | null;
}

export interface SupplierStatementResponse {
  supplier: {
    id: string;
    fullName: string;
    email: string | null;
    phone: string | null;
    category: string;
    status: string;
    company: string | null;
  };
  currencies: string[];
  currency: string;
  startDate: string;
  endDate: string;
  summary: SupplierStatementSummary;
  transactions: SupplierStatementTransaction[];
  totalTransactions: number;
  page: number;
  pageSize: number;
}

export interface SupplierFundPayload {
  amount: string;
  currency: string;
  transactionDate: string;
  paymentMethod: string;
  externalReference?: string | null;
  notes?: string | null;
}

export interface SupplierAdjustPayload {
  amount: string;
  currency: string;
  reason: string;
  transactionDate: string;
}
