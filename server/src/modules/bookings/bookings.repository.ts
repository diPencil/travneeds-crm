import type { RowDataPacket } from 'mysql2/promise';
import type { AuthUser } from '../../../../shared/auth/auth.contracts.js';
import type {
  Booking,
  BookingDirectory,
  BookingStatus,
} from '../../../../shared/bookings/booking.contracts.js';
import { pool } from '../../database/pool.js';
import { actualStatus } from '../quotations/quotations.repository.js';
import { HttpError } from '../../http/errors.js';

export function bookingScope(actor: AuthUser) {
  return actor.roles.includes('admin')
    ? { clause: '1=1', values: [] as string[] }
    : { clause: 'b.owner_id=?', values: [actor.id] };
}
const projection = `CAST(b.id AS CHAR) AS id,f.booking_reference AS reference,f.legacy_reference AS legacyReference,
CAST(b.quotation_id AS CHAR) AS quotationId,q.reference AS quotationReference,b.quotation_version AS quotationVersion,
b.booking_source AS bookingSource,
CAST(b.customer_id AS CHAR) AS customerId,cust.reference_code AS customerReference,f.customer_name AS customerName,
COALESCE(JSON_UNQUOTE(JSON_EXTRACT(r.content_json,'$.title.en')), b.catalogue_entry_name_en) AS titleEn,
COALESCE(JSON_UNQUOTE(JSON_EXTRACT(r.content_json,'$.title.ar')), b.catalogue_entry_name_ar) AS titleAr,
COALESCE(JSON_VALUE(b.quotation_booking_details,'$.startDate'), JSON_UNQUOTE(JSON_EXTRACT(r.content_json,'$.pricing.startDate')), JSON_UNQUOTE(JSON_EXTRACT(b.catalogue_snapshot,'$.startDate'))) AS startDate,
COALESCE(JSON_VALUE(b.quotation_booking_details,'$.endDate'), JSON_UNQUOTE(JSON_EXTRACT(r.content_json,'$.pricing.endDate')), JSON_UNQUOTE(JSON_EXTRACT(b.catalogue_snapshot,'$.endDate'))) AS endDate,
f.currency,f.total_amount AS total,b.status,b.version,CAST(b.finance_id AS CHAR) AS financeId,b.created_at AS createdAt,
c.cancellation_fee AS cancellationFee, c.refund_amount AS refundAmount, c.supplier_penalty AS supplierPenalty, c.reason AS cancellationReason, c.settled_at AS cancellationSettledAt`;
const from = `FROM travel_bookings b JOIN finance_booking_accounts f ON f.id=b.finance_id
LEFT JOIN quotations q ON q.id=b.quotation_id
LEFT JOIN quotation_revisions r ON r.quotation_id=q.id AND r.version=b.quotation_version
LEFT JOIN customers cust ON cust.id=b.customer_id
LEFT JOIN finance_booking_cancellations c ON c.travel_booking_id=b.id`;

function toBooking(row: RowDataPacket): Booking {
  const {
    titleEn,
    titleAr,
    cancellationFee,
    refundAmount,
    supplierPenalty,
    cancellationReason,
    cancellationSettledAt,
    ...booking
  } = row;
  const cancellationSettlement =
    cancellationFee !== null && cancellationFee !== undefined
      ? {
          cancellationFee: String(cancellationFee),
          refundAmount: String(refundAmount ?? '0.00'),
          supplierPenalty: String(supplierPenalty ?? '0.00'),
          reason: cancellationReason ? String(cancellationReason) : null,
          settledAt: String(cancellationSettledAt),
        }
      : null;
  return {
    ...booking,
    title: { en: titleEn, ar: titleAr },
    cancellationSettlement,
  } as Booking;
}
export async function readBooking(
  actor: AuthUser,
  identifier: { id: string } | { quotationId: string },
) {
  const scope = bookingScope(actor);
  const [rows] = await pool.execute<RowDataPacket[]>(
    `SELECT ${projection} ${from} WHERE ${scope.clause} AND ${'id' in identifier ? 'b.id' : 'b.quotation_id'}=?`,
    [...scope.values, 'id' in identifier ? identifier.id : identifier.quotationId],
  );
  if (!rows[0]) throw new HttpError(404, 'NOT_FOUND');
  return toBooking(rows[0]);
}

export async function listBookings(
  actor: AuthUser,
  query: {
    page: number;
    search: string;
    status?: BookingStatus;
    customerId?: string;
    pageSize?: number;
    exportAll?: boolean;
  },
): Promise<BookingDirectory> {
  const scope = bookingScope(actor);
  const filters = [scope.clause];
  const values = [...scope.values];
  if (query.customerId) {
    filters.push('b.customer_id=?');
    values.push(query.customerId);
  }
  const metricsWhere = filters.join(' AND ');
  const [[statusRows], [totals], [currencyRows]] = await Promise.all([
    pool.execute<(RowDataPacket & { status: BookingStatus; count: string })[]>(
      `SELECT b.status,COUNT(*) AS count FROM travel_bookings b WHERE ${metricsWhere} GROUP BY b.status`,
      values,
    ),
    pool.execute<(RowDataPacket & BookingDirectory['totals'][number])[]>(
      `SELECT f.currency,SUM(f.total_amount) AS amount FROM travel_bookings b
      JOIN finance_booking_accounts f ON f.id=b.finance_id WHERE ${metricsWhere}
      AND b.status IN ('confirmed','completed') GROUP BY f.currency ORDER BY f.currency`,
      values,
    ),
    pool.query<RowDataPacket[]>(
      'SELECT DISTINCT currency FROM finance_booking_accounts ' +
        'UNION SELECT base_currency AS currency FROM project_settings ' +
        'UNION SELECT code AS currency FROM project_currencies ' +
        'ORDER BY currency',
    ),
  ]);
  const counts = { pending: 0, confirmed: 0, completed: 0, cancelled: 0 };
  for (const row of statusRows) counts[row.status] = Number(row.count);
  const currencies = currencyRows.map((r) => String(r.currency));
  if (query.status) {
    filters.push('b.status=?');
    values.push(query.status);
  }
  if (query.search) {
    const search = `%${query.search.replace(/[!%_]/g, '!$&')}%`;
    filters.push(
      "(f.booking_reference LIKE ? ESCAPE '!' OR f.legacy_reference LIKE ? ESCAPE '!' OR f.customer_name LIKE ? ESCAPE '!' OR q.reference LIKE ? ESCAPE '!' OR q.legacy_reference LIKE ? ESCAPE '!' OR cust.reference_code LIKE ? ESCAPE '!' OR b.catalogue_entry_name_en LIKE ? ESCAPE '!' OR b.catalogue_entry_name_ar LIKE ? ESCAPE '!' OR CAST(b.id AS CHAR) LIKE ? ESCAPE '!' OR CONCAT('BK-', b.id) LIKE ? ESCAPE '!' OR CONCAT('TN-BK-', b.id) LIKE ? ESCAPE '!')",
    );
    values.push(
      search,
      search,
      search,
      search,
      search,
      search,
      search,
      search,
      search,
      search,
      search,
    );
  }
  const where = `WHERE ${filters.join(' AND ')}`;
  const [countRows] = await pool.execute<RowDataPacket[]>(
    `SELECT COUNT(*) AS total ${from} ${where}`,
    values,
  );
  const total = Number(countRows[0]?.total ?? 0);
  if (query.exportAll && total > 10000) throw new HttpError(422, 'EXPORT_TOO_LARGE');
  const pageSize = query.exportAll ? 10000 : (query.pageSize ?? 50);
  const offset = query.exportAll ? 0 : (query.page - 1) * pageSize;
  const [rows] = await pool.execute<RowDataPacket[]>(
    `SELECT ${projection} ${from} ${where} ORDER BY b.id DESC LIMIT ? OFFSET ?`,
    [...values, pageSize, offset],
  );
  return {
    bookings: rows.map(toBooking),
    total,
    page: query.page,
    pageSize,
    counts,
    totals,
    currencies,
  };
}

export async function bookingCandidates(actor: AuthUser, search: string, customerId?: string) {
  const scope = actor.roles.includes('admin') ? [] : [actor.id];
  const pattern = `%${search.replace(/[!%_]/g, '!$&')}%`;
  const [options] = await pool.execute<RowDataPacket[]>(
    `SELECT CAST(q.id AS CHAR) AS id,q.reference,${actualStatus} AS status,file.quotation_version AS version,
        JSON_VALUE(r.context_json,'$.customer.fullName') AS customerName,
        JSON_VALUE(r.price_json,'$.total') AS total,
        COALESCE(JSON_VALUE(r.price_json,'$.currency'),JSON_VALUE(r.content_json,'$.pricing.currency')) AS currency
     FROM quotation_booking_files file JOIN quotations q ON q.id=file.quotation_id
     JOIN quotation_revisions r ON r.quotation_id=file.quotation_id AND r.version=file.quotation_version
     WHERE q.status <> 'booked'
       AND NOT EXISTS (SELECT 1 FROM travel_bookings tb WHERE tb.quotation_id=q.id)
       ${scope.length ? 'AND q.created_by=?' : ''} ${customerId ? "AND JSON_VALUE(r.context_json,'$.customer.id')=?" : ''}
       AND (q.reference LIKE ? ESCAPE '!' OR COALESCE(JSON_VALUE(r.context_json,'$.customer.fullName'),'') LIKE ? ESCAPE '!')
     ORDER BY file.converted_at DESC,q.id DESC`,
    [...scope, ...(customerId ? [customerId] : []), pattern, pattern],
  );
  return options;
}
