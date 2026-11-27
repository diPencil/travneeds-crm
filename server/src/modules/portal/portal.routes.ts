import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { z } from 'zod';
import { env } from '../../config/env.js';
import { HttpError } from '../../http/errors.js';
import {
  changePortalPassword,
  loginPortal,
  logoutPortal,
  readPortalSession,
} from './portal-auth.service.js';
import {
  type PortalContext,
  portalSessionCookie,
  requirePortalAuth,
  requirePortalCsrf,
  requirePortalModule,
} from './portal.middleware.js';
import {
  getPortalBookings,
  getPortalCompany,
  getPortalDocuments,
  getPortalInvoice,
  getPortalInvoices,
  getPortalOverview,
  getPortalQuotation,
  getPortalQuotations,
  getEnabledPortalModuleIds,
  getCustomerPortalPermissions,
  setCustomerPortalPermissions,
  resetCustomerPortalPermissions,
  getPortalPermissionMatrix,
} from './portal.service.js';
import { checkOrigin, requireAdmin, requireCsrf, requireSession } from '../auth/auth.middleware.js';
import type { AuthSession } from '../../../../shared/auth/auth.contracts.js';

export const portalRouter = Router();

const credentialsSchema = z
  .object({
    email: z.string().trim().email().max(254),
    password: z.string().min(1).max(128),
  })
  .strict();

const passwordChangeSchema = z
  .object({
    currentPassword: z.string().min(1).max(128),
    newPassword: z.string().min(8).max(128),
  })
  .strict();

export const portalSessionCookieOptions = {
  httpOnly: true,
  secure: env.NODE_ENV === 'production',
  sameSite: 'strict' as const,
  path: '/',
};

portalRouter.post(
  '/login',
  rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { error: { code: 'TOO_MANY_ATTEMPTS' } },
  }),
  async (request, response) => {
    const input = credentialsSchema.parse(request.body);
    const result = await loginPortal(input.email, input.password, {
      requestIp: request.ip,
      userAgent: request.get('User-Agent'),
    });

    response.cookie(portalSessionCookie, result.token, {
      ...portalSessionCookieOptions,
      maxAge: 8 * 60 * 60 * 1000,
    });

    response.json({
      user: result.user,
      csrfToken: result.csrfToken,
      isPreview: false,
    });
  },
);

portalRouter.post('/logout', async (request, response) => {
  const token = request.headers.cookie
    ?.split(';')
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${portalSessionCookie}=`))
    ?.slice(portalSessionCookie.length + 1);

  if (token) {
    const session = await readPortalSession(token);
    if (session) {
      await logoutPortal(token, session.user.id);
    }
  }

  response.clearCookie(portalSessionCookie, portalSessionCookieOptions).status(204).end();
});

portalRouter.get('/session', requirePortalAuth, async (_request, response) => {
  const context = response.locals.portalContext as PortalContext;
  const enabledModules = await getEnabledPortalModuleIds(context.customerId);
  if (context.isPreview) {
    response.json({
      isPreview: true,
      customerId: context.customerId,
      user: {
        id: 'preview',
        email: 'preview@company',
        fullName: 'Admin Preview',
        customerId: context.customerId,
        status: 'active',
        mustChangePassword: false,
      },
      enabledModules,
    });
  } else {
    response.json({
      user: context.portalUser,
      csrfToken: context.csrfToken,
      isPreview: false,
      enabledModules,
    });
  }
});

portalRouter.get('/overview', requirePortalAuth, async (_request, response) => {
  const context = response.locals.portalContext as PortalContext;
  const overview = await getPortalOverview(context.customerId, context.isPreview);
  response.json(overview);
});

portalRouter.get('/company', requirePortalAuth, async (_request, response) => {
  const context = response.locals.portalContext as PortalContext;
  const company = await getPortalCompany(context.customerId);
  response.json(company);
});

portalRouter.get(
  '/quotations',
  requirePortalAuth,
  requirePortalModule('quotations'),
  async (_request, response) => {
    const context = response.locals.portalContext as PortalContext;
    const quotations = await getPortalQuotations(context.customerId);
    response.json(quotations);
  },
);

portalRouter.get(
  '/quotations/:id',
  requirePortalAuth,
  requirePortalModule('quotations'),
  async (request, response) => {
    const context = response.locals.portalContext as PortalContext;
    const quoteId = Array.isArray(request.params.id) ? request.params.id[0] : request.params.id;
    const quotation = await getPortalQuotation(context.customerId, quoteId);
    response.json(quotation);
  },
);

portalRouter.get(
  '/invoices',
  requirePortalAuth,
  requirePortalModule('invoices'),
  async (_request, response) => {
    const context = response.locals.portalContext as PortalContext;
    const invoices = await getPortalInvoices(context.customerId);
    response.json(invoices);
  },
);

portalRouter.get(
  '/invoices/:id',
  requirePortalAuth,
  requirePortalModule('invoices'),
  async (request, response) => {
    const context = response.locals.portalContext as PortalContext;
    const invoiceId = Array.isArray(request.params.id) ? request.params.id[0] : request.params.id;
    const invoice = await getPortalInvoice(context.customerId, invoiceId);
    response.json(invoice);
  },
);

portalRouter.get(
  '/bookings',
  requirePortalAuth,
  requirePortalModule('bookings'),
  async (_request, response) => {
    const context = response.locals.portalContext as PortalContext;
    const bookings = await getPortalBookings(context.customerId);
    response.json(bookings);
  },
);

portalRouter.get(
  '/documents',
  requirePortalAuth,
  requirePortalModule('documents'),
  async (_request, response) => {
    const context = response.locals.portalContext as PortalContext;
    const documents = await getPortalDocuments(context.customerId);
    response.json(documents);
  },
);

portalRouter.post(
  '/change-password',
  requirePortalAuth,
  requirePortalCsrf,
  async (request, response) => {
    const context = response.locals.portalContext as PortalContext;
    if (context.isPreview || !context.portalUser) {
      throw new HttpError(403, 'PREVIEW_MODE_READ_ONLY');
    }

    const input = passwordChangeSchema.parse(request.body);
    await changePortalPassword(context.portalUser.id, input.currentPassword, input.newPassword);
    response.json({ message: 'Password updated successfully' });
  },
);

// Admin Permission Matrix endpoints
portalRouter.get(
  '/permissions/matrix',
  requireSession,
  requireAdmin,
  async (_request, response) => {
    const matrix = await getPortalPermissionMatrix();
    response.json(matrix);
  },
);

portalRouter.get(
  '/permissions/customer/:id',
  requireSession,
  requireAdmin,
  async (request, response) => {
    const customerId = Array.isArray(request.params.id) ? request.params.id[0] : request.params.id;
    const permissions = await getCustomerPortalPermissions(customerId);
    response.json({ customerId, permissions });
  },
);

const updatePermissionsSchema = z
  .object({
    permissions: z.record(z.string(), z.boolean()),
  })
  .strict();

portalRouter.patch(
  '/permissions/customer/:id',
  requireSession,
  requireAdmin,
  checkOrigin,
  requireCsrf,
  async (request, response) => {
    const session = response.locals.session as AuthSession;
    const customerId = Array.isArray(request.params.id) ? request.params.id[0] : request.params.id;
    const input = updatePermissionsSchema.parse(request.body);
    const updated = await setCustomerPortalPermissions(
      customerId,
      input.permissions,
      session.user.id,
    );
    response.json({ customerId, permissions: updated });
  },
);

portalRouter.post(
  '/permissions/customer/:id/reset',
  requireSession,
  requireAdmin,
  checkOrigin,
  requireCsrf,
  async (request, response) => {
    const session = response.locals.session as AuthSession;
    const customerId = Array.isArray(request.params.id) ? request.params.id[0] : request.params.id;
    const reset = await resetCustomerPortalPermissions(customerId, session.user.id);
    response.json({ customerId, permissions: reset });
  },
);
