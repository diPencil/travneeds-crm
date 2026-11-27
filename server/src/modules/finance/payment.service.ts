import type { ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { generateReferenceCode } from '../../../../shared/reference/reference-codes.js';
import { transaction, pool } from '../../database/pool.js';
import { HttpError } from '../../http/errors.js';
import { writeAuditEvent } from '../audit/audit.repository.js';
import { readFinanceConfiguration } from './finance.repository.js';
import type {
  RecordPaymentInput,
  SupplierSettleInput,
  RefundPaymentInput,
} from './payment.validation.js';

// ─── Permission helpers ──────────────────────────────────────────────────────

type PermissionStatus = 'granted' | 'admin_only' | 'not_granted';

async function checkPermission(_actorId: string, roles: string[], action: string): Promise<void> {
  const [rows] = await pool.execute<(RowDataPacket & { status: string })[]>(
    "SELECT status FROM system_role_permissions WHERE module_id='finance' AND action_id=?",
    [action],
  );
  const status = (rows[0]?.status ?? 'not_granted') as PermissionStatus;
  if (status === 'not_granted') throw new HttpError(403, 'FORBIDDEN');
  if (status === 'admin_only' && !roles.includes('admin')) throw new HttpError(403, 'FORBIDDEN');
  // 'granted' — any authenticated user is allowed
}

// ─── Customer payments ───────────────────────────────────────────────────────

export async function recordCustomerPayment(
  input: RecordPaymentInput,
  actorId: string,
  roles: string[],
) {
  const config = await readFinanceConfiguration();
  if (!config.connected) {
    throw new HttpError(405, 'FINANCE_POSTING_UNAVAILABLE');
  }

  await checkPermission(actorId, roles, 'payment.record');

  if (input.purpose !== 'customer_receipt') {
    throw new HttpError(422, 'INVALID_PURPOSE');
  }

  return transaction(async (connection) => {
    // Idempotency: if this requestKey already has a row, return it
    const [existing] = await connection.execute<(RowDataPacket & { id: string })[]>(
      'SELECT CAST(id AS CHAR) AS id FROM finance_payments WHERE source_payment_key=?',
      [input.requestKey],
    );
    if (existing[0]) return { paymentId: existing[0].id };

    let bookingIdParam = input.bookingId || null;
    const invoiceIdParam = input.invoiceId || null;

    // Validate booking exists and currency matches (if bookingId supplied)
    if (bookingIdParam) {
      const [bookings] = await connection.execute<RowDataPacket[]>(
        'SELECT currency FROM finance_booking_accounts WHERE id=?',
        [bookingIdParam],
      );
      if (!bookings[0]) throw new HttpError(404, 'BOOKING_NOT_FOUND');
      if (bookings[0].currency !== input.currency) {
        throw new HttpError(422, 'CURRENCY_MISMATCH');
      }
    }

    // Validate invoice exists and currency matches (if invoiceId supplied)
    if (invoiceIdParam) {
      const [invoices] = await connection.execute<
        (RowDataPacket & { id: string; currency: string; booking_id: string | null })[]
      >(
        "SELECT CAST(id AS CHAR) AS id, currency, CAST(booking_id AS CHAR) AS booking_id FROM finance_invoices WHERE id=? AND status<>'void'",
        [invoiceIdParam],
      );
      if (!invoices[0]) throw new HttpError(404, 'INVOICE_NOT_FOUND');
      if (invoices[0].currency !== input.currency) {
        throw new HttpError(422, 'CURRENCY_MISMATCH');
      }
      if (!bookingIdParam && invoices[0].booking_id) {
        bookingIdParam = invoices[0].booking_id;
      } else if (
        bookingIdParam &&
        invoices[0].booking_id &&
        String(invoices[0].booking_id) !== String(bookingIdParam)
      ) {
        throw new HttpError(422, 'BOOKING_MISMATCH');
      }
    }

    // Validate payment amount does not exceed outstanding balance
    if (bookingIdParam) {
      const [accRows] = await connection.execute<RowDataPacket[]>(
        `SELECT b.total_amount, COALESCE(p.received, 0) AS received
         FROM finance_booking_accounts b
         LEFT JOIN (
           SELECT booking_id,
             SUM(CASE WHEN purpose='customer_receipt' THEN amount WHEN purpose='customer_refund' THEN -amount ELSE 0 END) AS received
           FROM finance_payments WHERE status='verified' GROUP BY booking_id
         ) p ON p.booking_id=b.id
         WHERE b.id=? FOR UPDATE`,
        [bookingIdParam],
      );
      if (accRows[0]) {
        const remaining = parseFloat(accRows[0].total_amount) - parseFloat(accRows[0].received);
        if (parseFloat(input.amount) > remaining + 0.001) {
          throw new HttpError(422, 'PAYMENT_EXCEEDS_BALANCE');
        }
      }
    } else if (invoiceIdParam) {
      const [invRows] = await connection.execute<RowDataPacket[]>(
        `SELECT i.amount, COALESCE(p.received, 0) AS received
         FROM finance_invoices i
         LEFT JOIN (
           SELECT invoice_id,
             SUM(CASE WHEN purpose='customer_receipt' THEN amount WHEN purpose='customer_refund' THEN -amount ELSE 0 END) AS received
           FROM finance_payments WHERE status='verified' AND invoice_id IS NOT NULL GROUP BY invoice_id
         ) p ON p.invoice_id=i.id
         WHERE i.id=? FOR UPDATE`,
        [invoiceIdParam],
      );
      if (invRows[0]) {
        const remaining = parseFloat(invRows[0].amount) - parseFloat(invRows[0].received);
        if (parseFloat(input.amount) > remaining + 0.001) {
          throw new HttpError(422, 'PAYMENT_EXCEEDS_BALANCE');
        }
      }
    }

    const paymentCode = generateReferenceCode('PAY');
    const settledOn = input.settledOn || null;
    const reference = input.reference || null;
    const notes = input.notes || null;

    await connection.execute(
      `INSERT INTO finance_payments
        (source_payment_key, payment_code, booking_id, invoice_id, purpose, currency, amount, method, settled_on, reference, notes, status, processed_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?)`,
      [
        input.requestKey,
        paymentCode,
        bookingIdParam,
        invoiceIdParam,
        input.purpose,
        input.currency,
        input.amount,
        input.method,
        settledOn,
        reference,
        notes,
        actorId,
      ],
    );
    const [inserted] = await connection.execute<(RowDataPacket & { id: string })[]>(
      'SELECT CAST(id AS CHAR) AS id FROM finance_payments WHERE source_payment_key=?',
      [input.requestKey],
    );
    const paymentId = inserted[0]?.id;
    if (!paymentId) throw new HttpError(500, 'PAYMENT_INSERT_FAILED');

    await writeAuditEvent(connection, {
      actorId,
      action: 'finance.payment_recorded',
      entityType: 'payment',
      entityId: paymentId,
      module: 'finance',
      details: `${input.purpose} ${input.amount} ${input.currency} — ${paymentCode}`,
    });

    return { paymentId };
  });
}

export async function verifyPayment(paymentId: string, actorId: string, roles: string[]) {
  await checkPermission(actorId, roles, 'payment.verify');
  return transaction(async (connection) => {
    const [rows] = await connection.execute<
      (RowDataPacket & { status: string; settled_on: string | null })[]
    >('SELECT status, settled_on FROM finance_payments WHERE id=? FOR UPDATE', [paymentId]);
    const row = rows[0];
    if (!row) throw new HttpError(404, 'NOT_FOUND');
    if (row.status !== 'pending') throw new HttpError(409, 'PAYMENT_NOT_PENDING');

    const settledOn = row.settled_on || new Date().toISOString().slice(0, 10);
    await connection.execute(
      "UPDATE finance_payments SET status='verified', settled_on=? WHERE id=?",
      [settledOn, paymentId],
    );
    await writeAuditEvent(connection, {
      actorId,
      action: 'finance.payment_verified',
      entityType: 'payment',
      entityId: paymentId,
      module: 'finance',
    });
    return { ok: true };
  });
}

export async function voidPayment(
  paymentId: string,
  actorId: string,
  roles: string[],
  reason?: string,
) {
  await checkPermission(actorId, roles, 'payment.void');
  return transaction(async (connection) => {
    const [rows] = await connection.execute<(RowDataPacket & { status: string })[]>(
      'SELECT status FROM finance_payments WHERE id=? FOR UPDATE',
      [paymentId],
    );
    const row = rows[0];
    if (!row) throw new HttpError(404, 'NOT_FOUND');
    if (row.status !== 'pending') throw new HttpError(409, 'PAYMENT_NOT_PENDING');

    await connection.execute("UPDATE finance_payments SET status='void' WHERE id=?", [paymentId]);
    await writeAuditEvent(connection, {
      actorId,
      action: 'finance.payment_voided',
      entityType: 'payment',
      entityId: paymentId,
      module: 'finance',
      details: reason || undefined,
    });
    return { ok: true };
  });
}

export async function refundPayment(
  paymentId: string,
  input: RefundPaymentInput,
  actorId: string,
  roles: string[],
) {
  await checkPermission(actorId, roles, 'payment.refund');
  return transaction(async (connection) => {
    const [rows] = await connection.execute<
      (RowDataPacket & {
        status: string;
        booking_id: string | null;
        invoice_id: string | null;
        currency: string;
        amount: string;
      })[]
    >(
      'SELECT status, CAST(booking_id AS CHAR) AS booking_id, CAST(invoice_id AS CHAR) AS invoice_id, currency, amount FROM finance_payments WHERE id=? FOR UPDATE',
      [paymentId],
    );
    const row = rows[0];
    if (!row) throw new HttpError(404, 'NOT_FOUND');
    if (row.status !== 'verified') throw new HttpError(409, 'PAYMENT_NOT_VERIFIED');

    // Validate refund amount ≤ net received for this booking/invoice+currency (from verified payments)
    if (row.booking_id) {
      const [netRows] = await connection.execute<(RowDataPacket & { net: string })[]>(
        `SELECT CAST(
          SUM(CASE WHEN purpose='customer_receipt' THEN amount WHEN purpose='customer_refund' THEN -amount ELSE 0 END)
          AS CHAR) AS net
         FROM finance_payments
         WHERE booking_id=? AND currency=? AND status='verified'`,
        [row.booking_id, row.currency],
      );
      const net = parseFloat(netRows[0]?.net ?? '0');
      if (parseFloat(input.amount) > net) {
        throw new HttpError(422, 'REFUND_EXCEEDS_RECEIVED');
      }
    } else if (row.invoice_id) {
      const [netRows] = await connection.execute<(RowDataPacket & { net: string })[]>(
        `SELECT CAST(
          SUM(CASE WHEN purpose='customer_receipt' THEN amount WHEN purpose='customer_refund' THEN -amount ELSE 0 END)
          AS CHAR) AS net
         FROM finance_payments
         WHERE invoice_id=? AND currency=? AND status='verified'`,
        [row.invoice_id, row.currency],
      );
      const net = parseFloat(netRows[0]?.net ?? '0');
      if (parseFloat(input.amount) > net) {
        throw new HttpError(422, 'REFUND_EXCEEDS_RECEIVED');
      }
    }

    const paymentCode = generateReferenceCode('PAY');
    const reason = input.reason || null;

    await connection.execute(
      `INSERT INTO finance_payments
        (source_payment_key, payment_code, booking_id, invoice_id, purpose, currency, amount, method, settled_on, reference, notes, status, processed_by)
       SELECT ?, ?, booking_id, invoice_id, 'customer_refund', currency, ?, method, ?, ?, ?, 'verified', ?
       FROM finance_payments WHERE id=?`,
      [
        input.requestKey,
        paymentCode,
        input.amount,
        input.settledOn,
        reason,
        reason,
        actorId,
        paymentId,
      ],
    );
    const [inserted] = await connection.execute<(RowDataPacket & { id: string })[]>(
      'SELECT CAST(id AS CHAR) AS id FROM finance_payments WHERE source_payment_key=?',
      [input.requestKey],
    );
    const refundId = inserted[0]?.id;
    if (!refundId) throw new HttpError(500, 'REFUND_INSERT_FAILED');

    await writeAuditEvent(connection, {
      actorId,
      action: 'finance.payment_refunded',
      entityType: 'payment',
      entityId: refundId,
      module: 'finance',
      details: `Refund ${input.amount} ${row.currency} from payment ${paymentId} — ${paymentCode}`,
    });
    return { refundId };
  });
}

// ─── Supplier settlement ─────────────────────────────────────────────────────

export async function settleSupplierInvoice(
  input: SupplierSettleInput,
  actorId: string,
  roles: string[],
) {
  await checkPermission(actorId, roles, 'supplier.settle');
  return transaction(async (connection) => {
    // Idempotency
    const [existing] = await connection.execute<(RowDataPacket & { id: string })[]>(
      'SELECT CAST(id AS CHAR) AS id FROM finance_payments WHERE source_payment_key=?',
      [input.requestKey],
    );
    if (existing[0]) return { settlementId: existing[0].id };

    // Validate supplier exists
    const [suppliers] = await connection.execute<RowDataPacket[]>(
      'SELECT id FROM suppliers WHERE id=? AND archived_at IS NULL',
      [input.supplierId],
    );
    if (!suppliers[0]) throw new HttpError(404, 'SUPPLIER_NOT_FOUND');

    // Validate booking exists
    const [bookings] = await connection.execute<RowDataPacket[]>(
      'SELECT id FROM finance_booking_accounts WHERE id=?',
      [input.bookingId],
    );
    if (!bookings[0]) throw new HttpError(404, 'BOOKING_NOT_FOUND');

    const paymentCode = generateReferenceCode('PAY');
    const reference = input.reference || null;
    const notes = input.notes || null;
    const transactionDate = input.settledOn || new Date().toISOString().slice(0, 10);

    // Get or create balance account for supplier and currency
    const [existingAccounts] = await connection.execute<
      (RowDataPacket & { id: string; current_balance: string; currency: string })[]
    >(
      'SELECT CAST(id AS CHAR) AS id, CAST(current_balance AS CHAR) AS current_balance, currency FROM supplier_balance_accounts WHERE supplier_id = ? AND currency = ? FOR UPDATE',
      [input.supplierId, input.currency],
    );
    let account: { id: string; current_balance: string; currency: string } | undefined =
      existingAccounts[0];
    if (!account) {
      const [createRes] = await connection.execute<ResultSetHeader>(
        'INSERT INTO supplier_balance_accounts (supplier_id, currency, current_balance) VALUES (?, ?, 0.00)',
        [input.supplierId, input.currency],
      );
      account = {
        id: String(createRes.insertId),
        current_balance: '0.00',
        currency: input.currency,
      };
    }

    // Allocate sequential reference for supplier ledger SUP-LED-YYYY-XXXXX
    const year = new Date().getFullYear();
    const [counterRows] = await connection.execute<RowDataPacket[]>(
      'SELECT COALESCE(MAX(CAST(SUBSTRING(reference, 14) AS UNSIGNED)), 0) AS maxSeq FROM supplier_ledger_entries WHERE reference LIKE ? FOR UPDATE',
      [`SUP-LED-${year}-%`],
    );
    const nextSeq = String(Number(counterRows[0]?.maxSeq ?? 0) + 1).padStart(5, '0');
    const ledgerReference = `SUP-LED-${year}-${nextSeq}`;

    if (input.method === 'balance_deduction') {
      const beforeNum = parseFloat(account.current_balance);
      const amountNum = parseFloat(input.amount);
      if (amountNum > beforeNum) {
        throw new HttpError(422, 'INSUFFICIENT_BALANCE');
      }
      const after = (beforeNum - amountNum).toFixed(2);

      // Debit the balance account
      await connection.execute(
        'UPDATE supplier_balance_accounts SET current_balance = ? WHERE id = ?',
        [after, account.id],
      );

      // Record ledger entry: invoice_usage (debit from balance)
      await connection.execute(
        `INSERT INTO supplier_ledger_entries (
          reference, supplier_id, supplier_balance_account_id, currency,
          type, direction, amount, balance_before, balance_after,
          transaction_date, payment_method, external_reference, notes, created_by
        ) VALUES (?, ?, ?, ?, 'invoice_usage', 'debit', ?, ?, ?, ?, 'Balance Deduction', ?, ?, ?)`,
        [
          ledgerReference,
          input.supplierId,
          account.id,
          input.currency,
          input.amount,
          beforeNum.toFixed(2),
          after,
          transactionDate,
          reference || `Settlement for booking #${input.bookingId}`,
          notes,
          actorId,
        ],
      );
    } else {
      // Direct payment: record as direct_settlement ledger entry (no balance account change)
      await connection.execute(
        `INSERT INTO supplier_ledger_entries (
          reference, supplier_id, supplier_balance_account_id, currency,
          type, direction, amount, balance_before, balance_after,
          transaction_date, payment_method, external_reference, notes, created_by
        ) VALUES (?, ?, ?, ?, 'direct_settlement', 'debit', ?, ?, ?, ?, 'Direct Payment', ?, ?, ?)`,
        [
          ledgerReference,
          input.supplierId,
          account.id,
          input.currency,
          input.amount,
          account.current_balance,
          account.current_balance,
          transactionDate,
          reference || `Direct settlement for booking #${input.bookingId}`,
          notes,
          actorId,
        ],
      );
    }

    // Insert finance_payments record
    await connection.execute(
      `INSERT INTO finance_payments
        (source_payment_key, payment_code, booking_id, invoice_id, supplier_id, purpose, currency, amount, method, settled_on, reference, notes, status, processed_by)
       VALUES (?, ?, ?, ?, ?, 'supplier_payment', ?, ?, ?, ?, ?, ?, 'verified', ?)`,
      [
        input.requestKey,
        paymentCode,
        input.bookingId,
        input.invoiceId || null,
        input.supplierId,
        input.currency,
        input.amount,
        input.method === 'balance_deduction' ? 'Balance Deduction' : 'Direct Payment',
        transactionDate,
        reference,
        notes,
        actorId,
      ],
    );

    const [inserted] = await connection.execute<(RowDataPacket & { id: string })[]>(
      'SELECT CAST(id AS CHAR) AS id FROM finance_payments WHERE source_payment_key=?',
      [input.requestKey],
    );
    const settlementId = inserted[0]?.id;
    if (!settlementId) throw new HttpError(500, 'SETTLEMENT_INSERT_FAILED');

    await writeAuditEvent(connection, {
      actorId,
      action: 'finance.supplier_settled',
      entityType: 'payment',
      entityId: settlementId,
      module: 'finance',
      details: `${input.method} ${input.amount} ${input.currency} supplier=${input.supplierId} booking=${input.bookingId}`,
    });

    return { settlementId };
  });
}

export async function readPaymentDetail(paymentId: string) {
  const [rows] = await pool.execute<
    (RowDataPacket & {
      id: string;
      status: string;
      booking_id: string | null;
      purpose: string;
      amount: string;
      currency: string;
    })[]
  >(
    'SELECT CAST(id AS CHAR) AS id, status, CAST(booking_id AS CHAR) AS booking_id, purpose, amount, currency FROM finance_payments WHERE id=?',
    [paymentId],
  );
  if (!rows[0]) throw new HttpError(404, 'NOT_FOUND');
  return rows[0];
}
