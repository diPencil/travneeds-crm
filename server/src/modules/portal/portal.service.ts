import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { isIP } from 'node:net';
import { actualStatus } from '../quotations/quotations.repository.js';
import type { RowDataPacket } from 'mysql2/promise';
import type {
  PortalAccessInfo,
  PortalBookingRecord,
  PortalCompany,
  PortalInvoiceRecord,
  PortalOverview,
  PortalQuotationDetail,
  PortalQuotationRecord,
  PortalDocumentRecord,
  PortalPermissionMatrixResponse,
  PortalMatrixCustomer,
  PortalUser,
} from '../../../../shared/portal/portal.contracts.js';
import { PORTAL_MODULES } from '../../../../shared/portal/portal.contracts.js';
import { pool, transaction } from '../../database/pool.js';
import { HttpError } from '../../http/errors.js';
import { writeAuditEvent } from '../audit/audit.repository.js';
import { hashPassword } from '../auth/passwords.js';

function generateRandomPassword(): string {
  // Generates clean 12-char alphanumeric password
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789!@#$';
  const bytes = randomBytes(12);
  let result = '';
  for (let i = 0; i < 12; i++) {
    result += chars[bytes[i] % chars.length];
  }
  return result;
}

export async function getPortalAccess(customerId: string): Promise<PortalAccessInfo> {
  const [rows] = await pool.execute<
    (RowDataPacket & {
      id: string;
      email: string;
      full_name: string;
      status: 'active' | 'disabled';
      must_change_password: number;
      portal_invited_at: string | null;
      portal_disabled_at: string | null;
      last_login_at: string | null;
    })[]
  >(
    'SELECT id, email, full_name, status, must_change_password, portal_invited_at, portal_disabled_at, last_login_at FROM customer_portal_users WHERE customer_id = ?',
    [customerId],
  );

  const permissions = await getCustomerPortalPermissions(customerId);

  const user = rows[0];
  if (!user) {
    return {
      enabled: false,
      email: null,
      fullName: null,
      lastLoginAt: null,
      invitedAt: null,
      disabledAt: null,
      mustChangePassword: true,
      permissions,
    };
  }

  return {
    enabled: user.status === 'active' && user.portal_disabled_at === null,
    email: user.email,
    fullName: user.full_name,
    lastLoginAt: user.last_login_at,
    invitedAt: user.portal_invited_at,
    disabledAt: user.portal_disabled_at,
    mustChangePassword: Boolean(user.must_change_password),
    permissions,
  };
}

export async function enablePortalAccess(
  customerId: string,
  email: string,
  actorId: string,
): Promise<{ password: string; email: string }> {
  const [customers] = await pool.execute<RowDataPacket[]>(
    "SELECT id, full_name, company, email, type, archived_at FROM customers WHERE id = ? AND type = 'Corporate'",
    [customerId],
  );
  const customer = customers[0];
  if (!customer) throw new HttpError(404, 'CORPORATE_CUSTOMER_NOT_FOUND');
  if (customer.archived_at) throw new HttpError(409, 'CUSTOMER_ARCHIVED');

  const targetEmail = (email || customer.email || '').trim().toLowerCase();
  if (!targetEmail || !targetEmail.includes('@')) {
    throw new HttpError(400, 'VALID_EMAIL_REQUIRED');
  }

  const generatedPassword = generateRandomPassword();
  const passwordHash = await hashPassword(generatedPassword);

  await transaction(async (connection) => {
    const [existing] = await connection.execute<RowDataPacket[]>(
      'SELECT id FROM customer_portal_users WHERE customer_id = ? FOR UPDATE',
      [customerId],
    );

    if (existing[0]) {
      await connection.execute(
        `UPDATE customer_portal_users
         SET email = ?, full_name = ?, password_hash = ?, status = 'active',
             must_change_password = 1, portal_disabled_at = NULL, portal_invited_at = UTC_TIMESTAMP(6),
             updated_at = UTC_TIMESTAMP(6)
         WHERE id = ?`,
        [targetEmail, customer.company || customer.full_name, passwordHash, existing[0].id],
      );
    } else {
      await connection.execute(
        `INSERT INTO customer_portal_users
         (id, customer_id, email, full_name, password_hash, status, must_change_password, portal_invited_at)
         VALUES (?, ?, ?, ?, ?, 'active', 1, UTC_TIMESTAMP(6))`,
        [
          randomUUID(),
          customerId,
          targetEmail,
          customer.company || customer.full_name,
          passwordHash,
        ],
      );
    }

    await writeAuditEvent(connection, {
      actorId,
      action: 'customer.portal_enabled',
      entityType: 'customer',
      entityId: customerId,
      module: 'customers',
      details: `Corporate portal access enabled for customer ID ${customerId} (${targetEmail})`,
    });
  });

  return { password: generatedPassword, email: targetEmail };
}

export async function disablePortalAccess(customerId: string, actorId: string): Promise<void> {
  await transaction(async (connection) => {
    await connection.execute(
      `UPDATE customer_portal_users
       SET status = 'disabled', portal_disabled_at = UTC_TIMESTAMP(6), updated_at = UTC_TIMESTAMP(6)
       WHERE customer_id = ?`,
      [customerId],
    );
    await connection.execute('DELETE FROM customer_portal_sessions WHERE customer_id = ?', [
      customerId,
    ]);
    await writeAuditEvent(connection, {
      actorId,
      action: 'customer.portal_disabled',
      entityType: 'customer',
      entityId: customerId,
      module: 'customers',
      details: `Corporate portal access disabled for customer ID ${customerId}`,
    });
  });
}

export async function resetPortalPassword(
  customerId: string,
  actorId: string,
): Promise<{ password: string }> {
  const [rows] = await pool.execute<RowDataPacket[]>(
    'SELECT id, email FROM customer_portal_users WHERE customer_id = ?',
    [customerId],
  );
  const user = rows[0];
  if (!user) throw new HttpError(404, 'PORTAL_USER_NOT_FOUND');

  const generatedPassword = generateRandomPassword();
  const passwordHash = await hashPassword(generatedPassword);

  await transaction(async (connection) => {
    await connection.execute(
      `UPDATE customer_portal_users
       SET password_hash = ?, must_change_password = 1, portal_invited_at = UTC_TIMESTAMP(6), updated_at = UTC_TIMESTAMP(6)
       WHERE id = ?`,
      [passwordHash, user.id],
    );
    await connection.execute('DELETE FROM customer_portal_sessions WHERE portal_user_id = ?', [
      user.id,
    ]);
    await writeAuditEvent(connection, {
      actorId,
      action: 'customer.portal_password_reset',
      entityType: 'customer',
      entityId: customerId,
      module: 'customers',
      details: `Password reset for customer portal user ID ${user.id}`,
    });
  });

  return { password: generatedPassword };
}

export async function getPortalCompany(customerId: string): Promise<PortalCompany> {
  const [rows] = await pool.execute<
    (RowDataPacket & {
      id: string;
      full_name: string;
      company: string;
      email: string | null;
      phone: string | null;
      nationality: string | null;
      status: string;
      type: 'Corporate';
      assigned_name: string | null;
    })[]
  >(
    `SELECT CAST(c.id AS CHAR) AS id, c.full_name, c.company, c.email, c.phone, c.nationality, c.status, c.type,
            u.full_name AS assigned_name
     FROM customers c
     LEFT JOIN users u ON u.id = c.assigned_user_id
     WHERE c.id = ? AND c.type = 'Corporate' AND c.archived_at IS NULL`,
    [customerId],
  );

  const row = rows[0];
  if (!row) throw new HttpError(404, 'COMPANY_NOT_FOUND');

  return {
    id: String(row.id),
    fullName: row.full_name,
    company: row.company || row.full_name,
    email: row.email,
    phone: row.phone,
    nationality: row.nationality,
    status: row.status,
    type: 'Corporate',
    assignedName: row.assigned_name,
  };
}

export async function getPortalOverview(
  customerId: string,
  isPreview: boolean,
): Promise<PortalOverview> {
  const company = await getPortalCompany(customerId);
  const permissions = await getCustomerPortalPermissions(customerId);

  let quoteTotal = 0;
  if (permissions.quotations) {
    const [quoteCount] = await pool.execute<RowDataPacket[]>(
      "SELECT COUNT(*) AS total FROM quotations WHERE customer_id = ? AND status != 'draft'",
      [customerId],
    );
    quoteTotal = Number(quoteCount[0]?.total ?? 0);
  }

  let invoiceTotal = 0;
  if (permissions.invoices) {
    const [invoiceCount] = await pool.execute<RowDataPacket[]>(
      "SELECT COUNT(*) AS total FROM finance_invoices i JOIN finance_invoice_customers c ON c.invoice_id = i.id WHERE c.customer_id = ? AND i.status != 'Draft'",
      [customerId],
    );
    invoiceTotal = Number(invoiceCount[0]?.total ?? 0);
  }

  let bookingTotal = 0;
  if (permissions.bookings) {
    const [bookingCount] = await pool.execute<RowDataPacket[]>(
      "SELECT COUNT(*) AS total FROM travel_bookings WHERE customer_id = ? AND status IN ('confirmed', 'completed')",
      [customerId],
    );
    bookingTotal = Number(bookingCount[0]?.total ?? 0);
  }

  let docTotal = 0;
  if (permissions.documents) {
    const [docCount] = await pool.execute<RowDataPacket[]>(
      'SELECT COUNT(*) AS total FROM quotation_shares s JOIN quotations q ON q.id = s.quotation_id WHERE q.customer_id = ? AND s.revoked_at IS NULL',
      [customerId],
    );
    docTotal = Number(docCount[0]?.total ?? 0);
  }

  const [portalUser] = await pool.execute<RowDataPacket[]>(
    'SELECT must_change_password FROM customer_portal_users WHERE customer_id = ?',
    [customerId],
  );

  return {
    company,
    counts: {
      quotations: quoteTotal,
      invoices: invoiceTotal,
      bookings: bookingTotal,
      documents: docTotal,
    },
    mustChangePassword: Boolean(portalUser[0]?.must_change_password ?? false),
    isPreview,
  };
}

export async function getPortalQuotations(customerId: string): Promise<PortalQuotationRecord[]> {
  const [rows] = await pool.execute<RowDataPacket[]>(
    `SELECT CAST(q.id AS CHAR) AS id, q.reference, ${actualStatus} AS status, q.total, q.currency,
            q.trip_type AS tripType, DATE_FORMAT(q.valid_until, '%Y-%m-%d') AS validUntil,
            q.created_at AS createdAt, r.content_json AS contentJson
     FROM quotations q
     JOIN quotation_revisions r ON r.quotation_id = q.id AND r.version = q.current_version
     WHERE q.customer_id = ? AND q.status != 'draft'
     ORDER BY q.id DESC`,
    [customerId],
  );

  return rows.map((row) => {
    let title = row.tripType;
    try {
      const parsed = JSON.parse(row.contentJson);
      if (parsed.title) title = parsed.title;
    } catch {
      // fallback to tripType
    }
    return {
      id: String(row.id),
      reference: row.reference,
      title,
      status: row.status,
      total: row.total !== null ? String(row.total) : null,
      currency: row.currency,
      tripType: row.tripType,
      validUntil: row.validUntil,
      createdAt: row.createdAt,
    };
  });
}

export async function getPortalQuotation(
  customerId: string,
  idOrRef: string,
): Promise<PortalQuotationDetail> {
  const [rows] = await pool.execute<RowDataPacket[]>(
    `SELECT CAST(q.id AS CHAR) AS id, q.reference, ${actualStatus} AS status, q.total, q.currency,
            q.trip_type AS tripType, DATE_FORMAT(q.valid_until, '%Y-%m-%d') AS validUntil,
            q.created_at AS createdAt, r.content_json AS contentJson, r.price_json AS priceJson
     FROM quotations q
     JOIN quotation_revisions r ON r.quotation_id = q.id AND r.version = q.current_version
     WHERE (q.id = ? OR q.reference = ?) AND q.customer_id = ? AND q.status != 'draft'`,
    [idOrRef, idOrRef, customerId],
  );

  const row = rows[0];
  if (!row) throw new HttpError(404, 'QUOTATION_NOT_FOUND');

  let title = row.tripType;
  try {
    const parsed = JSON.parse(row.contentJson);
    if (parsed.title) title = parsed.title;
  } catch {
    // fallback
  }

  return {
    id: String(row.id),
    reference: row.reference,
    title,
    status: row.status,
    total: row.total !== null ? String(row.total) : null,
    currency: row.currency,
    tripType: row.tripType,
    validUntil: row.validUntil,
    createdAt: row.createdAt,
    contentJson: row.contentJson,
    priceJson: row.priceJson,
  };
}

export async function getPortalInvoices(customerId: string): Promise<PortalInvoiceRecord[]> {
  const [rows] = await pool.execute<RowDataPacket[]>(
    `SELECT CAST(i.id AS CHAR) AS id, COALESCE(i.reference_code, i.invoice_number) AS number, i.status, i.currency,
            i.amount, i.subtotal, i.discount_amount AS discount, i.tax_rate AS taxRate,
            i.tax_label AS taxLabel, i.tax_amount AS taxAmount,
            DATE_FORMAT(i.issued_on, '%Y-%m-%d') AS issuedOn,
            DATE_FORMAT(i.due_on, '%Y-%m-%d') AS dueOn,
            DATE_FORMAT(i.document_date, '%Y-%m-%d') AS documentDate,
            i.payment_terms AS terms, i.notes
     FROM finance_invoices i
     JOIN finance_invoice_customers c ON c.invoice_id = i.id
     WHERE c.customer_id = ? AND i.status != 'Draft'
     ORDER BY i.id DESC`,
    [customerId],
  );

  return rows.map((row) => ({
    id: String(row.id),
    number: row.number,
    status: row.status,
    currency: row.currency,
    amount: String(row.amount),
    subtotal: row.subtotal !== null ? String(row.subtotal) : null,
    discount: String(row.discount ?? 0),
    taxRate: String(row.taxRate ?? 0),
    taxLabel: row.taxLabel,
    taxAmount: row.taxAmount !== null ? String(row.taxAmount) : null,
    issuedOn: row.issuedOn,
    dueOn: row.dueOn,
    documentDate: row.documentDate,
    terms: row.terms,
    notes: row.notes,
    items: [],
  }));
}

export async function getPortalInvoice(
  customerId: string,
  idOrNum: string,
): Promise<PortalInvoiceRecord> {
  const [rows] = await pool.execute<RowDataPacket[]>(
    `SELECT CAST(i.id AS CHAR) AS id, COALESCE(i.reference_code, i.invoice_number) AS number, i.status, i.currency,
            i.amount, i.subtotal, i.discount_amount AS discount, i.tax_rate AS taxRate,
            i.tax_label AS taxLabel, i.tax_amount AS taxAmount,
            DATE_FORMAT(i.issued_on, '%Y-%m-%d') AS issuedOn,
            DATE_FORMAT(i.due_on, '%Y-%m-%d') AS dueOn,
            DATE_FORMAT(i.document_date, '%Y-%m-%d') AS documentDate,
            i.payment_terms AS terms, i.notes
     FROM finance_invoices i
     JOIN finance_invoice_customers c ON c.invoice_id = i.id
     WHERE (i.id = ? OR i.invoice_number = ? OR i.reference_code = ?) AND c.customer_id = ? AND i.status != 'Draft'`,
    [idOrNum, idOrNum, idOrNum, customerId],
  );

  const invoice = rows[0];
  if (!invoice) throw new HttpError(404, 'INVOICE_NOT_FOUND');

  const [items] = await pool.execute<RowDataPacket[]>(
    `SELECT position, description, quantity, unit_price AS unitPrice, amount
     FROM finance_invoice_items
     WHERE invoice_id = ?
     ORDER BY position ASC`,
    [invoice.id],
  );

  return {
    id: String(invoice.id),
    number: invoice.number,
    status: invoice.status,
    currency: invoice.currency,
    amount: String(invoice.amount),
    subtotal: invoice.subtotal !== null ? String(invoice.subtotal) : null,
    discount: String(invoice.discount ?? 0),
    taxRate: String(invoice.taxRate ?? 0),
    taxLabel: invoice.taxLabel,
    taxAmount: invoice.taxAmount !== null ? String(invoice.taxAmount) : null,
    issuedOn: invoice.issuedOn,
    dueOn: invoice.dueOn,
    documentDate: invoice.documentDate,
    terms: invoice.terms,
    notes: invoice.notes,
    items: items.map((item) => ({
      position: Number(item.position),
      description: item.description,
      quantity: String(item.quantity),
      unitPrice: String(item.unitPrice),
      amount: String(item.amount),
    })),
  };
}

export async function getPortalBookings(customerId: string): Promise<PortalBookingRecord[]> {
  const [rows] = await pool.execute<RowDataPacket[]>(
    `SELECT CAST(b.id AS CHAR) AS id, CAST(b.quotation_id AS CHAR) AS quotationId,
            b.status, b.created_at AS createdAt,
            q.reference AS quotationReference, f.booking_reference AS bookingReference,
            f.currency, f.total_amount AS total, r.content_json AS contentJson
     FROM travel_bookings b
     JOIN finance_booking_accounts f ON f.id = b.finance_id
     JOIN quotations q ON q.id = b.quotation_id
     JOIN quotation_revisions r ON r.quotation_id = b.quotation_id AND r.version = b.quotation_version
     WHERE b.customer_id = ? AND b.status IN ('confirmed', 'completed')
     ORDER BY b.id DESC`,
    [customerId],
  );

  return rows.map((row) => {
    let title = 'Confirmed Booking';
    try {
      const parsed = JSON.parse(row.contentJson);
      if (parsed.title) title = parsed.title;
    } catch {
      // fallback
    }
    return {
      id: String(row.id),
      quotationId: String(row.quotationId),
      bookingReference: row.bookingReference,
      quotationReference: row.quotationReference,
      status: row.status,
      createdAt: row.createdAt,
      title,
      currency: row.currency,
      total: row.total !== null ? String(row.total) : null,
    };
  });
}

export async function getPortalDocuments(customerId: string): Promise<PortalDocumentRecord[]> {
  const [rows] = await pool.execute<RowDataPacket[]>(
    `SELECT CAST(s.id AS CHAR) AS id, q.reference, r.content_json AS contentJson,
            s.created_at AS createdAt
     FROM quotation_shares s
     JOIN quotations q ON q.id = s.quotation_id
     JOIN quotation_revisions r ON r.quotation_id = s.quotation_id AND r.version = s.quotation_version
     WHERE q.customer_id = ? AND s.revoked_at IS NULL
     ORDER BY s.created_at DESC`,
    [customerId],
  );

  return rows.map((row) => {
    let title = `Travel Proposal (${row.reference})`;
    try {
      const parsed = JSON.parse(row.contentJson);
      if (parsed.title) title = `${parsed.title} (${row.reference})`;
    } catch {
      // fallback
    }
    return {
      id: String(row.id),
      title,
      kind: 'Proposal Document',
      reference: row.reference,
      date: row.createdAt,
    };
  });
}

export async function getCustomerPortalPermissions(
  customerId: string,
): Promise<Record<string, boolean>> {
  const [rows] = await pool.execute<(RowDataPacket & { module_id: string; is_enabled: number })[]>(
    'SELECT module_id, is_enabled FROM customer_portal_permissions WHERE customer_id = ?',
    [customerId],
  );

  const overrides = new Map<string, boolean>();
  for (const row of rows) {
    overrides.set(row.module_id, Boolean(row.is_enabled));
  }

  const result: Record<string, boolean> = {};
  for (const mod of PORTAL_MODULES) {
    if (overrides.has(mod.id)) {
      result[mod.id] = overrides.get(mod.id)!;
    } else {
      result[mod.id] = mod.defaultEnabled;
    }
  }

  return result;
}

export async function getEnabledPortalModuleIds(customerId: string): Promise<string[]> {
  const perms = await getCustomerPortalPermissions(customerId);
  return Object.keys(perms).filter((key) => perms[key]);
}

export async function setCustomerPortalPermissions(
  customerId: string,
  permissions: Record<string, boolean>,
  actorId: string,
): Promise<Record<string, boolean>> {
  const [customers] = await pool.execute<RowDataPacket[]>(
    "SELECT id, company, full_name FROM customers WHERE id = ? AND type = 'Corporate' AND archived_at IS NULL",
    [customerId],
  );
  if (!customers[0]) throw new HttpError(404, 'CORPORATE_CUSTOMER_NOT_FOUND');

  const knownModuleIds = new Set(PORTAL_MODULES.map((m) => m.id));

  await transaction(async (connection) => {
    for (const [moduleId, isEnabled] of Object.entries(permissions)) {
      if (!knownModuleIds.has(moduleId)) continue;
      await connection.execute(
        `INSERT INTO customer_portal_permissions (customer_id, module_id, is_enabled)
         VALUES (?, ?, ?)
         ON DUPLICATE KEY UPDATE is_enabled = VALUES(is_enabled), updated_at = UTC_TIMESTAMP(6)`,
        [customerId, moduleId, isEnabled ? 1 : 0],
      );
    }

    await writeAuditEvent(connection, {
      actorId,
      action: 'portal.permissions_update',
      entityType: 'customer',
      entityId: customerId,
      module: 'customers',
      details: `Updated portal module permissions for corporate customer ID ${customerId}`,
    });
  });

  return getCustomerPortalPermissions(customerId);
}

export async function resetCustomerPortalPermissions(
  customerId: string,
  actorId: string,
): Promise<Record<string, boolean>> {
  const [customers] = await pool.execute<RowDataPacket[]>(
    "SELECT id FROM customers WHERE id = ? AND type = 'Corporate' AND archived_at IS NULL",
    [customerId],
  );
  if (!customers[0]) throw new HttpError(404, 'CORPORATE_CUSTOMER_NOT_FOUND');

  await transaction(async (connection) => {
    await connection.execute('DELETE FROM customer_portal_permissions WHERE customer_id = ?', [
      customerId,
    ]);

    await writeAuditEvent(connection, {
      actorId,
      action: 'portal.permissions_reset',
      entityType: 'customer',
      entityId: customerId,
      module: 'customers',
      details: `Reset portal module permissions to system defaults for corporate customer ID ${customerId}`,
    });
  });

  return getCustomerPortalPermissions(customerId);
}

export async function getPortalPermissionMatrix(): Promise<PortalPermissionMatrixResponse> {
  const [customers] = await pool.execute<
    (RowDataPacket & {
      id: number;
      name: string;
      company: string;
      email: string | null;
      phone: string | null;
      portal_enabled: number;
    })[]
  >(
    `SELECT c.id, c.full_name AS name, c.company, c.email, c.phone,
            IF(u.id IS NOT NULL AND u.status = 'active' AND u.portal_disabled_at IS NULL, 1, 0) AS portal_enabled
     FROM customers c
     LEFT JOIN customer_portal_users u ON u.customer_id = c.id
     WHERE c.type = 'Corporate' AND c.archived_at IS NULL
     ORDER BY c.company ASC, c.full_name ASC`,
  );

  const [permRows] = await pool.execute<
    (RowDataPacket & { customer_id: number; module_id: string; is_enabled: number })[]
  >('SELECT customer_id, module_id, is_enabled FROM customer_portal_permissions');

  const permsByCustomer = new Map<string, Map<string, boolean>>();
  for (const row of permRows) {
    const custId = String(row.customer_id);
    if (!permsByCustomer.has(custId)) {
      permsByCustomer.set(custId, new Map());
    }
    permsByCustomer.get(custId)!.set(row.module_id, Boolean(row.is_enabled));
  }

  const matrixCustomers: PortalMatrixCustomer[] = customers.map((c) => {
    const custId = String(c.id);
    const overrides = permsByCustomer.get(custId);
    const hasCustomOverrides = Boolean(overrides && overrides.size > 0);

    const perms: Record<string, boolean> = {};
    for (const mod of PORTAL_MODULES) {
      if (overrides && overrides.has(mod.id)) {
        perms[mod.id] = overrides.get(mod.id)!;
      } else {
        perms[mod.id] = mod.defaultEnabled;
      }
    }

    return {
      customerId: custId,
      name: c.name,
      company: c.company || c.name,
      email: c.email,
      phone: c.phone,
      portalEnabled: Boolean(c.portal_enabled),
      permissions: perms,
      hasCustomOverrides,
    };
  });

  return {
    modules: PORTAL_MODULES,
    customers: matrixCustomers,
  };
}

export async function loginAsCorporateCustomer(
  customerId: string,
  adminId: string,
  client: { requestIp?: string; userAgent?: string } = {},
): Promise<{ token: string; user: PortalUser; csrfToken: string }> {
  const [customers] = await pool.execute<RowDataPacket[]>(
    "SELECT id, full_name, company, email, type, archived_at FROM customers WHERE id = ? AND type = 'Corporate'",
    [customerId],
  );
  const customer = customers[0];
  if (!customer) throw new HttpError(404, 'CORPORATE_CUSTOMER_NOT_FOUND');
  if (customer.archived_at) throw new HttpError(409, 'CUSTOMER_ARCHIVED');

  const [users] = await pool.execute<
    (RowDataPacket & {
      id: string;
      email: string;
      full_name: string;
      status: 'active' | 'disabled';
      must_change_password: number;
    })[]
  >(
    'SELECT id, email, full_name, status, must_change_password FROM customer_portal_users WHERE customer_id = ?',
    [customerId],
  );

  type PortalUserRecord = {
    id: string;
    email: string;
    full_name: string;
    status: 'active' | 'disabled';
    must_change_password: number;
  };
  let portalUserRecord: PortalUserRecord | undefined = users[0];
  if (!portalUserRecord) {
    const targetEmail = (customer.email || `corporate_${customerId}@travneeds.internal`)
      .trim()
      .toLowerCase();
    const generatedPassword = generateRandomPassword();
    const passwordHash = await hashPassword(generatedPassword);
    const newUserId = randomUUID();

    await pool.execute(
      `INSERT INTO customer_portal_users
       (id, customer_id, email, full_name, password_hash, status, must_change_password, portal_invited_at)
       VALUES (?, ?, ?, ?, ?, 'active', 0, UTC_TIMESTAMP(6))`,
      [newUserId, customerId, targetEmail, customer.company || customer.full_name, passwordHash],
    );

    portalUserRecord = {
      id: newUserId,
      email: targetEmail,
      full_name: customer.company || customer.full_name,
      status: 'active',
      must_change_password: 0,
    };
  } else if (portalUserRecord.status === 'disabled') {
    await pool.execute(
      "UPDATE customer_portal_users SET status = 'active', portal_disabled_at = NULL, updated_at = UTC_TIMESTAMP(6) WHERE id = ?",
      [portalUserRecord.id],
    );
    portalUserRecord.status = 'active';
  }

  const token = randomBytes(32).toString('hex');
  const csrfToken = randomBytes(32).toString('hex');
  const requestIp = client.requestIp && isIP(client.requestIp) ? client.requestIp : null;
  const tokenHash = createHash('sha256').update(token).digest('hex');

  await transaction(async (connection) => {
    await connection.execute(
      'UPDATE customer_portal_users SET last_login_at = UTC_TIMESTAMP(6) WHERE id = ?',
      [portalUserRecord.id],
    );
    await connection.execute(
      `INSERT INTO customer_portal_sessions (token_hash, csrf_token, portal_user_id, customer_id, expires_at, user_agent)
       VALUES (?, ?, ?, ?, DATE_ADD(UTC_TIMESTAMP(6), INTERVAL 8 HOUR), ?)`,
      [
        tokenHash,
        csrfToken,
        portalUserRecord.id,
        customerId,
        client.userAgent?.replace(/\p{Cc}/gu, ' ').slice(0, 512) ?? 'Admin Impersonation',
      ],
    );
    await writeAuditEvent(connection, {
      actorId: adminId,
      action: 'portal.admin_impersonate',
      entityType: 'customer_portal_user',
      entityId: portalUserRecord.id,
      module: 'authentication',
      requestIp,
      details: `Admin logged into portal on behalf of corporate customer ID ${customerId} (${customer.company || customer.full_name})`,
    });
  });

  const portalUser: PortalUser = {
    id: portalUserRecord.id,
    email: portalUserRecord.email,
    fullName: portalUserRecord.full_name,
    customerId: String(customerId),
    status: portalUserRecord.status,
    mustChangePassword: Boolean(portalUserRecord.must_change_password),
  };

  return { token, user: portalUser, csrfToken };
}
