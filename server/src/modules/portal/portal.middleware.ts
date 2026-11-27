import { timingSafeEqual } from 'node:crypto';
import type { Request, RequestHandler } from 'express';
import type { RowDataPacket } from 'mysql2/promise';
import { env } from '../../config/env.js';
import { pool } from '../../database/pool.js';
import { HttpError } from '../../http/errors.js';
import { requestToken } from '../auth/auth.middleware.js';
import { readSession } from '../auth/auth.service.js';
import { readPortalSession } from './portal-auth.service.js';
import { getCustomerPortalPermissions } from './portal.service.js';
import type { PortalUser } from '../../../../shared/portal/portal.contracts.js';

export const portalSessionCookie =
  env.NODE_ENV === 'production' ? '__Host-travneeds_portal_session' : 'travneeds_portal_session';

export function requestPortalToken(request: Request): string | undefined {
  return request.headers.cookie
    ?.split(';')
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${portalSessionCookie}=`))
    ?.slice(portalSessionCookie.length + 1);
}

export interface PortalContext {
  customerId: string;
  isPreview: boolean;
  portalUser?: PortalUser;
  csrfToken?: string;
  adminId?: string;
}

export const requirePortalAuth: RequestHandler = async (request, response, next) => {
  // Check for admin preview mode
  const previewParam =
    request.query.previewCustomerId || request.headers['x-portal-preview-customer'];
  if (previewParam && typeof previewParam === 'string') {
    const adminToken = requestToken(request);
    const adminSession = await readSession(adminToken);

    if (adminSession && adminSession.user.roles.includes('admin')) {
      const [customers] = await pool.execute<RowDataPacket[]>(
        "SELECT id, type, archived_at FROM customers WHERE id = ? AND type = 'Corporate'",
        [previewParam],
      );
      const customer = customers[0];
      if (!customer) throw new HttpError(404, 'CORPORATE_CUSTOMER_NOT_FOUND');
      if (customer.archived_at) throw new HttpError(409, 'CUSTOMER_ARCHIVED');

      response.locals.portalContext = {
        customerId: String(customer.id),
        isPreview: true,
        adminId: adminSession.user.id,
      } as PortalContext;
      return next();
    }
  }

  // Normal client portal authentication
  const token = requestPortalToken(request);
  const portalSession = await readPortalSession(token);

  if (!portalSession) {
    throw new HttpError(401, 'UNAUTHENTICATED');
  }

  response.locals.portalContext = {
    customerId: portalSession.user.customerId,
    isPreview: false,
    portalUser: portalSession.user,
    csrfToken: portalSession.csrfToken,
  } as PortalContext;

  next();
};

export const requirePortalCsrf: RequestHandler = (request, response, next) => {
  const context = response.locals.portalContext as PortalContext | undefined;
  if (context?.isPreview) {
    return next();
  }

  if (['GET', 'HEAD', 'OPTIONS'].includes(request.method)) {
    return next();
  }

  const header = request.get('X-CSRF-Token');
  if (
    !context?.csrfToken ||
    !header ||
    header.length !== context.csrfToken.length ||
    !timingSafeEqual(Buffer.from(header), Buffer.from(context.csrfToken))
  ) {
    throw new HttpError(403, 'CSRF_TOKEN_MISMATCH');
  }

  next();
};

export function requirePortalModule(moduleId: string): RequestHandler {
  return async (_request, response, next) => {
    try {
      const context = response.locals.portalContext as PortalContext | undefined;
      if (!context) {
        throw new HttpError(401, 'UNAUTHENTICATED');
      }
      const permissions = await getCustomerPortalPermissions(context.customerId);
      if (!permissions[moduleId]) {
        throw new HttpError(403, 'PORTAL_MODULE_DISABLED');
      }
      next();
    } catch (err) {
      next(err);
    }
  };
}
