import dotenv from 'dotenv';
import mysql from 'mysql2/promise';
dotenv.config({ path: '.env' });

async function cleanupOldUSD() {
  const conn = await mysql.createConnection({
    host: process.env.DB_HOST || '127.0.0.1',
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
  });

  try {
    await conn.beginTransaction();
    console.log('--- Starting safe transaction for cleanup of old USD mock data ---');

    // 1. Delete invoice items for invoice 1
    const [delItems] = await conn.execute('DELETE FROM finance_invoice_items WHERE invoice_id = 1');
    console.log(`Deleted ${delItems.affectedRows} invoice items.`);

    // 2. Delete invoice 1 (USD draft invoice)
    const [delInv] = await conn.execute(
      "DELETE FROM finance_invoices WHERE id = 1 AND currency = 'USD'",
    );
    console.log(`Deleted ${delInv.affectedRows} finance invoices.`);

    // 3. Delete travel bookings 1 and 2
    const [delTb] = await conn.execute('DELETE FROM travel_bookings WHERE id IN (1, 2)');
    console.log(`Deleted ${delTb.affectedRows} travel bookings.`);

    // 4. Delete finance booking suppliers for bookings 1 and 2
    const [delSupp] = await conn.execute(
      'DELETE FROM finance_booking_suppliers WHERE booking_id IN (1, 2)',
    );
    console.log(`Deleted ${delSupp.affectedRows} booking suppliers.`);

    // 5. Delete finance booking accounts 1 and 2
    const [delFba] = await conn.execute(
      "DELETE FROM finance_booking_accounts WHERE id IN (1, 2) AND currency = 'USD'",
    );
    console.log(`Deleted ${delFba.affectedRows} finance booking accounts.`);

    // 6. Delete quotation shares for quotations 1, 2, 3
    const [delShares] = await conn.execute(
      'DELETE FROM quotation_shares WHERE quotation_id IN (1, 2, 3)',
    );
    console.log(`Deleted ${delShares.affectedRows} quotation shares.`);

    // 7. Delete quotation revisions for quotations 1, 2, 3
    const [delRevs] = await conn.execute(
      'DELETE FROM quotation_revisions WHERE quotation_id IN (1, 2, 3)',
    );
    console.log(`Deleted ${delRevs.affectedRows} quotation revisions.`);

    // 8. Delete quotations 1, 2, 3 (USD)
    const [delQuotes] = await conn.execute(
      "DELETE FROM quotations WHERE id IN (1, 2, 3) AND currency = 'USD'",
    );
    console.log(`Deleted ${delQuotes.affectedRows} quotations.`);

    // Verify EGP records are 100% intact
    const [egpFba] = await conn.execute(
      "SELECT id, booking_reference, currency FROM finance_booking_accounts WHERE currency = 'EGP'",
    );
    console.log('Intact EGP Finance Booking Accounts:', egpFba);
    if (egpFba.length !== 1) {
      throw new Error(
        `Integrity check failed: Expected 1 EGP booking account, found ${egpFba.length}`,
      );
    }

    const [egpInv] = await conn.execute(
      "SELECT id, invoice_number, currency FROM finance_invoices WHERE currency = 'EGP'",
    );
    console.log('Intact EGP Invoices:', egpInv);
    if (egpInv.length !== 1) {
      throw new Error(`Integrity check failed: Expected 1 EGP invoice, found ${egpInv.length}`);
    }

    // Verify USD is clean
    const [usdRemaining] = await conn.execute(
      "SELECT COUNT(*) AS count FROM finance_booking_accounts WHERE currency = 'USD'",
    );
    console.log('Remaining USD Finance Booking Accounts count:', usdRemaining[0].count);
    if (usdRemaining[0].count !== 0) {
      throw new Error(
        `Integrity check failed: Expected 0 USD booking accounts remaining, found ${usdRemaining[0].count}`,
      );
    }

    await conn.commit();
    console.log('--- Cleanup transaction COMMITTED successfully! ---');
  } catch (err) {
    await conn.rollback();
    console.error('Transaction rolled back due to error:', err);
    throw err;
  } finally {
    await conn.end();
  }
}

cleanupOldUSD().catch((err) => {
  console.error(err);
  process.exit(1);
});
