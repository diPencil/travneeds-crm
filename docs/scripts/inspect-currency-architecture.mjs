import dotenv from 'dotenv';
dotenv.config();
import mysql from 'mysql2/promise';

const conn = await mysql.createConnection({
  host: process.env.DB_HOST || '127.0.0.1',
  port: Number(process.env.DB_PORT || 3306),
  database: process.env.DB_NAME || 'travneeds_crm',
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  timezone: 'Z',
  dateStrings: true,
});

console.log('=== PROJECT_SETTINGS ===');
const [settings] = await conn.query('SELECT * FROM project_settings');
console.log(settings);

console.log('=== PROJECT_CURRENCIES ===');
const [currencies] = await conn.query('SELECT * FROM project_currencies ORDER BY code');
console.log(currencies);

console.log('=== CURRENCY_RATES ===');
const [rates] = await conn.query('SELECT * FROM currency_rates');
console.log(rates);

console.log('=== CURRENCIES IN TRANSACTIONS ===');
const [quotationCurrencies] = await conn.query('SELECT DISTINCT currency FROM quotations');
console.log('travel_quotations:', quotationCurrencies);

const [bookingCurrencies] = await conn.query(
  'SELECT DISTINCT currency FROM finance_booking_accounts',
);
console.log('finance_booking_accounts:', bookingCurrencies);

const [invoiceCurrencies] = await conn.query('SELECT DISTINCT currency FROM finance_invoices');
console.log('finance_invoices:', invoiceCurrencies);

const [supplierBalances] = await conn.query(
  'SELECT DISTINCT currency FROM supplier_balance_accounts',
);
console.log('supplier_balance_accounts:', supplierBalances);

await conn.end();
