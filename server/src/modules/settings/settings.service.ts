import { isUploadedBrandAsset, readBrandAsset } from './brand-assets.service.js';
import type { RowDataPacket } from 'mysql2/promise';
import { z } from 'zod';
import { stat } from 'node:fs/promises';
import path from 'node:path';
import type {
  ProjectSettings,
  SettingsResponse,
} from '../../../../shared/settings/settings.contracts.js';
import {
  localBrandAssetPath,
  localBrandAssetPathLimit,
} from '../../../../shared/settings/settings.contracts.js';
import { pool, transaction } from '../../database/pool.js';
import { HttpError } from '../../http/errors.js';
import { readLicense } from './activation.service.js';

const localAsset = z.string().regex(localBrandAssetPath).max(localBrandAssetPathLimit);
export const settingsInput = z
  .object({
    projectName: z.string().trim().min(1).max(100),
    primaryColor: z.string().regex(/^#[0-9a-fA-F]{6}$/),
    logoUrl: localAsset,
    faviconUrl: localAsset,
    baseCurrency: z
      .string()
      .regex(/^[A-Z]{3}$/)
      .refine((code) => Intl.supportedValuesOf('currency').includes(code)),
    defaultDisplayCurrency: z
      .string()
      .regex(/^[A-Z]{3}$/)
      .refine((code) => Intl.supportedValuesOf('currency').includes(code))
      .optional(),
    defaultLanguage: z.enum(['en', 'ar']).default('en'),
    defaultTheme: z.enum(['light', 'dark']).default('light'),
    invoiceCompanyName: z.string().trim().max(150).optional(),
    invoiceAddress: z.string().trim().max(500).optional(),
    invoicePhone: z.string().trim().max(100).optional(),
    invoiceEmail: z.union([z.literal(''), z.string().trim().email().max(255)]).optional(),
    invoiceFooter: z.string().trim().max(500).optional(),
    invoiceFooterRight: z.string().trim().max(500).optional(),
    version: z.number().int().nonnegative(),
  })
  .strict();

interface SettingsRow extends RowDataPacket {
  project_name: string;
  primary_color: string;
  logo_url: string;
  favicon_url: string;
  base_currency: string;
  default_display_currency?: string;
  default_language?: string;
  default_theme?: string;
  invoice_company_name?: string;
  invoice_address?: string;
  invoice_phone?: string;
  invoice_email?: string;
  invoice_footer?: string;
  invoice_footer_right?: string;
  version: number;
}

export async function readSettings(): Promise<ProjectSettings> {
  const [rows] = await pool.execute<SettingsRow[]>('SELECT * FROM project_settings WHERE id = 1');
  const row = rows[0];
  if (!row) throw new HttpError(503, 'SETTINGS_UNAVAILABLE');
  return {
    projectName: row.project_name,
    primaryColor: row.primary_color,
    logoUrl: row.logo_url,
    faviconUrl: row.favicon_url,
    baseCurrency: row.base_currency,
    defaultDisplayCurrency: row.default_display_currency || row.base_currency || 'USD',
    defaultLanguage: row.default_language === 'ar' ? 'ar' : 'en',
    defaultTheme: row.default_theme === 'dark' ? 'dark' : 'light',
    invoiceCompanyName: row.invoice_company_name ?? row.project_name,
    invoiceAddress: row.invoice_address ?? '',
    invoicePhone: row.invoice_phone ?? '',
    invoiceEmail: row.invoice_email ?? '',
    invoiceFooter: row.invoice_footer ?? row.project_name,
    invoiceFooterRight: row.invoice_footer_right ?? 'All amounts are in {currency}',
    version: row.version,
  };
}

export async function readSettingsPage(): Promise<SettingsResponse> {
  const settings = await readSettings();
  const license = await readLicense();
  const [rates] = await pool.execute<RowDataPacket[]>(
    'SELECT base_currency AS baseCurrency, quote_currency AS quoteCurrency, CAST(rate AS CHAR) AS rate, effective_at AS effectiveAt, source, version FROM currency_rates ORDER BY base_currency, quote_currency',
  );
  const [currencies] = await pool.query<RowDataPacket[]>(
    'SELECT code FROM project_currencies ORDER BY code',
  );
  return {
    currencies: currencies.map((row) => String(row.code)),
    supportedCurrencies: Intl.supportedValuesOf('currency'),
    settings,
    license,
    rates: rates as SettingsResponse['rates'],
  };
}

export async function saveSettings(
  input: ProjectSettings,
  actorId: string,
): Promise<ProjectSettings> {
  const publicRoot = path.resolve('public');
  for (const [kind, asset] of [
    ['logo', input.logoUrl],
    ['favicon', input.faviconUrl],
  ] as const) {
    if (isUploadedBrandAsset(asset)) {
      await readBrandAsset(asset, kind).catch(() => {
        throw new HttpError(400, 'INVALID_INPUT');
      });
      continue;
    }
    const target = path.resolve(publicRoot, '.' + asset);
    const rel = path.relative(publicRoot, target);
    if (rel.startsWith('..') || path.isAbsolute(rel)) throw new HttpError(400, 'INVALID_INPUT');
    try {
      await stat(target);
    } catch {
      throw new HttpError(400, 'INVALID_INPUT');
    }
  }
  await transaction(async (connection) => {
    const [result] = await connection.execute(
      'UPDATE project_settings SET project_name = ?, primary_color = ?, logo_url = ?, favicon_url = ?, base_currency = ?, default_display_currency = ?, default_language = ?, default_theme = ?, invoice_company_name = COALESCE(?, invoice_company_name), invoice_address = COALESCE(?, invoice_address), invoice_phone = COALESCE(?, invoice_phone), invoice_email = COALESCE(?, invoice_email), invoice_footer = COALESCE(?, invoice_footer), invoice_footer_right = COALESCE(?, invoice_footer_right), version = version + 1 WHERE id = 1 AND version = ?',
      [
        input.projectName,
        input.primaryColor,
        input.logoUrl,
        input.faviconUrl,
        input.baseCurrency,
        input.defaultDisplayCurrency ?? input.baseCurrency,
        input.defaultLanguage ?? 'en',
        input.defaultTheme ?? 'light',
        input.invoiceCompanyName ?? null,
        input.invoiceAddress ?? null,
        input.invoicePhone ?? null,
        input.invoiceEmail ?? null,
        input.invoiceFooter ?? null,
        input.invoiceFooterRight ?? null,
        input.version,
      ],
    );
    if (!('affectedRows' in result) || result.affectedRows !== 1)
      throw new HttpError(409, 'SETTINGS_CONFLICT');
    await connection.execute('INSERT IGNORE INTO project_currencies (code) VALUES (?)', [
      input.baseCurrency,
    ]);
    if (input.defaultDisplayCurrency) {
      await connection.execute('INSERT IGNORE INTO project_currencies (code) VALUES (?)', [
        input.defaultDisplayCurrency,
      ]);
    }
    await connection.execute(
      "INSERT INTO audit_events (actor_id, action, entity_type, entity_id) VALUES (?, 'settings.updated', 'project_settings', '1')",
      [actorId],
    );
  });
  return readSettings();
}
