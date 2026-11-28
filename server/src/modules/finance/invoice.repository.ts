import type { PoolConnection, RowDataPacket } from 'mysql2/promise';
import type {
  InvoiceDocument,
  InvoiceInput,
} from '../../../../shared/finance/invoice.contracts.js';
import type { InvoiceTotals } from '../../../../shared/finance/invoice-calculation.js';
import { pool } from '../../database/pool.js';
import { HttpError } from '../../http/errors.js';

export async function readInvoiceDocument(id: string): Promise<InvoiceDocument> {
  const [rows] = await pool.execute<(RowDataPacket & InvoiceDocument)[]>(
    `SELECT
    CAST(i.id AS CHAR) AS id,i.reference_code AS referenceCode,i.legacy_reference AS legacyReference,CAST(i.booking_id AS CHAR) AS bookingId,b.booking_reference AS bookingReference,
    i.invoice_number AS number,i.party,CAST(i.supplier_id AS CHAR) AS supplierId,i.bill_to AS billTo,i.kind,i.status,i.currency,i.amount,
    i.issued_on AS issuedOn,i.due_on AS dueOn,i.payment_terms AS terms,i.notes,COALESCE(i.document_date, i.issued_on) AS documentDate,
    COALESCE(i.customer_email, s.email) AS customerEmail,COALESCE(i.customer_phone, s.phone) AS customerPhone,
    COALESCE(i.customer_address, NULLIF(CONCAT_WS(', ', NULLIF(s.city, ''), NULLIF(s.country, '')), '')) AS customerAddress,
    COALESCE(i.issuer_name, NULLIF(ps.invoice_company_name, ''), ps.project_name) AS issuerName,COALESCE(i.issuer_logo, ps.logo_url) AS issuerLogo,
    COALESCE(NULLIF(i.issuer_address, ''), NULLIF(ps.invoice_address, '')) AS issuerAddress,
    COALESCE(NULLIF(i.issuer_contact, ''), NULLIF(CONCAT_WS('\n', NULLIF(ps.invoice_phone, ''), NULLIF(ps.invoice_email, '')), '')) AS issuerContact,
    COALESCE(NULLIF(i.issuer_footer, ''), NULLIF(ps.invoice_footer, ''), NULLIF(ps.invoice_company_name, ''), ps.project_name) AS issuerFooter,
    COALESCE(NULLIF(i.issuer_footer_right, ''), NULLIF(ps.invoice_footer_right, '')) AS issuerFooterRight,
    COALESCE(i.customer_reference, s.reference_code) AS reference,
    COALESCE(i.subtotal, i.amount) AS subtotal,i.discount_amount AS discount,i.tax_rate AS taxRate,i.tax_label AS taxLabel,
    i.tax_amount AS taxAmount,i.version,CAST(c.customer_id AS CHAR) AS customerId,i.attachment_url AS attachmentUrl,
    CAST(COALESCE(p.received, 0) AS CHAR) AS paidAmount,
    CAST(GREATEST(i.amount - COALESCE(p.received, 0), 0) AS CHAR) AS outstandingBalance,
    CASE
      WHEN i.status = 'void' THEN 'void'
      WHEN COALESCE(p.received, 0) >= i.amount THEN 'paid'
      WHEN COALESCE(p.received, 0) > 0 THEN 'partially_paid'
      ELSE 'unpaid'
    END AS paymentStatus
    FROM finance_invoices i
    LEFT JOIN project_settings ps ON ps.id=1
    LEFT JOIN suppliers s ON s.id=i.supplier_id
    LEFT JOIN finance_booking_accounts b ON b.id=i.booking_id
    LEFT JOIN finance_invoice_customers c ON c.invoice_id=i.id
    LEFT JOIN (
      SELECT
        target_invoice_id,
        SUM(net_amount) AS received
      FROM (
        SELECT p.invoice_id AS target_invoice_id,
          SUM(CASE WHEN p.purpose IN ('customer_receipt', 'supplier_payment') THEN p.amount WHEN p.purpose IN ('customer_refund', 'supplier_refund') THEN -p.amount ELSE 0 END) AS net_amount
        FROM finance_payments p
        WHERE p.status='verified' AND p.invoice_id IS NOT NULL
        GROUP BY p.invoice_id
        UNION ALL
        SELECT i2.id AS target_invoice_id,
          SUM(CASE WHEN p.purpose IN ('customer_receipt', 'supplier_payment') THEN p.amount WHEN p.purpose IN ('customer_refund', 'supplier_refund') THEN -p.amount ELSE 0 END) AS net_amount
        FROM finance_payments p
        JOIN finance_invoices i2 ON i2.booking_id = p.booking_id AND (p.invoice_id IS NULL OR p.invoice_id <> i2.id)
        WHERE p.status='verified' AND p.booking_id IS NOT NULL
        GROUP BY i2.id
      ) combined_payments
      GROUP BY target_invoice_id
    ) p ON p.target_invoice_id = i.id
    WHERE i.id=?`,
    [id],
  );
  if (!rows[0]) throw new HttpError(404, 'NOT_FOUND');
  const [items] = await pool.execute<(RowDataPacket & InvoiceDocument['items'][number])[]>(
    'SELECT description,quantity,unit_price AS unitPrice,amount FROM finance_invoice_items WHERE invoice_id=? ORDER BY position',
    [id],
  );
  return { ...rows[0], items };
}
export async function lockEditableInvoice(connection: PoolConnection, id: string) {
  const [rows] = await connection.execute<RowDataPacket[]>(
    'SELECT status,version,request_key FROM finance_invoices WHERE id=? FOR UPDATE',
    [id],
  );
  if (!rows[0]) throw new HttpError(404, 'NOT_FOUND');
  // Source snapshots are owned by their future adapter, not this editor.
  if (!rows[0].request_key) throw new HttpError(409, 'INVOICE_NOT_EDITABLE');
  return rows[0];
}
export async function requireInvoiceBooking(connection: PoolConnection, input: InvoiceInput) {
  if (!input.bookingId) return;
  const [rows] = await connection.execute<RowDataPacket[]>(
    `SELECT b.currency FROM finance_booking_accounts b
    JOIN finance_sources s ON s.code=b.source_code AND s.status='connected' WHERE b.id=? FOR UPDATE`,
    [input.bookingId],
  );
  if (!rows[0]) throw new HttpError(409, 'BOOKING_SOURCE_NOT_CONNECTED');
  if (rows[0].currency !== input.currency) throw new HttpError(400, 'INVOICE_CURRENCY_MISMATCH');
}
export async function saveInvoiceContent(
  connection: PoolConnection,
  id: string,
  input: InvoiceInput,
  totals: InvoiceTotals,
) {
  const [[linked]] = await connection.execute<RowDataPacket[]>(
    'SELECT CAST(customer_id AS CHAR) AS customerId FROM finance_invoice_customers WHERE invoice_id=?',
    [id],
  );
  if (linked && input.customerId && input.customerId !== linked.customerId)
    throw new HttpError(409, 'INVOICE_CUSTOMER_MISMATCH');
  const customerId: string | undefined = linked?.customerId ?? input.customerId;
  if (customerId && input.bookingId) {
    const [[booking]] = await connection.execute<RowDataPacket[]>(
      'SELECT CAST(customer_id AS CHAR) AS customerId FROM finance_booking_accounts WHERE id=?',
      [input.bookingId],
    );
    if (booking?.customerId !== customerId) throw new HttpError(409, 'INVOICE_CUSTOMER_MISMATCH');
  }
  if (customerId && !linked) {
    const [[customer]] = await connection.execute<RowDataPacket[]>(
      "SELECT id FROM customers WHERE id=? AND archived_at IS NULL AND status<>'Suspended' FOR UPDATE",
      [customerId],
    );
    if (!customer) throw new HttpError(400, 'CUSTOMER_UNAVAILABLE');
    await connection.execute(
      'INSERT INTO finance_invoice_customers (invoice_id,customer_id) VALUES (?,?)',
      [id, customerId],
    );
  }
  await connection.execute(
    `UPDATE finance_invoices SET booking_id=?,bill_to=?,currency=?,amount=?,document_date=?,due_on=?,
    customer_email=?,customer_phone=?,customer_address=?,issuer_address=?,issuer_contact=?,customer_reference=?,
    subtotal=?,discount_amount=?,tax_rate=?,tax_label=?,tax_amount=?,payment_terms=?,notes=? WHERE id=?`,
    [
      input.bookingId || null,
      input.billTo,
      input.currency,
      totals.total,
      input.documentDate,
      input.dueOn || null,
      input.customerEmail || null,
      input.customerPhone || null,
      input.customerAddress || null,
      input.issuerAddress || null,
      input.issuerContact || null,
      input.reference || null,
      totals.subtotal,
      totals.discount,
      input.taxRate,
      input.taxLabel || null,
      totals.taxAmount,
      input.terms || null,
      input.notes || null,
      id,
    ],
  );
  await connection.execute('DELETE FROM finance_invoice_items WHERE invoice_id=?', [id]);
  for (const [index, item] of input.items.entries())
    await connection.execute(
      'INSERT INTO finance_invoice_items (invoice_id,position,description,quantity,unit_price,amount) VALUES (?,?,?,?,?,?)',
      [id, index + 1, item.description, item.quantity, item.unitPrice, totals.lineAmounts[index]],
    );
}
export async function nextInvoiceNumber(connection: PoolConnection, year: number) {
  // Take an exclusive counter lock immediately. INSERT IGNORE can leave two
  // issuers holding shared locks that deadlock when upgraded by FOR UPDATE.
  await connection.execute(
    'INSERT INTO finance_invoice_counters (period,last_number) VALUES (?,0) ON DUPLICATE KEY UPDATE last_number=last_number',
    [year],
  );
  const [rows] = await connection.execute<RowDataPacket[]>(
    'SELECT last_number FROM finance_invoice_counters WHERE period=? FOR UPDATE',
    [year],
  );
  const next = Number(rows[0].last_number) + 1;
  await connection.execute('UPDATE finance_invoice_counters SET last_number=? WHERE period=?', [
    next,
    year,
  ]);
  return `INV-${year}-${String(next).padStart(6, '0')}`;
}
