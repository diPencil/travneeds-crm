import { createHash, randomBytes } from 'node:crypto';
import { isIP } from 'node:net';
import type { RowDataPacket } from 'mysql2/promise';
import type { PortalSession, PortalUser } from '../../../../shared/portal/portal.contracts.js';
import { pool, transaction } from '../../database/pool.js';
import { HttpError } from '../../http/errors.js';
import { hashPassword, verifyPassword } from '../auth/passwords.js';
import { writeAuditEvent } from '../audit/audit.repository.js';
import { getEnabledPortalModuleIds } from './portal.service.js';

export const portalTokenHash = (token: string): string =>
  createHash('sha256').update(token).digest('hex');

const unknownPortalHash = hashPassword(randomBytes(32).toString('hex'));

type SignInClient = { requestIp?: string; userAgent?: string };

interface PortalUserRow extends RowDataPacket {
  id: string;
  customer_id: string;
  email: string;
  full_name: string;
  password_hash: string;
  status: 'active' | 'disabled';
  must_change_password: number;
  portal_disabled_at: string | null;
  customer_archived_at: string | null;
  customer_type: string;
}

export async function loginPortal(
  email: string,
  password: string,
  client: SignInClient = {},
): Promise<PortalSession & { token: string }> {
  const [rows] = await pool.execute<PortalUserRow[]>(
    `SELECT u.*, c.archived_at AS customer_archived_at, c.type AS customer_type
     FROM customer_portal_users u
     JOIN customers c ON c.id = u.customer_id
     WHERE u.email = ?`,
    [email.toLowerCase().trim()],
  );
  const user = rows[0];
  const validPassword = await verifyPassword(
    password,
    user?.password_hash ?? (await unknownPortalHash),
  );
  const requestIp = client.requestIp && isIP(client.requestIp) ? client.requestIp : null;

  if (
    !user ||
    user.status !== 'active' ||
    user.customer_archived_at !== null ||
    user.customer_type !== 'Corporate' ||
    !validPassword
  ) {
    await writeAuditEvent(pool, {
      actorId: null,
      action: 'portal.login_failed',
      entityType: 'customer_portal_user',
      entityId: user ? user.id : 'unknown',
      module: 'authentication',
      requestIp,
      details: 'Portal sign-in rejected: invalid credentials or inactive account',
    });
    throw new HttpError(401, 'INVALID_CREDENTIALS');
  }

  const token = randomBytes(32).toString('hex');
  const csrfToken = randomBytes(32).toString('hex');

  await transaction(async (connection) => {
    await connection.execute(
      'DELETE FROM customer_portal_sessions WHERE expires_at <= UTC_TIMESTAMP(6)',
    );
    await connection.execute(
      'UPDATE customer_portal_users SET last_login_at = UTC_TIMESTAMP(6) WHERE id = ?',
      [user.id],
    );
    await connection.execute(
      `INSERT INTO customer_portal_sessions (token_hash, csrf_token, portal_user_id, customer_id, expires_at, user_agent)
       VALUES (?, ?, ?, ?, DATE_ADD(UTC_TIMESTAMP(6), INTERVAL 8 HOUR), ?)`,
      [
        portalTokenHash(token),
        csrfToken,
        user.id,
        user.customer_id,
        client.userAgent?.replace(/\p{Cc}/gu, ' ').slice(0, 512) ?? null,
      ],
    );
    await writeAuditEvent(connection, {
      actorId: null,
      action: 'portal.login',
      entityType: 'customer_portal_user',
      entityId: user.id,
      module: 'authentication',
      requestIp,
      details: `Successful portal sign-in for customer ID ${user.customer_id} (${user.email})`,
    });
  });

  const portalUser: PortalUser = {
    id: user.id,
    email: user.email,
    fullName: user.full_name,
    customerId: String(user.customer_id),
    status: user.status,
    mustChangePassword: Boolean(user.must_change_password),
  };

  const enabledModules = await getEnabledPortalModuleIds(String(user.customer_id));

  return { user: portalUser, csrfToken, token, enabledModules };
}

export async function readPortalSession(token: string | undefined): Promise<PortalSession | null> {
  if (!token || !/^[a-f0-9]{64}$/.test(token)) return null;

  const [rows] = await pool.execute<
    (RowDataPacket & {
      portal_user_id: string;
      customer_id: string;
      csrf_token: string;
      email: string;
      full_name: string;
      status: 'active' | 'disabled';
      must_change_password: number;
      customer_archived_at: string | null;
      customer_type: string;
    })[]
  >(
    `SELECT s.csrf_token, s.portal_user_id, s.customer_id,
            u.email, u.full_name, u.status, u.must_change_password,
            c.archived_at AS customer_archived_at, c.type AS customer_type
     FROM customer_portal_sessions s
     JOIN customer_portal_users u ON u.id = s.portal_user_id
     JOIN customers c ON c.id = s.customer_id
     WHERE s.token_hash = ? AND s.expires_at > UTC_TIMESTAMP(6)`,
    [portalTokenHash(token)],
  );

  const session = rows[0];
  if (!session) return null;
  if (
    session.status !== 'active' ||
    session.customer_archived_at !== null ||
    session.customer_type !== 'Corporate'
  ) {
    return null;
  }

  const enabledModules = await getEnabledPortalModuleIds(String(session.customer_id));

  return {
    user: {
      id: session.portal_user_id,
      email: session.email,
      fullName: session.full_name,
      customerId: String(session.customer_id),
      status: session.status,
      mustChangePassword: Boolean(session.must_change_password),
    },
    csrfToken: session.csrf_token,
    isPreview: false,
    enabledModules,
  };
}

export async function logoutPortal(token: string, portalUserId: string) {
  await transaction(async (connection) => {
    await connection.execute('DELETE FROM customer_portal_sessions WHERE token_hash = ?', [
      portalTokenHash(token),
    ]);
    await writeAuditEvent(connection, {
      actorId: null,
      action: 'portal.logout',
      entityType: 'customer_portal_user',
      entityId: portalUserId,
      module: 'authentication',
      details: 'Signed out of corporate portal',
    });
  });
}

export async function changePortalPassword(
  portalUserId: string,
  currentPassword: string,
  newPassword: string,
) {
  const [rows] = await pool.execute<RowDataPacket[]>(
    'SELECT id, password_hash, customer_id FROM customer_portal_users WHERE id = ?',
    [portalUserId],
  );
  const user = rows[0];
  if (!user) throw new HttpError(404, 'NOT_FOUND');

  const valid = await verifyPassword(currentPassword, user.password_hash);
  if (!valid) throw new HttpError(400, 'INVALID_CURRENT_PASSWORD');

  const newHash = await hashPassword(newPassword);

  await transaction(async (connection) => {
    await connection.execute(
      'UPDATE customer_portal_users SET password_hash = ?, must_change_password = 0, updated_at = UTC_TIMESTAMP(6) WHERE id = ?',
      [newHash, portalUserId],
    );
    await writeAuditEvent(connection, {
      actorId: null,
      action: 'portal.password_changed',
      entityType: 'customer_portal_user',
      entityId: portalUserId,
      module: 'authentication',
      details: 'Password updated via portal account settings',
    });
  });
}
