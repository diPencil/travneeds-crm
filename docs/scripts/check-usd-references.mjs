import dotenv from 'dotenv';
import mysql from 'mysql2/promise';
dotenv.config({ path: '.env' });

async function check() {
  const conn = await mysql.createConnection({
    host: process.env.DB_HOST || '127.0.0.1',
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
  });

  const [inbox] = await conn.query(
    "SELECT id, quotation_share_id FROM inbox_threads WHERE quotation_share_id IN ('1e3bbe50-2962-4812-b2ab-fd5468fcbb2d', '37e1a044-9ed1-4505-87a0-08958564d6ac', '4a4e783c-f7de-42d1-b6a2-c2b4e5d84af0')",
  );
  console.log('Inbox conversations referencing USD shares:', inbox);

  const [emails] = await conn.query(
    "SELECT id, quotation_share_id FROM email_deliveries WHERE quotation_share_id IN ('1e3bbe50-2962-4812-b2ab-fd5468fcbb2d', '37e1a044-9ed1-4505-87a0-08958564d6ac', '4a4e783c-f7de-42d1-b6a2-c2b4e5d84af0')",
  );
  console.log('Emails referencing USD shares:', emails);

  const [invCust] = await conn.query(
    'SELECT * FROM finance_invoice_customers WHERE invoice_id = 1',
  );
  console.log('Finance invoice customers for inv 1:', invCust);

  const [invItems] = await conn.query('SELECT * FROM finance_invoice_items WHERE invoice_id = 1');
  console.log('Finance invoice items for inv 1:', invItems);

  await conn.end();
}
check().catch(console.error);
