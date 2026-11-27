import dotenv from 'dotenv';
dotenv.config({ path: 'server/.env' });

async function run() {
  // 1. Login to get cookie
  const loginRes = await fetch('http://127.0.0.1:3001/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', origin: 'http://127.0.0.1:5173' },
    body: JSON.stringify({ email: 'admin@travneeds.com', password: 'Admin@12345678' }),
  });
  const cookies = loginRes.headers.get('set-cookie')?.split(';')[0];
  console.log('Logged in successfully, cookies:', cookies);

  async function get(path) {
    const res = await fetch(`http://127.0.0.1:3001${path}`, {
      headers: { cookie: cookies },
    });
    return await res.json();
  }

  console.log('\n=== 1. Finance Overview (EGP) ===');
  const finEgp = await get('/api/finance?currency=EGP');
  console.log('Currency:', finEgp.currency);
  console.log('Summary:', finEgp.summary);
  console.log('Bookings:', finEgp.bookings);

  console.log('\n=== 2. Finance Reports (EGP) ===');
  const repEgp = await get('/api/finance/reports?currency=EGP');
  console.log('Currency:', repEgp.currency);
  console.log('Summary:', repEgp.summary);
  console.log('Timeline Points:', repEgp.monthly);

  console.log('\n=== 3. Invoices (EGP) ===');
  const invEgp = await get('/api/finance/invoices?currency=EGP');
  console.log('Total Invoices:', invEgp.total);
  console.log('Invoices List:', invEgp.invoices);

  console.log('\n=== 4. Customer 1 File ===');
  const custFile = await get('/api/crm/customers/1/file');
  console.log('Customer File Overview:', custFile);

  console.log('\n=== 5. Supplier 1 File ===');
  const suppFile = await get('/api/crm/suppliers/1/file');
  console.log('Supplier Balances:', suppFile.balances);
  console.log('Recent Ledger Entries:', suppFile.recentLedger);

  console.log('\n=== 6. Finance Overview (USD) - Checking Separation ===');
  const finUsd = await get('/api/finance?currency=USD');
  console.log('Currency:', finUsd.currency);
  console.log('Summary:', finUsd.summary);
  console.log('Bookings Count:', finUsd.bookings.length);
}

run().catch(console.error);
