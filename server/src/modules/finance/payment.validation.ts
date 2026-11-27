import { z } from 'zod';

const decimalAmount = z
  .string()
  .regex(/^(0|[1-9]\d*)(\.\d{1,2})?$/, 'Must be a positive decimal with up to 2 decimal places')
  .refine((v) => parseFloat(v) > 0, { message: 'Amount must be greater than zero' });

const currency = z
  .string()
  .regex(/^[A-Z]{3}$/)
  .refine((code) => Intl.supportedValuesOf('currency').includes(code));

const paymentMethod = z.enum([
  'Cash',
  'Credit Card',
  'Bank Transfer',
  'Check',
  'Online Payment',
  'Wire Transfer',
]);

const optionalDate = z.union([z.literal(''), z.iso.date()]);

export const recordPaymentInput = z
  .object({
    bookingId: z.union([z.literal(''), z.string().regex(/^[1-9]\d{0,18}$/)]).default(''),
    invoiceId: z.union([z.literal(''), z.string().regex(/^[1-9]\d{0,18}$/)]).default(''),
    purpose: z.enum(['customer_receipt', 'supplier_payment']),
    currency,
    amount: decimalAmount,
    method: paymentMethod,
    settledOn: optionalDate.default(''),
    reference: z.string().trim().max(120).default(''),
    notes: z.string().trim().max(2000).default(''),
    requestKey: z.uuid(),
  })
  .strict()
  .refine((v) => v.bookingId !== '' || v.invoiceId !== '', {
    message: 'Either bookingId or invoiceId is required',
  });

export const verifyPaymentInput = z.object({ version: z.number().int().nonnegative() }).strict();

export const voidPaymentInput = z
  .object({ reason: z.string().trim().max(500).default('') })
  .strict();

export const refundPaymentInput = z
  .object({
    amount: decimalAmount,
    settledOn: z.iso.date(),
    reason: z.string().trim().max(500).default(''),
    requestKey: z.uuid(),
  })
  .strict();

export const supplierSettleInput = z
  .object({
    supplierId: z.string().regex(/^[1-9]\d{0,18}$/),
    bookingId: z.string().regex(/^[1-9]\d{0,18}$/),
    invoiceId: z.union([z.literal(''), z.string().regex(/^[1-9]\d{0,18}$/)]).optional(),
    amount: decimalAmount,
    currency,
    method: z.enum(['balance_deduction', 'direct']),
    settledOn: z.iso.date(),
    reference: z.string().trim().max(120).default(''),
    notes: z.string().trim().max(2000).default(''),
    requestKey: z.uuid(),
  })
  .strict();

export const createSupplierInvoiceInput = z
  .object({
    supplierId: z.string().regex(/^[1-9]\d{0,18}$/),
    bookingId: z.union([z.literal(''), z.string().regex(/^[1-9]\d{0,18}$/)]).default(''),
    invoiceNumber: z.string().trim().min(1).max(100),
    currency,
    amount: decimalAmount,
    issuedOn: optionalDate.default(''),
    dueOn: optionalDate.default(''),
    status: z.enum(['draft', 'issued']).default('issued'),
    attachmentUrl: z.string().trim().max(500).optional(),
    notes: z.string().trim().max(2000).default(''),
    requestKey: z.uuid(),
  })
  .strict();

export const cancelBookingSettlementInput = z
  .object({
    cancellationFee: z
      .string()
      .regex(
        /^(0|[1-9]\d*)(\.\d{1,2})?$/,
        'Must be a nonnegative decimal with up to 2 decimal places',
      )
      .default('0.00'),
    refundAmount: z
      .string()
      .regex(
        /^(0|[1-9]\d*)(\.\d{1,2})?$/,
        'Must be a nonnegative decimal with up to 2 decimal places',
      )
      .default('0.00'),
    supplierPenalty: z
      .string()
      .regex(
        /^(0|[1-9]\d*)(\.\d{1,2})?$/,
        'Must be a nonnegative decimal with up to 2 decimal places',
      )
      .default('0.00'),
    reason: z.string().trim().max(1000).default(''),
    requestKey: z.uuid(),
  })
  .strict();

export type RecordPaymentInput = z.infer<typeof recordPaymentInput>;
export type SupplierSettleInput = z.infer<typeof supplierSettleInput>;
export type RefundPaymentInput = z.infer<typeof refundPaymentInput>;
export type CreateSupplierInvoiceInput = z.infer<typeof createSupplierInvoiceInput>;
export type CancelBookingSettlementInput = z.infer<typeof cancelBookingSettlementInput>;
