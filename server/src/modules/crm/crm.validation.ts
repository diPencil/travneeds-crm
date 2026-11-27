import { z } from 'zod';
import {
  customerStatuses,
  customerTypes,
  leadStatuses,
  leadPriorities,
  leadSources,
  supplierStatuses,
} from '../../../../shared/crm/crm.contracts.js';

const optionalText = (length: number) => z.string().trim().max(length);
const common = {
  fullName: z.string().trim().min(1).max(160),
  email: z
    .union([z.literal(''), z.string().trim().email().max(254)])
    .transform((value) => value.toLowerCase()),
  phone: optionalText(30),
  company: optionalText(160),
  notes: optionalText(5000),
};
const assignedUserId = z.union([z.literal(''), z.string().uuid()]);
export const customerInput = z
  .object({
    ...common,
    type: z.enum(customerTypes),
    status: z.enum(customerStatuses),
    nationality: optionalText(100),
    assignedUserId,
  })
  .strict();
export const leadInput = z
  .object({
    ...common,
    type: z.enum(['B2B', 'B2C']),
    source: z.enum(leadSources),
    priority: z.enum(leadPriorities),
    status: z.enum(leadStatuses),
    valueAmount: z.union([z.literal(''), z.string().regex(/^(0|[1-9]\d{0,12})(\.\d{1,2})?$/)]),
    currency: z.union([
      z.literal(''),
      z
        .string()
        .regex(/^[A-Z]{3}$/)
        .refine((code) => Intl.supportedValuesOf('currency').includes(code)),
    ]),
    assignedUserId,
    nextFollowUpAt: z.union([z.literal(''), z.iso.datetime()]),
  })
  .strict()
  .refine((value) => Boolean(value.valueAmount) === Boolean(value.currency), {
    message: 'Amount and currency must be supplied together',
  });
export const supplierInput = z
  .object({
    ...common,
    category: z.string().trim().min(1).max(100),
    contactName: optionalText(160),
    country: optionalText(100),
    city: optionalText(100),
    status: z.enum(supplierStatuses),
  })
  .strict();
export const recordIdInput = z.string().regex(/^[1-9]\d{0,18}$/);
export const recordVersionInput = z.object({ version: z.number().int().positive() }).strict();
export const convertLeadInput = recordVersionInput.extend({ customerId: recordIdInput.optional() });
export const listInput = z.object({
  search: z.string().trim().max(160).default(''),
  status: z.string().max(30).default(''),
  type: z.string().max(30).default(''),
  source: z.string().max(30).default(''),
  agent: z.union([z.literal(''), z.string().uuid()]).default(''),
  overdue: z
    .union([z.enum(['true', 'false']), z.literal('')])
    .transform((val) => (val === 'true' ? 'true' : 'false'))
    .default('false'),
  archived: z
    .union([z.enum(['true', 'false']), z.literal('')])
    .transform((val) => (val === 'true' ? 'true' : 'false'))
    .default('false'),
  page: z.coerce.number().int().min(1).max(100000).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(50),
  sortKey: z.string().max(50).optional(),
  sortDirection: z.enum(['asc', 'desc']).optional(),
  exportAll: z
    .union([z.enum(['true', 'false']), z.literal('')])
    .transform((val) => (val === 'true' ? 'true' : 'false'))
    .default('false'),
});

export const supplierFundInput = z
  .object({
    amount: z.string().regex(/^(0|[1-9]\d{0,12})\.\d{2}$|^[1-9]\d{0,12}(\.\d{1,2})?$/),
    currency: z
      .string()
      .trim()
      .regex(/^[A-Z]{3}$/)
      .refine((code) => Intl.supportedValuesOf('currency').includes(code)),
    transactionDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    paymentMethod: z.string().trim().min(1).max(40),
    externalReference: optionalText(128).optional(),
    notes: optionalText(2000).optional(),
  })
  .strict()
  .refine(
    (data) => {
      const num = parseFloat(data.amount);
      return !isNaN(num) && num > 0;
    },
    { message: 'Amount must be greater than zero' },
  );

export const supplierAdjustInput = z
  .object({
    amount: z.string().regex(/^-?(0|[1-9]\d{0,12})(\.\d{1,2})?$/),
    currency: z
      .string()
      .trim()
      .regex(/^[A-Z]{3}$/)
      .refine((code) => Intl.supportedValuesOf('currency').includes(code)),
    reason: z.string().trim().min(1).max(500),
    transactionDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    direction: z.enum(['credit', 'debit']).optional(),
  })
  .strict()
  .refine(
    (data) => {
      const num = parseFloat(data.amount);
      return !isNaN(num) && num !== 0;
    },
    { message: 'Adjustment amount must not be zero' },
  );

export const supplierStatementQueryInput = z
  .object({
    currency: z.string().trim().max(3).default(''),
    startDate: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/)
      .optional()
      .or(z.literal('')),
    endDate: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/)
      .optional()
      .or(z.literal('')),
    type: z.string().max(30).default(''),
    search: z.string().trim().max(160).default(''),
    page: z.coerce.number().int().min(1).max(100000).default(1),
    pageSize: z.coerce.number().int().min(1).max(100).default(50),
    exportAll: z
      .union([z.enum(['true', 'false']), z.literal('')])
      .transform((val) => (val === 'true' ? 'true' : 'false'))
      .default('false'),
  })
  .strict();
