import type { FormEvent } from 'react';
import type { ProjectSettings } from '../../../shared/settings/settings.contracts';
import type { InvoiceDocument as InvoiceDocType } from '../../../shared/finance/invoice.contracts';
import { Input } from '../../components/ui/Input';
import { Button } from '../../components/ui/Button';
import { useLocale } from '../../localization/useLocale';
import { InvoiceDocument } from '../finance/InvoiceDocument';

interface InvoiceSettingsPanelProps {
  settings: ProjectSettings;
  saving: boolean;
  onChange: (field: keyof ProjectSettings, value: string) => void;
  onSubmit: (event: FormEvent) => void;
}

export function InvoiceSettingsPanel({
  settings,
  saving,
  onChange,
  onSubmit,
}: InvoiceSettingsPanelProps) {
  const { t, isRTL } = useLocale();

  const companyName = settings.invoiceCompanyName ?? settings.projectName;
  const address = settings.invoiceAddress ?? '';
  const phone = settings.invoicePhone ?? '';
  const email = settings.invoiceEmail ?? '';
  const footer = settings.invoiceFooter ?? companyName;
  const footerRight = settings.invoiceFooterRight ?? 'All amounts are in {currency}';
  const contactLines = [phone, email].filter(Boolean).join('\n');

  const previewInvoice: InvoiceDocType = {
    id: 'preview',
    referenceCode: 'TN-INV-PREVIEW',
    legacyReference: null,
    bookingId: null,
    bookingReference: 'TN-BK-XXXXXX',
    number: 'INV-2026-000001',
    party: 'customer',
    supplierId: null,
    billTo: isRTL ? 'اسم العميل' : 'Customer Name',
    kind: 'standard',
    status: 'issued',
    currency: settings.baseCurrency || 'USD',
    amount: '1000.00',
    issuedOn: new Date().toISOString().slice(0, 10),
    dueOn: new Date().toISOString().slice(0, 10),
    terms: isRTL ? 'الدفع خلال 15 يومًا' : 'Net 15 days upon receipt',
    notes: isRTL ? 'ملاحظات الفاتورة' : 'Sample invoice note',
    documentDate: new Date().toISOString().slice(0, 10),
    customerEmail: 'customer@example.com',
    customerPhone: '+201000000000',
    customerAddress: isRTL ? 'القاهرة، مصر' : 'Cairo, Egypt',
    issuerName: companyName,
    issuerLogo: settings.logoUrl,
    issuerAddress: address || null,
    issuerContact: contactLines || null,
    issuerFooter: footer || companyName,
    issuerFooterRight: footerRight || null,
    reference: 'TN-BK-XXXXXX',
    discount: '0.00',
    taxRate: '0.00',
    taxLabel: null,
    subtotal: '1000.00',
    taxAmount: '0.00',
    version: 1,
    items: [
      {
        description: isRTL
          ? 'وصف الخدمة / الباقة السياحية'
          : 'Travel package / service description',
        quantity: '1.000',
        unitPrice: '1000.00',
        amount: '1000.00',
      },
    ],
  };

  return (
    <div className="space-y-8">
      <form onSubmit={onSubmit} className="space-y-6">
        <div>
          <h3 className="text-lg font-bold text-gray-900 dark:text-white">
            {t('settings.invoiceHeaderTitle')}
          </h3>
          <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
            {t('settings.invoiceHeaderSubtitle')}
          </p>
        </div>

        <div className="grid gap-6 md:grid-cols-2">
          <Input
            id="invoice-company-name"
            label={t('settings.invoiceCompanyName')}
            value={companyName}
            maxLength={150}
            required
            onChange={(event) => onChange('invoiceCompanyName', event.target.value)}
          />
          <Input
            id="invoice-email"
            type="email"
            label={t('settings.invoiceEmail')}
            value={email}
            maxLength={255}
            onChange={(event) => onChange('invoiceEmail', event.target.value)}
          />
          <Input
            id="invoice-phone"
            label={t('settings.invoicePhone')}
            value={phone}
            maxLength={100}
            onChange={(event) => onChange('invoicePhone', event.target.value)}
          />
          <Input
            id="invoice-address"
            label={t('settings.invoiceAddress')}
            value={address}
            maxLength={500}
            onChange={(event) => onChange('invoiceAddress', event.target.value)}
          />
        </div>

        <div className="grid gap-6 md:grid-cols-2">
          <Input
            id="invoice-footer"
            label={t('settings.invoiceFooter')}
            value={footer}
            maxLength={500}
            onChange={(event) => onChange('invoiceFooter', event.target.value)}
          />
          <Input
            id="invoice-footer-right"
            label={t('settings.invoiceFooterRight')}
            value={footerRight}
            maxLength={500}
            placeholder="All amounts are in {currency}"
            onChange={(event) => onChange('invoiceFooterRight', event.target.value)}
          />
        </div>

        <Button type="submit" loading={saving} disabled={saving}>
          {t('common.save')}
        </Button>
      </form>

      <div className="space-y-3 border-t border-gray-200 pt-6 dark:border-gray-800">
        <h4 className="text-sm font-semibold text-gray-700 dark:text-gray-300">
          {t('settings.invoicePreviewTitle')}
        </h4>
        <div className="overflow-x-auto rounded-2xl border border-gray-200 bg-gray-50 p-4 dark:border-gray-800 dark:bg-gray-950/50">
          <InvoiceDocument preview invoice={previewInvoice} />
        </div>
      </div>
    </div>
  );
}
