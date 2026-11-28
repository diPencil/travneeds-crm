import { createHash } from 'node:crypto';
import type { ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import type { z } from 'zod';
import { generateReferenceCode } from '../../../../shared/reference/reference-codes.js';
import { calculateInvoice } from '../../../../shared/finance/invoice-calculation.js';
import { pool, transaction } from '../../database/pool.js';
import { HttpError } from '../../http/errors.js';
import { writeAuditEvent } from '../audit/audit.repository.js';
import { createInvoiceInput, updateInvoiceInput } from './invoice.validation.js';
import type { createSupplierInvoiceInput } from './payment.validation.js';
import * as repository from './invoice.repository.js';

export async function createInvoice(input: z.infer<typeof createInvoiceInput>, actorId: string) {
  const totals = calculateInvoice(input.items, input.discount, input.taxRate);
  const digest = createHash('sha256').update(JSON.stringify(input)).digest('hex');
  const id = await transaction(async (connection) => {
    await repository.requireInvoiceBooking(connection, input);
    const [settings] = await connection.execute<RowDataPacket[]>(
      'SELECT project_name,logo_url,invoice_company_name,invoice_address,invoice_phone,invoice_email,invoice_footer,invoice_footer_right FROM project_settings WHERE id=1',
    );
    if (!settings[0]) throw new HttpError(503, 'SETTINGS_UNAVAILABLE');
    const issuerName = settings[0].invoice_company_name || settings[0].project_name;
    const issuerFooter = settings[0].invoice_footer || issuerName;
    const issuerFooterRight = settings[0].invoice_footer_right || null;
    const defaultContact = [settings[0].invoice_phone, settings[0].invoice_email]
      .filter(Boolean)
      .join('\n');
    const referenceCode = generateReferenceCode('INV');
    await connection.execute(
      `INSERT INTO finance_invoices (request_key,request_digest,reference_code,party,bill_to,kind,status,currency,amount,issuer_name,issuer_logo,issuer_footer,issuer_footer_right,created_by)
      VALUES (?,?,?,'customer',?,'standard','draft',?,?,?,?,?,?,?) ON DUPLICATE KEY UPDATE id=LAST_INSERT_ID(id)`,
      [
        input.requestKey,
        digest,
        referenceCode,
        input.billTo,
        input.currency,
        totals.total,
        issuerName,
        settings[0].logo_url,
        issuerFooter,
        issuerFooterRight,
        actorId,
      ],
    );
    const [rows] = await connection.execute<RowDataPacket[]>(
      'SELECT CAST(id AS CHAR) AS id,request_digest,subtotal FROM finance_invoices WHERE request_key=? FOR UPDATE',
      [input.requestKey],
    );
    const row = rows[0];
    if (row.request_digest !== digest) throw new HttpError(409, 'INVOICE_REQUEST_CONFLICT');
    if (row.subtotal !== null) return String(row.id);
    const normalizedInput = {
      ...input,
      issuerAddress: input.issuerAddress || settings[0].invoice_address || '',
      issuerContact: input.issuerContact || defaultContact,
    };
    await repository.saveInvoiceContent(connection, String(row.id), normalizedInput, totals);
    await writeAuditEvent(connection, {
      actorId,
      action: 'finance.invoice_created',
      entityType: 'invoice',
      entityId: String(row.id),
      module: 'finance',
    });
    return String(row.id);
  });
  return { invoice: await repository.readInvoiceDocument(id) };
}
export async function updateInvoice(
  id: string,
  input: z.infer<typeof updateInvoiceInput>,
  actorId: string,
) {
  const totals = calculateInvoice(input.items, input.discount, input.taxRate);
  await transaction(async (connection) => {
    const invoice = await repository.lockEditableInvoice(connection, id);
    if (invoice.status !== 'draft') throw new HttpError(409, 'INVOICE_IMMUTABLE');
    if (invoice.version !== input.version) throw new HttpError(409, 'RECORD_CHANGED');
    await repository.requireInvoiceBooking(connection, input);
    await repository.saveInvoiceContent(connection, id, input, totals);
    await connection.execute('UPDATE finance_invoices SET version=version+1 WHERE id=?', [id]);
    await writeAuditEvent(connection, {
      actorId,
      action: 'finance.invoice_updated',
      entityType: 'invoice',
      entityId: id,
      module: 'finance',
    });
  });
  return { invoice: await repository.readInvoiceDocument(id) };
}
export async function issueInvoice(id: string, version: number, actorId: string) {
  await transaction(async (connection) => {
    const invoice = await repository.lockEditableInvoice(connection, id);
    if (invoice.status === 'issued') return;
    if (invoice.status !== 'draft') throw new HttpError(409, 'INVOICE_IMMUTABLE');
    if (invoice.version !== version) throw new HttpError(409, 'RECORD_CHANGED');
    const [rows] = await connection.execute<RowDataPacket[]>(
      'SELECT document_date,subtotal FROM finance_invoices WHERE id=?',
      [id],
    );
    if (!rows[0].document_date || rows[0].subtotal === null)
      throw new HttpError(409, 'INVOICE_INCOMPLETE');
    const number = await repository.nextInvoiceNumber(
      connection,
      Number(String(rows[0].document_date).slice(0, 4)),
    );
    await connection.execute(
      "UPDATE finance_invoices SET status='issued',invoice_number=?,issued_on=document_date,version=version+1 WHERE id=?",
      [number, id],
    );
    await writeAuditEvent(connection, {
      actorId,
      action: 'finance.invoice_issued',
      entityType: 'invoice',
      entityId: id,
      module: 'finance',
    });
  });
  return { invoice: await repository.readInvoiceDocument(id) };
}

export async function createSupplierInvoice(
  input: z.infer<typeof createSupplierInvoiceInput>,
  actorId: string,
  roles: string[],
) {
  if (!roles.includes('admin')) {
    // Check permission
    const [perm] = await pool.execute<RowDataPacket[]>(
      "SELECT status FROM system_role_permissions WHERE module_id='finance' AND action_id='supplier_invoice.record'",
    );
    if (perm[0]?.status === 'not_granted') throw new HttpError(403, 'FORBIDDEN');
  }

  return await transaction(async (connection) => {
    // 1. Verify supplier exists
    const [suppliers] = await connection.execute<RowDataPacket[]>(
      'SELECT id, full_name, archived_at FROM suppliers WHERE id = ? FOR UPDATE',
      [input.supplierId],
    );
    if (!suppliers[0]) throw new HttpError(404, 'SUPPLIER_NOT_FOUND');
    if (suppliers[0].archived_at) throw new HttpError(400, 'SUPPLIER_ARCHIVED');
    const supplierName = suppliers[0].full_name as string;

    // 2. If bookingId is provided, verify booking exists and matches currency
    let bookingId: string | null = null;
    if (input.bookingId && input.bookingId.trim()) {
      const [bookings] = await connection.execute<RowDataPacket[]>(
        'SELECT id, currency FROM finance_booking_accounts WHERE id = ?',
        [input.bookingId],
      );
      if (!bookings[0]) throw new HttpError(404, 'BOOKING_NOT_FOUND');
      if (bookings[0].currency !== input.currency) throw new HttpError(400, 'CURRENCY_MISMATCH');
      bookingId = String(bookings[0].id);

      // Link supplier to booking if not already linked
      await connection.execute(
        'INSERT IGNORE INTO finance_booking_suppliers (booking_id, supplier_id) VALUES (?, ?)',
        [bookingId, input.supplierId],
      );
    }

    const [settings] = await connection.execute<RowDataPacket[]>(
      'SELECT project_name, logo_url, invoice_company_name, invoice_address, invoice_phone, invoice_email, invoice_footer, invoice_footer_right FROM project_settings WHERE id=1',
    );
    const issuerName = settings[0]?.invoice_company_name || settings[0]?.project_name || null;
    const issuerAddress = settings[0]?.invoice_address || null;
    const issuerContact =
      [settings[0]?.invoice_phone, settings[0]?.invoice_email].filter(Boolean).join('\n') || null;
    const issuerFooter = settings[0]?.invoice_footer || issuerName;
    const issuerFooterRight = settings[0]?.invoice_footer_right || null;
    const referenceCode = generateReferenceCode('INV');
    const status = input.status || 'issued';
    const issuedOn = input.issuedOn || new Date().toISOString().slice(0, 10);
    const dueOn = input.dueOn || null;

    // Insert into finance_invoices
    const [result] = await connection.execute<ResultSetHeader>(
      `INSERT INTO finance_invoices (
        request_key, reference_code, invoice_number, party, supplier_id, booking_id,
        bill_to, kind, status, currency, amount, subtotal, document_date, issued_on, due_on,
        issuer_name, issuer_logo, issuer_address, issuer_contact, issuer_footer, issuer_footer_right, notes, attachment_url, created_by
      ) VALUES (?, ?, ?, 'supplier', ?, ?, ?, 'supplier', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        input.requestKey,
        referenceCode,
        input.invoiceNumber,
        input.supplierId,
        bookingId,
        supplierName,
        status,
        input.currency,
        input.amount,
        input.amount,
        issuedOn,
        issuedOn,
        dueOn,
        issuerName,
        settings[0]?.logo_url ?? null,
        issuerAddress,
        issuerContact,
        issuerFooter,
        issuerFooterRight,
        input.notes || null,
        input.attachmentUrl || null,
        actorId,
      ],
    );

    const invoiceId = String(result.insertId);
    const itemDescription = input.notes?.trim() || `Supplier Invoice · ${input.invoiceNumber}`;
    await connection.execute(
      'INSERT INTO finance_invoice_items (invoice_id, position, description, quantity, unit_price, amount) VALUES (?, 1, ?, 1, ?, ?)',
      [invoiceId, itemDescription, input.amount, input.amount],
    );

    await writeAuditEvent(connection, {
      actorId,
      action: 'finance.supplier_invoice_created',
      entityType: 'invoice',
      entityId: invoiceId,
      module: 'finance',
      details: `Created supplier invoice ${input.invoiceNumber} for supplier ${supplierName} (${input.amount} ${input.currency})`,
    });

    return { id: invoiceId };
  });
}

export async function approveSupplierInvoice(invoiceId: string, actorId: string, roles: string[]) {
  if (!roles.includes('admin')) {
    const [perm] = await pool.execute<RowDataPacket[]>(
      "SELECT status FROM system_role_permissions WHERE module_id='finance' AND action_id='supplier_invoice.approve'",
    );
    if (perm[0]?.status === 'not_granted') throw new HttpError(403, 'FORBIDDEN');
    if (perm[0]?.status === 'admin_only' && !roles.includes('admin'))
      throw new HttpError(403, 'FORBIDDEN');
  }

  return await transaction(async (connection) => {
    const [rows] = await connection.execute<RowDataPacket[]>(
      "SELECT id, status, invoice_number FROM finance_invoices WHERE id=? AND party='supplier' FOR UPDATE",
      [invoiceId],
    );
    if (!rows[0]) throw new HttpError(404, 'INVOICE_NOT_FOUND');
    if (rows[0].status === 'issued') return { id: invoiceId, status: 'issued' };
    if (rows[0].status !== 'draft') throw new HttpError(409, 'INVOICE_IMMUTABLE');

    await connection.execute(
      "UPDATE finance_invoices SET status='issued', issued_on=COALESCE(issued_on, CURRENT_DATE()) WHERE id=?",
      [invoiceId],
    );

    await writeAuditEvent(connection, {
      actorId,
      action: 'finance.supplier_invoice_approved',
      entityType: 'invoice',
      entityId: invoiceId,
      module: 'finance',
    });

    return { id: invoiceId, status: 'issued' };
  });
}
