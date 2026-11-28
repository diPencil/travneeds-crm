import type {
  QuotationContent,
  QuotationDocument,
  QuotationPrice,
} from '../../../../shared/quotations/quotation.contracts.js';
import type { RowDataPacket } from 'mysql2/promise';
import type {
  FinanceBooking,
  FinanceSummary,
  FinanceInvoice,
  FinancePayment,
  FinanceReports,
  EligibleBooking,
  EligibleInvoice,
  EligibleTargetsResponse,
} from '../../../../shared/finance/finance.contracts.js';
import { pool } from '../../database/pool.js';
import { HttpError } from '../../http/errors.js';
import type { FinanceQuery, FinanceInvoiceQuery } from './finance.validation.js';

const connectedBookingAccounts =
  "FROM finance_booking_accounts b JOIN finance_sources source ON source.code=b.source_code AND source.status='connected'";

export async function readReportedBookingValue() {
  const [rows] = await pool.query<(RowDataPacket & { currency: string; amount: string })[]>(
    `SELECT b.currency,CAST(SUM(b.total_amount) AS CHAR) AS amount
     ${connectedBookingAccounts} WHERE b.is_reporting=TRUE GROUP BY b.currency ORDER BY b.currency`,
  );
  return rows;
}

// All calculations remain SQL DECIMAL values. mysql2 transports them as text.
// Invoices do not contribute to booking revenue: deposit/proforma documents
// could otherwise count the same booking more than once.
const bookingProjection = `SELECT CAST(b.id AS CHAR) AS id,CAST(b.customer_id AS CHAR) AS customerId,b.booking_reference AS reference,b.legacy_reference AS legacyReference,b.customer_name AS customer,
  COALESCE(tb.owner_id, b.agent_id) AS agentId,u.full_name AS agent,b.service_category AS category,b.currency,b.total_amount AS totalAmount,b.is_reporting AS isReporting,
  CAST(COALESCE(p.received,0) AS DECIMAL(20,2)) AS paidAmount,
  GREATEST(b.total_amount-COALESCE(p.received,0),0) AS outstandingBalance,
  CAST(COALESCE(p.supplierPaid,0) AS DECIMAL(20,2)) AS supplierPaid,
  b.supplier_cost_total AS supplierCost,b.total_cost AS totalCost,
  b.total_amount-b.total_cost AS profit,ROUND((b.total_amount-b.total_cost)/NULLIF(b.total_amount,0)*100,2) AS profitMargin,
  b.due_on AS dueOn,b.booked_at AS bookedAt,
  CASE WHEN b.total_amount<=COALESCE(p.received,0) THEN 'fully_paid'
    WHEN b.due_on<UTC_DATE() THEN 'overdue'
    WHEN COALESCE(p.received,0)>0 AND b.deposit_amount IS NOT NULL AND p.received<=b.deposit_amount THEN 'deposit_paid'
    WHEN COALESCE(p.received,0)>0 THEN 'partially_paid' ELSE 'unpaid' END AS paymentStatus,
  CAST(i.id AS CHAR) AS invoiceId,i.invoice_number AS invoiceNumber,i.status AS invoiceStatus,i.issued_on AS invoiceDate
  ${connectedBookingAccounts}
  LEFT JOIN travel_bookings tb ON tb.finance_id=b.id
  LEFT JOIN users u ON u.id=COALESCE(tb.owner_id, b.agent_id)
  LEFT JOIN (SELECT booking_id,
    SUM(CASE WHEN purpose='customer_receipt' THEN amount WHEN purpose='customer_refund' THEN -amount ELSE 0 END) AS received,
    SUM(CASE WHEN purpose='supplier_payment' THEN amount WHEN purpose='supplier_refund' THEN -amount ELSE 0 END) AS supplierPaid
    FROM finance_payments WHERE status='verified' GROUP BY booking_id) p ON p.booking_id=b.id
  LEFT JOIN finance_invoices i ON i.id=(SELECT MAX(latest.id) FROM finance_invoices latest WHERE latest.booking_id=b.id AND latest.party='customer' AND latest.status<>'void')`;

function bookingFilter(query: FinanceQuery, currency: string) {
  const clauses = ['e.currency = ?'];
  const values: (string | number)[] = [currency];
  if (query.search) {
    const pattern = `%${query.search.replace(/[!%_]/g, '!$&')}%`;
    clauses.push(
      "(e.reference LIKE ? ESCAPE '!' OR e.legacyReference LIKE ? ESCAPE '!' OR e.customer LIKE ? ESCAPE '!' OR e.agent LIKE ? ESCAPE '!' OR e.invoiceNumber LIKE ? ESCAPE '!' OR CAST(e.id AS CHAR) LIKE ? ESCAPE '!' OR CONCAT('BK-', e.id) LIKE ? ESCAPE '!' OR CONCAT('TN-BK-', e.id) LIKE ? ESCAPE '!')",
    );
    values.push(pattern, pattern, pattern, pattern, pattern, pattern, pattern, pattern);
  }
  if (query.agent) {
    clauses.push('e.agentId = ?');
    values.push(query.agent);
  }
  if (query.supplier) {
    clauses.push(
      'EXISTS (SELECT 1 FROM finance_booking_suppliers link WHERE link.booking_id=CAST(e.id AS UNSIGNED) AND link.supplier_id=?)',
    );
    values.push(query.supplier);
  }
  if (query.status) {
    clauses.push('e.paymentStatus = ?');
    values.push(query.status);
  }
  if (query.from) {
    clauses.push('e.bookedAt >= ?');
    values.push(`${query.from} 00:00:00`);
  }
  if (query.to) {
    clauses.push('e.bookedAt < DATE_ADD(?, INTERVAL 1 DAY)');
    values.push(`${query.to} 00:00:00`);
  }
  return { where: `WHERE ${clauses.join(' AND ')}`, values };
}
const summaryColumns = `COUNT(*) AS bookings,
  COALESCE(SUM(e.paidAmount),0.00) AS cashReceived,COALESCE(SUM(e.outstandingBalance),0.00) AS receivables,
  COALESCE(SUM(e.totalAmount),0.00) AS totalAmount,
  CASE WHEN COUNT(e.supplierCost)=COUNT(*) THEN COALESCE(SUM(GREATEST(e.supplierCost-e.supplierPaid,0)),0.00) ELSE NULL END AS supplierPayables,
  CASE WHEN COUNT(e.totalCost)=COUNT(*) THEN COALESCE(SUM(e.totalCost),0.00) ELSE NULL END AS totalCost,
  CASE WHEN COUNT(e.totalCost)=COUNT(*) THEN COALESCE(SUM(e.totalAmount-e.totalCost),0.00) ELSE NULL END AS netProfit,
  CASE WHEN COUNT(e.totalCost)=COUNT(*) THEN ROUND(SUM(e.totalAmount-e.totalCost)/NULLIF(SUM(e.totalAmount),0)*100,2) ELSE NULL END AS profitMargin,
  COALESCE(SUM(e.paymentStatus='overdue'),0) AS overdue`;

export async function readFinanceConfiguration() {
  const [sources] = await pool.query<RowDataPacket[]>(
    "SELECT status FROM finance_sources WHERE code='trips'",
  );
  const [settings] = await pool.query<RowDataPacket[]>(
    'SELECT base_currency AS baseCurrency FROM project_settings WHERE id=1',
  );
  if (!sources[0] || !settings[0]) throw new HttpError(503, 'FINANCE_CONFIGURATION_UNAVAILABLE');
  return {
    connected: sources[0].status === 'connected',
    baseCurrency: String(settings[0].baseCurrency),
  };
}
export async function readFinanceOptions() {
  const [agents] = await pool.query<(RowDataPacket & { id: string; name: string })[]>(
    "SELECT id,full_name AS name FROM users u WHERE status='active' OR EXISTS(SELECT 1 FROM finance_booking_accounts b WHERE b.agent_id=u.id) OR EXISTS(SELECT 1 FROM travel_bookings tb WHERE tb.owner_id=u.id) ORDER BY full_name",
  );
  const [suppliers] = await pool.query<(RowDataPacket & { id: string; name: string })[]>(
    'SELECT CAST(id AS CHAR) AS id,full_name AS name FROM suppliers s WHERE archived_at IS NULL OR EXISTS(SELECT 1 FROM finance_booking_suppliers link WHERE link.supplier_id=s.id) ORDER BY full_name',
  );
  const [customers] = await pool.query<(RowDataPacket & { id: string; name: string })[]>(
    "SELECT CAST(id AS CHAR) AS id, full_name AS name FROM customers WHERE archived_at IS NULL AND status<>'Suspended' ORDER BY full_name",
  );
  const [currencies] = await pool.query<RowDataPacket[]>(
    'SELECT DISTINCT currency FROM finance_booking_accounts ' +
      'UNION SELECT currency FROM finance_invoices ' +
      'UNION SELECT base_currency AS currency FROM project_settings ' +
      'UNION SELECT code AS currency FROM project_currencies ' +
      'ORDER BY currency',
  );
  const [settingsRows] = await pool.query<RowDataPacket[]>(
    'SELECT project_name, invoice_company_name, invoice_address, invoice_phone, invoice_email, invoice_footer, invoice_footer_right FROM project_settings WHERE id = 1',
  );
  const ps = settingsRows[0];
  return {
    agents,
    suppliers,
    customers,
    currencies: currencies.map((row) => String(row.currency)),
    invoiceDefaults: ps
      ? {
          companyName: String(ps.invoice_company_name || ps.project_name || ''),
          address: String(ps.invoice_address || ''),
          phone: String(ps.invoice_phone || ''),
          email: String(ps.invoice_email || ''),
          footer: String(ps.invoice_footer || ps.invoice_company_name || ps.project_name || ''),
          footerRight: String(ps.invoice_footer_right || 'All amounts are in {currency}'),
        }
      : undefined,
  };
}

export async function readEligibleTargets(customerId: string): Promise<EligibleTargetsResponse> {
  const [bookings] = await pool.execute<(RowDataPacket & EligibleBooking)[]>(
    `SELECT
      CAST(f.id AS CHAR) AS id,
      f.booking_reference AS reference,
      f.currency,
      CAST(f.total_amount AS CHAR) AS totalAmount,
      CAST(COALESCE(p.received, 0) AS CHAR) AS paidAmount,
      CAST(GREATEST(f.total_amount - COALESCE(p.received, 0), 0) AS CHAR) AS outstandingBalance,
      b.status,
      CASE
        WHEN f.total_amount <= COALESCE(p.received, 0) THEN 'fully_paid'
        WHEN COALESCE(p.received, 0) > 0 THEN 'partially_paid'
        ELSE 'unpaid'
      END AS paymentStatus
    FROM finance_booking_accounts f
    JOIN travel_bookings b ON b.finance_id = f.id
    LEFT JOIN (
      SELECT booking_id,
        SUM(CASE WHEN purpose='customer_receipt' THEN amount WHEN purpose='customer_refund' THEN -amount ELSE 0 END) AS received
      FROM finance_payments WHERE status='verified' GROUP BY booking_id
    ) p ON p.booking_id = f.id
    WHERE f.customer_id = ? AND b.status IN ('confirmed', 'completed')
      AND (f.total_amount - COALESCE(p.received, 0)) > 0
    ORDER BY f.id DESC`,
    [customerId],
  );

  const [invoices] = await pool.execute<(RowDataPacket & EligibleInvoice)[]>(
    `SELECT
      CAST(i.id AS CHAR) AS id,
      COALESCE(i.invoice_number, i.reference_code) AS number,
      i.reference_code AS referenceCode,
      CAST(i.booking_id AS CHAR) AS bookingId,
      f.booking_reference AS bookingReference,
      i.currency,
      CAST(i.amount AS CHAR) AS totalAmount,
      CAST(COALESCE(p.received, 0) AS CHAR) AS paidAmount,
      CAST(GREATEST(i.amount - COALESCE(p.received, 0), 0) AS CHAR) AS outstandingBalance,
      i.status
    FROM finance_invoices i
    LEFT JOIN finance_booking_accounts f ON f.id = i.booking_id
    LEFT JOIN finance_invoice_customers link ON link.invoice_id = i.id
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
    WHERE i.party = 'customer' AND i.status = 'issued'
      AND ((f.customer_id = ?) OR (i.booking_id IS NULL AND link.customer_id = ?))
      AND (i.amount - COALESCE(p.received, 0)) > 0
    ORDER BY i.id DESC`,
    [customerId, customerId],
  );

  return { bookings, invoices };
}
export async function readFinanceBookings(
  query: FinanceQuery,
  currency: string,
  exportAll = false,
) {
  const baseFilter = bookingFilter(query, currency);
  const filter = { ...baseFilter, where: baseFilter.where + ' AND e.isReporting=TRUE' };
  const [counts] = await pool.execute<RowDataPacket[]>(
    `SELECT COUNT(*) AS total FROM (${bookingProjection}) e ${filter.where}`,
    filter.values,
  );
  const total = Number(counts[0].total);
  if (exportAll && total > 10000) throw new HttpError(422, 'EXPORT_TOO_LARGE');
  const pageSize = exportAll ? 10000 : (query.pageSize ?? 50);
  const sortMap: Record<string, string> = {
    reference: 'e.reference',
    customer: 'e.customer',
    totalAmount: 'e.totalAmount',
    paidAmount: 'e.paidAmount',
    outstandingBalance: 'e.outstandingBalance',
    profit: 'e.profit',
    profitMargin: 'e.profitMargin',
    paymentStatus: 'e.paymentStatus',
    invoiceNumber: 'e.invoiceNumber',
    bookedAt: 'e.bookedAt',
  };
  const direction = query.sortDirection === 'desc' ? 'DESC' : 'ASC';
  const orderClause =
    query.sortKey && sortMap[query.sortKey]
      ? `${sortMap[query.sortKey]} ${direction}, e.bookedAt DESC, CAST(e.id AS UNSIGNED) DESC`
      : 'e.bookedAt DESC, CAST(e.id AS UNSIGNED) DESC';
  const [bookings] = await pool.execute<(RowDataPacket & FinanceBooking)[]>(
    `SELECT e.* FROM (${bookingProjection}) e ${filter.where} ORDER BY ${orderClause} LIMIT ? OFFSET ?`,
    [...filter.values, pageSize, exportAll ? 0 : (query.page - 1) * pageSize],
  );
  const [summaries] = await pool.execute<(RowDataPacket & FinanceSummary)[]>(
    `SELECT ${summaryColumns} FROM (${bookingProjection}) e ${filter.where}`,
    filter.values,
  );
  return {
    bookings,
    total,
    page: exportAll ? 1 : query.page,
    pageSize,
    summary: {
      ...summaries[0],
      bookings: Number(summaries[0].bookings),
      overdue: Number(summaries[0].overdue),
    },
  };
}
const invoiceColumns = `CAST(i.id AS CHAR) AS id,i.reference_code AS referenceCode,i.legacy_reference AS legacyReference,CAST(i.booking_id AS CHAR) AS bookingId,e.reference AS bookingReference,i.invoice_number AS number,i.party,CAST(i.supplier_id AS CHAR) AS supplierId,i.bill_to AS billTo,i.kind,i.status,i.currency,i.amount,i.issued_on AS issuedOn,i.due_on AS dueOn,i.payment_terms AS terms,i.notes,i.attachment_url AS attachmentUrl,
  CAST(COALESCE(p.received, 0) AS CHAR) AS paidAmount,
  CAST(GREATEST(i.amount - COALESCE(p.received, 0), 0) AS CHAR) AS outstandingBalance,
  CASE
    WHEN i.status = 'void' THEN 'void'
    WHEN COALESCE(p.received, 0) >= i.amount THEN 'paid'
    WHEN COALESCE(p.received, 0) > 0 THEN 'partially_paid'
    ELSE 'unpaid'
  END AS paymentStatus`;

const invoicePaymentJoin = `LEFT JOIN (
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
) p ON p.target_invoice_id = i.id`;

export async function readFinanceInvoices(
  query: FinanceInvoiceQuery,
  currency: string,
  exportAll = false,
) {
  const filter = bookingFilter({ ...query, search: '' }, currency);
  let where =
    filter.where.replace('e.currency = ?', 'i.currency = ?') +
    ' AND (i.booking_id IS NULL OR e.id IS NOT NULL)';
  const values = [...filter.values];
  if (query.search) {
    const pattern = `%${query.search.replace(/[!%_]/g, '!$&')}%`;
    where +=
      " AND (i.reference_code LIKE ? ESCAPE '!' OR i.legacy_reference LIKE ? ESCAPE '!' OR i.invoice_number LIKE ? ESCAPE '!' OR i.bill_to LIKE ? ESCAPE '!' OR e.reference LIKE ? ESCAPE '!' OR CAST(i.id AS CHAR) LIKE ? ESCAPE '!' OR CONCAT('INV-', i.id) LIKE ? ESCAPE '!' OR CONCAT('TN-INV-', i.id) LIKE ? ESCAPE '!')";
    values.push(pattern, pattern, pattern, pattern, pattern, pattern, pattern, pattern);
  }
  if (query.party) {
    where += ' AND i.party=?';
    values.push(query.party);
  }
  if (query.invoiceStatus) {
    where += ' AND i.status=?';
    values.push(query.invoiceStatus);
  }
  const from = `FROM finance_invoices i LEFT JOIN (${bookingProjection}) e ON CAST(e.id AS UNSIGNED)=i.booking_id ${invoicePaymentJoin} ${where}`;
  const [counts] = await pool.execute<RowDataPacket[]>(`SELECT COUNT(*) AS total ${from}`, values);
  const total = Number(counts[0].total);
  if (exportAll && total > 10000) throw new HttpError(422, 'EXPORT_TOO_LARGE');
  const pageSize = exportAll ? 10000 : (query.pageSize ?? 50);
  const invoiceSortMap: Record<string, string> = {
    number: 'i.invoice_number',
    referenceCode: 'i.reference_code',
    bookingReference: 'e.reference',
    billTo: 'i.bill_to',
    kind: 'i.kind',
    amount: 'i.amount',
    issuedOn: 'i.issued_on',
    dueOn: 'i.due_on',
    status: 'i.status',
  };
  const invoiceDirection = query.sortDirection === 'desc' ? 'DESC' : 'ASC';
  const invoiceOrderClause =
    query.sortKey && invoiceSortMap[query.sortKey]
      ? `${invoiceSortMap[query.sortKey]} ${invoiceDirection}, i.id DESC`
      : 'i.id DESC';
  const [invoices] = await pool.execute<(RowDataPacket & FinanceInvoice)[]>(
    `SELECT ${invoiceColumns} ${from} ORDER BY ${invoiceOrderClause} LIMIT ? OFFSET ?`,
    [...values, pageSize, exportAll ? 0 : (query.page - 1) * pageSize],
  );
  return { invoices, total, page: exportAll ? 1 : query.page, pageSize };
}
export async function readFinanceBookingDetail(id: string) {
  const [bookings] = await pool.execute<(RowDataPacket & FinanceBooking)[]>(
    `SELECT e.* FROM (${bookingProjection}) e WHERE e.id=?`,
    [id],
  );
  if (!bookings[0]) throw new HttpError(404, 'NOT_FOUND');
  const [payments] = await pool.execute<(RowDataPacket & FinancePayment)[]>(
    'SELECT CAST(p.id AS CHAR) AS id,p.payment_code AS paymentCode,p.purpose,p.status,p.amount,p.currency,p.method,COALESCE(p.payment_code,p.reference) AS reference,p.settled_on AS settledOn,u.full_name AS processedBy,p.notes FROM finance_payments p LEFT JOIN users u ON u.id=p.processed_by WHERE p.booking_id=? ORDER BY p.id DESC',
    [id],
  );
  const [invoices] = await pool.execute<(RowDataPacket & FinanceInvoice)[]>(
    `SELECT ${invoiceColumns} FROM finance_invoices i JOIN (${bookingProjection}) e ON CAST(e.id AS UNSIGNED)=i.booking_id ${invoicePaymentJoin} WHERE i.booking_id=? ORDER BY i.id DESC`,
    [id],
  );
  const [rows] = await pool.execute<RowDataPacket[]>(
    `SELECT r.content_json,r.price_json,r.context_json,b.quotation_booking_details
    FROM travel_bookings b JOIN quotation_revisions r ON r.quotation_id=b.quotation_id AND r.version=b.quotation_version
    WHERE b.finance_id=?`,
    [id],
  );
  const snapshot = rows[0];
  if (!snapshot) return { booking: bookings[0], payments, invoices };
  const content = JSON.parse(snapshot.content_json) as QuotationContent;
  const price = snapshot.price_json ? (JSON.parse(snapshot.price_json) as QuotationPrice) : null;
  const { customer } = JSON.parse(snapshot.context_json) as Pick<QuotationDocument, 'customer'>;
  const bookingDetails = snapshot.quotation_booking_details
    ? (JSON.parse(snapshot.quotation_booking_details) as {
        baseSellingPrice?: string | null;
        onRequest?: { name?: { en: string; ar: string }; price: string }[];
      })
    : null;
  const supplements = bookingDetails?.onRequest ?? [];
  const items = [
    {
      description: (content.title.en || content.title.ar || bookings[0].reference).slice(0, 500),
      quantity: '1',
      unitPrice:
        bookingDetails?.baseSellingPrice ?? price?.travelersTotal ?? bookings[0].totalAmount,
    },
    ...(price && price.addOnTotal !== '0.00'
      ? [
          {
            description: 'Selected trip add-ons / إضافات الرحلة',
            quantity: '1',
            unitPrice: price.addOnTotal,
          },
        ]
      : []),
    ...(price && price.additionalHotelTotal !== '0.00'
      ? [
          {
            description: 'Hotel and rooms / الفندق والغرف',
            quantity: '1',
            unitPrice: price.additionalHotelTotal,
          },
        ]
      : []),
    ...supplements.map(({ name, price }) => ({
      description: (name?.en || name?.ar || 'On-request service / خدمة حسب الطلب').slice(0, 500),
      quantity: '1',
      unitPrice: price,
    })),
  ];
  return {
    booking: bookings[0],
    payments,
    invoices,
    invoiceDefaults: { items, email: customer?.email ?? null, phone: customer?.phone ?? null },
  };
}
function fillChronologicalTimeline(
  rows: (RowDataPacket & FinanceReports['monthly'][number])[],
  from?: string,
  to?: string,
  isDaily = false,
): FinanceReports['monthly'] {
  const map = new Map<string, FinanceReports['monthly'][number]>();
  for (const row of rows) {
    map.set(row.month, row);
  }

  if (
    from &&
    to &&
    /^\d{4}-\d{2}-\d{2}$/.test(from) &&
    /^\d{4}-\d{2}-\d{2}$/.test(to) &&
    from <= to
  ) {
    if (isDaily) {
      const current = new Date(from + 'T00:00:00Z');
      const end = new Date(to + 'T00:00:00Z');
      const timeline: FinanceReports['monthly'] = [];
      while (current <= end) {
        const key = current.toISOString().slice(0, 10);
        const existing = map.get(key);
        if (existing) {
          timeline.push({
            month: key,
            bookings: Number(existing.bookings),
            revenue: existing.revenue ?? '0.00',
            cost:
              existing.cost === null || existing.cost === undefined ? null : String(existing.cost),
            profit:
              existing.profit === null || existing.profit === undefined
                ? null
                : String(existing.profit),
          });
        } else {
          timeline.push({
            month: key,
            bookings: 0,
            revenue: '0.00',
            cost: '0.00',
            profit: '0.00',
          });
        }
        current.setUTCDate(current.getUTCDate() + 1);
      }
      return timeline;
    }

    const startParts = from.split('-').map(Number);
    const endParts = to.split('-').map(Number);
    let curYear = startParts[0];
    let curMonth = startParts[1];
    const endYear = endParts[0];
    const endMonth = endParts[1];
    const timeline: FinanceReports['monthly'] = [];
    while (curYear < endYear || (curYear === endYear && curMonth <= endMonth)) {
      const key = `${curYear}-${String(curMonth).padStart(2, '0')}`;
      const existing = map.get(key);
      if (existing) {
        timeline.push({
          month: key,
          bookings: Number(existing.bookings),
          revenue: existing.revenue ?? '0.00',
          cost:
            existing.cost === null || existing.cost === undefined ? null : String(existing.cost),
          profit:
            existing.profit === null || existing.profit === undefined
              ? null
              : String(existing.profit),
        });
      } else {
        timeline.push({
          month: key,
          bookings: 0,
          revenue: '0.00',
          cost: '0.00',
          profit: '0.00',
        });
      }
      curMonth++;
      if (curMonth > 12) {
        curMonth = 1;
        curYear++;
      }
    }
    return timeline;
  }

  if (rows.length > 0) {
    const startParts = rows[0].month.split('-').map(Number);
    const lastRowMonth = rows[rows.length - 1].month;
    const nowMonth = new Date().toISOString().slice(0, 7);
    const endMonthStr = lastRowMonth > nowMonth ? lastRowMonth : nowMonth;
    const endParts = endMonthStr.split('-').map(Number);
    let curYear = startParts[0];
    let curMonth = startParts[1];
    const endYear = endParts[0];
    const endMonth = endParts[1];
    const timeline: FinanceReports['monthly'] = [];
    while (curYear < endYear || (curYear === endYear && curMonth <= endMonth)) {
      const key = `${curYear}-${String(curMonth).padStart(2, '0')}`;
      const existing = map.get(key);
      if (existing) {
        timeline.push({
          month: key,
          bookings: Number(existing.bookings),
          revenue: existing.revenue ?? '0.00',
          cost:
            existing.cost === null || existing.cost === undefined ? null : String(existing.cost),
          profit:
            existing.profit === null || existing.profit === undefined
              ? null
              : String(existing.profit),
        });
      } else {
        timeline.push({
          month: key,
          bookings: 0,
          revenue: '0.00',
          cost: '0.00',
          profit: '0.00',
        });
      }
      curMonth++;
      if (curMonth > 12) {
        curMonth = 1;
        curYear++;
      }
    }
    return timeline;
  }

  return rows.map((row) => ({
    month: row.month,
    bookings: Number(row.bookings),
    revenue: row.revenue ?? '0.00',
    cost: row.cost === null || row.cost === undefined ? null : String(row.cost),
    profit: row.profit === null || row.profit === undefined ? null : String(row.profit),
  }));
}

export async function readFinanceReportGroups(query: FinanceQuery, currency: string) {
  const { where, values } = bookingFilter(query, currency);
  let groupFormat = '%Y-%m';
  let isDaily = false;
  if (query.from && query.to) {
    const fromTime = new Date(query.from + 'T00:00:00Z').getTime();
    const toTime = new Date(query.to + 'T00:00:00Z').getTime();
    const diffDays = Math.round((toTime - fromTime) / (1000 * 60 * 60 * 24));
    if (diffDays <= 35) {
      groupFormat = '%Y-%m-%d';
      isDaily = true;
    }
  }
  const aggregates = `COUNT(*) AS bookings,SUM(e.totalAmount) AS revenue,
    CASE WHEN COUNT(e.totalCost)=COUNT(*) THEN SUM(e.totalCost) ELSE NULL END AS cost,
    CASE WHEN COUNT(e.totalCost)=COUNT(*) THEN SUM(e.totalAmount-e.totalCost) ELSE NULL END AS profit`;
  const agentAggregates = `COUNT(*) AS bookings,SUM(e.totalAmount) AS revenue,
    COALESCE(SUM(e.paidAmount),0.00) AS cashReceived,
    COALESCE(SUM(e.outstandingBalance),0.00) AS outstandingBalance,
    CASE WHEN COUNT(e.totalCost)=COUNT(*) THEN SUM(e.totalCost) ELSE NULL END AS cost,
    CASE WHEN COUNT(e.totalCost)=COUNT(*) THEN SUM(e.totalAmount-e.totalCost) ELSE NULL END AS profit`;
  const from = `FROM (${bookingProjection}) e ${where} AND e.isReporting=TRUE`;
  const [monthly] = await pool.execute<(RowDataPacket & FinanceReports['monthly'][number])[]>(
    `SELECT DATE_FORMAT(e.bookedAt,'${groupFormat}') AS month,${aggregates} ${from} GROUP BY DATE_FORMAT(e.bookedAt,'${groupFormat}') ORDER BY month`,
    values,
  );
  const [categories] = await pool.execute<(RowDataPacket & FinanceReports['categories'][number])[]>(
    `SELECT e.category AS name,${aggregates} ${from} GROUP BY e.category ORDER BY e.category`,
    values,
  );
  const [agents] = await pool.execute<(RowDataPacket & FinanceReports['agents'][number])[]>(
    `SELECT e.agentId AS id,e.agent AS name,${agentAggregates},CASE WHEN COUNT(e.totalCost)=COUNT(*) THEN ROUND(SUM(e.totalAmount-e.totalCost)/NULLIF(SUM(e.totalAmount),0)*100,2) ELSE NULL END AS margin ${from} GROUP BY e.agentId,e.agent ORDER BY e.agent`,
    values,
  );
  return {
    monthly: fillChronologicalTimeline(monthly, query.from, query.to, isDaily),
    categories: categories.map((row) => ({ ...row, bookings: Number(row.bookings) })),
    agents: agents.map((row) => ({
      id: row.id ? String(row.id) : null,
      name: row.name ? String(row.name) : null,
      bookings: Number(row.bookings),
      revenue: row.revenue !== null && row.revenue !== undefined ? String(row.revenue) : '0.00',
      cashReceived:
        row.cashReceived !== null && row.cashReceived !== undefined
          ? String(row.cashReceived)
          : '0.00',
      outstandingBalance:
        row.outstandingBalance !== null && row.outstandingBalance !== undefined
          ? String(row.outstandingBalance)
          : '0.00',
      cost: row.cost === null || row.cost === undefined ? null : String(row.cost),
      profit: row.profit === null || row.profit === undefined ? null : String(row.profit),
      margin: row.margin === null || row.margin === undefined ? null : String(row.margin),
    })),
  };
}
