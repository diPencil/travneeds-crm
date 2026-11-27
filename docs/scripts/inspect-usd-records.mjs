import dotenv from 'dotenv';
import mysql from 'mysql2/promise';
dotenv.config({ path: '.env' });

async function inspect() {
  const conn = await mysql.createConnection({
    host: process.env.DB_HOST || '127.0.0.1',
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
  });

  const [fba] = await conn.query(
    "SELECT id, booking_reference, currency, total_amount, supplier_cost_total, total_cost, is_reporting FROM finance_booking_accounts WHERE currency = 'USD'",
  );
  const [inv] = await conn.query(
    "SELECT id, booking_id, invoice_number, currency, amount, status FROM finance_invoices WHERE currency = 'USD'",
  );
  const [supp] = await conn.query(
    'SELECT id, supplier_id, currency, current_balance FROM supplier_balance_accounts WHERE supplier_id = 1',
  );
  const [ledger] = await conn.query(
    'SELECT id, reference, currency, type, direction, amount, balance_after FROM supplier_ledger_entries WHERE supplier_id = 1 ORDER BY id DESC',
  );
  const [tb] = await conn.query(
    "SELECT b.id, b.quotation_id, b.quotation_version, b.customer_id, b.finance_id, b.status FROM travel_bookings b JOIN finance_booking_accounts f ON f.id = b.finance_id WHERE f.currency = 'USD'",
  );

  console.log('USD Booking Accounts:', fba);
  console.log('USD Travel Bookings:', tb);
  console.log('USD Invoices:', inv);
  console.log('Supplier 1 Balances:', supp);
  console.log('Supplier 1 Recent Ledger:', ledger);

  await conn.end();
}
inspect().catch(console.error);
