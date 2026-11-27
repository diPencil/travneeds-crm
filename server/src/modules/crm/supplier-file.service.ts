import type { RowDataPacket, ResultSetHeader } from 'mysql2/promise';
import type { AuthUser } from '../../../../shared/auth/auth.contracts.js';
import type {
  SupplierBalance,
  SupplierLedgerType,
  SupplierLedgerEntryItem,
  SupplierFileOverview,
  SupplierStatementResponse,
  SupplierStatementTransaction,
  SupplierStatementSummary,
} from '../../../../shared/crm/supplier-file.contracts.js';
import { decimalToMinor, minorToDecimal } from '../../../../shared/finance/money.js';
import { pool, transaction } from '../../database/pool.js';
import { HttpError } from '../../http/errors.js';
import { writeAuditEvent } from '../audit/audit.repository.js';
import { readRecord } from './crm.service.js';
import type {
  supplierFundInput,
  supplierAdjustInput,
  supplierStatementQueryInput,
} from './crm.validation.js';
import type { z } from 'zod';

interface BalanceAccountRow extends RowDataPacket {
  id: number;
  supplier_id: number;
  currency: string;
  current_balance: string;
}

interface LedgerEntryRow extends RowDataPacket {
  id: number;
  reference: string;
  currency: string;
  type: SupplierLedgerType;
  direction: 'credit' | 'debit';
  amount: string;
  balance_before: string;
  balance_after: string;
  transaction_date: string;
  payment_method: string | null;
  external_reference: string | null;
  notes: string | null;
  created_by: string;
  created_by_name: string | null;
  created_at: string;
}

export async function readSupplierFile(
  supplierId: string,
  actor: AuthUser,
): Promise<SupplierFileOverview> {
  const supplier = await readRecord('suppliers', supplierId);
  if (supplier.archivedAt && !actor.roles.includes('admin')) {
    throw new HttpError(403, 'FORBIDDEN');
  }

  const [accountRows] = await pool.execute<BalanceAccountRow[]>(
    'SELECT id, currency, current_balance FROM supplier_balance_accounts WHERE supplier_id = ? ORDER BY currency ASC',
    [supplierId],
  );

  const [aggregates] = await pool.execute<RowDataPacket[]>(
    `SELECT currency,
      COALESCE(SUM(CASE WHEN direction = 'credit' AND type = 'funding' THEN amount ELSE 0 END), 0) AS totalFunded,
      COALESCE(SUM(CASE WHEN direction = 'debit' AND type <> 'direct_settlement' THEN amount ELSE 0 END), 0) AS totalUsed
    FROM supplier_ledger_entries
    WHERE supplier_id = ?
    GROUP BY currency`,
    [supplierId],
  );

  const aggMap = new Map<string, { totalFunded: string; totalUsed: string }>();
  for (const row of aggregates) {
    aggMap.set(row.currency, {
      totalFunded: String(row.totalFunded),
      totalUsed: String(row.totalUsed),
    });
  }

  const balances: SupplierBalance[] = accountRows.map((acc) => {
    const agg = aggMap.get(acc.currency) ?? { totalFunded: '0.00', totalUsed: '0.00' };
    const curBal = String(acc.current_balance);
    const isNegative = curBal.startsWith('-');
    return {
      currency: acc.currency,
      currentBalance: curBal,
      totalFunded: agg.totalFunded,
      totalUsed: agg.totalUsed,
      isNegative,
    };
  });

  const [recentRows] = await pool.execute<LedgerEntryRow[]>(
    `SELECT e.id, e.reference, e.currency, e.type, e.direction, e.amount,
      e.balance_before AS balanceBefore, e.balance_after AS balanceAfter,
      DATE_FORMAT(e.transaction_date, '%Y-%m-%d') AS transactionDate,
      e.payment_method AS paymentMethod, e.external_reference AS externalReference,
      e.notes, e.created_by, u.full_name AS createdByName, e.created_at AS createdAt
    FROM supplier_ledger_entries e
    LEFT JOIN users u ON u.id = e.created_by
    WHERE e.supplier_id = ?
    ORDER BY e.transaction_date DESC, e.id DESC
    LIMIT 25`,
    [supplierId],
  );

  const recentLedger: SupplierLedgerEntryItem[] = recentRows.map((row) => ({
    id: String(row.id),
    reference: row.reference,
    currency: row.currency,
    type: row.type,
    direction: row.direction,
    amount: String(row.amount),
    balanceBefore: String(row.balanceBefore),
    balanceAfter: String(row.balanceAfter),
    transactionDate: row.transactionDate,
    paymentMethod: row.paymentMethod,
    externalReference: row.externalReference,
    notes: row.notes,
    createdByName: row.createdByName,
    createdAt: String(row.createdAt),
  }));

  return {
    supplier,
    balances,
    recentLedger,
  };
}

export async function fundSupplierBalance(
  supplierId: string,
  input: z.infer<typeof supplierFundInput>,
  actorId: string,
): Promise<SupplierLedgerEntryItem> {
  return await transaction(async (connection) => {
    const [supplierRows] = await connection.execute<RowDataPacket[]>(
      'SELECT id, full_name, archived_at FROM suppliers WHERE id = ? FOR UPDATE',
      [supplierId],
    );
    if (!supplierRows[0]) throw new HttpError(404, 'NOT_FOUND');
    if (supplierRows[0].archived_at) throw new HttpError(400, 'SUPPLIER_ARCHIVED');

    await connection.execute(
      `INSERT INTO supplier_balance_accounts (supplier_id, currency, current_balance)
       VALUES (?, ?, '0.00')
       ON DUPLICATE KEY UPDATE id=LAST_INSERT_ID(id)`,
      [supplierId, input.currency],
    );

    const [accountRows] = await connection.execute<BalanceAccountRow[]>(
      'SELECT id, currency, current_balance FROM supplier_balance_accounts WHERE supplier_id = ? AND currency = ? FOR UPDATE',
      [supplierId, input.currency],
    );
    const account = accountRows[0];
    if (!account) throw new HttpError(500, 'BALANCE_ACCOUNT_ERROR');

    const beforeMinor = decimalToMinor(String(account.current_balance));
    const fundMinor = decimalToMinor(input.amount);
    const afterMinor = beforeMinor + fundMinor;
    const afterDecimal = minorToDecimal(afterMinor);

    await connection.execute(
      'UPDATE supplier_balance_accounts SET current_balance = ?, updated_at = CURRENT_TIMESTAMP(6) WHERE id = ?',
      [afterDecimal, account.id],
    );

    const year = new Date().getFullYear();
    const [counterRows] = await connection.execute<RowDataPacket[]>(
      'SELECT COALESCE(MAX(CAST(SUBSTRING(reference, 14) AS UNSIGNED)), 0) AS maxSeq FROM supplier_ledger_entries WHERE reference LIKE ? FOR UPDATE',
      [`SUP-LED-${year}-%`],
    );
    const nextSeq = String(Number(counterRows[0]?.maxSeq ?? 0) + 1).padStart(5, '0');
    const reference = `SUP-LED-${year}-${nextSeq}`;

    const [insertResult] = await connection.execute<ResultSetHeader>(
      `INSERT INTO supplier_ledger_entries (
        reference, supplier_id, supplier_balance_account_id, currency,
        type, direction, amount, balance_before, balance_after,
        transaction_date, payment_method, external_reference, notes, created_by
      ) VALUES (?, ?, ?, ?, 'funding', 'credit', ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        reference,
        supplierId,
        account.id,
        input.currency,
        minorToDecimal(fundMinor),
        minorToDecimal(beforeMinor),
        afterDecimal,
        input.transactionDate,
        input.paymentMethod,
        input.externalReference || null,
        input.notes || null,
        actorId,
      ],
    );

    await writeAuditEvent(connection, {
      action: 'supplier.balance_funded',
      actorId,
      entityType: 'supplier',
      entityId: supplierId,
      module: 'suppliers',
      details: `Funded ${input.amount} ${input.currency} for supplier ${supplierRows[0].full_name}`,
    });

    const [createdRows] = await connection.execute<LedgerEntryRow[]>(
      `SELECT e.id, e.reference, e.currency, e.type, e.direction, e.amount,
        e.balance_before AS balanceBefore, e.balance_after AS balanceAfter,
        DATE_FORMAT(e.transaction_date, '%Y-%m-%d') AS transactionDate,
        e.payment_method AS paymentMethod, e.external_reference AS externalReference,
        e.notes, e.created_by, u.full_name AS createdByName, e.created_at AS createdAt
      FROM supplier_ledger_entries e
      LEFT JOIN users u ON u.id = e.created_by
      WHERE e.id = ?`,
      [insertResult.insertId],
    );

    const row = createdRows[0];
    return {
      id: String(row.id),
      reference: row.reference,
      currency: row.currency,
      type: row.type,
      direction: row.direction,
      amount: String(row.amount),
      balanceBefore: String(row.balanceBefore),
      balanceAfter: String(row.balanceAfter),
      transactionDate: row.transactionDate,
      paymentMethod: row.paymentMethod,
      externalReference: row.externalReference,
      notes: row.notes,
      createdByName: row.createdByName,
      createdAt: String(row.createdAt),
    };
  });
}

export async function adjustSupplierBalance(
  supplierId: string,
  input: z.infer<typeof supplierAdjustInput>,
  actorId: string,
): Promise<SupplierLedgerEntryItem> {
  return await transaction(async (connection) => {
    const [supplierRows] = await connection.execute<RowDataPacket[]>(
      'SELECT id, full_name, archived_at FROM suppliers WHERE id = ? FOR UPDATE',
      [supplierId],
    );
    if (!supplierRows[0]) throw new HttpError(404, 'NOT_FOUND');
    if (supplierRows[0].archived_at) throw new HttpError(400, 'SUPPLIER_ARCHIVED');

    await connection.execute(
      `INSERT INTO supplier_balance_accounts (supplier_id, currency, current_balance)
       VALUES (?, ?, '0.00')
       ON DUPLICATE KEY UPDATE id=LAST_INSERT_ID(id)`,
      [supplierId, input.currency],
    );

    const [accountRows] = await connection.execute<BalanceAccountRow[]>(
      'SELECT id, currency, current_balance FROM supplier_balance_accounts WHERE supplier_id = ? AND currency = ? FOR UPDATE',
      [supplierId, input.currency],
    );
    const account = accountRows[0];
    if (!account) throw new HttpError(500, 'BALANCE_ACCOUNT_ERROR');

    const beforeMinor = decimalToMinor(String(account.current_balance));
    let adjMinor = decimalToMinor(input.amount);
    if (input.direction === 'debit' && adjMinor > 0n) {
      adjMinor = -adjMinor;
    } else if (input.direction === 'credit' && adjMinor < 0n) {
      adjMinor = -adjMinor;
    }
    const afterMinor = beforeMinor + adjMinor;
    const afterDecimal = minorToDecimal(afterMinor);

    const direction: 'credit' | 'debit' = adjMinor > 0n ? 'credit' : 'debit';
    const absMinor = adjMinor < 0n ? -adjMinor : adjMinor;

    await connection.execute(
      'UPDATE supplier_balance_accounts SET current_balance = ?, updated_at = CURRENT_TIMESTAMP(6) WHERE id = ?',
      [afterDecimal, account.id],
    );

    const year = new Date().getFullYear();
    const [counterRows] = await connection.execute<RowDataPacket[]>(
      'SELECT COALESCE(MAX(CAST(SUBSTRING(reference, 14) AS UNSIGNED)), 0) AS maxSeq FROM supplier_ledger_entries WHERE reference LIKE ? FOR UPDATE',
      [`SUP-LED-${year}-%`],
    );
    const nextSeq = String(Number(counterRows[0]?.maxSeq ?? 0) + 1).padStart(5, '0');
    const reference = `SUP-LED-${year}-${nextSeq}`;

    const [insertResult] = await connection.execute<ResultSetHeader>(
      `INSERT INTO supplier_ledger_entries (
        reference, supplier_id, supplier_balance_account_id, currency,
        type, direction, amount, balance_before, balance_after,
        transaction_date, payment_method, external_reference, notes, created_by
      ) VALUES (?, ?, ?, ?, 'adjustment', ?, ?, ?, ?, ?, NULL, NULL, ?, ?)`,
      [
        reference,
        supplierId,
        account.id,
        input.currency,
        direction,
        minorToDecimal(absMinor),
        minorToDecimal(beforeMinor),
        afterDecimal,
        input.transactionDate,
        input.reason,
        actorId,
      ],
    );

    await writeAuditEvent(connection, {
      action: 'supplier.balance_adjusted',
      actorId,
      entityType: 'supplier',
      entityId: supplierId,
      module: 'suppliers',
      details: `Adjusted balance by ${input.amount} ${input.currency} for supplier ${supplierRows[0].full_name}`,
    });

    const [createdRows] = await connection.execute<LedgerEntryRow[]>(
      `SELECT e.id, e.reference, e.currency, e.type, e.direction, e.amount,
        e.balance_before AS balanceBefore, e.balance_after AS balanceAfter,
        DATE_FORMAT(e.transaction_date, '%Y-%m-%d') AS transactionDate,
        e.payment_method AS paymentMethod, e.external_reference AS externalReference,
        e.notes, e.created_by, u.full_name AS createdByName, e.created_at AS createdAt
      FROM supplier_ledger_entries e
      LEFT JOIN users u ON u.id = e.created_by
      WHERE e.id = ?`,
      [insertResult.insertId],
    );

    const row = createdRows[0];
    return {
      id: String(row.id),
      reference: row.reference,
      currency: row.currency,
      type: row.type,
      direction: row.direction,
      amount: String(row.amount),
      balanceBefore: String(row.balanceBefore),
      balanceAfter: String(row.balanceAfter),
      transactionDate: row.transactionDate,
      paymentMethod: row.paymentMethod,
      externalReference: row.externalReference,
      notes: row.notes,
      createdByName: row.createdByName,
      createdAt: String(row.createdAt),
    };
  });
}

export async function readSupplierStatement(
  supplierId: string,
  query: z.infer<typeof supplierStatementQueryInput>,
  actor: AuthUser,
): Promise<SupplierStatementResponse> {
  const supplier = await readRecord('suppliers', supplierId);
  if (supplier.archivedAt && !actor.roles.includes('admin')) {
    throw new HttpError(403, 'FORBIDDEN');
  }

  const [currRows] = await pool.execute<RowDataPacket[]>(
    `SELECT DISTINCT currency FROM (
      SELECT currency FROM supplier_balance_accounts WHERE supplier_id = ?
      UNION
      SELECT currency FROM supplier_ledger_entries WHERE supplier_id = ?
    ) currencies ORDER BY currency ASC`,
    [supplierId, supplierId],
  );

  const currencies = currRows.map((r) => String(r.currency));
  const [settings] = await pool.query<RowDataPacket[]>(
    'SELECT base_currency AS baseCurrency FROM project_settings WHERE id = 1',
  );
  const baseCurrency = String(settings[0]?.baseCurrency || 'USD');

  let currency = query.currency.toUpperCase();
  if (!currency || !currencies.includes(currency)) {
    currency = currencies[0] || baseCurrency;
  }
  if (!currencies.includes(currency)) {
    currencies.unshift(currency);
  }

  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');

  const startDate = query.startDate || `${year}-${month}-01`;
  const endDate = query.endDate || `${year}-${month}-${day}`;

  const [allEntries] = await pool.execute<LedgerEntryRow[]>(
    `SELECT e.id, e.reference, e.currency, e.type, e.direction, e.amount,
      e.balance_before AS balanceBefore, e.balance_after AS balanceAfter,
      DATE_FORMAT(e.transaction_date, '%Y-%m-%d') AS transactionDate,
      e.payment_method AS paymentMethod, e.external_reference AS externalReference,
      e.notes, e.created_by, u.full_name AS createdByName, e.created_at AS createdAt
    FROM supplier_ledger_entries e
    LEFT JOIN users u ON u.id = e.created_by
    WHERE e.supplier_id = ? AND e.currency = ? AND e.transaction_date <= ?
    ORDER BY e.transaction_date ASC, e.id ASC`,
    [supplierId, currency, endDate],
  );

  let openingBalanceMinor = 0n;
  const periodEntries: LedgerEntryRow[] = [];

  for (const entry of allEntries) {
    if (entry.transactionDate < startDate) {
      if (entry.type !== 'direct_settlement') {
        const amtMinor = decimalToMinor(String(entry.amount));
        if (entry.direction === 'credit') {
          openingBalanceMinor += amtMinor;
        } else {
          openingBalanceMinor -= amtMinor;
        }
      }
    } else {
      periodEntries.push(entry);
    }
  }

  let runningBalanceMinor = openingBalanceMinor;
  let totalCreditsMinor = 0n;
  let totalDebitsMinor = 0n;

  const calculatedTransactions: SupplierStatementTransaction[] = [];

  for (const entry of periodEntries) {
    const amtMinor = decimalToMinor(String(entry.amount));
    let debit: string | null = null;
    let credit: string | null = null;

    if (entry.type === 'direct_settlement') {
      // Direct settlement is paid directly (e.g. for booking) and does NOT deduct from the prepaid balance account
      debit = minorToDecimal(amtMinor);
    } else if (entry.direction === 'credit') {
      credit = minorToDecimal(amtMinor);
      runningBalanceMinor += amtMinor;
      totalCreditsMinor += amtMinor;
    } else {
      debit = minorToDecimal(amtMinor);
      runningBalanceMinor -= amtMinor;
      totalDebitsMinor += amtMinor;
    }

    calculatedTransactions.push({
      id: String(entry.id),
      reference: entry.reference,
      date: entry.transactionDate,
      type: entry.type,
      direction: entry.direction,
      debit,
      credit,
      amount: String(entry.amount),
      runningBalance: minorToDecimal(runningBalanceMinor),
      paymentMethod: entry.paymentMethod,
      externalReference: entry.externalReference,
      notes: entry.notes,
      createdByName: entry.createdByName,
    });
  }

  const netMovementMinor = totalCreditsMinor - totalDebitsMinor;
  const closingBalanceMinor = runningBalanceMinor;

  const summary: SupplierStatementSummary = {
    openingBalance: minorToDecimal(openingBalanceMinor),
    totalCredits: minorToDecimal(totalCreditsMinor),
    totalDebits: minorToDecimal(totalDebitsMinor),
    netMovement: minorToDecimal(netMovementMinor),
    closingBalance: minorToDecimal(closingBalanceMinor),
    currency,
    isNegative: closingBalanceMinor < 0n,
  };

  let filtered = calculatedTransactions;
  if (query.type) {
    filtered = filtered.filter((t) => t.type === query.type);
  }
  if (query.search) {
    const searchLower = query.search.toLowerCase();
    filtered = filtered.filter(
      (t) =>
        t.reference.toLowerCase().includes(searchLower) ||
        (t.notes && t.notes.toLowerCase().includes(searchLower)) ||
        (t.externalReference && t.externalReference.toLowerCase().includes(searchLower)),
    );
  }

  // Descending order for user display (latest first)
  const displayTransactions = [...filtered].reverse();

  const exportAll = query.exportAll === 'true';
  const pageSize = exportAll ? 10000 : (query.pageSize ?? 50);
  const totalTransactions = displayTransactions.length;
  const page = Math.max(1, query.page);
  const paginated = exportAll
    ? displayTransactions
    : displayTransactions.slice((page - 1) * pageSize, page * pageSize);

  return {
    supplier: {
      id: String(supplier.id),
      fullName: supplier.fullName,
      email: supplier.email,
      phone: supplier.phone,
      category: supplier.category || 'General',
      status: supplier.status,
      company: supplier.company,
    },
    currencies,
    currency,
    startDate,
    endDate,
    summary,
    transactions: paginated,
    totalTransactions,
    page,
    pageSize,
  };
}
