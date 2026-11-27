import { Router } from 'express';
import { requireAdmin, requireSession, requireCsrf } from '../auth/auth.middleware.js';
import type { AuthSession } from '../../../../shared/auth/auth.contracts.js';
import { financeQuery, financeInvoiceQuery, financeId } from './finance.validation.js';
import {
  readOptions,
  readOverview,
  readInvoices,
  readReports,
  readBookingDetail,
  readInvoiceDetail,
} from './finance.service.js';
import { readEligibleTargets } from './finance.repository.js';

import { createInvoiceInput, updateInvoiceInput, issueInvoiceInput } from './invoice.validation.js';
import {
  createInvoice,
  updateInvoice,
  issueInvoice,
  createSupplierInvoice,
  approveSupplierInvoice,
} from './invoice.service.js';

import {
  recordPaymentInput,
  verifyPaymentInput,
  voidPaymentInput,
  refundPaymentInput,
  supplierSettleInput,
  createSupplierInvoiceInput,
} from './payment.validation.js';
import {
  recordCustomerPayment,
  verifyPayment,
  voidPayment,
  refundPayment,
  settleSupplierInvoice,
} from './payment.service.js';

export const financeRouter = Router();
financeRouter.use(requireSession, requireAdmin);
financeRouter.get('/', async (request, response) => {
  response.json(await readOverview(financeQuery.parse(request.query)));
});
financeRouter.get('/export', async (request, response) => {
  response.json(await readOverview(financeQuery.parse(request.query), true));
});
financeRouter.get('/options', async (_request, response) => {
  response.json(await readOptions());
});
financeRouter.get('/eligible-targets', async (request, response) => {
  const customerId = request.query.customerId ? String(request.query.customerId) : '';
  if (!customerId || !/^[1-9]\d{0,18}$/.test(customerId)) {
    response.json({ bookings: [], invoices: [] });
    return;
  }
  response.json(await readEligibleTargets(customerId));
});
financeRouter.get('/reports', async (request, response) => {
  response.json(await readReports(financeQuery.parse(request.query)));
});
financeRouter.get('/invoices', async (request, response) => {
  response.json(await readInvoices(financeInvoiceQuery.parse(request.query)));
});
financeRouter.get('/invoices/export', async (request, response) => {
  response.json(await readInvoices(financeInvoiceQuery.parse(request.query), true));
});
financeRouter.get('/invoices/:id', async (request, response) => {
  response.json(await readInvoiceDetail(financeId.parse(request.params.id)));
});
financeRouter.get('/bookings/:id', async (request, response) => {
  response.json(await readBookingDetail(financeId.parse(request.params.id)));
});
financeRouter.post('/invoices', requireCsrf, async (request, response) => {
  response
    .status(201)
    .json(
      await createInvoice(createInvoiceInput.parse(request.body), response.locals.session.user.id),
    );
});
financeRouter.patch('/invoices/:id', requireCsrf, async (request, response) => {
  response.json(
    await updateInvoice(
      financeId.parse(request.params.id),
      updateInvoiceInput.parse(request.body),
      response.locals.session.user.id,
    ),
  );
});
financeRouter.post('/invoices/:id/issue', requireCsrf, async (request, response) => {
  const input = issueInvoiceInput.parse(request.body);
  response.json(
    await issueInvoice(
      financeId.parse(request.params.id),
      input.version,
      response.locals.session.user.id,
    ),
  );
});

financeRouter.post('/supplier-invoices', requireCsrf, async (request, response) => {
  response
    .status(201)
    .json(
      await createSupplierInvoice(
        createSupplierInvoiceInput.parse(request.body),
        response.locals.session.user.id,
        response.locals.session.user.roles,
      ),
    );
});

financeRouter.patch('/supplier-invoices/:id/status', requireCsrf, async (request, response) => {
  response.json(
    await approveSupplierInvoice(
      financeId.parse(request.params.id),
      response.locals.session.user.id,
      response.locals.session.user.roles,
    ),
  );
});
// ─── Payment posting endpoints ───────────────────────────────────────────────
financeRouter.post('/payments', requireCsrf, async (request, response) => {
  const configuration = await readOverview({
    currency: '',
    search: '',
    agent: '',
    supplier: '',
    status: '',
    from: '',
    to: '',
    sortKey: '',
    sortDirection: 'asc',
    page: 1,
    pageSize: 50,
  });
  if (configuration.source.status !== 'ready') {
    response
      .set('Allow', 'GET')
      .status(405)
      .json({ error: { code: 'FINANCE_POSTING_UNAVAILABLE' } });
    return;
  }
  const session = response.locals.session as AuthSession;
  const input = recordPaymentInput.parse(request.body);
  response
    .status(201)
    .json(await recordCustomerPayment(input, session.user.id, session.user.roles));
});

financeRouter.post('/payments/:id/verify', requireCsrf, async (request, response) => {
  const session = response.locals.session as AuthSession;
  verifyPaymentInput.parse(request.body); // version field (future optimistic locking)
  response.json(
    await verifyPayment(financeId.parse(request.params.id), session.user.id, session.user.roles),
  );
});

financeRouter.post('/payments/:id/void', requireCsrf, async (request, response) => {
  const session = response.locals.session as AuthSession;
  const input = voidPaymentInput.parse(request.body);
  response.json(
    await voidPayment(
      financeId.parse(request.params.id),
      session.user.id,
      session.user.roles,
      input.reason,
    ),
  );
});

financeRouter.post('/payments/:id/refund', requireCsrf, async (request, response) => {
  const session = response.locals.session as AuthSession;
  const input = refundPaymentInput.parse(request.body);
  response
    .status(201)
    .json(
      await refundPayment(
        financeId.parse(request.params.id),
        input,
        session.user.id,
        session.user.roles,
      ),
    );
});

financeRouter.post('/supplier-settlements', requireCsrf, async (request, response) => {
  const session = response.locals.session as AuthSession;
  const input = supplierSettleInput.parse(request.body);
  response
    .status(201)
    .json(await settleSupplierInvoice(input, session.user.id, session.user.roles));
});
