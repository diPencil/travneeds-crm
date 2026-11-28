import { Router } from 'express';
import { z } from 'zod';
import type { RowDataPacket } from 'mysql2/promise';
import type { AuthSession } from '../../../../shared/auth/auth.contracts.js';
import { pool } from '../../database/pool.js';
import { requireAdmin, requireCsrf, requireSession } from '../auth/auth.middleware.js';
import { HttpError } from '../../http/errors.js';
import {
  listRecords,
  readRecord,
  saveRecord,
  archiveRecord,
  convertLead,
  parseRecord,
} from './crm.service.js';
import {
  listInput,
  recordIdInput,
  convertLeadInput,
  supplierFundInput,
  supplierAdjustInput,
  supplierStatementQueryInput,
} from './crm.validation.js';
import { customerFileSections } from '../../../../shared/crm/customer-file.contracts.js';
import { readCustomerFile, readCustomerFilePage } from './customer-file.service.js';
import {
  readSupplierFile,
  readSupplierStatement,
  fundSupplierBalance,
  adjustSupplierBalance,
} from './supplier-file.service.js';
import {
  getPortalAccess,
  enablePortalAccess,
  disablePortalAccess,
  resetPortalPassword,
  loginAsCorporateCustomer,
} from '../portal/portal.service.js';
import { portalSessionCookie } from '../portal/portal.middleware.js';
import { portalSessionCookieOptions } from '../portal/portal.routes.js';

export const crmRouter = Router();
crmRouter.use(requireSession);
const kindInput = z.enum(['leads', 'customers', 'suppliers']);
crmRouter.get('/options', async (_request, response) => {
  const [agents] = await pool.query<RowDataPacket[]>(
    "SELECT id,full_name AS fullName FROM users WHERE status = 'active' ORDER BY full_name",
  );
  const [categories] = await pool.query<RowDataPacket[]>(
    'SELECT DISTINCT category FROM suppliers WHERE archived_at IS NULL ORDER BY category',
  );
  const [settings] = await pool.query<RowDataPacket[]>(
    'SELECT base_currency AS baseCurrency FROM project_settings WHERE id = 1',
  );
  const [currenciesRows] = await pool.query<RowDataPacket[]>(
    'SELECT code FROM project_currencies ORDER BY code',
  );
  const baseCurrency = String(settings[0].baseCurrency);
  const currencies = Array.from(
    new Set([baseCurrency, ...currenciesRows.map((row) => String(row.code))]),
  ).sort();
  response.json({
    agents,
    categories: categories.map((row) => row.category),
    baseCurrency,
    currencies,
  });
});
crmRouter.get('/:kind', async (request, response) => {
  const query = listInput.parse(request.query);
  if (
    query.archived === 'true' &&
    !(response.locals.session as AuthSession).user.roles.includes('admin')
  )
    throw new HttpError(403, 'FORBIDDEN');
  response.json(
    await listRecords(
      kindInput.parse(request.params.kind),
      query,
      (response.locals.session as AuthSession).user,
    ),
  );
});
crmRouter.get('/:kind/:id', async (request, response) => {
  const result = await readRecord(
    kindInput.parse(request.params.kind),
    recordIdInput.parse(request.params.id),
  );
  if (result.archivedAt && !(response.locals.session as AuthSession).user.roles.includes('admin'))
    throw new HttpError(403, 'FORBIDDEN');
  response.json(result);
});
crmRouter.get('/customers/:id/file', async (request, response) => {
  response
    .set('Cache-Control', 'no-store')
    .json(
      await readCustomerFile(
        recordIdInput.parse(request.params.id),
        (response.locals.session as AuthSession).user,
      ),
    );
});
crmRouter.get('/customers/:id/file/:section', async (request, response) => {
  const { page, pageSize } = z
    .object({
      page: z.coerce.number().int().min(1).max(10000).default(1),
      pageSize: z.coerce.number().int().min(1).max(100).default(10),
    })
    .strict()
    .parse(request.query);
  response
    .set('Cache-Control', 'no-store')
    .json(
      await readCustomerFilePage(
        recordIdInput.parse(request.params.id),
        (response.locals.session as AuthSession).user,
        z.enum(customerFileSections).parse(request.params.section),
        page,
        pageSize,
      ),
    );
});
crmRouter.get('/suppliers/:id/file', async (request, response) => {
  response
    .set('Cache-Control', 'no-store')
    .json(
      await readSupplierFile(
        recordIdInput.parse(request.params.id),
        (response.locals.session as AuthSession).user,
      ),
    );
});
crmRouter.get('/suppliers/:id/statement', async (request, response) => {
  response
    .set('Cache-Control', 'no-store')
    .json(
      await readSupplierStatement(
        recordIdInput.parse(request.params.id),
        supplierStatementQueryInput.parse(request.query),
        (response.locals.session as AuthSession).user,
      ),
    );
});
crmRouter.get('/customers/:id/portal', requireAdmin, async (request, response) => {
  const customerId = recordIdInput.parse(request.params.id);
  response.json(await getPortalAccess(customerId));
});
crmRouter.use(requireCsrf);
crmRouter.post('/suppliers/:id/fund', async (request, response) => {
  const supplierId = recordIdInput.parse(request.params.id);
  const input = supplierFundInput.parse(request.body);
  response
    .status(201)
    .json(
      await fundSupplierBalance(
        supplierId,
        input,
        (response.locals.session as AuthSession).user.id,
      ),
    );
});
crmRouter.post('/suppliers/:id/adjust', async (request, response) => {
  const supplierId = recordIdInput.parse(request.params.id);
  const input = supplierAdjustInput.parse(request.body);
  response
    .status(201)
    .json(
      await adjustSupplierBalance(
        supplierId,
        input,
        (response.locals.session as AuthSession).user.id,
      ),
    );
});
crmRouter.post('/customers/:id/portal/enable', requireAdmin, async (request, response) => {
  const customerId = recordIdInput.parse(request.params.id);
  const email = typeof request.body?.email === 'string' ? request.body.email : '';
  const actorId = (response.locals.session as AuthSession).user.id;
  response.status(200).json(await enablePortalAccess(customerId, email, actorId));
});
crmRouter.post('/customers/:id/portal/disable', requireAdmin, async (request, response) => {
  const customerId = recordIdInput.parse(request.params.id);
  const actorId = (response.locals.session as AuthSession).user.id;
  await disablePortalAccess(customerId, actorId);
  response.status(200).json({ success: true });
});
crmRouter.post('/customers/:id/portal/reset-password', requireAdmin, async (request, response) => {
  const customerId = recordIdInput.parse(request.params.id);
  const actorId = (response.locals.session as AuthSession).user.id;
  response.status(200).json(await resetPortalPassword(customerId, actorId));
});
crmRouter.post('/customers/:id/portal/login-as', requireAdmin, async (request, response) => {
  const customerId = recordIdInput.parse(request.params.id);
  const actorId = (response.locals.session as AuthSession).user.id;
  const result = await loginAsCorporateCustomer(customerId, actorId, {
    requestIp: request.ip,
    userAgent: request.get('User-Agent'),
  });
  response.cookie(portalSessionCookie, result.token, {
    ...portalSessionCookieOptions,
    maxAge: 8 * 60 * 60 * 1000,
  });
  response.status(200).json({ success: true, redirectUrl: '/portal' });
});
crmRouter.post('/:kind', async (request, response) => {
  const kind = kindInput.parse(request.params.kind);
  response
    .status(201)
    .json(
      await saveRecord(
        kind,
        parseRecord(kind, request.body),
        (response.locals.session as AuthSession).user.id,
      ),
    );
});
crmRouter.patch('/:kind/:id', async (request, response) => {
  const kind = kindInput.parse(request.params.kind);
  const body = z.record(z.string(), z.unknown()).parse(request.body);
  const { version, ...details } = body;
  const expectedVersion = z.number().int().positive().parse(version);
  response.json(
    await saveRecord(
      kind,
      parseRecord(kind, details),
      (response.locals.session as AuthSession).user.id,
      recordIdInput.parse(request.params.id),
      expectedVersion,
    ),
  );
});
crmRouter.patch('/:kind/:id/archive', requireAdmin, async (request, response) => {
  const input = z
    .object({ version: z.number().int().positive(), archived: z.boolean() })
    .strict()
    .parse(request.body);
  await archiveRecord(
    kindInput.parse(request.params.kind),
    recordIdInput.parse(request.params.id),
    input.version,
    input.archived,
    (response.locals.session as AuthSession).user.id,
  );
  response.status(204).end();
});
crmRouter.post('/leads/:id/convert', async (request, response) => {
  const input = convertLeadInput.parse(request.body);
  response.json(
    await convertLead(
      recordIdInput.parse(request.params.id),
      input.version,
      (response.locals.session as AuthSession).user.id,
      input.customerId,
    ),
  );
});
