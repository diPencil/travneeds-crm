import mysql from 'mysql2/promise';
import dotenv from 'dotenv';

dotenv.config({ path: 'server/.env' });

async function check() {
  const conn = await mysql.createConnection({
    host: '127.0.0.1',
    port: 3306,
    user: 'root',
    password: '',
    database: 'travneeds_crm',
  });

  const [egpBookings] = await conn.query(
    "SELECT b.id, b.booking_reference, b.customer_name, b.currency, b.total_amount, b.total_cost, b.is_reporting FROM finance_booking_accounts b JOIN finance_sources s ON s.code = b.source_code AND s.status = 'connected' WHERE b.currency = 'EGP' AND b.is_reporting = 1",
  );
  console.log('EGP Reporting Bookings:', egpBookings);

  const [usdBookings] = await conn.query(
    "SELECT b.id, b.booking_reference, b.customer_name, b.currency, b.total_amount, b.total_cost, b.is_reporting FROM finance_booking_accounts b JOIN finance_sources s ON s.code = b.source_code AND s.status = 'connected' WHERE b.currency = 'USD' AND b.is_reporting = 1",
  );
  console.log('USD Reporting Bookings Count:', usdBookings.length);

  const [custQuotes] = await conn.query(
    'SELECT COUNT(*) AS total FROM quotations WHERE customer_id = 1',
  );
  const [custBookings] = await conn.query(
    'SELECT COUNT(*) AS total FROM travel_bookings WHERE customer_id = 1',
  );
  const [custInvoices] = await conn.query(
    'SELECT COUNT(*) AS total FROM finance_invoices i JOIN finance_booking_accounts b ON b.id = i.booking_id WHERE b.customer_id = 1',
  );
  console.log('Customer 1 counts in DB:', {
    quotes: custQuotes[0].total,
    bookings: custBookings[0].total,
    invoices: custInvoices[0].total,
  });

  // Supplier balances
  const [suppBals] = await conn.query(
    'SELECT * FROM supplier_balance_accounts WHERE supplier_id = 1',
  );
  console.log('Supplier 1 balance accounts:', suppBals);

  await conn.end();
}
check().catch(console.error);
