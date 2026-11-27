import type { RowDataPacket } from 'mysql2/promise';
import { pool } from '../../database/pool.js';
import type {
  FinanceSource,
  FinanceOverview,
  FinanceInvoiceList,
  FinanceReports,
  FinanceOptions,
  FinancePayment,
} from '../../../../shared/finance/finance.contracts.js';
import type { FinanceQuery, FinanceInvoiceQuery } from './finance.validation.js';
import * as repository from './finance.repository.js';
import { readInvoiceDocument } from './invoice.repository.js';
import { HttpError } from '../../http/errors.js';

function sourceStatus(connected: boolean): FinanceSource {
  return {
    status: connected ? 'ready' : 'pending_trips',
    postingAvailable: false,
    manualInvoicesAvailable: true,
  };
}

async function resolveDefaultCurrency(requested?: string, connected = true): Promise<string> {
  const configuration = await repository.readFinanceConfiguration();
  if (requested) return requested;
  if (!connected) return configuration.baseCurrency;
  const reported = await repository.readReportedBookingValue();
  const hasBase = reported.some((r) => r.currency === configuration.baseCurrency);
  if (hasBase) return configuration.baseCurrency;
  if (reported.length > 0 && reported[0]?.currency) return reported[0].currency;
  return configuration.baseCurrency;
}

export async function readOptions(): Promise<FinanceOptions> {
  const configuration = await repository.readFinanceConfiguration();
  const defaultCurrency = await resolveDefaultCurrency(undefined, configuration.connected);
  return {
    ...(await repository.readFinanceOptions()),
    invoiceCurrencies: Intl.supportedValuesOf('currency'),
    baseCurrency: configuration.baseCurrency,
    defaultCurrency,
    source: sourceStatus(configuration.connected),
  };
}

export async function readOverview(
  query: FinanceQuery,
  exportAll = false,
): Promise<FinanceOverview> {
  const configuration = await repository.readFinanceConfiguration();
  const currency = await resolveDefaultCurrency(query.currency, configuration.connected);
  const source = sourceStatus(configuration.connected);
  if (!configuration.connected)
    return {
      source,
      currency,
      summary: null,
      bookings: [],
      total: 0,
      page: query.page,
      pageSize: 50,
    };
  return {
    source,
    currency,
    ...(await repository.readFinanceBookings(query, currency, exportAll)),
  };
}

export async function readInvoices(
  query: FinanceInvoiceQuery,
  exportAll = false,
): Promise<FinanceInvoiceList> {
  const configuration = await repository.readFinanceConfiguration();
  const currency = await resolveDefaultCurrency(query.currency, configuration.connected);
  const source = sourceStatus(configuration.connected);
  return {
    source,
    currency,
    ...(await repository.readFinanceInvoices(query, currency, exportAll)),
  };
}
export async function readReports(query: FinanceQuery): Promise<FinanceReports> {
  const overview = await readOverview(query);
  const groups =
    overview.source.status === 'ready'
      ? await repository.readFinanceReportGroups(query, overview.currency)
      : { monthly: [], categories: [], agents: [] };
  return {
    source: overview.source,
    currency: overview.currency,
    summary: overview.summary,
    ...groups,
  };
}
async function requireConnected() {
  const configuration = await repository.readFinanceConfiguration();
  if (!configuration.connected) throw new HttpError(409, 'BOOKING_SOURCE_NOT_CONNECTED');
  return sourceStatus(true);
}
export async function readBookingDetail(id: string) {
  const source = await requireConnected();
  return { source, ...(await repository.readFinanceBookingDetail(id)) };
}
export async function readInvoiceDetail(id: string) {
  const configuration = await repository.readFinanceConfiguration();
  const invoice = await readInvoiceDocument(id);
  const [payments] = await pool.execute<(RowDataPacket & FinancePayment)[]>(
    'SELECT CAST(p.id AS CHAR) AS id,p.payment_code AS paymentCode,p.purpose,p.status,p.amount,p.currency,p.method,COALESCE(p.payment_code,p.reference) AS reference,p.settled_on AS settledOn,u.full_name AS processedBy,p.notes FROM finance_payments p LEFT JOIN users u ON u.id=p.processed_by WHERE p.invoice_id=? ORDER BY p.id DESC',
    [id],
  );
  return {
    source: sourceStatus(configuration.connected),
    invoice,
    payments,
  };
}
