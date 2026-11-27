import { z } from 'zod';
import type { RowDataPacket } from 'mysql2/promise';
import {
  convertCurrencyAmount,
  invertCurrencyAmount,
  invertCurrencyRate,
  crossCurrencyAmount,
} from '../../../../shared/currency/currency-money.js';
import { pool, transaction } from '../../database/pool.js';
import { HttpError } from '../../http/errors.js';
import { writeAuditEvent } from '../audit/audit.repository.js';

const currency = z
  .string()
  .regex(/^[A-Z]{3}$/)
  .refine((value) => Intl.supportedValuesOf('currency').includes(value));
export const currencyRateInput = z
  .object({
    baseCurrency: currency,
    quoteCurrency: currency,
    rate: z
      .string()
      .regex(/^(0|[1-9]\d{0,11})(\.\d{1,8})?$/)
      .refine((value) => Number(value) > 0),
    effectiveAt: z.iso.datetime(),
    source: z.string().trim().min(1).max(160),
    version: z.number().int().nonnegative(),
  })
  .strict()
  .refine((value) => value.baseCurrency !== value.quoteCurrency);
export const currencyConversionInput = z
  .object({
    baseCurrency: currency,
    quoteCurrency: currency,
    amount: z.string().regex(/^(0|[1-9]\d{0,15})(\.\d{1,2})?$/),
  })
  .strict();
export async function saveCurrencyRate(input: z.infer<typeof currencyRateInput>, actorId: string) {
  await transaction(async (connection) => {
    await connection.execute('SELECT id FROM project_settings WHERE id=1 FOR UPDATE');
    const [rows] = await connection.execute<RowDataPacket[]>(
      'SELECT version FROM currency_rates WHERE base_currency=? AND quote_currency=? FOR UPDATE',
      [input.baseCurrency, input.quoteCurrency],
    );
    if ((rows[0]?.version ?? 0) !== input.version) throw new HttpError(409, 'SETTINGS_CONFLICT');
    await connection.execute(
      `INSERT INTO currency_rates (base_currency,quote_currency,rate,effective_at,source,updated_by,version) VALUES (?,?,?,?,?,?,1)
      ON DUPLICATE KEY UPDATE rate=VALUES(rate),effective_at=VALUES(effective_at),source=VALUES(source),updated_by=VALUES(updated_by),version=version+1`,
      [
        input.baseCurrency,
        input.quoteCurrency,
        input.rate,
        new Date(input.effectiveAt),
        input.source,
        actorId,
      ],
    );
    await connection.execute('INSERT IGNORE INTO project_currencies (code) VALUES (?),(?)', [
      input.baseCurrency,
      input.quoteCurrency,
    ]);
    await writeAuditEvent(connection, {
      actorId,
      action: 'settings.currency_rate_updated',
      entityType: 'currency_rate',
      entityId: `${input.baseCurrency}/${input.quoteCurrency}`,
      module: 'settings',
    });
  });
}
export async function convertStoredCurrency(input: z.infer<typeof currencyConversionInput>) {
  if (input.baseCurrency === input.quoteCurrency)
    return {
      ...input,
      convertedAmount: convertCurrencyAmount(input.amount, '1.00000000'),
      rate: '1.00000000',
      effectiveAt: null,
      source: 'same_currency',
    };

  const [rates] = await pool.execute<RowDataPacket[]>(
    `SELECT base_currency AS baseCurrency, quote_currency AS quoteCurrency, CAST(rate AS CHAR) AS rate, effective_at AS effectiveAt, source
     FROM currency_rates
     WHERE effective_at <= UTC_TIMESTAMP(6)`,
  );

  const from = input.baseCurrency;
  const to = input.quoteCurrency;

  try {
    // 1. Direct rate: from -> to
    const direct = rates.find((r) => r.baseCurrency === from && r.quoteCurrency === to);
    if (direct) {
      return {
        ...input,
        convertedAmount: convertCurrencyAmount(input.amount, direct.rate),
        rate: direct.rate,
        effectiveAt: direct.effectiveAt,
        source: direct.source,
      };
    }

    // 2. Inverse rate: to -> from
    const inverse = rates.find((r) => r.baseCurrency === to && r.quoteCurrency === from);
    if (inverse) {
      const invRate = invertCurrencyRate(inverse.rate);
      return {
        ...input,
        convertedAmount: invertCurrencyAmount(input.amount, inverse.rate),
        rate: invRate,
        effectiveAt: inverse.effectiveAt,
        source: `${inverse.source} (Inverse: 1 ${from} = ${invRate} ${to})`,
      };
    }

    // 3. Cross-Currency rate via common anchor currency
    // Case A: Anchor A where A -> from and A -> to exist (e.g. USD -> EUR and USD -> EGP)
    for (const rFrom of rates.filter((r) => r.quoteCurrency === from)) {
      const anchor = rFrom.baseCurrency;
      const rTo = rates.find((r) => r.baseCurrency === anchor && r.quoteCurrency === to);
      if (rTo) {
        const { convertedAmount, rate: crossRate } = crossCurrencyAmount(
          input.amount,
          rFrom.rate,
          rTo.rate,
        );
        return {
          ...input,
          convertedAmount,
          rate: crossRate,
          effectiveAt: rTo.effectiveAt > rFrom.effectiveAt ? rTo.effectiveAt : rFrom.effectiveAt,
          source: `${rFrom.source} / ${rTo.source} (Cross via ${anchor})`,
        };
      }
    }

    // Case B: from -> A and A -> to
    for (const rFrom of rates.filter((r) => r.baseCurrency === from)) {
      const anchor = rFrom.quoteCurrency;
      const rTo = rates.find((r) => r.baseCurrency === anchor && r.quoteCurrency === to);
      if (rTo) {
        const amountInAnchor = convertCurrencyAmount(input.amount, rFrom.rate);
        const convertedAmount = convertCurrencyAmount(amountInAnchor, rTo.rate);
        const { rate: crossRate } = crossCurrencyAmount(
          '1.00',
          invertCurrencyRate(rFrom.rate),
          rTo.rate,
        );
        return {
          ...input,
          convertedAmount,
          rate: crossRate,
          effectiveAt: rTo.effectiveAt > rFrom.effectiveAt ? rTo.effectiveAt : rFrom.effectiveAt,
          source: `${rFrom.source} / ${rTo.source} (Cross via ${anchor})`,
        };
      }
    }

    throw new HttpError(409, 'CURRENCY_RATE_UNAVAILABLE');
  } catch (err) {
    if (err instanceof HttpError) throw err;
    throw new HttpError(400, 'INVALID_CONVERSION_AMOUNT');
  }
}
