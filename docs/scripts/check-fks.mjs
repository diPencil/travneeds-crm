import dotenv from 'dotenv';
import mysql from 'mysql2/promise';
dotenv.config({ path: '.env' });

async function checkFKs() {
  const conn = await mysql.createConnection({
    host: process.env.DB_HOST || '127.0.0.1',
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
  });

  const [fks] = await conn.query(`
    SELECT TABLE_NAME, COLUMN_NAME, CONSTRAINT_NAME, REFERENCED_TABLE_NAME, REFERENCED_COLUMN_NAME
    FROM information_schema.KEY_COLUMN_USAGE
    WHERE TABLE_SCHEMA = DATABASE()
      AND REFERENCED_TABLE_NAME IN ('quotations', 'quotation_revisions', 'travel_bookings', 'finance_booking_accounts', 'finance_invoices')
  `);
  console.log('Foreign keys referencing target tables:');
  console.log(fks);

  // Check what records exist in these referencing tables for IDs 1, 2, 3
  const [invItems] = await conn.query('SELECT * FROM finance_invoice_items WHERE invoice_id = 1');
  console.log('Invoice items for inv 1:', invItems.length);

  const [shares] = await conn.query(
    'SELECT id, quotation_id FROM quotation_shares WHERE quotation_id IN (1, 2, 3)',
  );
  console.log('Quotation shares for 1,2,3:', shares);

  const [revisions] = await conn.query(
    'SELECT quotation_id, version FROM quotation_revisions WHERE quotation_id IN (1, 2, 3)',
  );
  console.log('Quotation revisions for 1,2,3:', revisions);

  await conn.end();
}
checkFKs().catch(console.error);
