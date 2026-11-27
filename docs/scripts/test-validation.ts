import { quotationSaveInput } from '../../shared/quotations/quotation.validation.js';
import { blankQuotation } from '../../shared/quotations/quotation.contracts.js';

async function check() {
  const content = blankQuotation('EGP');
  content.title = {
    en: '[TEST-E2E] Cairo Luxury Nile Package - EGP',
    ar: '[اختبار E2E] باقة كروز النيل والقاهرة الفاخرة - EGP',
  };
  content.pricing.basePrice = '15000.00';
  content.pricing.adults = 1;
  content.pricing.discountPercent = '0';
  content.pricing.costsComplete = true;
  content.pricing.costItems = [
    {
      id: 'b6f63486-13d8-4f24-9b57-3f309a6ee387',
      title: { en: 'Hotel Stay & Tour Operations', ar: 'إقامة الفندق وعمليات الجولة' },
      supplierId: '1',
      amount: '10000.00',
    },
  ];
  content.validUntil = '2026-12-31';

  const payload = {
    content,
    customerId: '1',
    version: 0,
    requestKey: 'c6f63486-13d8-4f24-9b57-3f309a6ee387',
  };

  const res = quotationSaveInput.safeParse(payload);
  console.log('Result Success with blankQuotation:', res.success);
  if (!res.success) {
    console.log('Issues:', JSON.stringify(res.error.issues, null, 2));
  }
}
check().catch(console.error);
