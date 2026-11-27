import type { ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import type { AuthUser } from '../../../../shared/auth/auth.contracts.js';
import {
  bookingTransitions,
  type BookingStatus,
  type CreateCatalogueBookingInput,
} from '../../../../shared/bookings/booking.contracts.js';
import type {
  QuotationContent,
  QuotationDocument,
  QuotationPrice,
} from '../../../../shared/quotations/quotation.contracts.js';
import { generateReferenceCode } from '../../../../shared/reference/reference-codes.js';
import { transaction } from '../../database/pool.js';
import { HttpError } from '../../http/errors.js';
import { writeAuditEvent } from '../audit/audit.repository.js';
import { readCatalogueEntry } from '../catalogue/catalogue.repository.js';
import { actorScope } from '../quotations/quotations.repository.js';
import { bookingScope, readBooking } from './bookings.repository.js';

export async function createBooking(
  actor: AuthUser,
  input: {
    quotationId: string;
    quotationVersion: number;
    requestKey: string;
    confirmImmediately?: boolean;
  },
) {
  const id = await transaction(async (connection) => {
    const scope = actorScope(actor);
    const [rows] = await connection.execute<RowDataPacket[]>(
      `SELECT q.reference,q.customer_id,q.status,q.created_by,q.current_version,q.valid_until>=UTC_DATE() AS valid
       FROM quotations q WHERE q.id=? AND ${scope.sql} FOR UPDATE`,
      [input.quotationId, ...scope.values],
    );
    const quote = rows[0];
    if (!quote) throw new HttpError(404, 'NOT_FOUND');
    const [existing] = await connection.execute<RowDataPacket[]>(
      'SELECT CAST(id AS CHAR) AS id,quotation_version,request_key,created_by FROM travel_bookings WHERE quotation_id=?',
      [input.quotationId],
    );
    if (existing[0]) {
      const booking = existing[0];
      if (
        booking.request_key === input.requestKey &&
        booking.quotation_version === input.quotationVersion &&
        booking.created_by === actor.id
      )
        return booking.id as string;
      throw new HttpError(409, 'QUOTATION_ALREADY_BOOKED');
    }
    if (quote.current_version !== input.quotationVersion)
      throw new HttpError(409, 'RECORD_CHANGED');
    if (!quote.valid || !['ready', 'sent', 'accepted'].includes(quote.status))
      throw new HttpError(409, 'QUOTATION_NOT_BOOKABLE');
    const [customers] = await connection.execute<RowDataPacket[]>(
      "SELECT id FROM customers WHERE id=? AND archived_at IS NULL AND status<>'Suspended' FOR UPDATE",
      [quote.customer_id],
    );
    if (!customers[0]) throw new HttpError(409, 'CUSTOMER_UNAVAILABLE');
    const [revisions] = await connection.execute<RowDataPacket[]>(
      'SELECT content_json,price_json,context_json FROM quotation_revisions WHERE quotation_id=? AND version=?',
      [input.quotationId, input.quotationVersion],
    );
    const revision = revisions[0];
    const price = revision?.price_json ? (JSON.parse(revision.price_json) as QuotationPrice) : null;
    const customer = revision
      ? (JSON.parse(revision.context_json) as Pick<QuotationDocument, 'customer'>).customer
      : null;
    if (!price || !customer || price.onRequestAddOns.length)
      throw new HttpError(409, 'QUOTATION_NOT_BOOKABLE');
    const content = JSON.parse(revision.content_json) as QuotationContent;

    const isAdmin = actor.roles.includes('admin');
    const confirmImmediately = isAdmin && Boolean(input.confirmImmediately);
    const bookingStatus = confirmImmediately ? 'confirmed' : 'pending';

    const bookingReference = generateReferenceCode('BK');
    const legacyBookingReference = `BK-${input.quotationId.padStart(6, '0')}`;
    const [account] = await connection.execute<ResultSetHeader>(
      `INSERT INTO finance_booking_accounts
       (source_code,source_booking_key,booking_reference,legacy_reference,customer_id,customer_name,agent_id,service_category,
        currency,total_amount,supplier_cost_total,total_cost,booked_at,synchronized_at,is_reporting)
       VALUES ('trips',?,?,?,?,?,?,?,?,?,?,?,UTC_TIMESTAMP(6),UTC_TIMESTAMP(6),?)`,
      [
        `quotation:${input.quotationId}`,
        bookingReference,
        legacyBookingReference,
        quote.customer_id,
        customer.fullName,
        quote.created_by,
        content.type,
        price.currency,
        price.total,
        price.supplierCost,
        price.totalCost,
        confirmImmediately,
      ],
    );
    const supplierIds = new Set(
      [...content.hotels, ...content.pricing.costItems]
        .map((entry) => entry.supplierId)
        .filter(Boolean),
    );
    for (const supplierId of supplierIds) {
      await connection.execute(
        'INSERT INTO finance_booking_suppliers (booking_id,supplier_id) VALUES (?,?)',
        [account.insertId, supplierId],
      );
    }
    const [created] = await connection.execute<ResultSetHeader>(
      `INSERT INTO travel_bookings (quotation_id,quotation_version,customer_id,finance_id,owner_id,created_by,request_key,status)
       VALUES (?,?,?,?,?,?,?,?)`,
      [
        input.quotationId,
        input.quotationVersion,
        quote.customer_id,
        account.insertId,
        quote.created_by,
        actor.id,
        input.requestKey,
        bookingStatus,
      ],
    );
    await connection.execute("UPDATE quotations SET status='booked' WHERE id=?", [
      input.quotationId,
    ]);
    await writeAuditEvent(connection, {
      actorId: actor.id,
      action: 'bookings.created',
      entityType: 'booking',
      entityId: String(created.insertId),
      module: 'bookings',
      details: `Quotation ${quote.reference}, revision ${input.quotationVersion}, status: ${bookingStatus}`,
    });
    return String(created.insertId);
  }).catch((error: unknown) => {
    if ((error as { code?: string } | null)?.code === 'ER_DUP_ENTRY')
      throw new HttpError(409, 'BOOKING_REQUEST_CONFLICT');
    throw error;
  });
  return readBooking(actor, { id });
}

export async function setBookingStatus(
  actor: AuthUser,
  id: string,
  version: number,
  status: BookingStatus,
) {
  await transaction(async (connection) => {
    const scope = bookingScope(actor);
    const [rows] = await connection.execute<(RowDataPacket & { status: BookingStatus })[]>(
      `SELECT b.status,b.version,b.finance_id FROM travel_bookings b WHERE b.id=? AND ${scope.clause} FOR UPDATE`,
      [id, ...scope.values],
    );
    const row = rows[0];
    if (!row) throw new HttpError(404, 'NOT_FOUND');
    if (row.version !== version) throw new HttpError(409, 'RECORD_CHANGED');
    if (!bookingTransitions[row.status].includes(status))
      throw new HttpError(409, 'INVALID_BOOKING_TRANSITION');
    await connection.execute('UPDATE travel_bookings SET status=?,version=version+1 WHERE id=?', [
      status,
      id,
    ]);
    await connection.execute(
      'UPDATE finance_booking_accounts SET is_reporting=?,synchronized_at=UTC_TIMESTAMP(6) WHERE id=?',
      [status === 'confirmed' || status === 'completed', row.finance_id],
    );
    if (status === 'cancelled') {
      await connection.execute(
        "UPDATE finance_invoices SET status='void' WHERE booking_id=? AND status='draft'",
        [row.finance_id],
      );
    }
    await writeAuditEvent(connection, {
      actorId: actor.id,
      action: `bookings.${status}`,
      entityType: 'booking',
      entityId: id,
      module: 'bookings',
    });
  });
  return readBooking(actor, { id });
}

export async function settleBookingCancellation(
  actor: AuthUser,
  id: string,
  input: {
    cancellationFee: string;
    refundAmount: string;
    supplierPenalty: string;
    reason?: string;
    requestKey: string;
  },
) {
  await transaction(async (connection) => {
    const [rows] = await connection.execute<RowDataPacket[]>(
      'SELECT b.id, b.status, b.version, b.finance_id, b.customer_id FROM travel_bookings b WHERE b.id=? FOR UPDATE',
      [id],
    );
    const tb = rows[0];
    if (!tb) throw new HttpError(404, 'NOT_FOUND');
    if (tb.status === 'cancelled') throw new HttpError(409, 'BOOKING_ALREADY_CANCELLED');

    const [accRows] = await connection.execute<RowDataPacket[]>(
      'SELECT id, currency, total_amount, supplier_cost_total FROM finance_booking_accounts WHERE id=? FOR UPDATE',
      [tb.finance_id],
    );
    const acc = accRows[0];
    if (!acc) throw new HttpError(404, 'FINANCE_ACCOUNT_NOT_FOUND');

    const [payRows] = await connection.execute<RowDataPacket[]>(
      `SELECT
        COALESCE(SUM(CASE WHEN purpose='customer_receipt' THEN amount WHEN purpose='customer_refund' THEN -amount ELSE 0 END), 0) AS received
       FROM finance_payments WHERE status='verified' AND booking_id=?`,
      [acc.id],
    );
    const paidAmount = parseFloat(payRows[0]?.received || '0');
    const cancellationFeeNum = parseFloat(input.cancellationFee || '0');
    const refundAmountNum = parseFloat(input.refundAmount || '0');
    const supplierPenaltyNum = parseFloat(input.supplierPenalty || '0');

    if (cancellationFeeNum < 0 || refundAmountNum < 0 || supplierPenaltyNum < 0) {
      throw new HttpError(422, 'NEGATIVE_AMOUNTS_NOT_ALLOWED');
    }

    if (paidAmount > 0 && refundAmountNum + cancellationFeeNum > paidAmount + 0.01) {
      throw new HttpError(422, 'REFUND_AND_FEE_EXCEED_PAID_AMOUNT');
    }

    let refundPaymentId: string | null = null;

    if (refundAmountNum > 0) {
      const refundCode = generateReferenceCode('PAY');
      const [refundResult] = await connection.execute<ResultSetHeader>(
        `INSERT INTO finance_payments (
          source_payment_key, payment_code, booking_id, purpose, currency,
          amount, method, settled_on, reference, notes, status, processed_by
        ) VALUES (?, ?, ?, 'customer_refund', ?, ?, 'Bank Transfer', CURRENT_DATE(), ?, ?, 'verified', ?)`,
        [
          crypto.randomUUID(),
          refundCode,
          acc.id,
          acc.currency,
          input.refundAmount,
          `Refund on Cancellation of Booking #${id}`,
          input.reason || 'Cancellation Refund',
          actor.id,
        ],
      );
      refundPaymentId = String(refundResult.insertId);
    }

    await connection.execute(
      `INSERT INTO finance_booking_cancellations (
        booking_id, travel_booking_id, currency, original_amount, paid_amount,
        cancellation_fee, refund_amount, supplier_penalty, refund_payment_id,
        reason, settled_by
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON DUPLICATE KEY UPDATE cancellation_fee=VALUES(cancellation_fee), refund_amount=VALUES(refund_amount)`,
      [
        acc.id,
        id,
        acc.currency,
        acc.total_amount,
        paidAmount.toFixed(2),
        input.cancellationFee || '0.00',
        input.refundAmount || '0.00',
        input.supplierPenalty || '0.00',
        refundPaymentId,
        input.reason || null,
        actor.id,
      ],
    );

    await connection.execute('UPDATE travel_bookings SET status=?, version=version+1 WHERE id=?', [
      'cancelled',
      id,
    ]);

    await connection.execute(
      'UPDATE finance_booking_accounts SET is_reporting=FALSE, synchronized_at=UTC_TIMESTAMP(6) WHERE id=?',
      [acc.id],
    );

    await connection.execute(
      "UPDATE finance_invoices SET status='void' WHERE booking_id=? AND status='draft'",
      [acc.id],
    );

    await writeAuditEvent(connection, {
      actorId: actor.id,
      action: 'bookings.cancelled_with_settlement',
      entityType: 'booking',
      entityId: id,
      module: 'bookings',
      details: `Cancelled with fee: ${input.cancellationFee} ${acc.currency}, refund: ${input.refundAmount} ${acc.currency}`,
    });
  });

  return readBooking(actor, { id });
}

export async function createCatalogueBooking(actor: AuthUser, input: CreateCatalogueBookingInput) {
  const id = await transaction(async (connection) => {
    // 1. Validate customer is active
    const [customers] = await connection.execute<RowDataPacket[]>(
      "SELECT id,full_name FROM customers WHERE id=? AND archived_at IS NULL AND status<>'Suspended' FOR UPDATE",
      [input.customerId],
    );
    if (!customers[0]) throw new HttpError(409, 'CUSTOMER_UNAVAILABLE');
    const customerName = customers[0].full_name as string;

    // 2. Validate catalogue entry is active
    const entry = await readCatalogueEntry(connection, input.catalogueEntryId);
    if (!entry.active) throw new HttpError(409, 'CATALOGUE_ENTRY_UNAVAILABLE');

    // 3. Validate agent exists and is active
    const [agents] = await connection.execute<RowDataPacket[]>(
      "SELECT id FROM users WHERE id=? AND status='active'",
      [input.agentId],
    );
    if (!agents[0]) throw new HttpError(409, 'AGENT_UNAVAILABLE');

    // 4. Idempotency check: same requestKey from same actor
    const [existing] = await connection.execute<RowDataPacket[]>(
      'SELECT CAST(id AS CHAR) AS id FROM travel_bookings WHERE request_key=?',
      [input.requestKey],
    );
    if (existing[0]) return existing[0].id as string;

    // 5. Build catalogue snapshot (immune to future catalogue changes)
    const snapshot = {
      entryId: entry.id,
      entryKind: entry.kind,
      startDate: input.startDate,
      endDate: input.endDate,
      adults: input.adults,
      children: input.children,
      infants: input.infants,
      notes: input.notes || null,
      cataloguePriceCurrency: entry.details.currency ?? null,
      cataloguePriceAmount: entry.details.price ?? null,
      catalogueCostAmount: entry.details.cost ?? null,
      supplierId: entry.details.supplierId ?? null,
    };

    // 6. Confirm immediately is admin-only
    const isAdmin = actor.roles.includes('admin');
    const confirmImmediately = isAdmin && input.confirmImmediately;
    const bookingStatus = confirmImmediately ? 'confirmed' : 'pending';

    const bookingReference = generateReferenceCode('BK');

    // 7. Determine service category from catalogue kind
    const categoryMap: Record<string, string> = {
      'travel-add-ons': 'travel-add-on',
      hotels: 'hotel',
      rooms: 'room',
      destinations: 'destination',
      'multi-day-categories': 'multi-day',
      meals: 'meal',
      amenities: 'amenity',
    };
    const serviceCategory = categoryMap[entry.kind] ?? entry.kind;

    // 8. Insert finance_booking_accounts record
    // supplierCostAmount NULL = unknown cost (never treat as zero)
    const [account] = await connection.execute<ResultSetHeader>(
      `INSERT INTO finance_booking_accounts
       (source_code,source_booking_key,booking_reference,customer_id,customer_name,agent_id,service_category,
        currency,total_amount,supplier_cost_total,total_cost,booked_at,synchronized_at,is_reporting)
       VALUES ('trips',?,?,?,?,?,?,?,?,?,?,UTC_TIMESTAMP(6),UTC_TIMESTAMP(6),?)`,
      [
        `catalogue:${input.requestKey}`,
        bookingReference,
        input.customerId,
        customerName,
        input.agentId,
        serviceCategory,
        input.currency,
        input.totalAmount,
        input.supplierCostAmount, // NULL if unknown
        input.supplierCostAmount, // total_cost = supplier cost for direct bookings
        confirmImmediately,
      ],
    );

    // 9. Insert supplier link if known
    if (entry.details.supplierId) {
      await connection.execute(
        'INSERT INTO finance_booking_suppliers (booking_id,supplier_id) VALUES (?,?)',
        [account.insertId, entry.details.supplierId],
      );
    }

    // 10. Insert travel_bookings record
    const [created] = await connection.execute<ResultSetHeader>(
      `INSERT INTO travel_bookings
       (quotation_id,quotation_version,booking_source,catalogue_entry_id,catalogue_entry_name_en,catalogue_entry_name_ar,
        catalogue_snapshot,customer_id,finance_id,owner_id,created_by,request_key,status)
       VALUES (NULL,NULL,'catalogue',?,?,?,?,?,?,?,?,?,?)`,
      [
        entry.id,
        entry.name.en || null,
        entry.name.ar || null,
        JSON.stringify(snapshot),
        input.customerId,
        account.insertId,
        input.agentId,
        actor.id,
        input.requestKey,
        bookingStatus,
      ],
    );

    await writeAuditEvent(connection, {
      actorId: actor.id,
      action: 'bookings.created',
      entityType: 'booking',
      entityId: String(created.insertId),
      module: 'bookings',
      details: `Catalogue entry ${entry.id} (${entry.name.en || entry.name.ar}), status: ${bookingStatus}`,
    });

    return String(created.insertId);
  }).catch((error: unknown) => {
    if ((error as { code?: string } | null)?.code === 'ER_DUP_ENTRY')
      throw new HttpError(409, 'BOOKING_REQUEST_CONFLICT');
    throw error;
  });
  return readBooking(actor, { id });
}
